/**
 * Resposta pública do criador: só o dono do roteiro, uma vez, com e-mail.
 *   cd apps/backend && npx tsx --import ./src/test/setup.ts --test src/routes/reviews.response.test.ts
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
const reviews = memoryTable<any>([]);
const responses = memoryTable<any>([]);
const notifications: any[] = [];

let base = '';
let close: () => Promise<void>;

before(async () => {
    const hash = await bcrypt.hash(PASSWORD, 4);
    travelers.rows.push(
        { id: 'trav_creator', email: 'creator@test.local', name: 'Casey Creator', passwordHash: hash, avatar: null, coverUrl: null, bio: null, passwordChangedAt: null, termsVersion: '2026-12-26', creator: { id: 'cr_1' }, personalData: null },
        { id: 'trav_other', email: 'other@test.local', name: 'Other', passwordHash: hash, avatar: null, coverUrl: null, bio: null, passwordChangedAt: null, termsVersion: '2026-12-26', creator: { id: 'cr_2' }, personalData: null },
        { id: 'trav_buyer', email: 'buyer@test.local', name: 'Buyer', passwordHash: hash, avatar: null, coverUrl: null, bio: null, passwordChangedAt: null, termsVersion: '2026-12-26', creator: null, personalData: null },
    );
    reviews.rows.push({
        id: 'rev_1',
        hidden: false,
        travelerId: 'trav_buyer',
        itineraryId: 'it_1',
        itinerary: {
            id: 'it_1',
            title: 'Lisbon in 5 days',
            creator: { id: 'cr_1', travelerId: 'trav_creator', traveler: { name: 'Casey Creator' } },
        },
        traveler: { email: 'buyer@test.local', name: 'Buyer' },
        responses: [],
    });

    Object.assign(db.traveler, { findFirst: travelers.findFirst, findUnique: travelers.findUnique, update: travelers.update });
    Object.assign(db.travelerSession, sessions);
    db.review.findUnique = async ({ where }: any) => {
        const row = reviews.rows.find((r: any) => r.id === where.id);
        if (!row) return null;
        return { ...row, responses: responses.rows.filter((x: any) => x.reviewId === row.id) };
    };
    db.reviewResponse.create = async ({ data }: any) => {
        if (responses.rows.some((r: any) => r.reviewId === data.reviewId)) {
            const err: any = new Error('unique');
            err.code = 'P2002';
            throw err;
        }
        const row = { id: `resp_${responses.rows.length + 1}`, createdAt: new Date(), ...data };
        responses.rows.push(row);
        return row;
    };
    db.notification.create = async ({ data }: any) => {
        notifications.push(data);
        return { id: `n_${notifications.length}`, ...data };
    };

    const app = (await import('../app')).default;
    ({ base, close } = await startApp(app));
});

after(async () => { await close(); });

async function login(email: string) {
    const r = await call(base, 'POST', '/api/auth/traveler/login', { body: { email, password: PASSWORD } });
    assert.equal(r.status, 200, r.text);
    return r.json.accessToken as string;
}

test('outro criador não responde avaliação alheia', async () => {
    const token = await login('other@test.local');
    const r = await call(base, 'POST', '/api/reviews/rev_1/response', { token, body: { text: 'Thanks!' } });
    assert.equal(r.status, 403);
    assert.equal(responses.rows.length, 0);
});

test('dono responde, notifica o viajante e a segunda tentativa é 409', async () => {
    const token = await login('creator@test.local');
    const first = await call(base, 'POST', '/api/reviews/rev_1/response', { token, body: { text: 'Glad you enjoyed Lisbon!' } });
    assert.equal(first.status, 201, first.text);
    assert.equal(first.json.response.text, 'Glad you enjoyed Lisbon!');
    assert.equal(notifications.length, 1);
    assert.equal(notifications[0].travelerId, 'trav_buyer');

    const second = await call(base, 'POST', '/api/reviews/rev_1/response', { token, body: { text: 'Again' } });
    assert.equal(second.status, 409);
    assert.equal(responses.rows.length, 1);
    assert.equal(notifications.length, 1);
});

test('texto vazio é 422', async () => {
    const token = await login('creator@test.local');
    const r = await call(base, 'POST', '/api/reviews/rev_1/response', { token, body: { text: '   ' } });
    assert.equal(r.status, 422);
});
