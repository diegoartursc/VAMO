/**
 * Contrato do VamoConfirmHost: no iOS o diálogo raiz não pode ser um Modal,
 * porque o iOS não abre um segundo Modal com outro aberto ou fechando.
 * Sem runner de componentes no projeto, travamos a estrutura do código.
 * Isto NÃO substitui o teste em aparelho.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const code = readFileSync(join(here, 'VamoConfirmHost.tsx'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');

test('iOS desenha o diálogo raiz no FullWindowOverlay, fora de Modal', () => {
    assert.match(
        code,
        /nested \? null : Platform\.OS === 'ios' \? \(\s*dialog \? <FullWindowOverlay>\{dialog\}<\/FullWindowOverlay> : null\s*\) : \(\s*<Modal/,
    );
});

test('Android e web mantêm um único Modal com o botão voltar', () => {
    assert.equal(code.match(/<Modal/g)?.length, 1);
    assert.match(code, /onRequestClose=\{\(\) => close\(false\)\}/);
});
