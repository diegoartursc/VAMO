/**
 * Breakpoints e contagens do layout desktop.
 *   npx tsx --test apps/mobile/src/layout/breakpoints.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    WIDE_BREAKPOINT,
    DASHBOARD_MAX_WIDTH,
    READING_MAX_WIDTH,
    FORM_MAX_WIDTH,
    getDesktopHomeCardCount,
    getItineraryGridColumns,
} from './breakpoints';
import {
    WIDE_BREAKPOINT as dashboardWide,
    DASHBOARD_MAX_WIDTH as dashboardMax,
} from '../features/creator/dashboard/types';
import { isMinimalDesktopHeaderPath, desktopNavKeyFromPath } from './desktopChrome';

test('os números combinados continuam 900 / 1160 / 720 / 440', () => {
    assert.equal(WIDE_BREAKPOINT, 900);
    assert.equal(DASHBOARD_MAX_WIDTH, 1160);
    assert.equal(READING_MAX_WIDTH, 720);
    assert.equal(FORM_MAX_WIDTH, 440);
});

test('o Portal do Roteirista reexporta os mesmos breakpoints', () => {
    assert.equal(dashboardWide, WIDE_BREAKPOINT);
    assert.equal(dashboardMax, DASHBOARD_MAX_WIDTH);
});

test('Home desktop: 3 cards a 1024 e 4 a 1440', () => {
    assert.equal(getDesktopHomeCardCount(899), 1);
    assert.equal(getDesktopHomeCardCount(900), 3);
    assert.equal(getDesktopHomeCardCount(1024), 3);
    assert.equal(getDesktopHomeCardCount(1439), 3);
    assert.equal(getDesktopHomeCardCount(1440), 4);
    assert.equal(getDesktopHomeCardCount(1920), 4);
});

test('grade de roteiros: 1 no mobile, 2 perto de 900, 3 a partir de 1024', () => {
    assert.equal(getItineraryGridColumns(390), 1);
    assert.equal(getItineraryGridColumns(768), 1);
    assert.equal(getItineraryGridColumns(900), 2);
    assert.equal(getItineraryGridColumns(1023), 2);
    assert.equal(getItineraryGridColumns(1024), 3);
    assert.equal(getItineraryGridColumns(1440), 3);
});

test('login e checkout usam header mínimo; o resto destaca o destino certo', () => {
    assert.equal(isMinimalDesktopHeaderPath('/login'), true);
    assert.equal(isMinimalDesktopHeaderPath('/checkout/itinerary-contact'), true);
    assert.equal(isMinimalDesktopHeaderPath('/'), false);
    assert.equal(desktopNavKeyFromPath('/'), 'search');
    assert.equal(desktopNavKeyFromPath('/saved'), 'saved');
    assert.equal(desktopNavKeyFromPath('/cart'), 'cart');
    assert.equal(desktopNavKeyFromPath('/profile'), 'profile');
    assert.equal(desktopNavKeyFromPath('/help'), 'profile');
});
