/**
 * Trava de aprovação: módulo ativo vazio → 422, sem publicar.
 *   cd apps/backend && npx tsx --import ./src/test/setup.ts --test src/routes/admin.approve.test.ts
 */
import '../test/setup';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { generateAdminToken } from '../lib/auth';
import { createFakePrisma, memoryTable, startApp, call } from '../test/helpers';

const db = createFakePrisma();
(globalThis as any).prisma = db;

const admins = memoryTable<any>([]);
let itinerary: any;
let updateCount = 0;

let base = '';
let close: () => Promise<void>;

before(async () => {
    admins.rows.push({ id: 'adm_1', email: 'admin@test.local', name: 'Admin', role: 'SUPER_ADMIN', active: true, sessionVersion: 0 });
    Object.assign(db.admin, { findUnique: admins.findUnique });

    itinerary = {
        id: 'it_blank',
        status: 'PENDING_REVIEW',
        duration: 15,
        activeModules: ['itinerario'],
        flightInfo: null,
        attractions: [],
        restaurants: [],
        extraSpendingItems: [],
        generalTips: [],
        days: Array.from({ length: 15 }, (_, i) => ({ dayNumber: i + 1, description: '', activities: [] })),
        accommodations: [],
        transports: [],
        checklists: [],
        title: 'Blank trip',
        approvedAt: null,
        creator: { traveler: { email: 'c@test.local', name: 'Casey' } },
    };

    db.itinerary.findUnique = async ({ where }: any) => (where.id === itinerary.id ? itinerary : null);
    db.itinerary.updateMany = async () => {
        updateCount += 1;
        return { count: 1 };
    };
    db.itinerary.findUniqueOrThrow = async () => itinerary;

    const app = (await import('../app')).default;
    ({ base, close } = await startApp(app));
});

after(async () => { await close(); });

function adminToken() {
    return generateAdminToken({ adminId: 'adm_1', role: 'SUPER_ADMIN', sv: 0 });
}

test('recusa aprovação com 15 dias em branco', async () => {
    updateCount = 0;
    const r = await call(base, 'POST', '/api/admin/itineraries/it_blank/approve', { token: adminToken() });
    assert.equal(r.status, 422, r.text);
    assert.match(r.json.error, /active module is empty/);
    assert.equal(r.json.emptyModules[0].module, 'itinerario');
    assert.equal(updateCount, 0);
});

test('aprova quando o módulo ativo está preenchido', async () => {
    itinerary.days = Array.from({ length: 15 }, (_, i) => ({
        dayNumber: i + 1,
        description: `Day ${i + 1}`,
        activities: [{ title: 'Walk', description: '', location: '', mapLink: '' }],
    }));
    itinerary.status = 'PENDING_REVIEW';
    updateCount = 0;
    db.itinerary.updateMany = async () => {
        updateCount += 1;
        itinerary.status = 'ACTIVE';
        itinerary.approvedAt = new Date();
        return { count: 1 };
    };
    const r = await call(base, 'POST', '/api/admin/itineraries/it_blank/approve', { token: adminToken() });
    assert.equal(r.status, 200, r.text);
    assert.equal(updateCount, 1);
});

test('conteúdo alterado depois da conferência: 409, sem publicar', async () => {
    itinerary.status = 'PENDING_REVIEW';
    itinerary.updatedAt = new Date('2026-12-29T10:00:00Z');
    let where: any;
    // O criador salvou entre a leitura e a gravação: nenhuma linha casa com o updatedAt lido.
    db.itinerary.updateMany = async (q: any) => { where = q.where; return { count: 0 }; };
    const r = await call(base, 'POST', '/api/admin/itineraries/it_blank/approve', { token: adminToken() });
    assert.equal(r.status, 409, r.text);
    assert.deepEqual(where.updatedAt, new Date('2026-12-29T10:00:00Z'));
});
