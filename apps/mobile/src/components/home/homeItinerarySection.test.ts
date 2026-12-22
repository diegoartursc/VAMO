/**
 * Contrato da Home: um único card de roteiro, as regras de cada seção e a
 * origem de cada clique no analytics.
 *
 *   npx tsx --test apps/mobile/src/components/home/homeItinerarySection.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const ler = (rel: string) => readFileSync(join(here, rel), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
const section = ler('HomeItinerarySection.tsx');
const home = ler('../../../app/(tabs)/index.tsx');

test('a seção usa a grade do card oficial, sem copiar o card', () => {
    assert.ok(section.includes("from '../cards/ItineraryCard'") && /<ItineraryGrid/.test(section));
    for (const proibido of ['useFavorites', 'useCart', 'formatMoney']) {
        assert.ok(!section.includes(proibido), `${proibido} não pode ser reimplementado na seção`);
    }
});

test('seção sem roteiros e sem fallback não renderiza', () => {
    assert.ok(/if \(itineraries\.length === 0 && !fallback\) return null;/.test(section));
});

test('as seções de roteiros da Home usam HomeItinerarySection', () => {
    for (const titulo of ['New itineraries', 'Featured itineraries', 'Continue your search', 'Unforgettable experiences']) {
        assert.ok(home.includes(titulo), `"${titulo}" sumiu da Home`);
    }
    assert.ok(/<HomeItinerarySection/.test(home));
    assert.ok(!/<ItineraryCard/.test(home), 'o card só é renderizado dentro da seção compartilhada');
});

test('cada seção mantém seu seletor, sem repetir roteiro já mostrado', () => {
    for (const seletor of [
        'selectNew(publicItineraries, SECTION_SIZE)',
        'selectFeatured(publicItineraries, SECTION_SIZE)',
        'selectContinueSearch(publicItineraries, searchIntent)',
        'selectUnforgettable(publicItineraries)',
        'withoutRepeats(newItineraries',
        'selectHeroSlides(publicItineraries)',
    ]) assert.ok(home.includes(seletor), `${seletor} ausente`);
});

test('a origem da seção vai para o analytics, sem evento duplicado', () => {
    for (const origem of ['featured', 'new', 'continue_search', 'unforgettable']) {
        assert.ok(home.includes(`'${origem}'`), `origem "${origem}" ausente`);
    }
    assert.equal((home.match(/analytics\.homeItineraryCardClicked/g) ?? []).length, 1, 'o evento deve sair de um handler único');
});

test('a primeira visita ainda passa pela página de boas-vindas', () => {
    assert.ok(/firstVisit \? <Redirect href="\/welcome" \/>/.test(home));
});
