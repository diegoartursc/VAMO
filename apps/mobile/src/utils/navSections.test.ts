import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getSection, hidesBottomNav } from './navSections';

test('cada rota acende a aba do protótipo V6', () => {
    const cases: Array<[string, number]> = [
        ['/', 0], ['/itineraries', 0], ['/itinerary/abc', 0], ['/creator/cr1', 0],
        ['/saved', 1],
        ['/my-trips', 2], ['/purchased-itinerary/x', 2], ['/my-reviews', 2], ['/write-review', 2],
        ['/cart', 3], ['/checkout/itinerary-payment', 3],
        ['/profile', 4], ['/account/security', 4], ['/creator-sales', 4], ['/creators', 4], ['/itinerary-preview', 4], ['/help', 4],
    ];
    for (const [path, section] of cases) assert.equal(getSection(path), section, path);
});

test('a barra de baixo some só onde a tela tem rodapé próprio', () => {
    assert.ok(hidesBottomNav('/new-itinerary'));
    assert.ok(hidesBottomNav('/welcome'));
    for (const path of ['/', '/purchased-itinerary/1', '/checkout/itinerary-contact', '/login']) assert.ok(!hidesBottomNav(path), path);
});
