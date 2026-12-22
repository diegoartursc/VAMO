/**
 * Qual aba do menu fica acesa em cada rota. Mesma regra do protótipo V6
 * (polish() em edition.js), usada pelo menu do topo, pela barra de baixo e
 * pelo rótulo ao lado de "Back".
 */
export const SECTION_PATHS = ['/', '/saved', '/my-trips', '/cart', '/profile'] as const;
export const SECTION_NAMES = ['Explore', 'Favorites', 'My itineraries', 'Checkout', 'Account'] as const;

export function getSection(pathname: string): number {
    const p = pathname || '/';
    if (/^\/(cart|checkout)/.test(p)) return 3;
    if (/^\/(my-|purchased-|booking-|quote-details|write-review)/.test(p)) return 2;
    if (p.startsWith('/saved')) return 1;
    if (p === '/' || /^\/(itineraries|itinerary\/|package|availability|creator\/)/.test(p)) return 0;
    return 4;
}

/** Rotas sem a barra de baixo no celular: telas de entrada com ação própria no rodapé. */
export function hidesBottomNav(pathname: string): boolean {
    return /^\/(welcome|new-itinerary|itinerary-preview)(\/|$)/.test(pathname);
}
