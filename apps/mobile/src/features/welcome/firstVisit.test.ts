/** npx tsx --test apps/mobile/src/features/welcome/firstVisit.test.ts */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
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

/** Carrega o módulo do zero com um navegador simulado. */
function loadInBrowser(pathname: string, localStorage: object): typeof import('./firstVisit') {
    const load = createRequire(import.meta.url);
    delete load.cache[load.resolve('./firstVisit')];
    (globalThis as { window?: unknown }).window = { location: { pathname }, localStorage };
    return load('./firstVisit');
}

test('gravação recusada pelo navegador não prende a pessoa na página', (t) => {
    t.after(() => { delete (globalThis as { window?: unknown }).window; });
    const readOnly = { getItem: () => null, setItem() { throw new Error('quota'); } };
    const visit = loadInBrowser('/', readOnly);
    assert.equal(visit.isFirstVisit(), true);
    visit.markWelcomeSeen();
    assert.equal(visit.isFirstVisit(), false);
});

test('o endereço de chegada é lido na abertura do site, pelo layout raiz', () => {
    const layout = readFileSync(join(here, '../../../app/_layout.tsx'), 'utf8');
    assert.ok(layout.includes("import '../src/features/welcome/firstVisit';"));
});
