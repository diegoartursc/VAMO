/**
 * Modelos de e-mail do mailer: escape, links via APP_BASE_URL, valores em
 * unidades da moeda e falha silenciosa sem SMTP.
 *
 * Roda via runner nativo do Node:
 *   cd apps/backend && npx tsx --test src/lib/mailer.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import nodemailer from 'nodemailer';

process.env.SMTP_USER = 'vamoappviagens@gmail.com';
process.env.SMTP_PASS = 'fake';
process.env.APP_BASE_URL = 'https://app.exemplo.test/';
process.env.ADMIN_NOTIFICATION_EMAIL = 'admin@exemplo.test';

const outbox: any[] = [];
(nodemailer as any).createTransport = () => ({ sendMail: async (m: any) => { outbox.push(m); return {}; } });

const load = () => import('./mailer');
const last = () => outbox[outbox.length - 1];

test('formatMoney usa unidades da moeda, não centavos', async () => {
    const { formatMoney } = await load();
    assert.equal(formatMoney(29.9, 'usd'), '$29.90');
    assert.equal(formatMoney(29.9, 'aud'), 'A$29.90');
    assert.equal(formatMoney(29.9, undefined), '$29.90'); // sem moeda → moeda-base do mercado (USD)
    assert.equal(formatMoney(null, 'aud'), null);
});

test('confirmação de compra: valor correto e link do roteiro comprado', async () => {
    const m = await load();
    await m.sendPurchaseConfirmationEmail({ to: 'a@x.test', name: 'Ana Paula', itineraryId: 'it_1', itineraryTitle: 'Japão', amount: 29.9, currency: 'AUD' });
    assert.match(last().html, /\$29\.90/);
    assert.ok(last().html.includes('https://app.exemplo.test/purchased-itinerary/it_1'));
    assert.match(last().text, /\$29\.90/);
});

test('venda sem conta de recebimento: e-mail do roteirista pede o cadastro e leva à tela de ganhos', async () => {
    const m = await load();
    await m.sendCreatorSaleEmail({ to: 'c@x.test', name: 'Diego', itineraryTitle: 'Teste', price: 1, commission: 0.2, currency: 'usd', payoutsReady: false });
    assert.match(last().html, /Set up payouts to receive this money/);
    assert.ok(last().html.includes('https://app.exemplo.test/creator-earnings'));
    assert.match(last().text, /Set up payouts/);
    await m.sendCreatorSaleEmail({ to: 'c@x.test', name: 'Diego', itineraryTitle: 'Teste', price: 1, commission: 0.2, currency: 'usd', payoutsReady: true });
    assert.ok(!/Set up payouts/.test(last().html));
});

test('conteúdo vindo do usuário é escapado no HTML', async () => {
    const m = await load();
    await m.sendItineraryRejectedEmail({ to: 'c@x.test', name: 'Carla', itineraryId: 'it_2', itineraryTitle: '<script>x</script>', reason: 'Faltam <b>fotos</b> & "custos"' });
    const html = last().html;
    assert.ok(!html.includes('<script>'));
    assert.ok(html.includes('&lt;script&gt;x&lt;/script&gt;'));
    assert.ok(html.includes('Faltam &lt;b&gt;fotos&lt;/b&gt; &amp; &quot;custos&quot;'));
});

test('venda ao roteirista: comissão e líquido', async () => {
    const m = await load();
    await m.sendCreatorSaleEmail({ to: 'c@x.test', name: 'Carla', itineraryTitle: 'Japão', price: 100, commission: 20, currency: 'AUD' });
    assert.ok(last().html.includes('$100.00'));
    assert.ok(last().html.includes('20%'));
    assert.ok(last().html.includes('$80.00'));
    assert.ok(last().html.includes('https://app.exemplo.test/creator-sales'));
});

test('e-mail ao admin vai para ADMIN_NOTIFICATION_EMAIL', async () => {
    const m = await load();
    await m.sendItinerarySubmittedForReviewEmail({ creatorName: 'Carla', itineraryId: 'it_3', itineraryTitle: 'Bali', destination: 'Ubud', country: 'Indonésia' });
    assert.equal(last().to, 'admin@exemplo.test');
    assert.match(last().subject, /^\[Admin\]/);
});

test('senha alterada nunca inclui senha e orienta o suporte', async () => {
    const m = await load();
    await m.sendPasswordChangedEmail({ to: 'a@x.test', name: 'Ana', changedAt: new Date('2026-09-24T12:00:00Z') });
    assert.match(last().html, /support/);
    assert.match(last().html, /New York/);
    assert.ok(!/password:\s*\S/i.test(last().text));
});

test('resposta do criador: HTML escapado e link do roteiro', async () => {
    const m = await load();
    await m.sendReviewResponseEmail({
        to: 'a@x.test',
        name: 'Ana',
        itineraryId: 'it_9',
        itineraryTitle: 'Kyoto <script>',
        creatorName: 'Casey <b>',
        responseText: 'Thanks <i>muito</i> & welcome',
    });
    assert.ok(!last().html.includes('<script>'));
    assert.ok(last().html.includes('Kyoto &lt;script&gt;'));
    assert.ok(last().html.includes('Casey &lt;b&gt;'));
    assert.ok(last().html.includes('Thanks &lt;i&gt;muito&lt;/i&gt; &amp; welcome'));
    assert.ok(last().html.includes('https://app.exemplo.test/itinerary/it_9'));
});

test('todo e-mail tem HTML e texto, e nenhum link aponta para localhost', async () => {
    assert.ok(outbox.length > 0);
    for (const m of outbox) {
        assert.ok(m.html && m.text, m.subject);
        assert.ok(!/localhost/.test(m.html + m.text), m.subject);
    }
});

test('sem SMTP configurado: não lança, só retorna false', async () => {
    const m = await load();
    const pass = process.env.SMTP_PASS;
    delete process.env.SMTP_PASS;
    try {
        assert.equal(await m.sendWelcomeEmail('a@x.test', 'Ana'), false);
    } finally {
        process.env.SMTP_PASS = pass;
    }
});

test('reembolso: total avisa fim do acesso, parcial mantém; valor em unidades da moeda', async () => {
    const m = await load();
    await m.sendPurchaseRefundedEmail({ to: 'a@x.test', name: 'Ana Paula', itineraryTitle: 'Kyoto <b>', amount: 26.9, currency: 'usd', full: true });
    assert.match(last().html, /\$26\.90/);
    assert.match(last().html, /access to this itinerary has ended/);
    assert.ok(!last().html.includes('Kyoto <b>'), 'título precisa ser escapado');
    await m.sendPurchaseRefundedEmail({ to: 'a@x.test', name: 'Ana Paula', itineraryTitle: 'Kyoto', amount: 10, currency: 'usd', full: false });
    assert.match(last().text, /keep full access/);
    assert.ok(last().html.includes('https://app.exemplo.test/my-trips'));
});

test('alerta needs_attention ao admin: inglês, HTML escapado e sem lançar', async () => {
    const m = await load();
    const ok = await m.sendPaymentNeedsAttentionEmail({
        saleId: 's_<1>',
        paymentIntentId: 'pi_<x>',
        refundId: 're_<y>',
        itineraryTitle: 'Kyoto <script>',
        reason: 'Refund failed <b>',
        details: 'card <expired>',
    });
    assert.equal(ok, true);
    assert.equal(last().to, 'admin@exemplo.test');
    assert.match(last().subject, /Payment needs attention/);
    assert.ok(!last().html.includes('<script>'));
    assert.ok(last().html.includes('Kyoto &lt;script&gt;'));
    assert.ok(last().html.includes('Refund failed &lt;b&gt;'));
    assert.match(last().text, /needs a manual check/);
});

test('contato público: rodapé e respostas vão para o e-mail oficial, não para a conta SMTP', async () => {
    const m = await load();
    await m.sendPasswordChangedEmail({ to: 'a@x.test', name: 'Ana', changedAt: new Date('2026-12-21T12:00:00Z') });
    assert.equal(last().replyTo, 'contact@vamotrips.com');
    assert.ok(last().html.includes('contact@vamotrips.com'));
    assert.ok(last().text.includes('contact@vamotrips.com'));
    assert.ok(!(last().html + last().text).includes('vamoappviagens@gmail.com'));
});
