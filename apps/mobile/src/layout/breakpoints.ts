/**
 * Breakpoints e larguras do layout largo (web/desktop).
 *
 * Fonte única: o Portal do Roteirista já usava 900 / 1160. O app do
 * viajante passa a ler daqui. Abaixo de WIDE_BREAKPOINT o layout
 * permanece o de hoje (barra inferior, conteúdo em largura total).
 */

/** A partir desta largura tratamos como layout "desktop/web largo". */
export const WIDE_BREAKPOINT = 900;

/** Largura máxima das páginas (vitrine, listas, dashboards). */
export const DASHBOARD_MAX_WIDTH = 1160;

/** Leitura e listas simples. */
export const READING_MAX_WIDTH = 720;

/** Formulários curtos. */
export const FORM_MAX_WIDTH = 440;

/** Altura da barra superior fixa no desktop. */
export const DESKTOP_HEADER_HEIGHT = 64;

/** Coluna de compra na página de venda. */
export const SALE_SIDEBAR_WIDTH = 340;

export type PageContainerWidth = 'page' | 'reading' | 'form';

export const PAGE_CONTAINER_MAX_WIDTH: Record<PageContainerWidth, number> = {
    page: DASHBOARD_MAX_WIDTH,
    reading: READING_MAX_WIDTH,
    form: FORM_MAX_WIDTH,
};

/** Quantos cards de roteiro a Home mostra por vez no desktop. */
export function getDesktopHomeCardCount(windowWidth: number): number {
    if (windowWidth >= 1440) return 4;
    if (windowWidth >= WIDE_BREAKPOINT) return 3;
    return 1;
}

/**
 * Colunas da grade de roteiros (lista e perfil do criador).
 * Perto de 900px: 2. A partir de 1024px: 3.
 */
export function getItineraryGridColumns(windowWidth: number): number {
    if (windowWidth < WIDE_BREAKPOINT) return 1;
    if (windowWidth < 1024) return 2;
    return 3;
}
