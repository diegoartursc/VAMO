import { BASE_CURRENCY } from '@vamo/shared/itinerary';

/** Moedas de venda com duas casas. A Stripe cobra essas em centavos. */
export const SALE_CURRENCIES = ['AUD', 'USD', 'EUR', 'GBP', 'BRL'] as const;

const SALE_CURRENCY_SET = new Set<string>(SALE_CURRENCIES);

/** Normaliza a moeda de venda. `null` quando o valor não é aceito. */
export function normalizeSaleCurrency(value: unknown): string | null {
    if (value === undefined || value === null || value === '') return BASE_CURRENCY;
    const code = String(value).trim().toUpperCase();
    return SALE_CURRENCY_SET.has(code) ? code : null;
}

/**
 * Valor em unidades menores da Stripe.
 * As moedas de venda aceitas têm duas casas, então o preço é multiplicado por 100.
 * Moeda fora da lista devolve `null` para o checkout recusar, em vez de cobrar 100 vezes.
 */
export function stripeUnitAmount(price: number, currency: string): number | null {
    if (!SALE_CURRENCY_SET.has(currency.toUpperCase())) return null;
    if (!Number.isFinite(price) || price < 0) return null;
    return Math.round(price * 100);
}
