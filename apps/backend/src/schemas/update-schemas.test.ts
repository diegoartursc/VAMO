/**
 * Zod 4: `.partial()` sobre campos com `.default()` preenche ausentes.
 * Update usa o objeto-base sem defaults de primeiro nível.
 *   cd apps/backend && npx tsx --test src/schemas/update-schemas.test.ts
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASE_CURRENCY } from '@vamo/shared/itinerary';
import { CreatePackageSchema, UpdatePackageSchema } from './packages';
import { CreateItinerarySchema, UpdateItinerarySchema } from './itineraries';

const packageCreateMin = {
    agencyId: 'agency-1',
    title: 'Coastal week',
    destination: 'Sydney',
    country: 'Australia',
    description: 'Ten-day coastal itinerary.',
    duration: 10,
    priceMin: 99,
    travelStyles: ['moderate'],
    categories: ['beach'],
};

const itineraryCreateMin = {
    creatorId: 'creator-1',
    title: 'Coastal week',
    destination: 'Sydney',
    country: 'Australia',
    description: 'Ten-day coastal itinerary.',
    price: 29.9,
    duration: 10,
    travelStyles: ['moderate'],
    categories: ['beach'],
};

test('UpdatePackageSchema.parse({}) devolve {}', () => {
    assert.deepEqual(UpdatePackageSchema.parse({}), {});
});

test('UpdatePackageSchema com um campo devolve só esse campo', () => {
    assert.deepEqual(UpdatePackageSchema.parse({ title: 'Novo' }), { title: 'Novo' });
});

test('UpdatePackageSchema ainda recusa valor inválido', () => {
    assert.throws(() => UpdatePackageSchema.parse({ title: 'AB' }));
    assert.throws(() => UpdatePackageSchema.parse({ status: 'DELETED' }));
});

test('CreatePackageSchema ainda aplica todos os defaults', () => {
    const created = CreatePackageSchema.parse(packageCreateMin);
    assert.equal(created.currency, BASE_CURRENCY);
    assert.equal(created.multiDestination, false);
    assert.deepEqual(created.additionalCities, []);
    assert.deepEqual(created.includes, []);
    assert.deepEqual(created.inclusions, []);
    assert.deepEqual(created.includedItems, []);
    assert.deepEqual(created.highlights, []);
    assert.deepEqual(created.perfectFor, []);
    assert.deepEqual(created.notRecommendedFor, []);
    assert.deepEqual(created.importantInfo, []);
    assert.equal(created.hasFreeCancellation, false);
    assert.equal(created.isAllInclusive, false);
    assert.equal(created.featured, false);
    assert.deepEqual(created.requiredDocuments, []);
    assert.equal(created.status, 'ACTIVE');
    assert.equal(created.title, packageCreateMin.title);
    assert.equal(created.agencyId, packageCreateMin.agencyId);
});

test('UpdateItinerarySchema.parse({}) devolve {}', () => {
    assert.deepEqual(UpdateItinerarySchema.parse({}), {});
});

test('UpdateItinerarySchema com um campo devolve só esse campo', () => {
    assert.deepEqual(UpdateItinerarySchema.parse({ title: 'Novo' }), { title: 'Novo' });
});

test('UpdateItinerarySchema ainda recusa valor inválido', () => {
    assert.throws(() => UpdateItinerarySchema.parse({ title: 'AB' }));
    assert.throws(() => UpdateItinerarySchema.parse({ status: 'DELETED' }));
});

test('CreateItinerarySchema ainda aplica todos os defaults', () => {
    const created = CreateItinerarySchema.parse(itineraryCreateMin);
    assert.equal(created.currency, BASE_CURRENCY);
    assert.deepEqual(created.highlights, []);
    assert.deepEqual(created.inclusions, []);
    assert.deepEqual(created.activeModules, []);
    assert.equal(created.productType, 'DIGITAL');
    assert.equal(created.immediateAccess, true);
    assert.equal(created.lifetimeAccess, true);
    assert.equal(created.offlineDownload, true);
    assert.equal(created.allowPdf, false);
    assert.equal(created.allowShare, true);
    assert.equal(created.featured, false);
    assert.deepEqual(created.images, []);
    assert.deepEqual(created.highlightPhotos, []);
    assert.deepEqual(created.mediaUrls, []);
    assert.equal(created.status, 'PENDING_REVIEW');
    assert.equal(created.title, itineraryCreateMin.title);
    assert.equal(created.creatorId, itineraryCreateMin.creatorId);
});

test('estimatedSpending em Create e Update preserva defaults internos', () => {
    const created = CreateItinerarySchema.parse({
        ...itineraryCreateMin,
        estimatedSpending: { min: 100 },
    });
    assert.equal(created.estimatedSpending?.currency, BASE_CURRENCY);
    assert.deepEqual(created.estimatedSpending?.breakdown, []);
    assert.equal(created.estimatedSpending?.min, 100);

    const updated = UpdateItinerarySchema.parse({ estimatedSpending: { min: 100 } });
    assert.deepEqual(Object.keys(updated).sort(), ['estimatedSpending']);
    assert.equal(updated.estimatedSpending?.currency, BASE_CURRENCY);
    assert.deepEqual(updated.estimatedSpending?.breakdown, []);
    assert.equal(updated.estimatedSpending?.min, 100);
});
