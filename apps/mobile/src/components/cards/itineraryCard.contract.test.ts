/**
 * Contrato de código do ItineraryCard (card oficial, layout V6).
 *
 * O projeto não tem runner de componentes, então o que dá para garantir
 * automaticamente é a estrutura do código.
 *
 *   npx tsx --test apps/mobile/src/components/cards/itineraryCard.contract.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ler = (nome: string) => readFileSync(join(dirname(fileURLToPath(import.meta.url)), nome), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
const card = ler('ItineraryCard.tsx');
const panel = ler('ItinerarySummaryPanel.tsx');

test('o card mostra lugar, país, duração e preço total', () => {
    for (const dado of ['itinerary.destination', 'itinerary.country', 'itinerary.duration', 'itinerary.price']) {
        assert.ok(card.includes(dado), `${dado} sumiu do card`);
    }
    assert.ok(/formatMoney\(price, itinerary\.currency \|\| BASE_CURRENCY\)/.test(card), 'preço na moeda do roteiro');
});

test('favoritar não abre o roteiro e anuncia o estado', () => {
    assert.ok(/const handleSave[\s\S]{0,120}e\.stopPropagation\?\.\(\)/.test(card));
    assert.ok(/accessibilityState=\{\{ selected: saved \}\}/.test(card));
});

test('roteiro já comprado aparece como "In library"', () => {
    assert.ok(/owned \? '✓ In library'/.test(card));
});

test('a grade tem 4 colunas no computador e 2 no celular', () => {
    assert.ok(/w >= 950 \? 4 : 2/.test(card));
});

test('a capa tem proporção fixa: nunca cresce com a janela', () => {
    assert.ok(/coverWide: \{ aspectRatio:/.test(card) && /coverMobile: \{ aspectRatio:/.test(card));
});

test('a barra Style/Includes usa os dados reais, expande no 1º toque e abre o roteiro no 2º', () => {
    assert.ok(/getCategoryChips\(itinerary\)/.test(card) && /getModuleBadges\(itinerary\)/.test(card));
    assert.ok(/expanded \? onOpen\(\) : setExpanded\(true\)/.test(panel));
    assert.ok(/render\(true\)/.test(panel), 'a versão aberta mostra todos os itens');
    assert.ok(/expanded: \{\s*position: 'absolute'/.test(panel), 'aberta, não empurra o layout em volta');
});

test('sem categorias e sem módulos a barra não aparece', () => {
    assert.ok(/if \(rows\.length === 0\) return null;/.test(panel));
});
