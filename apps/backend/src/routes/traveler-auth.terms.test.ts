/**
 * Re-aceite de LEGAL_VERSION: /me expõe termsVersion e accept-terms grava a atual.
 *   cd apps/backend && npx tsx --import ./src/test/setup.ts --test src/routes/traveler-auth.terms.test.ts
 */
import '../test/setup';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import { LEGAL_VERSION } from '@vamo/shared/legal';
import { createFakePrisma, memoryTable, startApp, call } from '../test/helpers';

const db = createFakePrisma();
(globalThis as any).prisma = db;

const PASSWORD = 'correct-horse-battery';
const travelers = memoryTable<any>([]);
const sessions = memoryTable<any>([]);

let base = '';
let close: () => Promise<void>;

before(async () => {
    const hash = await bcrypt.hash(PASSWORD, 4);
    travelers.rows.push({
        id: 'trav_A', email: 'a@test.local', name: 'Alice', passwordHash: hash,
        avatar: null, coverUrl: null, bio: null, passwordChangedAt: null,
        termsVersion: '2026-01-01', termsAcceptedAt: new Date('2026-01-01T00:00:00Z'),
        creator: null, personalData: null,
    });
    Object.assign(db.traveler, { findFirst: travelers.findFirst, findUnique: travelers.findUnique, update: travelers.update });
    Object.assign(db.travelerSession, sessions);

    const app = (await import('../app')).default;
    ({ base, close } = await startApp(app));
});

after(async () => { await close(); });

async function login() {
    const r = await call(base, 'POST', '/api/auth/traveler/login', { body: { email: 'a@test.local', password: PASSWORD } });
    assert.equal(r.status, 200, r.text);
    return r.json as { accessToken: string; traveler: { termsVersion: string | null } };
}

test('login e /me devolvem termsVersion gravada', async () => {
    const session = await login();
    assert.equal(session.traveler.termsVersion, '2026-01-01');
    const me = await call(base, 'GET', '/api/auth/traveler/me', { token: session.accessToken });
    assert.equal(me.status, 200, me.text);
    assert.equal(me.json.traveler.termsVersion, '2026-01-01');
});

test('accept-terms exige aceite explícito e grava LEGAL_VERSION', async () => {
    const { accessToken } = await login();
    const denied = await call(base, 'POST', '/api/auth/traveler/accept-terms', { token: accessToken, body: {} });
    assert.equal(denied.status, 422);

    const ok = await call(base, 'POST', '/api/auth/traveler/accept-terms', { token: accessToken, body: { acceptTerms: true } });
    assert.equal(ok.status, 200, ok.text);
    assert.equal(ok.json.termsVersion, LEGAL_VERSION);
    assert.equal(travelers.rows[0].termsVersion, LEGAL_VERSION);
});
