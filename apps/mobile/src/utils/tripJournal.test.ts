import { test } from 'node:test';
import assert from 'node:assert/strict';
import Module from 'node:module';

// tripJournal importa o AsyncStorage, que não carrega fora do app.
const original = (Module as any)._load;
(Module as any)._load = (id: string, ...rest: unknown[]) =>
    id === '@react-native-async-storage/async-storage' ? { default: {} } : original(id, ...rest);
const { EMPTY_JOURNAL, centsFrom, dateOfDay, parseJournal } = require('./tripJournal') as typeof import('./tripJournal');

test('diário corrompido vira vazio', () => {
    assert.deepEqual(parseJournal('{oops'), EMPTY_JOURNAL);
    assert.deepEqual(parseJournal('{"day":-3,"arrival":"ontem","done":[1]}'), EMPTY_JOURNAL);
});

test('valores em centavos', () => {
    assert.equal(centsFrom('12.5'), 1250);
    assert.equal(centsFrom('12,50'), 1250);
    for (const ruim of ['', '0', '-1', '1.234', 'abc']) assert.equal(centsFrom(ruim), null);
});

test('data de cada dia da viagem', () => {
    assert.equal(dateOfDay('', 0), '');
    assert.match(dateOfDay('2027-01-31', 1), /Feb/);
});
