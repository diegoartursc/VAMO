/**
 * Recarregar a volta do pagamento não pode contar a compra de novo.
 *
 *   npx tsx --test apps/mobile/src/services/webAnalytics.web.test.ts
 */
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { trackWebEventOnce } from './webAnalytics.web';

let sent: unknown[][] = [];

function fakeBrowser(localStorage: Pick<Storage, 'getItem' | 'setItem'>) {
    sent = [];
    (globalThis as any).window = { localStorage, va: (...args: unknown[]) => sent.push(args) };
}

function memoryStorage() {
    const data = new Map<string, string>();
    return {
        getItem: (key: string) => data.get(key) ?? null,
        setItem: (key: string, value: string) => void data.set(key, value),
    };
}

beforeEach(() => fakeBrowser(memoryStorage()));

const buy = (session: string) =>
    trackWebEventOnce(session, 'Compra concluída', { roteiro: 'r1', gratis: false });

test('a mesma compra conta uma vez, mesmo reabrindo a página', () => {
    buy('cs_1');
    buy('cs_1');
    assert.equal(sent.length, 1);
});

test('compras diferentes contam separadas e a chave não é enviada', () => {
    buy('cs_1');
    buy('cs_2');
    assert.equal(sent.length, 2);
    assert.ok(!JSON.stringify(sent).includes('cs_'));
});

test('navegador sem armazenamento ainda conta a compra', () => {
    const blocked = () => { throw new Error('blocked'); };
    fakeBrowser({ getItem: blocked, setItem: blocked });
    buy('cs_1');
    assert.equal(sent.length, 1);
});
