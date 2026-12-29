/**
 * Lista (e, com --apply, apaga) comprovantes em `private_documents` que
 * nenhum roteiro referencia mais.
 *
 *   npx tsx scripts/cleanup-orphan-private-docs.ts
 *   npx tsx scripts/cleanup-orphan-private-docs.ts --older-than-hours 24
 *   npx tsx scripts/cleanup-orphan-private-docs.ts --apply --older-than-hours 24
 *
 * Dry-run é o padrão. `--apply` exige flag explícita. Nunca rode `--apply`
 * contra produção: o script só aceita banco em localhost ou 127.0.0.1.
 *
 * Referências consideradas (mesmo mapeamento de `lib/privateDocs.ts`):
 * `travelProofUrl`, `receiptUrl` e `cost.proofFiles[].url` em qualquer
 * profundidade do roteiro, dos módulos JSON, de accommodations/transports
 * e dos snapshots de venda / personalizações do comprador.
 */
import 'dotenv/config';
import prisma from '../src/lib/prisma';
import { isLocalDatabaseUrl } from '../src/lib/config';
import { docIdFromRef, mapDocRefs } from '../src/lib/privateDocs';

export type PrivateDocRow = {
    id: string;
    createdAt: Date | string;
    ownerTravelerId?: string;
    sizeBytes?: number;
    originalFileName?: string;
};

export function parseCleanupArgs(argv: string[]) {
    const apply = argv.includes('--apply');
    const idx = argv.indexOf('--older-than-hours');
    const raw = idx >= 0 ? Number(argv[idx + 1]) : 24;
    const olderThanHours = Number.isFinite(raw) && raw >= 0 ? raw : 24;
    return { apply, dryRun: !apply, olderThanHours };
}

/** Tudo que não é comprovadamente local conta como produção (inclusive URL ausente). */
export function isProductionDatabaseUrl(url: string | undefined): boolean {
    return !url || !isLocalDatabaseUrl(url);
}

/** Ids `private-doc://` / link assinado encontrados nas fontes dadas. */
export function collectReferencedDocIds(sources: unknown[]): Set<string> {
    const ids = new Set<string>();
    for (const source of sources) {
        mapDocRefs(source, (url) => {
            const id = docIdFromRef(url);
            if (id) ids.add(id);
            return url;
        });
    }
    return ids;
}

export function findOrphanPrivateDocs(
    docs: PrivateDocRow[],
    referenced: Set<string>,
    olderThan: Date,
): PrivateDocRow[] {
    return docs.filter((doc) => {
        if (referenced.has(doc.id)) return false;
        const created = doc.createdAt instanceof Date ? doc.createdAt : new Date(doc.createdAt);
        return created.getTime() <= olderThan.getTime();
    });
}

async function loadReferenceSources(): Promise<unknown[]> {
    const [itineraries, accommodations, transports, sales, customizations] = await Promise.all([
        prisma.itinerary.findMany({
            select: {
                travelProofUrl: true,
                estimatedSpending: true,
                spendingProfile: true,
                flightInfo: true,
                attractions: true,
                restaurants: true,
                extraSpendingItems: true,
                receiveList: true,
            },
        }),
        prisma.itineraryAccommodation.findMany({ select: { cost: true, spending: true } }),
        prisma.itineraryTransport.findMany({ select: { cost: true, spending: true } }),
        prisma.itinerarySale.findMany({ select: { purchaseData: true } }),
        prisma.travelerItineraryCustomization.findMany({
            select: { addedItems: true, editedOriginalItems: true },
        }),
    ]);
    return [...itineraries, ...accommodations, ...transports, ...sales, ...customizations];
}

async function main() {
    const { apply, olderThanHours } = parseCleanupArgs(process.argv);
    if (apply && isProductionDatabaseUrl(process.env.DATABASE_URL)) {
        throw new Error('Recusado: --apply só roda em banco local. Use dry-run.');
    }
    const cutoff = new Date(Date.now() - olderThanHours * 60 * 60 * 1000);
    const referenced = collectReferencedDocIds(await loadReferenceSources());
    const docs = await prisma.privateDocument.findMany({
        select: { id: true, createdAt: true, ownerTravelerId: true, sizeBytes: true, originalFileName: true },
        orderBy: { createdAt: 'asc' },
    });
    const orphans = findOrphanPrivateDocs(docs, referenced, cutoff);
    console.log(`${apply ? 'APLICANDO' : 'DRY-RUN'} — ${orphans.length} órfão(s) com mais de ${olderThanHours}h (${docs.length} documento(s), ${referenced.size} referência(s))\n`);
    for (const doc of orphans) {
        const created = doc.createdAt instanceof Date ? doc.createdAt.toISOString() : String(doc.createdAt);
        console.log(`  ${doc.id}  ${created}  ${doc.sizeBytes ?? '?'} B  ${doc.originalFileName ?? ''}`);
    }
    if (apply && orphans.length) {
        // Revarre as referências imediatamente antes de apagar: um save
        // concorrente pode ter ligado um comprovante que estava órfão.
        const referencedNow = collectReferencedDocIds(await loadReferenceSources());
        const stillOrphans = orphans.filter((d) => !referencedNow.has(d.id));
        const skipped = orphans.length - stillOrphans.length;
        if (skipped) console.log(`\nMantidos após nova varredura: ${skipped}`);
        if (stillOrphans.length) {
            const result = await prisma.privateDocument.deleteMany({
                where: { id: { in: stillOrphans.map((d) => d.id) } },
            });
            console.log(`\nApagados: ${result.count}`);
        } else {
            console.log('\nNada apagado: todos os candidatos passaram a ter referência.');
        }
    } else if (!apply && orphans.length) {
        console.log('\nNada foi gravado. Para apagar: --apply (nunca contra produção).');
    }
    await prisma.$disconnect();
}

const invokedDirectly = Boolean(process.argv[1]?.includes('cleanup-orphan-private-docs'));
if (invokedDirectly) {
    main().catch(async (e) => {
        console.error(e);
        await prisma.$disconnect();
        process.exit(1);
    });
}
