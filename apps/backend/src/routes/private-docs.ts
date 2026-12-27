/**
 * Comprovantes privados (SEC-03).
 *   POST /api/private-docs            — envia um comprovante (criador logado)
 *   GET  /api/private-docs/link/:id   — link assinado novo (só o dono)
 *   GET  /api/private-docs/:id/:name  — abre com link assinado (dono/admin)
 */
import { Request, Response } from 'express';
import multer from 'multer';
import os from 'os';
import fs from 'fs';
import path from 'path';
import { Router } from '../lib/router';
import prisma from '../lib/prisma';
import { travelerAuthMiddleware, TravelerAuthRequest } from '../middleware/traveler-auth';
import { verifyDocumentToken } from '../lib/auth';
import { hasValidFileSignature } from '../lib/file-signature';
import { PRIVATE_DOC_PREFIX, signedDocUrl } from '../lib/privateDocs';
import { uploadGuard } from '../lib/uploadGuard';

const router = Router();

const MAX_DOC_BYTES = 15 * 1024 * 1024;
const MAX_DOCS_PER_OWNER = 60;
const MAX_BYTES_PER_OWNER = 300 * 1024 * 1024;
const PURPOSES = new Set(['travelProof', 'costProof']);
const MIME_BY_EXT: Record<string, string> = {
    pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
    webp: 'image/webp', heic: 'image/heic', heif: 'image/heif',
};

// Disco (não RAM): o Multer grava o temporário e a rota lê o arquivo uma vez
// para gravar em `private_documents`. O temporário some no `finally`.
const TEMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'vamo-private-docs-'));
const upload = multer({
    storage: multer.diskStorage({
        destination: (_req, _file, cb) => cb(null, TEMP_DIR),
        filename: (_req, file, cb) => {
            const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
            const safeExt = path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '');
            cb(null, `doc-${unique}${safeExt}`);
        },
    }),
    limits: { fileSize: MAX_DOC_BYTES, files: 1, fields: 5, fieldSize: 1024, parts: 7 },
    fileFilter: (_req, file, cb) => {
        const ext = path.extname(file.originalname || '').slice(1).toLowerCase();
        cb(null, Boolean(MIME_BY_EXT[ext]));
    },
});

async function readHead(filePath: string): Promise<Buffer> {
    const handle = await fs.promises.open(filePath, 'r');
    try {
        const buffer = Buffer.alloc(16);
        const { bytesRead } = await handle.read(buffer, 0, 16, 0);
        return buffer.subarray(0, bytesRead);
    } finally {
        await handle.close();
    }
}

async function removeTemp(file: Express.Multer.File | undefined): Promise<void> {
    if (file?.path) await fs.promises.rm(file.path, { force: true });
}

router.post('/', travelerAuthMiddleware, uploadGuard({ maxRequestBytes: MAX_DOC_BYTES + 64 * 1024 }), (req: TravelerAuthRequest, res: Response) => {
    // O callback do Multer é async e o wrapper do Router não enxerga a Promise dele:
    // qualquer erro (banco, cota) é tratado aqui e vira 500 (R-08).
    upload.single('file')(req, res, (err: any) => {
        handleUpload(req, res, err).catch((e) => {
            console.error('[private-docs] upload failed:', e?.message || e);
            (req as any).file = undefined;
            if (!res.headersSent) res.status(500).json({ error: 'We couldn\'t save the file. Please try again.' });
        });
    });
});

async function handleUpload(req: TravelerAuthRequest, res: Response, err: any) {
    const file = (req as any).file as Express.Multer.File | undefined;
    try {
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
            res.status(413).json({ error: 'File is too large (max 15 MB).' });
            return;
        }
        if (err) {
            res.status(400).json({ error: 'We couldn\'t process the upload.' });
            return;
        }
        if (!file?.path) {
            res.status(415).json({ error: 'Send a PDF or an image (JPG, PNG, WEBP, HEIC).' });
            return;
        }
        const purpose = String(req.body?.purpose || 'costProof');
        if (!PURPOSES.has(purpose)) {
            res.status(400).json({ error: 'Invalid purpose' });
            return;
        }
        if (!hasValidFileSignature(await readHead(file.path), file.originalname)) {
            res.status(415).json({ error: 'The file contents don\'t match the stated format.' });
            return;
        }
        // Cota por dono (comprovantes ficam no Postgres de produção).
        const usage = await prisma.privateDocument.aggregate({
            where: { ownerTravelerId: req.traveler!.travelerId },
            _count: { _all: true },
            _sum: { sizeBytes: true },
        });
        if ((usage._count?._all ?? 0) >= MAX_DOCS_PER_OWNER || (usage._sum?.sizeBytes ?? 0) + file.size > MAX_BYTES_PER_OWNER) {
            res.status(413).json({ error: 'You reached the storage limit for proof files. Remove unused itineraries or contact support.' });
            return;
        }
        const ext = path.extname(file.originalname).slice(1).toLowerCase();
        const content = await fs.promises.readFile(file.path);
        const doc = await prisma.privateDocument.create({
            data: {
                ownerTravelerId: req.traveler!.travelerId,
                purpose,
                mimeType: MIME_BY_EXT[ext],
                originalFileName: file.originalname.slice(0, 180),
                sizeBytes: file.size,
                content,
            },
            select: { id: true, originalFileName: true, mimeType: true, sizeBytes: true },
        });
        res.status(201).json({
            // `url` é um link assinado (o app mostra a prévia); ao salvar o roteiro,
            // o backend troca por `private-doc://<id>`.
            url: signedDocUrl(req, doc.id, doc.originalFileName),
            ref: `${PRIVATE_DOC_PREFIX}${doc.id}`,
            filename: doc.originalFileName,
            originalName: doc.originalFileName,
            mimetype: doc.mimeType,
            size: doc.sizeBytes,
            mediaType: doc.mimeType === 'application/pdf' ? 'document' : 'image',
        });
    } finally {
        await removeTemp(file);
        (req as any).file = undefined;
    }
}

// Link assinado NOVO para o dono (o que veio com o roteiro vence em 30 min).
// Fica antes de '/:id/:name' e com o prefixo fixo para não colidir com ele.
router.get('/link/:id', travelerAuthMiddleware, async (req: TravelerAuthRequest, res: Response) => {
    const doc = await prisma.privateDocument.findFirst({
        where: { id: String(req.params.id), ownerTravelerId: req.traveler!.travelerId },
        select: { id: true, originalFileName: true },
    });
    if (!doc) {
        res.status(404).json({ error: 'File not found' });
        return;
    }
    res.json({ url: signedDocUrl(req, doc.id, doc.originalFileName) });
});

router.get('/:id/:name', async (req: Request, res: Response) => {
    const claims = verifyDocumentToken(req.query.token);
    if (!claims || claims.docId !== req.params.id) {
        res.status(401).json({ error: 'Link is invalid or has expired' });
        return;
    }
    const doc = await prisma.privateDocument.findUnique({
        where: { id: claims.docId },
        select: { content: true, mimeType: true, originalFileName: true },
    });
    if (!doc) {
        res.status(404).json({ error: 'File not found' });
        return;
    }
    const safe = doc.originalFileName.replace(/[\r\n"]/g, '_').slice(0, 180) || 'document';
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${safe}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(Buffer.from(doc.content));
});

export default router;
