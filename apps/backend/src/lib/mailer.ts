import nodemailer, { Transporter } from 'nodemailer';
import { BASE_CURRENCY, BASE_LOCALE, BASE_TIMEZONE, BASE_TIMEZONE_LABEL, CREATOR_SHARE_PERCENT, PAYOUT_HOLD_DAYS } from '@vamo/shared/itinerary';
import { SUPPORT_EMAIL } from '@vamo/shared/legal';

// Único ponto de envio de e-mail do VAMO: Gmail (SMTP) com "senha de app".
// Sem SMTP_USER/SMTP_PASS o envio é pulado com log. Nenhuma função daqui lança
// erro: a ação de negócio (venda, aprovação, resposta…) nunca falha por e-mail.
// Trocar de provedor (ex.: Resend com domínio próprio) = trocar só getTransporter().
const env = () => {
    const user = process.env.SMTP_USER;
    return {
        user,
        pass: process.env.SMTP_PASS,
        from: process.env.MAIL_FROM || (user ? `VAMO <${user}>` : ''),
        appUrl: (process.env.APP_BASE_URL || 'http://localhost:8081').replace(/\/$/, ''),
        adminUrl: (process.env.ADMIN_APP_URL || '').replace(/\/$/, ''),
        adminEmail: process.env.ADMIN_NOTIFICATION_EMAIL || user || '',
    };
};

let transporter: Transporter | null = null;
function getTransporter(): Transporter | null {
    const { user, pass } = env();
    if (!user || !pass) return null;
    if (!transporter) {
        transporter = nodemailer.createTransport({ service: 'gmail', auth: { user, pass } });
    }
    return transporter;
}

export function isMailerConfigured(): boolean {
    const { user, pass } = env();
    return !!(user && pass);
}

const escapeHtml = (s: string) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

const firstName = (name?: string | null, fallback = 'traveler') => (name || '').trim().split(/\s+/)[0] || fallback;

const appLink = (path: string) => `${env().appUrl}${path.startsWith('/') ? path : `/${path}`}`;

/** `amount` em unidades da moeda (29.9 = $29.90), nunca em centavos. */
export function formatMoney(amount: number | null | undefined, currency?: string | null): string | null {
    if (amount == null || !Number.isFinite(amount)) return null;
    return new Intl.NumberFormat(BASE_LOCALE, { style: 'currency', currency: (currency || BASE_CURRENCY).toUpperCase() }).format(amount);
}

const P = (html: string) => `<p style="line-height:1.6;margin:0 0 14px">${html}</p>`;
const HIGHLIGHT = (text: string) => `<p style="font-size:17px;font-weight:700;margin:12px 0 16px">${escapeHtml(text)}</p>`;
const QUOTE = (label: string, text: string) =>
    `<div style="background:#F4F7FA;border-left:4px solid #28C9BF;border-radius:8px;padding:12px 16px;margin:0 0 14px">
<div style="font-size:12px;color:#6B7A90;margin-bottom:4px">${escapeHtml(label)}</div>
<div style="line-height:1.6;white-space:pre-wrap">${escapeHtml(text)}</div></div>`;
const ROWS = (rows: Array<[string, string | null | undefined]>) =>
    `<table cellpadding="0" cellspacing="0" style="margin:0 0 16px;font-size:14px">${rows
        .filter(([, v]) => v != null && v !== '')
        .map(([k, v]) => `<tr><td style="color:#6B7A90;padding:3px 16px 3px 0">${escapeHtml(k)}</td><td style="font-weight:600">${escapeHtml(String(v))}</td></tr>`)
        .join('')}</table>`;

function layout(opts: { title: string; body: string; cta?: { label: string; url: string }; footer?: string }): string {
    const button = opts.cta
        ? `<p style="margin:24px 0"><a href="${escapeHtml(opts.cta.url)}" style="background:#28C9BF;color:#fff;text-decoration:none;padding:14px 24px;border-radius:10px;font-weight:600;display:inline-block">${escapeHtml(opts.cta.label)}</a></p>`
        : '';
    return `<!doctype html><html><body style="margin:0;background:#F4F7FA;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1A3263">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:16px;overflow:hidden">
<tr><td style="background:linear-gradient(135deg,#28C9BF,#1A3263);padding:24px 28px;color:#fff;font-size:24px;font-weight:800;letter-spacing:1px">VAMO</td></tr>
<tr><td style="padding:28px">
<h1 style="font-size:20px;margin:0 0 16px">${escapeHtml(opts.title)}</h1>
${opts.body}${button}${opts.footer || ''}
<p style="font-size:13px;color:#6B7A90;margin-top:32px">Questions? Reply to this email or write to ${escapeHtml(SUPPORT_EMAIL)}.</p>
</td></tr></table></td></tr></table></body></html>`;
}

const FOOTNOTE = (html: string) => `<p style="font-size:13px;color:#6B7A90;line-height:1.6;margin:0 0 10px">${html}</p>`;

async function send(to: string | null | undefined, subject: string, html: string, text: string): Promise<boolean> {
    if (!to) {
        console.warn(`[mailer] sem destinatário — "${subject}" não enviado`);
        return false;
    }
    const t = getTransporter();
    if (!t) {
        console.warn(`[mailer] SMTP não configurado — e-mail "${subject}" para ${to} não enviado`);
        return false;
    }
    try {
        const { from } = env();
        await t.sendMail({ from, to, subject, html, text, replyTo: SUPPORT_EMAIL });
        console.log(`[mailer] enviado "${subject}" → ${to}`);
        return true;
    } catch (err: any) {
        console.error(`[mailer] falha ao enviar "${subject}" → ${to}:`, err?.message || err);
        return false;
    }
}

const textOf = (...lines: Array<string | null | undefined | false>) => lines.filter(Boolean).join('\n\n');

// ─── Viajante ───────────────────────────────────────────────────

export function sendWelcomeEmail(to: string, name: string): Promise<boolean> {
    const first = firstName(name);
    const url = appLink('/');
    const html = layout({
        title: `Welcome to VAMO, ${first}!`,
        body: P('Your account is ready. On VAMO you\'ll find complete itineraries made by people who have actually been there — with flights, lodging, tours, costs and a checklist.'),
        cta: { label: 'Explore itineraries', url },
    });
    return send(to, 'Welcome to VAMO ✈️', html, textOf(`Welcome to VAMO, ${first}!`, 'Your account is ready.', `Explore itineraries: ${url}`));
}

export function sendPurchaseConfirmationEmail(opts: {
    to: string;
    name: string;
    itineraryId: string;
    itineraryTitle: string;
    /** Em unidades da moeda (ex.: 29.9), não em centavos. */
    amount?: number | null;
    currency?: string | null;
}): Promise<boolean> {
    const first = firstName(opts.name);
    const url = appLink(`/purchased-itinerary/${encodeURIComponent(opts.itineraryId)}`);
    const amount = formatMoney(opts.amount, opts.currency);
    const html = layout({
        title: 'Purchase confirmed! 🎉',
        body: P(`Hi ${escapeHtml(first)}! Your itinerary is ready:`)
            + HIGHLIGHT(opts.itineraryTitle)
            + (amount ? P(`Amount paid: <strong>${escapeHtml(amount)}</strong>`) : '')
            + P('It stays in <strong>My Itineraries</strong> for good. Your payment receipt arrives in a separate email from Stripe.'),
        cta: { label: 'Open my itinerary', url },
    });
    return send(opts.to, `Your itinerary is ready: ${opts.itineraryTitle}`, html,
        textOf(`Purchase confirmed! Your itinerary "${opts.itineraryTitle}" is ready.`, amount && `Amount paid: ${amount}`, `Open: ${url}`));
}

export function sendPurchaseAutoRefundEmail(opts: {
    to: string;
    name: string;
    itineraryTitle: string;
    amount?: number | null;
    currency?: string | null;
}): Promise<boolean> {
    const first = firstName(opts.name);
    const amount = formatMoney(opts.amount, opts.currency);
    const html = layout({
        // O estorno é INICIADO aqui; quem conclui é o banco (SEC-12).
        title: 'We started your refund',
        body: P(`Hi ${escapeHtml(first)}. We received your payment${amount ? ` of <strong>${escapeHtml(amount)}</strong>` : ''} for the itinerary:`)
            + HIGHLIGHT(opts.itineraryTitle)
            + P('But the itinerary became unavailable before the purchase was completed. So VAMO <strong>started an automatic full refund</strong> — you don\'t need to do anything.')
            + P('How long the credit takes to appear depends on your card issuer (usually 5 to 10 business days). You\'ll also get the refund receipt by email from Stripe.'),
        cta: { label: 'Browse other itineraries', url: appLink('/') },
    });
    return send(opts.to, `Refund for your payment: ${opts.itineraryTitle}`, html, textOf(
        `Hi ${first}. We received your payment${amount ? ` of ${amount}` : ''} for the itinerary "${opts.itineraryTitle}", but it became unavailable before the purchase was completed.`,
        'VAMO started an automatic full refund. How long the credit takes depends on your card issuer (usually 5 to 10 business days).',
        `Questions: ${SUPPORT_EMAIL}`,
    ));
}

/**
 * Reembolso feito pela VAMO (painel da Stripe) depois de uma venda concluída.
 * `amount` é o valor devolvido NESTE reembolso, em unidades da moeda.
 * Total: o acesso ao roteiro termina. Parcial: o acesso continua.
 */
export function sendPurchaseRefundedEmail(opts: {
    to: string;
    name: string;
    itineraryTitle: string;
    amount?: number | null;
    currency?: string | null;
    full: boolean;
}): Promise<boolean> {
    const first = firstName(opts.name);
    const amount = formatMoney(opts.amount, opts.currency);
    const accessLine = opts.full
        ? 'Because this was a full refund, your access to this itinerary has ended and it no longer appears in My Itineraries.'
        : 'This was a partial refund, so you keep full access to the itinerary in My Itineraries.';
    const html = layout({
        title: opts.full ? 'Your refund is on its way' : 'Your partial refund is on its way',
        body: P(`Hi ${escapeHtml(first)}. We issued a ${opts.full ? 'full' : 'partial'} refund${amount ? ` of <strong>${escapeHtml(amount)}</strong>` : ''} for the itinerary:`)
            + HIGHLIGHT(opts.itineraryTitle)
            + P(escapeHtml(accessLine))
            + P('The money goes back to the card you paid with. How long it takes to show up depends on your card issuer (usually 5 to 10 business days).'),
        cta: opts.full ? { label: 'Browse other itineraries', url: appLink('/') } : { label: 'Open My Itineraries', url: appLink('/my-trips') },
    });
    return send(opts.to, `Refund issued: ${opts.itineraryTitle}`, html, textOf(
        `Hi ${first}. We issued a ${opts.full ? 'full' : 'partial'} refund${amount ? ` of ${amount}` : ''} for the itinerary "${opts.itineraryTitle}".`,
        accessLine,
        'The money goes back to the card you paid with (usually 5 to 10 business days, depending on your card issuer).',
        `Questions: ${SUPPORT_EMAIL}`,
    ));
}

export function buildPasswordResetUrl(rawToken: string): string {
    return appLink(`/reset-password?token=${encodeURIComponent(rawToken)}`);
}

export function sendPasswordResetEmail(opts: { to: string; name: string; resetUrl: string; expiresInMinutes: number }): Promise<boolean> {
    const first = firstName(opts.name);
    const m = opts.expiresInMinutes;
    const validity = m % 60 === 0 ? `${m / 60} hour${m > 60 ? 's' : ''}` : `${m} minutes`;
    const html = layout({
        title: 'Reset your VAMO password',
        body: P(`Hi ${escapeHtml(first)}! We received a request to reset your account password.`)
            + P(`Click the button below to create a new password. The link expires in <strong>${validity}</strong> and can only be used once.`),
        cta: { label: 'Reset my password', url: opts.resetUrl },
        footer: FOOTNOTE(`If the button doesn't work, copy and paste this address into your browser:<br><span style="word-break:break-all">${escapeHtml(opts.resetUrl)}</span>`)
            + FOOTNOTE('If you didn\'t request this, you can just ignore this email: your password stays the same.'),
    });
    return send(opts.to, 'Reset your VAMO password', html, textOf(
        `Hi, ${first}!`,
        'We received a request to reset your VAMO account password.',
        `Create a new password with this link (expires in ${validity} and can only be used once):`,
        opts.resetUrl,
        'If you didn\'t request this, ignore this email: your password stays the same.',
    ));
}

export function sendPasswordChangedEmail(opts: { to: string; name: string; changedAt: Date }): Promise<boolean> {
    const first = firstName(opts.name);
    const when = new Intl.DateTimeFormat('en-US', {
        dateStyle: 'long', timeStyle: 'short', timeZone: BASE_TIMEZONE,
    }).format(opts.changedAt);
    const html = layout({
        title: 'Your password was changed',
        body: P(`Hi ${escapeHtml(first)}. Your VAMO account password was successfully changed on <strong>${escapeHtml(when)}</strong> (${BASE_TIMEZONE_LABEL}).`)
            + P('If this was you, all good — no action needed.')
            + P(`<strong>If this wasn't you</strong>, contact support right away by replying to this email or writing to ${escapeHtml(SUPPORT_EMAIL)}.`),
        cta: { label: 'Sign in to VAMO', url: appLink('/login') },
    });
    return send(opts.to, 'Your VAMO password was changed', html, textOf(
        `Hi ${first}. Your VAMO account password was changed on ${when} (${BASE_TIMEZONE_LABEL}).`,
        'If this was you, no action needed.',
        `If this wasn't you, contact support right away: ${SUPPORT_EMAIL}`,
    ));
}

export function sendQuestionAnsweredEmail(opts: {
    to: string;
    name: string;
    itineraryTitle: string;
    question: string;
    answer: string;
}): Promise<boolean> {
    const first = firstName(opts.name);
    const url = appLink('/my-questions');
    const html = layout({
        title: 'Your question was answered',
        body: P(`Hi ${escapeHtml(first)}! The creator answered your question about the itinerary:`)
            + HIGHLIGHT(opts.itineraryTitle)
            + QUOTE('Your question', opts.question)
            + QUOTE('Creator\'s answer', opts.answer),
        cta: { label: 'View my questions', url },
    });
    return send(opts.to, `Your question was answered: ${opts.itineraryTitle}`, html, textOf(
        `Hi ${first}! The creator answered your question about "${opts.itineraryTitle}".`,
        `Your question: ${opts.question}`,
        `Answer: ${opts.answer}`,
        `View: ${url}`,
    ));
}

// ─── Roteirista ─────────────────────────────────────────────────

export function sendCreatorSaleEmail(opts: {
    to: string;
    name: string;
    itineraryTitle: string;
    price: number;
    commission: number;
    currency?: string | null;
    /** false = ainda sem conta de recebimento: o e-mail pede o cadastro. */
    payoutsReady?: boolean;
}): Promise<boolean> {
    const first = firstName(opts.name, 'creator');
    const needsSetup = opts.payoutsReady === false;
    const earningsUrl = appLink('/creator-earnings');
    const price = formatMoney(opts.price, opts.currency);
    const commission = formatMoney(opts.commission, opts.currency);
    const net = formatMoney(opts.price - opts.commission, opts.currency);
    const pct = opts.price > 0 ? Math.round((opts.commission / opts.price) * 100) : null;
    const url = appLink('/creator-sales');
    const html = layout({
        title: 'You sold an itinerary! 🎉',
        body: P(`Congrats, ${escapeHtml(first)}! Someone just bought:`)
            + HIGHLIGHT(opts.itineraryTitle)
            + ROWS([
                ['Sale amount', price],
                [`VAMO commission${pct != null ? ` (${pct}%)` : ''}`, commission],
                ['Estimated net amount', net],
            ])
            + (needsSetup
                ? P(`<strong>Set up payouts to receive this money.</strong> You don't have a payout account yet, so your ${escapeHtml(net || 'earnings')} will wait safely with VAMO until you add one. It takes about 10 minutes with Stripe, our payment partner.`)
                : '')
            + FOOTNOTE('The net amount is an estimate based on the commission recorded for the sale. Payment fees and the payout date follow the Creator Terms.'),
        cta: needsSetup ? { label: 'Set up payouts', url: earningsUrl } : { label: 'View my sales', url },
    });
    return send(opts.to, `You sold: ${opts.itineraryTitle}`, html, textOf(
        `Congrats, ${first}! Someone bought "${opts.itineraryTitle}".`,
        price && `Sale amount: ${price}`,
        commission && `VAMO commission: ${commission}`,
        net && `Estimated net amount: ${net}`,
        needsSetup && `Set up payouts to receive this money (about 10 minutes with Stripe): ${earningsUrl}`,
        `View sales: ${url}`,
    ));
}

export function sendItineraryApprovedEmail(opts: { to: string; name: string; itineraryId: string; itineraryTitle: string }): Promise<boolean> {
    const first = firstName(opts.name, 'creator');
    const url = appLink(`/creator-itinerary/${encodeURIComponent(opts.itineraryId)}`);
    const html = layout({
        title: 'Your itinerary was approved and is live ✅',
        body: P(`Good news, ${escapeHtml(first)}! The VAMO team approved your itinerary and it is <strong>now published</strong>:`)
            + HIGHLIGHT(opts.itineraryTitle)
            + P('It now shows up for travelers in the marketplace and can be purchased. If you need to take it down, use “Pause itinerary” in the Creator Portal.'),
        cta: { label: 'View my itinerary', url },
    });
    return send(opts.to, `Itinerary approved and published: ${opts.itineraryTitle}`, html, textOf(
        `Good news, ${first}! The VAMO team approved "${opts.itineraryTitle}".`,
        'It is now published and appears in the marketplace.',
        url,
    ));
}

export function sendItineraryRejectedEmail(opts: {
    to: string;
    name: string;
    itineraryId: string;
    itineraryTitle: string;
    reason: string;
}): Promise<boolean> {
    const first = firstName(opts.name, 'creator');
    const url = appLink(`/creator-itinerary/${encodeURIComponent(opts.itineraryId)}`);
    const html = layout({
        title: 'Your itinerary needs changes',
        body: P(`Hi ${escapeHtml(first)}. The VAMO team reviewed your itinerary and it has not been approved yet:`)
            + HIGHLIGHT(opts.itineraryTitle)
            + QUOTE('Reason', opts.reason)
            + P('Make the requested changes and resubmit for review — just open the itinerary in the Creator Portal.'),
        cta: { label: 'Fix itinerary', url },
    });
    return send(opts.to, `Itinerary needs changes: ${opts.itineraryTitle}`, html, textOf(
        `Hi ${first}. "${opts.itineraryTitle}" has not been approved yet.`,
        `Reason: ${opts.reason}`,
        `Fix it and resubmit for review: ${url}`,
    ));
}

export function sendNewQuestionEmail(opts: {
    to: string;
    name: string;
    itineraryTitle: string;
    question: string;
    askerName?: string | null;
}): Promise<boolean> {
    const first = firstName(opts.name, 'creator');
    const url = appLink('/creator-questions');
    const asker = firstName(opts.askerName, 'A traveler');
    const html = layout({
        title: 'New question on your itinerary',
        body: P(`Hi ${escapeHtml(first)}! ${escapeHtml(asker)} asked a question about:`)
            + HIGHLIGHT(opts.itineraryTitle)
            + QUOTE('Question', opts.question)
            + P('Answering quickly helps turn this into a sale.'),
        cta: { label: 'Answer question', url },
    });
    return send(opts.to, `New question: ${opts.itineraryTitle}`, html, textOf(
        `Hi ${first}! ${asker} asked a question about "${opts.itineraryTitle}".`,
        `Question: ${opts.question}`,
        `Answer: ${url}`,
    ));
}

export function sendNewReviewEmail(opts: {
    to: string;
    name: string;
    itineraryTitle: string;
    rating: number;
    comment?: string | null;
}): Promise<boolean> {
    const first = firstName(opts.name, 'creator');
    const url = appLink('/creator-reviews');
    const stars = '★'.repeat(Math.round(opts.rating)) + '☆'.repeat(Math.max(0, 5 - Math.round(opts.rating)));
    const comment = (opts.comment || '').trim();
    const html = layout({
        title: 'You received a new review',
        body: P(`Hi ${escapeHtml(first)}! A traveler reviewed your itinerary:`)
            + HIGHLIGHT(opts.itineraryTitle)
            + P(`<span style="font-size:20px;color:#F5A623;letter-spacing:2px">${stars}</span> <strong>${opts.rating}/5</strong>`)
            + (comment ? QUOTE('Comment', comment) : ''),
        cta: { label: 'View reviews', url },
    });
    return send(opts.to, `New review (${opts.rating}/5): ${opts.itineraryTitle}`, html, textOf(
        `Hi ${first}! "${opts.itineraryTitle}" received a ${opts.rating}/5 review.`,
        comment && `Comment: ${comment}`,
        `View reviews: ${url}`,
    ));
}

export function sendReviewResponseEmail(opts: {
    to: string;
    name: string;
    itineraryId: string;
    itineraryTitle: string;
    creatorName: string;
    responseText: string;
}): Promise<boolean> {
    const first = firstName(opts.name);
    const url = appLink(`/itinerary/${opts.itineraryId}`);
    const html = layout({
        title: 'The creator replied to your review',
        body: P(`Hi ${escapeHtml(first)}! ${escapeHtml(opts.creatorName)} replied to your review of:`)
            + HIGHLIGHT(opts.itineraryTitle)
            + QUOTE('Creator reply', opts.responseText),
        cta: { label: 'View itinerary', url },
    });
    return send(opts.to, `Reply to your review: ${opts.itineraryTitle}`, html, textOf(
        `Hi ${first}! ${opts.creatorName} replied to your review of "${opts.itineraryTitle}".`,
        `Reply: ${opts.responseText}`,
        `View itinerary: ${url}`,
    ));
}

export function sendCreatorApprovedEmail(opts: { to: string; name: string }): Promise<boolean> {
    const first = firstName(opts.name, 'creator');
    const url = appLink('/created-itineraries');
    // TRUSTED aparece no app como "Roteirista Recomendado" (VERIFICATION_CONFIGS no mobile).
    const html = layout({
        title: 'You\'re now a Recommended Creator ⭐',
        body: P(`Congrats, ${escapeHtml(first)}! The VAMO team approved your creator profile.`)
            + P('Your level is now <strong>Recommended Creator</strong>: the badge appears on your public profile and your itineraries, giving buyers more confidence.'),
        cta: { label: 'Open Creator Portal', url },
        footer: FOOTNOTE(`<strong>How you get paid:</strong> you keep ${CREATOR_SHARE_PERCENT}% of every sale, sent to your bank through Stripe ${PAYOUT_HOLD_DAYS} days after each purchase (after the refund window). Details and tax info: <a href="${escapeHtml(appLink('/how-you-get-paid'))}">How you get paid</a>.`),
    });
    return send(opts.to, 'Your creator profile was approved', html, textOf(
        `Congrats, ${first}! The VAMO team approved your creator profile.`,
        'Your level is now Recommended Creator, with a badge on your profile and itineraries.',
        `How you get paid: you keep ${CREATOR_SHARE_PERCENT}% of every sale, sent to your bank through Stripe ${PAYOUT_HOLD_DAYS} days after each purchase. Details: ${appLink('/how-you-get-paid')}`,
        url,
    ));
}

// ─── Admin ──────────────────────────────────────────────────────

export function sendItinerarySubmittedForReviewEmail(opts: {
    creatorName: string;
    itineraryId: string;
    itineraryTitle: string;
    destination?: string | null;
    country?: string | null;
    price?: number | null;
    currency?: string | null;
    days?: number | null;
}): Promise<boolean> {
    const { adminEmail, adminUrl } = env();
    const reviewUrl = adminUrl ? `${adminUrl}/admin/roteiros` : null;
    const place = [opts.destination, opts.country].filter(Boolean).join(', ');
    const html = layout({
        title: 'Itinerary awaiting review',
        body: P(`<strong>${escapeHtml(opts.creatorName || 'A creator')}</strong> submitted an itinerary for review:`)
            + HIGHLIGHT(opts.itineraryTitle)
            + ROWS([
                ['Destination', place || null],
                ['Duration', opts.days ? `${opts.days} days` : null],
                ['Price', formatMoney(opts.price, opts.currency)],
                ['ID', opts.itineraryId],
            ])
            + (reviewUrl ? '' : P('Review in: admin panel (site) → <strong>Itineraries</strong> → Under review.')),
        cta: reviewUrl ? { label: 'Review in the admin panel', url: reviewUrl } : undefined,
    });
    return send(adminEmail, `[Admin] Itinerary for review: ${opts.itineraryTitle}`, html, textOf(
        `${opts.creatorName || 'A creator'} submitted "${opts.itineraryTitle}" for review.`,
        place && `Destination: ${place}`,
        `ID: ${opts.itineraryId}`,
        reviewUrl ? `Review: ${reviewUrl}` : 'Review in: admin panel (site) → Itineraries → Under review.',
    ));
}

// ─── Reviews: convite + denúncia ────────────────────────────────

/** Convite (e um único lembrete) para o comprador avaliar o roteiro que comprou. */
export function sendReviewRequestEmail(opts: {
    to: string;
    name: string;
    itineraryId: string;
    itineraryTitle: string;
    reminder?: boolean;
}): Promise<boolean> {
    const first = firstName(opts.name);
    const url = appLink(`/write-review?itineraryId=${encodeURIComponent(opts.itineraryId)}`);
    const subject = opts.reminder
        ? `Reminder: how was "${opts.itineraryTitle}"?`
        : `How was "${opts.itineraryTitle}"?`;
    const html = layout({
        title: opts.reminder ? 'Still want to share your experience?' : 'How was your itinerary?',
        body: P(`Hi ${escapeHtml(first)}! ${opts.reminder ? 'A quick reminder:' : 'Thanks for buying'} your itinerary:`)
            + HIGHLIGHT(opts.itineraryTitle)
            + P('Your honest review takes a minute and helps other travelers choose well — and helps the creator improve. You can add photos from your trip too.')
            + FOOTNOTE('You\'re getting this one-time email because you bought this itinerary on VAMO. We won\'t send more than one reminder.'),
        cta: { label: 'Write my review', url },
    });
    return send(opts.to, subject, html, textOf(
        `Hi ${first}!`,
        `How was "${opts.itineraryTitle}"? Your honest review helps other travelers choose well.`,
        `Write your review: ${url}`,
        'You\'re getting this one-time email because you bought this itinerary on VAMO.',
    ));
}

/** Alerta ao admin: estorno ou reversão de repasse caiu em falha definitiva. */
export function sendPaymentNeedsAttentionEmail(opts: {
    saleId?: string | null;
    paymentIntentId?: string | null;
    refundId?: string | null;
    itineraryTitle?: string | null;
    reason: string;
    details?: string | null;
}): Promise<boolean> {
    const { adminEmail, adminUrl } = env();
    const financeUrl = adminUrl ? `${adminUrl}/admin/financeiro` : null;
    const html = layout({
        title: 'Payment needs attention',
        body: P('A refund or payout reversal needs a manual check. The buyer was not treated as refunded unless Stripe confirmed the money was returned.')
            + ROWS([
                ['Reason', opts.reason],
                ['Sale ID', opts.saleId],
                ['PaymentIntent', opts.paymentIntentId],
                ['Refund ID', opts.refundId],
                ['Itinerary', opts.itineraryTitle],
            ])
            + (opts.details ? QUOTE('Details', opts.details) : '')
            + (financeUrl ? '' : P('Review it in: admin panel (site) → Finance.')),
        cta: financeUrl ? { label: 'Open finance in the admin panel', url: financeUrl } : undefined,
    });
    return send(adminEmail, `[Admin] Payment needs attention${opts.saleId ? `: ${opts.saleId}` : ''}`, html, textOf(
        'A refund or payout reversal needs a manual check.',
        `Reason: ${opts.reason}`,
        opts.saleId ? `Sale: ${opts.saleId}` : null,
        opts.paymentIntentId ? `PaymentIntent: ${opts.paymentIntentId}` : null,
        opts.refundId ? `Refund: ${opts.refundId}` : null,
        opts.itineraryTitle ? `Itinerary: ${opts.itineraryTitle}` : null,
        opts.details || null,
        financeUrl ? `Open: ${financeUrl}` : 'Review it in the admin panel → Finance.',
    ));
}

/** Aviso ao admin de que uma avaliação foi denunciada. */
export function sendReviewReportedEmail(opts: {
    reviewId: string;
    itineraryTitle: string;
    rating: number;
    comment: string;
    reason: string;
    details?: string | null;
    totalReports: number;
}): Promise<boolean> {
    const { adminEmail, adminUrl } = env();
    const reviewsUrl = adminUrl ? `${adminUrl}/admin/avaliacoes` : null;
    const html = layout({
        title: 'A review was reported',
        body: P(`A review on <strong>${escapeHtml(opts.itineraryTitle)}</strong> was reported (${opts.totalReports} report${opts.totalReports === 1 ? '' : 's'} so far).`)
            + ROWS([
                ['Reason', opts.reason],
                ['Rating', `${opts.rating}/5`],
                ['Review ID', opts.reviewId],
            ])
            + QUOTE('Review', opts.comment || '(no text)')
            + (opts.details ? QUOTE('Reporter\'s note', opts.details) : '')
            + (reviewsUrl ? '' : P('Review it in: admin panel (site) → Reviews.')),
        cta: reviewsUrl ? { label: 'Moderate in the admin panel', url: reviewsUrl } : undefined,
    });
    return send(adminEmail, `[Admin] Review reported: ${opts.itineraryTitle}`, html, textOf(
        `A review on "${opts.itineraryTitle}" was reported (${opts.totalReports} so far). Reason: ${opts.reason}.`,
        `Review: ${opts.comment || '(no text)'}`,
        reviewsUrl ? `Moderate: ${reviewsUrl}` : 'Review it in the admin panel → Reviews.',
    ));
}
