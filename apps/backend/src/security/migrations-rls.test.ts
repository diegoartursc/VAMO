/**
 * Toda tabela criada por migration precisa ligar RLS (senão a Data API do
 * Supabase a expõe aos papéis anon/authenticated).
 *   cd apps/backend && npx tsx --import ./src/test/setup.ts --test src/security/migrations-rls.test.ts
 */
import '../test/setup';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';

const DIR = path.join(__dirname, '../../prisma/migrations');
// Antes desta data o RLS das tabelas foi ligado direto no Supabase.
const SINCE = '20260924';

test('tabelas criadas por migration têm RLS ligado', () => {
    const sql = fs.readdirSync(DIR).filter((d) => /^\d{14}_/.test(d)).sort()
        .map((d) => ({ d, text: fs.readFileSync(path.join(DIR, d, 'migration.sql'), 'utf8') }));
    const all = sql.map((m) => m.text).join('\n');
    const created = sql.filter((m) => m.d >= SINCE)
        .flatMap((m) => [...m.text.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?"(\w+)"/g)].map((x) => x[1]));
    assert.ok(created.includes('currency_rates'));
    const missing = created.filter((t) => !new RegExp(`ALTER TABLE "${t}" ENABLE ROW LEVEL SECURITY`).test(all));
    assert.deepEqual(missing, []);
});
