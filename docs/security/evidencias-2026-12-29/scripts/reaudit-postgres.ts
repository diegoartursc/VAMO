/**
 * Reauditoria 09: invariantes SEGURAS contra um PostgreSQL real e descartável.
 * Exit 0 = todas valem. Só roda em 127.0.0.1/vamo_reaudit (ver run-postgres.py).
 * Stripe simulada, contas sintéticas, rede externa bloqueada pelo setup dos testes.
 */
import assert from 'node:assert/strict';

async function main() {
  const root = process.cwd();
  const localUrl = process.env.VAMO_REAUDIT_DB_URL!;
  const parsed = new URL(localUrl);
  assert.equal(parsed.hostname, '127.0.0.1');
  assert.equal(parsed.pathname, '/vamo_reaudit');
  await import(root + '/apps/backend/src/test/setup.ts');
  process.env.DATABASE_URL = localUrl;
  const { createRequire } = await import('node:module');
  const require = createRequire(root + '/apps/backend/package.json');
  const { PrismaClient } = require('@prisma/client');
  const bcrypt = require('bcryptjs');
  const crypto = await import('node:crypto');
  const db = new PrismaClient({ datasourceUrl: localUrl });
  (globalThis as any).prisma = db;
  const { startApp, call } = await import(root + '/apps/backend/src/test/helpers.ts');
  const { generateAdminToken } = await import(root + '/apps/backend/src/lib/auth.ts');
  const { LEGAL_VERSION } = await import(root + '/packages/shared/legal/index.ts');
  const events = await import(root + '/apps/backend/src/lib/paymentEvents.ts');
  const payments = await import(root + '/apps/backend/src/routes/payments.ts');
  const { hasActiveAccess } = await import(root + '/apps/backend/src/lib/money.ts');
  events.refundNotifier.send = async () => true;
  events.needsAttentionNotifier.send = async () => true;
  const appMod = await import(root + '/apps/backend/src/app.ts');
  const { base, close } = await startApp(appMod.default?.default ?? appMod.default);
  const ok = (check: string, extra: object = {}) => console.log(JSON.stringify({ check, ok: true, ...extra }));

  const PASSWORD = 'synthetic-password-1';
  const passwordHash = await bcrypt.hash(PASSWORD, 4);
  const person = (n: string, termsVersion: string | null = LEGAL_VERSION) =>
    db.traveler.create({ data: { email: `${n}@reaudit.invalid`, name: `Synthetic ${n}`, passwordHash, termsVersion } });
  const login = async (n: string, password = PASSWORD) => call(base, 'POST', '/api/auth/traveler/login', { body: { email: `${n}@reaudit.invalid`, password } });

  try {
    const [ct, buyer, other, stale] = [await person('creator'), await person('buyer'), await person('other'), await person('stale', '2020-01-01')];
    const creator = await db.creator.create({ data: { travelerId: ct.id, bio: 'S', destinations: [], languages: [], stripeAccountId: 'acct_synthetic' } });
    const itineraryData = { creatorId: creator.id, title: 'Synthetic', destination: 'Test', country: 'Test', description: 'Test', price: 100, currency: 'USD', duration: 1, highlights: [], inclusions: [], travelStyles: [], categories: [], activeModules: [], extraCities: [], extraCountries: [], generalTips: [], mediaUrls: [], highlightPhotos: [] };
    const itinerary = await db.itinerary.create({ data: { ...itineraryData, status: 'ACTIVE' } });
    const tokens: Record<string, string> = {};
    for (const n of ['creator', 'buyer', 'other', 'stale']) {
      const r = await login(n);
      assert.equal(r.status, 200, r.text);
      tokens[n] = r.json.accessToken;
    }

    // ── Dinheiro (R-01/R-02/R-03/R-09) ──
    const pi = 'pi_local_synthetic';
    const sale = { itineraryId: itinerary.id, travelerId: buyer.id, price: 100, commission: 20, paidAmountCents: 10000, paidCurrency: 'usd', commissionCents: 2000, creatorEarningCents: 8000, paymentIntentId: pi, purchaseData: { payment: { provider: 'stripe', paymentIntentId: pi } } };
    const stripe = (amountRefunded = 0, refundStatus = 'succeeded') => {
      const calls: any = { reversals: [], refunds: [] };
      const charge = { id: 'ch_s', amount: 10000, amount_refunded: amountRefunded, currency: 'usd' };
      return {
        calls,
        charges: { retrieve: async () => charge },
        paymentIntents: { retrieve: async () => ({ amount: 10000, amount_received: 10000, currency: 'usd', latest_charge: charge }) },
        refunds: {
          retrieve: async (id: string) => ({ id, status: refundStatus }),
          list: async () => ({ data: [], has_more: false }),
          create: async (p: any) => { calls.refunds.push(p); return { id: 're_s', amount: p.amount, status: 'succeeded' }; },
        },
        transfers: { createReversal: async (id: string, p: any) => { calls.reversals.push(p); return { id: 'trr_s' }; } },
      } as any;
    };
    const refunded = (id: string, amount: number) => ({ id, type: 'charge.refunded', data: { object: { id: 'ch_s', payment_intent: pi, amount: 10000, amount_refunded: amount } } }) as any;
    const reset = async () => { await db.stripeEvent.deleteMany(); await db.itinerarySale.deleteMany(); };

    for (let i = 0; i < 20; i++) {
      await reset();
      const s = await db.itinerarySale.create({ data: sale });
      await Promise.all([events.handleStripeEvent(stripe(), refunded(`f${i}`, 10000)), events.handleStripeEvent(stripe(), refunded(`p${i}`, 1000))]);
      const row = await db.itinerarySale.findUnique({ where: { id: s.id } });
      assert.equal(row.refundedCents, 10000);
      assert.equal(hasActiveAccess(row), false);
    }
    ok('R-01 estorno total nunca regride (concorrente)', { rounds: 20 });

    for (let i = 0; i < 20; i++) {
      await reset();
      await db.itinerarySale.create({ data: { ...sale, payoutTransferId: 'tr_s', payoutAmount: 80, payoutStatus: 'transferred' } });
      const st = stripe();
      await Promise.all([events.handleStripeEvent(st, refunded(`a${i}`, 1000)), events.handleStripeEvent(st, refunded(`b${i}`, 2000))]);
      assert.equal(st.calls.reversals.reduce((n: number, x: any) => n + x.amount, 0), 1600);
    }
    ok('R-02 reversao do repasse na medida exata (concorrente)', { rounds: 20, cents: 1600 });

    {
      await reset();
      const s = await db.itinerarySale.create({ data: { ...sale, paymentStatus: 'refunded', refundedCents: 10000 } });
      await events.handleStripeEvent(stripe(0, 'failed'), { id: 'rf', type: 'refund.failed', data: { object: { id: 're_s', payment_intent: pi, charge: 'ch_s', status: 'failed' } } } as any);
      const row = await db.itinerarySale.findUnique({ where: { id: s.id } });
      assert.equal(row.refundedCents, 0);
      assert.equal(row.payoutStatus, 'needs_attention');
      assert.equal(hasActiveAccess(row), true);
      ok('R-09 refund.failed devolve o acesso e segura o repasse');
    }

    for (let i = 0; i < 10; i++) {
      await reset();
      const st = stripe();
      payments.setStripeClientForTests(st);
      const res = await Promise.allSettled(['x', 'y'].map((k) => payments.fulfillItineraryPurchaseForTests({ itineraryId: itinerary.id, travelerId: buyer.id, payment: { provider: 'stripe', paymentIntentId: `pi_${k}${i}`, amountTotal: 100, currency: 'usd' } })));
      assert.equal(res.filter((x: any) => x.status === 'fulfilled' && !x.value.alreadyPurchased).length, 1);
      assert.equal(await db.itinerarySale.count(), 1);
      assert.equal(st.calls.refunds.length, 1);
    }
    payments.setStripeClientForTests(null);
    ok('R-03 pagamento em dobro: 1 venda e 1 estorno', { rounds: 10 });

    // ── Login x redefinição de senha (R-06) ──
    let raced = 0;
    for (let i = 0; i < 8; i++) {
      const t = await person(`race${i}`);
      const raw = `synthetic-reset-token-${i}-0123456789abcdef`;
      await db.passwordResetToken.create({ data: { travelerId: t.id, tokenHash: crypto.createHash('sha256').update(raw).digest('hex'), expiresAt: new Date(Date.now() + 3_600_000) } });
      const [l, r] = await Promise.all([login(`race${i}`), call(base, 'POST', '/api/auth/traveler/reset-password', { body: { token: raw, password: 'synthetic-password-2' } })]);
      if (r.status === 429 || l.status === 429) break;
      assert.equal(r.status, 200, r.text);
      if (l.status === 200) assert.equal((await call(base, 'GET', '/api/auth/traveler/me', { token: l.json.accessToken })).status, 401);
      assert.equal(await db.travelerSession.count({ where: { travelerId: t.id, revokedAt: null } }), 0);
      raced++;
    }
    assert.ok(raced >= 3, `rodadas: ${raced}`);
    ok('R-06 login com a senha antiga nao sobrevive ao reset', { rounds: raced });

    // ── Unicidade sob concorrência: um grava, o outro recebe 409 ──
    await reset();
    await db.itinerarySale.create({ data: sale });
    const twice = async (path: string, token: string, body: any) => (await Promise.all([1, 2, 3].map(() => call(base, 'POST', path, { token, body })))).map((r: any) => r.status).sort();
    assert.deepEqual(await twice('/api/reviews', tokens.buyer, { itineraryId: itinerary.id, rating: 5, comment: 'ok' }), [201, 409, 409]);
    const review = await db.review.findFirst({ where: { travelerId: buyer.id } });
    assert.equal((await call(base, 'POST', `/api/reviews/${review.id}/response`, { token: tokens.other, body: { text: 'x' } })).status, 403);
    assert.equal((await call(base, 'POST', `/api/reviews/${review.id}/response`, { body: { text: 'x' } })).status, 401);
    assert.deepEqual(await twice(`/api/reviews/${review.id}/response`, tokens.creator, { text: 'Thanks' }), [201, 409, 409]);
    const q = await db.faqQuestion.create({ data: { travelerId: buyer.id, itineraryId: itinerary.id, question: 'Synthetic?' } });
    assert.deepEqual(await twice(`/api/questions/${q.id}/answer`, tokens.creator, { answerText: 'Yes' }), [201, 409, 409]);
    ok('avaliacao, resposta e pergunta: 1 gravacao, repetidas 409, resposta so do dono');

    // ── Notificações: isolamento entre contas ──
    await db.notification.deleteMany();
    const n = await db.notification.create({ data: { travelerId: buyer.id, type: 'SYSTEM', title: 't', body: 'b' } });
    assert.equal((await call(base, 'GET', '/api/notifications')).status, 401);
    const foreign = await call(base, 'GET', `/api/notifications?travelerId=${buyer.id}`, { token: tokens.other });
    assert.equal(foreign.json.total, 0);
    assert.equal((await call(base, 'PATCH', `/api/notifications/${n.id}/read`, { token: tokens.other })).status, 404);
    await call(base, 'PATCH', '/api/notifications/read-all', { token: tokens.other });
    assert.equal((await db.notification.findUnique({ where: { id: n.id } })).read, false);
    assert.equal((await call(base, 'GET', '/api/notifications?page=-1&limit=99999', { token: tokens.buyer })).json.limit, 50);
    ok('notificacoes: sem acesso cruzado e com limite de pagina');

    // ── Termos: a compra exige o aceite atual ──
    const blocked = await call(base, 'POST', '/api/payments/checkout-session', { token: tokens.stale, body: { itineraryId: itinerary.id } });
    assert.equal(blocked.status, 403);
    assert.equal(blocked.json.code, 'TERMS_ACCEPTANCE_REQUIRED');
    assert.equal((await call(base, 'POST', '/api/auth/traveler/accept-terms', { token: tokens.stale, body: { acceptTerms: false } })).status, 422);
    const accepted = await call(base, 'POST', '/api/auth/traveler/accept-terms', { token: tokens.stale, body: { acceptTerms: true, termsVersion: '2999-01-01' } });
    assert.equal(accepted.json.termsVersion, LEGAL_VERSION);
    const after = await call(base, 'POST', '/api/payments/checkout-session', { token: tokens.stale, body: { itineraryId: itinerary.id } });
    assert.equal(after.status, 503); // passou da trava; sem Stripe configurada no teste
    ok('termos: compra barrada sem aceite atual; versao vem do servidor');

    // ── Aprovação ──
    const admin = await db.admin.create({ data: { email: 'admin@reaudit.invalid', name: 'S', passwordHash, role: 'SUPER_ADMIN' } });
    const adminToken = generateAdminToken({ adminId: admin.id, role: 'SUPER_ADMIN', sv: 0 });
    const blank = await db.itinerary.create({ data: { ...itineraryData, status: 'PENDING_REVIEW', duration: 15, activeModules: ['itinerario'] } });
    const approve = (token: string) => call(base, 'POST', `/api/admin/itineraries/${blank.id}/approve`, { token });
    assert.equal((await approve(tokens.creator)).status, 401);
    assert.equal((await approve(adminToken)).status, 422);
    await db.itinerary.update({ where: { id: blank.id }, data: { activeModules: ['dicas'], generalTips: ['a', 'b'] } });
    const originalUpdateMany = db.itinerary.updateMany.bind(db.itinerary);
    db.itinerary.updateMany = async (args: any) => { // o criador esvazia o roteiro entre a conferência e a gravação
      await db.itinerary.update({ where: { id: blank.id }, data: { generalTips: [] } });
      return originalUpdateMany(args);
    };
    assert.equal((await approve(adminToken)).status, 409);
    db.itinerary.updateMany = originalUpdateMany;
    assert.equal((await db.itinerary.findUnique({ where: { id: blank.id } })).status, 'PENDING_REVIEW');
    await db.itinerary.update({ where: { id: blank.id }, data: { generalTips: ['a', 'b'] } });
    assert.equal((await approve(adminToken)).status, 200);
    ok('aprovacao: so admin, modulo vazio 422, edicao no meio 409, valido 200');

    // ── RLS: papéis do Supabase não leem nem alteram as tabelas novas ──
    await db.currencyRates.create({ data: { id: 'current', base: 'USD', rates: { EUR: 1.1 }, source: 's', fetchedAt: new Date() } });
    for (const table of ['currency_rates', 'traveler_sessions', 'private_documents', 'stripe_events', 'password_reset_tokens', 'review_reports']) {
      const rows = await db.$transaction(async (tx: any) => {
        await tx.$executeRawUnsafe('SET LOCAL ROLE anon');
        const seen = await tx.$queryRawUnsafe(`SELECT count(*)::int AS n FROM "${table}"`);
        const deleted = await tx.$executeRawUnsafe(`DELETE FROM "${table}"`);
        return { seen: seen[0].n, deleted };
      });
      assert.deepEqual(rows, { seen: 0, deleted: 0 }, table);
    }
    assert.equal(await db.currencyRates.count(), 1);
    assert.ok(await db.travelerSession.count() > 0);
    ok('RLS: papel anon nao le nem apaga as tabelas criadas por migration');
  } finally {
    await close();
    await db.$disconnect();
  }
}
main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1); });
