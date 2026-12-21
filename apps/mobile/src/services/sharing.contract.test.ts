/**
 * Contrato de código dos links compartilhados: eles precisam abrir o site
 * publicado (www.vamotrips.com), e não o antigo endereço provisório vamo.app.
 *
 *   npx tsx --test apps/mobile/src/services/sharing.contract.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const sharing = readFileSync(join(here, 'sharing.ts'), 'utf8');
const profile = readFileSync(join(here, '../../app/(tabs)/profile.tsx'), 'utf8');

test('compartilhar roteiro e app usa o domínio publicado do VAMO', () => {
    assert.match(sharing, /WEB_BASE_URL = 'https:\/\/www\.vamotrips\.com'/);
    assert.match(profile, /\$\{WEB_BASE_URL\}/);
    assert.doesNotMatch(sharing + profile, /https:\/\/vamo\.app/);
});
