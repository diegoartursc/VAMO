import { Request, Response } from 'express';
import { Router } from '../lib/router';
import { z } from 'zod';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import prisma from '../lib/prisma';
import { hashPassword, comparePassword, verifyRefreshToken } from '../lib/auth';
import { startSession, rotateRefreshToken, revokeSession, revokeAllSessions, authenticateTravelerRequest, SessionStoreUnavailableError, StaleCredentialError } from '../lib/sessions';
import { travelerAuthMiddleware, TravelerAuthRequest as SessionRequest } from '../middleware/traveler-auth';
import crypto from 'crypto';
import rateLimit from 'express-rate-limit';
import { sendWelcomeEmail, sendPasswordResetEmail, sendPasswordChangedEmail, buildPasswordResetUrl } from '../lib/mailer';
import { LEGAL_VERSION } from '@vamo/shared/legal';
import { isCloudStorageEnabled, uploadBufferToCloud, contentTypeForFilename, LOCAL_UPLOADS_ROOT, removeLegacyLocalFile, deleteUpload } from '../lib/storage';
import { hasValidFileSignature } from '../lib/file-signature';
import { uploadGuard } from '../lib/uploadGuard';

const router = Router();

// ─── VALIDATION SCHEMAS ───
// Política única de senha: cadastro e redefinição usam o mesmo schema.
const passwordSchema = z.string().min(6, 'Password must be at least 6 characters');
const emailSchema = z.string().trim().toLowerCase().email('Invalid email');

const travelerRegisterSchema = z.object({
    name: z.string().min(2, 'Name must be at least 2 characters'),
    email: emailSchema,
    password: passwordSchema,
    // Campos opcionais — quando presentes, cria também um Creator vinculado
    profileName: z.string().min(2).optional(),
    cpf: z.string().optional(),
    phone: z.string().optional(),
    // Aceite obrigatório dos Termos de Uso, Privacidade e Reembolso (a versão gravada é a do servidor).
    acceptTerms: z.literal(true, { error: 'You must accept the Terms of Use, Privacy Policy and Refund Policy to create an account.' }),
});

const travelerLoginSchema = z.object({
    email: emailSchema,
    password: z.string().min(1, 'Password is required'),
});

// ─── TYPES ───
export interface TravelerAuthRequest extends Request {
    traveler?: {
        travelerId: string;
        email: string;
        name: string;
    };
}

// Tentativas por IP + e-mail (força bruta / credential stuffing). Não pula
// localhost: a proteção vale em qualquer ambiente.
// Bloqueio por CONTA (independe do IP: IPv6 troca fácil): 20 erros por hora.
const loginLimiterPerAccount = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => `account|${String(req.body?.email ?? '').trim().toLowerCase().slice(0, 254)}`,
    message: { error: 'Too many failed attempts for this account. Please wait and try again, or reset your password.' },
});

const loginLimiter = rateLimit({
    skipSuccessfulRequests: true,
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => `${req.ip}|${String(req.body?.email ?? '').trim().toLowerCase().slice(0, 254)}`,
    message: { error: 'Too many login attempts. Please wait a few minutes and try again.' },
});

const registerLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many sign-ups from this network. Please try again later.' },
});

// ─── POST /api/auth/traveler/register ───
router.post('/register', registerLimiter, async (req: Request, res: Response) => {
    try {
        const validatedData = travelerRegisterSchema.parse(req.body);

        // Check if email already exists
        const existingTraveler = await prisma.traveler.findFirst({
            where: { email: { equals: validatedData.email, mode: 'insensitive' } },
        });

        if (existingTraveler) {
            return res.status(400).json({ error: 'Email already registered' });
        }

        // Hash password
        const passwordHash = await hashPassword(validatedData.password);

        // Create traveler + creator em transação
        const result = await prisma.$transaction(async (tx) => {
            const traveler = await tx.traveler.create({
                data: {
                    name: validatedData.name,
                    email: validatedData.email,
                    passwordHash,
                    authProvider: 'EMAIL',
                    termsAcceptedAt: new Date(),
                    termsVersion: LEGAL_VERSION,
                },
            });

            // Se profileName veio no payload → também cria Creator. Nome de
            // exibição não é bio — bio pública começa vazia (ver creatorBio.ts).
            let creator: { id: string } | null = null;
            if (validatedData.profileName) {
                creator = await (tx.creator as any).create({
                    data: {
                        travelerId: traveler.id,
                        bio: '',
                        verificationLevel: 'BASIC',
                    },
                    select: { id: true },
                });
            }
            return { traveler, creator };
        });

        const { traveler, creator } = result;

        let accessToken: string;
        let refreshToken: string;
        try {
            ({ accessToken, refreshToken } = await startSession(traveler));
        } catch (sessionErr) {
            if (sessionErr instanceof StaleCredentialError) {
                return res.status(401).json({ error: 'Invalid email or password' });
            }
            throw sessionErr;
        }

        console.log('[traveler-auth.register]', { travelerId: traveler.id, creatorId: creator?.id, email: traveler.email });
        void sendWelcomeEmail(traveler.email, traveler.name);

        res.json({
            message: 'Traveler registered successfully',
            traveler: {
                id: traveler.id,
                name: traveler.name,
                email: traveler.email,
                avatar: traveler.avatar,
                coverUrl: (traveler as any).coverUrl ?? null,
                termsVersion: traveler.termsVersion ?? null,
            },
            creator: creator ? { id: creator.id } : null,
            accessToken,
            refreshToken,
        });
    } catch (error: any) {
        if (error instanceof z.ZodError) {
            return res.status(422).json({
                error: 'Validation failed',
                details: z.flattenError(error).fieldErrors,
            });
        }
        console.error('Traveler register error:', error);
        res.status(500).json({ error: 'Failed to register traveler' });
    }
});

// ─── POST /api/auth/traveler/login ───
router.post('/login', loginLimiterPerAccount, loginLimiter, async (req: Request, res: Response) => {
    try {
        const validatedData = travelerLoginSchema.parse(req.body);

        // Find traveler by email (include creator if exists)
        // Case-insensitive: contas antigas podem ter sido gravadas com maiúsculas.
        const traveler = await prisma.traveler.findFirst({
            where: { email: { equals: validatedData.email, mode: 'insensitive' } },
            include: { creator: { select: { id: true, verificationLevel: true } } },
        });

        if (!traveler || !traveler.passwordHash) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        // Snapshot da credencial ANTES do bcrypt: o reset pode alterar a linha
        // enquanto a senha ainda está sendo conferida (R-06).
        const credentialSnapshot = {
            id: traveler.id,
            email: traveler.email,
            passwordHash: traveler.passwordHash,
            passwordChangedAt: traveler.passwordChangedAt ?? null,
        };

        // Verify password
        const isPasswordValid = await comparePassword(validatedData.password, credentialSnapshot.passwordHash);
        if (!isPasswordValid) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        let accessToken: string;
        let refreshToken: string;
        try {
            ({ accessToken, refreshToken } = await startSession(credentialSnapshot));
        } catch (sessionErr) {
            if (sessionErr instanceof StaleCredentialError) {
                return res.status(401).json({ error: 'Invalid email or password' });
            }
            throw sessionErr;
        }

        res.json({
            message: 'Login successful',
            traveler: {
                id: traveler.id,
                name: traveler.name,
                email: traveler.email,
                avatar: traveler.avatar,
                coverUrl: (traveler as any).coverUrl ?? null,
                termsVersion: traveler.termsVersion ?? null,
            },
            creator: traveler.creator
                ? { id: traveler.creator.id, verificationLevel: traveler.creator.verificationLevel }
                : null,
            accessToken,
            refreshToken,
        });
    } catch (error: any) {
        if (error instanceof z.ZodError) {
            return res.status(422).json({
                error: 'Validation failed',
                details: z.flattenError(error).fieldErrors,
            });
        }
        console.error('Traveler login error:', error);
        res.status(500).json({ error: 'Login failed' });
    }
});

// ─── POST /api/auth/traveler/refresh ───
// Refresh rotativo: devolve access E refresh novos; o refresh usado deixa de
// valer. Reuso de um refresh antigo encerra a sessão (lib/sessions.ts).
router.post('/refresh', async (req: Request, res: Response) => {
    try {
        const refreshToken = req.body?.refreshToken;
        if (typeof refreshToken !== 'string' || !refreshToken) {
            return res.status(400).json({ error: 'Refresh token is required' });
        }
        const result = await rotateRefreshToken(refreshToken);
        if (!result.ok) {
            return res.status(401).json({ error: 'Session expired. Please log in again.' });
        }
        res.json({ accessToken: result.accessToken, refreshToken: result.refreshToken });
    } catch (error: any) {
        console.error('Traveler refresh error:', error?.message || error);
        res.status(500).json({ error: 'Failed to refresh token' });
    }
});

// ─── POST /api/auth/traveler/logout ───
// Encerra a sessão no servidor: o access e o refresh dela param de valer na hora.
// Aceita access válido OU refresh no body: no logout o access pode já ter expirado.
router.post('/logout', async (req: Request, res: Response) => {
    try {
        const auth = await authenticateTravelerRequest(req);
        if (auth?.sid) {
            await revokeSession(auth.sid, 'logout');
            return res.json({ ok: true });
        }

        const claims = verifyRefreshToken(req.body?.refreshToken);
        if (claims) {
            const session = await prisma.travelerSession.findUnique({
                where: { id: claims.sid },
                select: { travelerId: true },
            });
            if (session && session.travelerId === claims.travelerId) {
                await revokeSession(claims.sid, 'logout');
                return res.json({ ok: true });
            }
        }

        return res.status(401).json({ error: 'Invalid or expired session' });
    } catch (error: any) {
        if (error instanceof SessionStoreUnavailableError) {
            return res.status(503).json({ error: 'Service temporarily unavailable. Please try again.' });
        }
        console.error('Traveler logout error:', error?.message || error);
        res.status(500).json({ error: 'Failed to log out' });
    }
});

// ─── POST /api/auth/traveler/delete-account ───
// Exclusão de conta (NEW-01, direito de exclusão da CCPA e exigência das lojas).
// Exige a senha atual. O viajante é anonimizado e os dados pessoais são apagados;
// vendas ficam como registro financeiro (obrigação fiscal/contábil), sem nome
// nem e-mail. Conta de criador (roteiros, ganhos e repasses) vai para o suporte.
const deleteAccountLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many attempts. Please wait a few minutes and try again.' },
});

router.post('/delete-account', deleteAccountLimiter, travelerAuthMiddleware, async (req: SessionRequest, res: Response) => {
    const password = req.body?.password;
    if (typeof password !== 'string' || !password || password.length > 200) {
        return res.status(400).json({ error: 'Enter your password to delete your account.' });
    }
    const travelerId = req.traveler!.travelerId;
    const traveler = await prisma.traveler.findUnique({
        where: { id: travelerId },
        select: { id: true, passwordHash: true, avatar: true, coverUrl: true, creator: { select: { id: true } } },
    });
    if (!traveler) return res.status(404).json({ error: 'Account not found' });
    if (!traveler.passwordHash || !(await comparePassword(password, traveler.passwordHash))) {
        return res.status(401).json({ error: 'Incorrect password.' });
    }
    if (traveler.creator) {
        return res.status(409).json({
            error: 'Creator accounts have itineraries and earnings that must be closed first. Contact support to delete your account.',
            code: 'CREATOR_ACCOUNT',
        });
    }

    // Cópias legadas saem do disco ANTES de apagar os registros (R-13): se alguma
    // remoção falhar, nada é apagado e o guard de /uploads segue bloqueando.
    const legacyFiles = await prisma.travelerFile.findMany({ where: { travelerId }, select: { url: true } });
    try {
        for (const f of legacyFiles) await removeLegacyLocalFile(f.url);
    } catch (e: any) {
        console.error(`[delete-account] falha ao remover arquivo legado (traveler ${travelerId}): ${e?.message || e}`);
        return res.status(500).json({ error: 'We couldn\'t delete your account right now. Please try again.' });
    }
    const profileAvatar = traveler.avatar;
    const profileCover = traveler.coverUrl;
    const now = new Date();
    await prisma.$transaction(async (tx) => {
        await tx.traveler.update({
            where: { id: travelerId },
            data: {
                name: 'Deleted user',
                email: `deleted+${travelerId}@deleted.vamo.invalid`,
                passwordHash: null,
                avatar: null,
                coverUrl: null,
                bio: null,
                authProviderId: null,
                passwordChangedAt: now,
            },
        });
        await tx.review.updateMany({
            where: { travelerId },
            data: { userName: 'Former traveler', userAvatar: null, userInitial: 'F', userLocation: null },
        });
        await tx.travelerPersonalData.deleteMany({ where: { travelerId } });
        await tx.savedItem.deleteMany({ where: { travelerId } });
        await tx.notification.deleteMany({ where: { travelerId } });
        await tx.travelerChecklistItem.deleteMany({ where: { travelerId } });
        await tx.travelerFile.deleteMany({ where: { travelerId } });
        await tx.travelerItineraryCustomization.deleteMany({ where: { travelerId } });
        await tx.passwordResetToken.deleteMany({ where: { travelerId } });
        await tx.privateDocument.deleteMany({ where: { ownerTravelerId: travelerId } });
        // Dados de contato do fluxo antigo de pacotes.
        await tx.purchaseHistory.updateMany({ where: { travelerId }, data: { contactName: null, contactEmail: null } as any });
        await revokeAllSessions(travelerId, 'account_deleted', tx);
    });
    // Só depois da anonimização: se a transação falhar, a conta ativa
    // continua com avatar e capa. Ausência ou erro no storage não desfaz o 200.
    await removeTravelerProfileImages(profileAvatar, profileCover, travelerId);
    console.log(`[delete-account] conta anonimizada (traveler ${travelerId})`);
    res.json({ ok: true });
});

// ─── ESQUECI MINHA SENHA ───
// Token: 32 bytes aleatórios (base64url) no link do e-mail; no banco só o
// SHA-256. Uso único (a linha é apagada ao consumir), validade de 1 hora e só
// o token mais recente de cada traveler vale.
const RESET_TOKEN_TTL_MINUTES = 60;
const RESET_EMAIL_COOLDOWN_MS = 60 * 1000;
const FORGOT_PASSWORD_MESSAGE = 'If an account exists for this email, we\'ll send instructions to reset your password.';
const INVALID_RESET_LINK_MESSAGE = 'This link is invalid or has expired. Please request a new password reset.';

const hashResetToken = (raw: string) => crypto.createHash('sha256').update(raw).digest('hex');

const forgotPasswordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Please wait a few minutes and try again.' },
});

const resetPasswordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many attempts. Please wait a few minutes and try again.' },
});

const forgotPasswordSchema = z.object({ email: emailSchema });
const resetPasswordSchema = z.object({
    token: z.string().trim().min(20).max(200),
    password: passwordSchema,
});

class InvalidResetTokenError extends Error {}

// ─── POST /api/auth/traveler/forgot-password ───
router.post('/forgot-password', forgotPasswordLimiter, async (req: Request, res: Response) => {
    let email: string;
    try {
        email = forgotPasswordSchema.parse(req.body).email;
    } catch {
        return res.status(422).json({ error: 'Enter a valid email address.' });
    }

    // Resposta idêntica com ou sem conta (evita enumeração de e-mails). O
    // trabalho real roda depois da resposta, então o tempo também não denuncia.
    res.json({ message: FORGOT_PASSWORD_MESSAGE });

    try {
        const traveler = await prisma.traveler.findFirst({
            where: { email: { equals: email, mode: 'insensitive' } },
            select: { id: true, email: true, name: true, authProvider: true },
        });
        // Contas de login social não têm senha para redefinir.
        if (!traveler || traveler.authProvider !== 'EMAIL') return;

        const latest = await prisma.passwordResetToken.findFirst({
            where: { travelerId: traveler.id },
            orderBy: { createdAt: 'desc' },
            select: { createdAt: true },
        });
        if (latest && Date.now() - latest.createdAt.getTime() < RESET_EMAIL_COOLDOWN_MS) return;

        const rawToken = crypto.randomBytes(32).toString('base64url');
        await prisma.$transaction([
            prisma.passwordResetToken.deleteMany({ where: { travelerId: traveler.id } }),
            prisma.passwordResetToken.create({
                data: {
                    travelerId: traveler.id,
                    tokenHash: hashResetToken(rawToken),
                    expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60 * 1000),
                },
            }),
        ]);

        const sent = await sendPasswordResetEmail({
            to: traveler.email,
            name: traveler.name,
            resetUrl: buildPasswordResetUrl(rawToken),
            expiresInMinutes: RESET_TOKEN_TTL_MINUTES,
        });
        if (!sent) console.error(`[forgot-password] e-mail de recuperação não enviado (traveler ${traveler.id})`);
    } catch (error: any) {
        console.error('[forgot-password] erro interno:', error?.message || error);
    }
});

// ─── POST /api/auth/traveler/reset-password ───
router.post('/reset-password', resetPasswordLimiter, async (req: Request, res: Response) => {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
        const fields = z.flattenError(parsed.error).fieldErrors;
        if (fields.password) {
            return res.status(422).json({ error: 'Your password must be at least 6 characters.' });
        }
        return res.status(400).json({ error: INVALID_RESET_LINK_MESSAGE });
    }
    const { token, password } = parsed.data;

    try {
        const record = await prisma.passwordResetToken.findUnique({
            where: { tokenHash: hashResetToken(token) },
            select: { id: true, travelerId: true, expiresAt: true },
        });
        if (!record || record.expiresAt.getTime() <= Date.now()) {
            return res.status(400).json({ error: INVALID_RESET_LINK_MESSAGE });
        }

        const passwordHash = await hashPassword(password);
        const changedAt = new Date();
        const owner = await prisma.$transaction(async (tx) => {
            // Consumo atômico: numa corrida, só uma transação apaga a linha.
            const consumed = await tx.passwordResetToken.deleteMany({
                where: { id: record.id, expiresAt: { gt: new Date() } },
            });
            if (consumed.count !== 1) throw new InvalidResetTokenError();

            const t = await tx.traveler.update({
                where: { id: record.travelerId },
                data: { passwordHash, passwordChangedAt: changedAt },
                select: { email: true, name: true },
            });
            await tx.passwordResetToken.deleteMany({ where: { travelerId: record.travelerId } });
            // Troca de senha encerra todas as sessões abertas (access e refresh).
            await revokeAllSessions(record.travelerId, 'password_reset', tx);
            return t;
        });
        // Segunda revogação depois do commit: um INSERT de login que viu a
        // credencial antiga (READ COMMITTED, reset ainda aberto) não pode
        // sobreviver ao reset (R-06). A senha já mudou: falha aqui não pode
        // virar 500 nem impedir o e-mail, senão o link já consumido parece inválido.
        try {
            await revokeAllSessions(record.travelerId, 'password_reset');
        } catch (revokeError: any) {
            console.error('[reset-password] falha ao revogar sessões após o commit:', revokeError?.message || revokeError);
        }

        console.log(`[reset-password] senha redefinida (traveler ${record.travelerId})`);
        // Um aviso por token consumido: só a transação que apagou o token chega aqui.
        void sendPasswordChangedEmail({ to: owner.email, name: owner.name, changedAt });
        res.json({ message: 'Password changed successfully.' });
    } catch (error: any) {
        if (error instanceof InvalidResetTokenError) {
            return res.status(400).json({ error: INVALID_RESET_LINK_MESSAGE });
        }
        console.error('[reset-password] erro interno:', error?.message || error);
        res.status(500).json({ error: 'We couldn\'t reset your password right now. Please try again.' });
    }
});

// ─── GET /api/auth/traveler/me ───
router.get('/me', async (req: Request, res: Response) => {
    try {
        const auth = await authenticateTravelerRequest(req);
        if (!auth) {
            return res.status(401).json({ error: 'Invalid or expired session' });
        }

        const traveler = await prisma.traveler.findUnique({
            where: { id: auth.travelerId },
            include: {
                creator: { select: { id: true, verificationLevel: true } },
                personalData: { select: { phone: true } },
            },
        });

        if (!traveler) {
            return res.status(404).json({ error: 'Traveler not found' });
        }

        res.json({
            traveler: {
                id: traveler.id,
                name: traveler.name,
                email: traveler.email,
                avatar: traveler.avatar,
                coverUrl: (traveler as any).coverUrl ?? null,
                bio: traveler.bio,
                phone: traveler.personalData?.phone ?? null,
                termsVersion: traveler.termsVersion ?? null,
                termsAcceptedAt: traveler.termsAcceptedAt ? traveler.termsAcceptedAt.toISOString() : null,
            },
            creator: traveler.creator
                ? { id: traveler.creator.id, verificationLevel: traveler.creator.verificationLevel }
                : null,
        });
    } catch (error) {
        console.error('Traveler /me error:', error);
        res.status(500).json({ error: 'Failed to fetch profile' });
    }
});

const acceptTermsSchema = z.object({
    acceptTerms: z.literal(true, { error: 'You must accept the updated Terms of Use, Privacy Policy and Refund Policy to continue.' }),
});

// POST /api/auth/traveler/accept-terms
// Re-aceite quando LEGAL_VERSION muda. Grava a versão atual do servidor.
router.post('/accept-terms', async (req: Request, res: Response) => {
    try {
        const auth = await authenticateTravelerRequest(req);
        if (!auth) {
            return res.status(401).json({ error: 'Invalid or expired session' });
        }
        const parsed = acceptTermsSchema.safeParse(req.body ?? {});
        if (!parsed.success) {
            return res.status(422).json({
                error: 'Validation failed',
                details: z.flattenError(parsed.error).fieldErrors,
            });
        }
        const updated = await prisma.traveler.update({
            where: { id: auth.travelerId },
            data: { termsAcceptedAt: new Date(), termsVersion: LEGAL_VERSION },
            select: { termsVersion: true, termsAcceptedAt: true },
        });
        res.json({
            termsVersion: updated.termsVersion,
            termsAcceptedAt: updated.termsAcceptedAt ? updated.termsAcceptedAt.toISOString() : null,
        });
    } catch (error) {
        console.error('Traveler accept-terms error:', error);
        res.status(500).json({ error: 'Failed to record terms acceptance' });
    }
});

// ─── GET /api/auth/traveler/passport-stats ───────────────────────
// Contadores reais do usuário logado para o Passaporte VAMO. Esta rota não
// concede XP; ela só agrega ações persistidas do próprio traveler.
router.get('/passport-stats', async (req: Request, res: Response) => {
    try {
        const travelerId = await authTravelerIdFromHeader(req);
        if (!travelerId) return res.status(401).json({ error: 'No token provided' });

        const traveler = await prisma.traveler.findUnique({
            where: { id: travelerId },
            select: { id: true, name: true, email: true, avatar: true },
        });
        if (!traveler) return res.status(404).json({ error: 'Traveler not found' });

        const creator = await (prisma.creator as any).findUnique({
            where: { travelerId },
            select: { id: true },
        });
        const creatorId = creator?.id ?? null;
        const publishedStatuses = ['ACTIVE', 'APPROVED'];

        const [
            savedCount,
            uniquePurchases,
            questionsCount,
            sharedCount,
            reviewsCount,
            reviewsWithPhotoCount,
            customizedPurchasedItinerariesCount,
            creatorItineraries,
            ownItinerarySharesCount,
        ] = await Promise.all([
            prisma.savedItem.count({ where: { travelerId, itineraryId: { not: null } } }),
            prisma.itinerarySale.findMany({
                where: { travelerId },
                distinct: ['itineraryId'],
                select: { itineraryId: true },
            }),
            prisma.faqQuestion.count({ where: { travelerId, itineraryId: { not: null } } }),
            (prisma as any).itineraryShare.count({
                where: { travelerId, status: 'completed' },
            }),
            prisma.review.count({ where: { travelerId, itineraryId: { not: null } } }),
            prisma.review.count({
                where: { travelerId, itineraryId: { not: null }, images: { some: {} } },
            }),
            prisma.travelerItineraryCustomization.count({ where: { travelerId } }),
            creatorId
                ? prisma.itinerary.findMany({
                    where: { creatorId },
                    select: {
                        id: true,
                        status: true,
                        featured: true,
                        qualityScore: true,
                        sales: { select: { id: true } },
                    },
                })
                : Promise.resolve([]),
            creatorId
                ? (prisma as any).itineraryShare.count({
                    where: {
                        travelerId,
                        creatorId,
                        actorRole: 'creator',
                        status: 'completed',
                    },
                })
                : Promise.resolve(0),
        ]);

        const published = creatorItineraries.filter((it: any) =>
            publishedStatuses.includes(String(it.status || '').toUpperCase()),
        );
        const creatorSalesCount = creatorItineraries.reduce(
            (sum: number, it: any) => sum + (Array.isArray(it.sales) ? it.sales.length : 0),
            0,
        );

        res.json({
            profileCompleted: !!(traveler.name && traveler.email && traveler.avatar),
            savedCount,
            questionsCount,
            sharedCount,
            purchasesCount: uniquePurchases.length,
            customizedPurchasedItinerariesCount,
            reviewsCount,
            reviewsWithPhotoCount,
            publishedItinerariesCount: published.length,
            approvedItinerariesCount: published.length,
            ownItinerarySharesCount,
            creatorSalesCount,
            featuredItinerariesCount: published.filter((it: any) => !!it.featured).length,
            maxPublishedItineraryQualityScore: published.reduce(
                (max: number, it: any) => Math.max(max, Number(it.qualityScore) || 0),
                0,
            ),
            // cartCount é estado local do app mobile; o Perfil combina este
            // retorno com useCart() para manter o contador real do dispositivo.
        });
    } catch (error) {
        console.error('[traveler-auth.passport-stats] error', error);
        res.status(500).json({ error: 'Failed to fetch passport stats' });
    }
});

// ─── PATCH /api/auth/traveler/me ─────────────────────────────────
// Edita dados básicos do próprio usuário logado (nome, telefone, bio).
// E-mail e identidade ficam read-only nesta rota — alteração de e-mail
// exige fluxo de confirmação separado que ainda não existe.
const updateTravelerSchema = z.object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80).optional(),
    phone: z.string().trim().max(40).nullable().optional(),
    bio: z.string().trim().max(500).nullable().optional(),
});

router.patch('/me', async (req: Request, res: Response) => {
    try {
        const auth = await authenticateTravelerRequest(req);
        if (!auth) {
            return res.status(401).json({ error: 'Invalid or expired session' });
        }
        const travelerId = auth.travelerId;

        const data = updateTravelerSchema.parse(req.body || {});
        // Filtra apenas chaves enviadas — evita sobrescrever com undefined.
        const updateData: Record<string, unknown> = {};
        if (data.name !== undefined) updateData.name = data.name;
        if (data.bio !== undefined) updateData.bio = data.bio;
        // Phone vive em TravelerPersonalData (relação 1:1 opcional). Sem ela,
        // ignoramos por enquanto — uma migration futura pode mover phone pra
        // o Traveler direto. Para esta versão, aceitamos o campo mas só
        // persistimos se já existir o registro.
        const updated = await prisma.traveler.update({
            where: { id: travelerId },
            data: updateData,
            include: {
                creator: { select: { id: true, verificationLevel: true } },
                personalData: { select: { phone: true } },
            },
        });

        if (data.phone !== undefined) {
            const phoneValue = data.phone === null ? null : data.phone.trim() || null;
            if (updated.personalData) {
                await (prisma as any).travelerPersonalData.update({
                    where: { travelerId: updated.id },
                    data: { phone: phoneValue },
                });
            } else if (phoneValue) {
                await (prisma as any).travelerPersonalData.create({
                    data: { travelerId: updated.id, phone: phoneValue },
                });
            }
        }

        // Recarrega para devolver o phone atualizado de forma consistente.
        const fresh = await prisma.traveler.findUnique({
            where: { id: travelerId },
            include: {
                creator: { select: { id: true, verificationLevel: true } },
                personalData: { select: { phone: true } },
            },
        });
        if (!fresh) {
            return res.status(404).json({ error: 'Traveler not found' });
        }

        res.json({
            traveler: {
                id: fresh.id,
                name: fresh.name,
                email: fresh.email,
                avatar: fresh.avatar,
                coverUrl: (fresh as any).coverUrl ?? null,
                bio: fresh.bio,
                phone: fresh.personalData?.phone ?? null,
            },
            creator: fresh.creator
                ? { id: fresh.creator.id, verificationLevel: fresh.creator.verificationLevel }
                : null,
        });
    } catch (error: any) {
        if (error instanceof z.ZodError) {
            return res.status(422).json({
                error: 'Validation failed',
                details: z.flattenError(error).fieldErrors,
            });
        }
        console.error('[traveler-auth.patch.me] error', error);
        res.status(500).json({ error: 'Failed to update traveler' });
    }
});

// ─── PATCH /api/auth/traveler/me/avatar e /me/cover ──────────────
// Upload de foto de perfil (avatar) e foto de capa (cover) do viajante.
//
// Estratégia: reaproveita a mesma infra do /api/uploads (multer + Supabase
// Storage cloud OU disco local), aplica limites menores específicos por
// caso (avatar 5 MB, cover 8 MB), valida assinatura mágica do arquivo
// (file-signature) e grava `avatar` ou `coverUrl` direto no Traveler.
//
// O endpoint NUNCA aceita atualizar usuário diferente do dono do token —
// derivamos o travelerId do JWT, não do body.

/** Caminho no bucket/disco a partir da URL pública de avatar ou capa. */
function profileStoragePathFromUrl(url: string | null | undefined): string | null {
    if (!url || typeof url !== 'string') return null;
    try {
        const pathname = decodeURIComponent(new URL(url, 'http://local').pathname);
        const markers = ['/uploads/profile/', '/vamo-uploads/profile/', '/object/public/vamo-uploads/profile/'];
        for (const marker of markers) {
            const idx = pathname.indexOf(marker);
            if (idx < 0) continue;
            const name = path.basename(pathname);
            if (!name || name.startsWith('.') || name.includes('..')) return null;
            return `profile/${name}`;
        }
    } catch {
        return null;
    }
    return null;
}

async function removeTravelerProfileImages(
    avatar: string | null | undefined,
    coverUrl: string | null | undefined,
    travelerId: string,
): Promise<void> {
    for (const url of [avatar, coverUrl]) {
        const storagePath = profileStoragePathFromUrl(url);
        if (!storagePath) continue;
        try {
            await deleteUpload(storagePath);
        } catch (e: any) {
            console.error(`[delete-account] falha ao remover imagem de perfil (traveler ${travelerId}): ${e?.message || e}`);
        }
    }
}

const PROFILE_IMAGE_MIME = /^image\/(jpeg|png|webp|heic|heif|heic-sequence|heif-sequence)$/;
const PROFILE_IMAGE_EXT = /\.(jpe?g|png|webp|heic|heif)$/i;
const AVATAR_MAX_BYTES = 5 * 1024 * 1024;
const COVER_MAX_BYTES  = 8 * 1024 * 1024;

// Garante diretório local — mesma estratégia do /api/uploads. Quando o
// Supabase Storage está ligado (prod), o multer usa memoryStorage e este
// diretório fica ocioso.
const PROFILE_LOCAL_DIR = path.join(LOCAL_UPLOADS_ROOT, 'profile');
fs.mkdirSync(PROFILE_LOCAL_DIR, { recursive: true });

const useCloudStorageProfile = isCloudStorageEnabled();

function profileStorage(): multer.StorageEngine {
    if (useCloudStorageProfile) return multer.memoryStorage();
    return multer.diskStorage({
        destination: (_req, _file, cb) => cb(null, PROFILE_LOCAL_DIR),
        filename: (_req, file, cb) => {
            const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
            const safeExt = path.extname(file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '');
            cb(null, `${file.fieldname}-${unique}${safeExt}`);
        },
    });
}

/** Constrói um middleware multer com limite específico (avatar ou cover). */
function buildProfileImageUpload(maxBytes: number) {
    return multer({
        storage: profileStorage(),
        limits: { fileSize: maxBytes, files: 1, fields: 5, fieldSize: 1024, parts: 7 },
        fileFilter: (_req, file, cb) => {
            const mimeOk = PROFILE_IMAGE_MIME.test(file.mimetype);
            const extOk  = PROFILE_IMAGE_EXT.test(file.originalname || '');
            if (!mimeOk && !extOk) {
                cb(new Error('UNSUPPORTED_FILE_TYPE'));
                return;
            }
            cb(null, true);
        },
    });
}

function sendUploadError(res: Response, err: unknown, max: number): boolean {
    if (!err) return false;
    const error = err as Error & { code?: string };
    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
        const mb = Math.round(max / (1024 * 1024));
        res.status(413).json({ error: `Image is too large (max ${mb} MB).` });
        return true;
    }
    if (error.message === 'UNSUPPORTED_FILE_TYPE') {
        res.status(415).json({ error: 'Unsupported format. Use JPG, PNG, WEBP or HEIC.' });
        return true;
    }
    res.status(400).json({ error: error.message || 'We couldn\'t process the upload.' });
    return true;
}

async function readUploadedBuffer(file: Express.Multer.File): Promise<Buffer> {
    if (file.buffer) return file.buffer;
    if (file.path) return fs.promises.readFile(file.path);
    throw new Error('UPLOAD_CONTENT_UNAVAILABLE');
}

async function persistProfileImage(
    req: Request,
    file: Express.Multer.File,
    kind: 'avatar' | 'cover',
): Promise<string> {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const safeExt = path.extname(file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '') || '.jpg';
    const filename = `${kind}-${unique}${safeExt}`;

    if (!useCloudStorageProfile) {
        // Multer já gravou o arquivo no disco com nome temporário; renomeamos
        // para o esquema canônico para que a URL pública fique previsível.
        if (file.path) {
            const finalPath = path.join(PROFILE_LOCAL_DIR, filename);
            await fs.promises.rename(file.path, finalPath);
        } else {
            const buffer = await readUploadedBuffer(file);
            await fs.promises.writeFile(path.join(PROFILE_LOCAL_DIR, filename), buffer);
        }
        const host = `${req.protocol}://${req.get('host')}`;
        return `${host}/uploads/profile/${filename}`;
    }

    const buffer = await readUploadedBuffer(file);
    const contentType = contentTypeForFilename(file.originalname, file.mimetype);
    const { url } = await uploadBufferToCloud(buffer, `profile/${filename}`, contentType);
    return url;
}

async function authTravelerIdFromHeader(req: Request): Promise<string | null> {
    const auth = await authenticateTravelerRequest(req);
    return auth?.travelerId ?? null;
}

function buildProfileImageHandler(kind: 'avatar' | 'cover') {
    const maxBytes = kind === 'avatar' ? AVATAR_MAX_BYTES : COVER_MAX_BYTES;
    const upload = buildProfileImageUpload(maxBytes);
    const dbField = kind === 'avatar' ? 'avatar' : 'coverUrl';

    return async (req: Request, res: Response) => {
        const travelerId = await authTravelerIdFromHeader(req);
        if (!travelerId) {
            res.status(401).json({ error: 'Authentication required' });
            return;
        }

        upload.single('file')(req, res, async (err) => {
            if (sendUploadError(res, err, maxBytes)) return;
            const file = (req as any).file as Express.Multer.File | undefined;
            if (!file) {
                res.status(400).json({ error: 'Image missing (field "file")' });
                return;
            }

            try {
                const buffer = await readUploadedBuffer(file);
                if (!hasValidFileSignature(buffer, file.originalname)) {
                    if (file.path) await fs.promises.unlink(file.path).catch(() => {});
                    res.status(415).json({ error: 'The file contents don\'t match the stated format.' });
                    return;
                }

                const url = await persistProfileImage(req, file, kind);
                const updated = await prisma.traveler.update({
                    where: { id: travelerId },
                    data: { [dbField]: url } as any,
                    select: { id: true, name: true, email: true, avatar: true, coverUrl: true } as any,
                });
                res.json({ traveler: updated, url });
            } catch (uploadErr) {
                console.error(`[traveler-auth.${kind}] error`, uploadErr);
                res.status(500).json({ error: 'We couldn\'t update the image. Please try again.' });
            }
        });
    };
}

router.patch('/me/avatar', uploadGuard({ maxRequestBytes: AVATAR_MAX_BYTES + 64 * 1024 }), buildProfileImageHandler('avatar'));
router.patch('/me/cover',  uploadGuard({ maxRequestBytes: COVER_MAX_BYTES + 64 * 1024 }), buildProfileImageHandler('cover'));

export default router;
