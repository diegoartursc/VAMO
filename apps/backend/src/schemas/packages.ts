import { z } from 'zod';
import { BASE_CURRENCY } from '@vamo/shared/itinerary';

/**
 * Zod schemas for package validation
 * Used in POST /api/packages and PUT /api/packages/:id
 *
 * Base has no first-level `.default()` so `Update = base.partial()` does not
 * fill missing keys (Zod 4 applies defaults through `.partial()`).
 */

const PackageBaseSchema = z.object({
    agencyId: z.string().min(1, 'agencyId is required'),
    title: z.string().min(3, 'Title must be at least 3 characters').max(200, 'Title max 200 chars'),
    destination: z.string().min(2, 'Destination required'),
    country: z.string().min(2, 'Country required'),
    description: z.string().min(10, 'Description must be at least 10 characters'),
    fullDescription: z.string().optional(),
    emotionalIntro: z.string().optional(),
    duration: z.number().int().positive('Duration must be positive'),
    priceMin: z.number().positive('Price must be positive'),
    priceMax: z.number().positive('Price must be positive').optional(),
    currency: z.enum(['AUD', 'USD', 'EUR', 'GBP', 'BRL']),
    continent: z.string().optional(),
    airport: z.string().optional(),
    multiDestination: z.boolean(),
    additionalCities: z.array(z.string()),
    travelStyles: z.array(z.string()).max(3, 'Max 3 travel styles'),
    categories: z.array(z.string()).max(5, 'Max 5 categories'),
    includes: z.array(z.string()),
    inclusions: z.array(z.string()),
    includedItems: z.array(z.string()),
    routeDetails: z.any().optional(),
    highlights: z.array(z.string()),
    perfectFor: z.array(z.string()),
    notRecommendedFor: z.array(z.string()),
    importantInfo: z.array(z.string()),
    cancellationPolicy: z.string().optional(),
    hasFreeCancellation: z.boolean(),
    isAllInclusive: z.boolean(),
    featured: z.boolean(),
    whatsappOfficial: z.string().optional(),
    autoMessage: z.string().optional(),
    voucherUrl: z.string().url().optional(),
    eticketUrl: z.string().url().optional(),
    requiredDocuments: z.array(z.string()),
    promoPrice: z.number().positive().optional(),
    installments: z.number().int().positive().optional(),
    status: z.enum(['ACTIVE', 'DRAFT', 'REJECTED']),
});

const packageShape = PackageBaseSchema.shape;

export const CreatePackageSchema = z.object({
    ...packageShape,
    currency: packageShape.currency.default(BASE_CURRENCY as 'USD'),
    multiDestination: packageShape.multiDestination.default(false),
    additionalCities: packageShape.additionalCities.default([]),
    includes: packageShape.includes.default([]),
    inclusions: packageShape.inclusions.default([]),
    includedItems: packageShape.includedItems.default([]),
    highlights: packageShape.highlights.default([]),
    perfectFor: packageShape.perfectFor.default([]),
    notRecommendedFor: packageShape.notRecommendedFor.default([]),
    importantInfo: packageShape.importantInfo.default([]),
    hasFreeCancellation: packageShape.hasFreeCancellation.default(false),
    isAllInclusive: packageShape.isAllInclusive.default(false),
    featured: packageShape.featured.default(false),
    requiredDocuments: packageShape.requiredDocuments.default([]),
    status: packageShape.status.default('ACTIVE'),
});

export const UpdatePackageSchema = PackageBaseSchema.partial();

export type CreatePackageInput = z.infer<typeof CreatePackageSchema>;
export type UpdatePackageInput = z.infer<typeof UpdatePackageSchema>;
