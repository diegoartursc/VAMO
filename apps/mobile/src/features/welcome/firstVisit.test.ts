/** npx tsx --test apps/mobile/src/features/welcome/firstVisit.test.ts */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { shouldShowWelcome, WELCOME_SEEN_KEY, WEB_SESSION_KEY } from './firstVisit';

const here = dirname(fileURLToPath(import.meta.url));
const storage = (data: Record<string, string> = {}) => ({ getItem: (k: string) => data[k] ?? null });

test('primeira visita pela Home vê a página de boas-vindas', () => {
    assert.equal(shouldShowWelcome('/', storage()), true);
});

test('quem já entrou no app uma vez vai direto para a Home', () => {
    assert.equal(shouldShowWelcome('/', storage({ [WELCOME_SEEN_KEY]: '1' })), false);
});

test('quem tem sessão salva vai direto para a Home', () => {
    assert.equal(shouldShowWelcome('/', storage({ [WEB_SESSION_KEY]: '{}' })), false);
});

test('link direto de roteiro nunca é desviado', () => {
    assert.equal(shouldShowWelcome('/itinerary/abc', storage()), false);
});

test('app nativo e armazenamento bloqueado não mostram a página', () => {
    assert.equal(shouldShowWelcome(null, null), false);
    assert.equal(shouldShowWelcome('/', { getItem() { throw new Error('blocked'); } }), false);
});

test('a chave de sessão é a mesma do secureSession', () => {
    const source = readFileSync(join(here, '../../utils/secureSession.ts'), 'utf8');
    assert.ok(source.includes(`LEGACY_KEY = '${WEB_SESSION_KEY}'`));
});
