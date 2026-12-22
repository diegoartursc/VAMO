import { test } from 'node:test';
import assert from 'node:assert/strict';
import { uniqueChecklist } from './uniqueChecklist';

test('matching category and label render once without losing saved progress keys', () => {
    const rows = [{key:'a', text:'Insurance', category:'Docs'}, {key:'b', text:' insurance ', category:'docs'}, {key:'c', text:'Insurance', category:'Car'}];
    assert.deepEqual(uniqueChecklist(rows).map(i => i.keys), [['a','b'],['c']]);
    assert.equal(rows.length, 3);
});
