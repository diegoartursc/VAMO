/**
 * Privacidade da medição de visitas e cliques (Vercel Web Analytics).
 *
 *   npx tsx --test apps/mobile/src/services/webAnalyticsEvents.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { routeFromSegments, sanitizeAnalyticsUrl } from './webAnalyticsEvents';

const mobileRoot = join(dirname(fileURLToPath(import.meta.url)), '../..');

test('dados do comprador na URL do checkout não são enviados', () => {
    assert.equal(
        sanitizeAnalyticsUrl('https://www.vamotrips.com/checkout/itinerary-payment?fullName=Jane%20Doe&email=jane%40x.com&phone=5551234567'),
        'https://www.vamotrips.com/checkout/itinerary-payment',
    );
});

test('token de redefinir senha e trecho após # não são enviados', () => {
    assert.equal(sanitizeAnalyticsUrl('https://www.vamotrips.com/reset-password?token=abc'), 'https://www.vamotrips.com/reset-password');
    assert.equal(sanitizeAnalyticsUrl('https://www.vamotrips.com/login#email=a@b.c'), 'https://www.vamotrips.com/login');
});

test('a rota do painel ignora grupos do Expo Router', () => {
    assert.equal(routeFromSegments(['(tabs)', 'itinerary', '[id]']), '/itinerary/[id]');
    assert.equal(routeFromSegments(['(tabs)']), '/');
});

test('o filtro de endereço está ligado no envio', () => {
    const web = readFileSync(join(mobileRoot, 'src/services/webAnalytics.web.ts'), 'utf8');
    assert.match(web, /beforeSend:.*sanitizeAnalyticsUrl\(event\.url\)/);
});

test('o pacote da Vercel só é importado no arquivo do navegador', () => {
    const importers = ['src', 'app'].flatMap((dir) =>
        (readdirSync(join(mobileRoot, dir), { recursive: true }) as string[])
            .filter((file) => /\.tsx?$/.test(file) && !file.endsWith('.test.ts'))
            .map((file) => join(dir, file))
            .filter((file) => readFileSync(join(mobileRoot, file), 'utf8').includes("from '@vercel/analytics")),
    );
    assert.deepEqual(importers, [join('src', 'services', 'webAnalytics.web.ts')]);
});
