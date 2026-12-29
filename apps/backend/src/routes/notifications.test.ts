/**
 * Central de notificações: lista só a conta da sessão, marca lida e read-all.
 *   cd apps/backend && npx tsx --import ./src/test/setup.ts --test src/routes/notifications.test.ts
 */
import '../test/setup';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { createFakePrisma, memoryTable, startApp, call } from '../test/helpers';

const db = createFakePrisma();
(globalThis as any).prisma = db;

const PASSWORD = 'correct-horse-battery';
const travelers = memoryTable<any>([]);
const sessions = memoryTable<any>([]);
const notifications = memoryTable<any>([]);

let base = '';
let close: () => Promise<void>;

before(async () => {
    const hash = await bcrypt.hash(PASSWORD, 4);
    travelers.rows.push(
        { id: 'trav_A', email: 'a@test.local', name: 'Alice', passwordHash: hash, avatar: null, coverUrl: null, bio: null, passwordChangedAt: null, termsVersion: '2026-12-26', creator: null, personalData: null },
        { id: 'trav_B', email: 'b@test.local', name: 'Bob', passwordHash: hash, avatar: null, coverUrl: null, bio: null, passwordChangedAt: null, termsVersion: '2026-12-26', creator: null, personalData: null },
    );
    notifications.rows.push(
        { id: 'n1', travelerId: 'trav_A', type: 'SYSTEM', title: 'Hello A', body: 'For Alice', read: false, data: null, createdAt: new Date('2026-12-20T12:00:00Z') },
        { id: 'n2', travelerId: 'trav_A', type: 'SYSTEM', title: 'Read A', body: 'Already read', read: true, data: null, createdAt: new Date('2026-12-19T12:00:00Z') },
        { id: 'nB', travelerId: 'trav_B', type: 'SYSTEM', title: 'Hello B', body: 'For Bob', read: false, data: null, createdAt: new Date('2026-12-21T12:00:00Z') },
    );

    Object.assign(db.traveler, { findFirst: travelers.findFirst, findUnique: travelers.findUnique, update: travelers.update });
    Object.assign(db.travelerSession, sessions);
    db.notification.findMany = async ({ where, orderBy, skip = 0, take }: any = {}) => {
        let rows = notifications.rows.filter((r: any) => !where?.travelerId || r.travelerId === where.travelerId);
        if (where?.read === false) rows = rows.filter((r: any) => r.read === false);
        if (orderBy?.createdAt === 'desc') rows = rows.slice().sort((a: any, b: any) => +new Date(b.createdAt) - +new Date(a.createdAt));
        return rows.slice(skip, take != null ? skip + take : undefined);
    };
    db.notification.count = async ({ where }: any = {}) => {
        return notifications.rows.filter((r: any) => {
            if (where?.travelerId && r.travelerId !== where.travelerId) return false;
            if (where?.read === false && r.read !== false) return false;
            return true;
        }).length;
    };
    db.notification.findFirst = notifications.findFirst;
    db.notification.update = notifications.update;
    db.notification.updateMany = notifications.updateMany;

    const app = (await import('../app')).default;
    ({ base, close } = await startApp(app));
});

after(async () => { await close(); });

async function login(email: string) {
    const r = await call(base, 'POST', '/api/auth/traveler/login', { body: { email, password: PASSWORD } });
    assert.equal(r.status, 200, r.text);
    return r.json.accessToken as string;
}

test('GET /api/notifications exige sessão', async () => {
    const r = await call(base, 'GET', '/api/notifications');
    assert.equal(r.status, 401);
});

test('lista só as notificações da conta e conta as não lidas', async () => {
    const token = await login('a@test.local');
    const r = await call(base, 'GET', '/api/notifications?page=1&limit=20', { token });
    assert.equal(r.status, 200, r.text);
    assert.equal(r.json.notifications.length, 2);
    assert.ok(r.json.notifications.every((n: any) => n.id !== 'nB'));
    assert.equal(r.json.unreadCount, 1);
    assert.equal(r.json.total, 2);
});

test('não marca como lida a notificação de outra conta', async () => {
    const token = await login('a@test.local');
    const r = await call(base, 'PATCH', '/api/notifications/nB/read', { token });
    assert.equal(r.status, 404);
    assert.equal(notifications.rows.find((n: any) => n.id === 'nB').read, false);
});

test('marca uma e depois todas as da própria conta', async () => {
    const token = await login('a@test.local');
    const one = await call(base, 'PATCH', '/api/notifications/n1/read', { token });
    assert.equal(one.status, 200, one.text);
    assert.equal(one.json.notification.read, true);
    const all = await call(base, 'PATCH', '/api/notifications/read-all', { token });
    assert.equal(all.status, 200, all.text);
    assert.equal(all.json.unreadCount, 0);
    assert.equal(notifications.rows.find((n: any) => n.id === 'nB').read, false);
});
