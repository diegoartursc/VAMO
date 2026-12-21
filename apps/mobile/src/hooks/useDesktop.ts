/**
 * Fonte única do layout de computador (web largo).
 *
 * Regra: nada aqui muda o celular nem o app nativo. As telas aplicam os estilos
 * devolvidos por este hook POR CIMA dos estilos que já têm; fora do desktop
 * eles são `null`, então a tela fica exatamente como era.
 */
import { Platform, StyleSheet, useWindowDimensions, ViewStyle } from 'react-native';

/** A partir desta largura, no navegador, vale o layout de computador. */
export const DESKTOP_BREAKPOINT = 920;

/** Largura máxima do conteúdo por tipo de tela. */
export const DESKTOP_WIDTH = {
    /** Formulários, confirmações e estados vazios. */
    form: 640,
    /** Textos corridos e listas simples. */
    reading: 860,
    /** Detalhes longos com cartões (roteiro comprado, recebimentos). */
    detail: 1000,
    /** Listagens, painéis e detalhes de roteiro. */
    page: 1240,
} as const;

/** Fundo das páginas no computador: o mesmo creme da Home. */
export const DESKTOP_BACKGROUND = '#fbfaf6';

/** Barra de rolagem do navegador: a janela é maior que o espaço real da página. */
const SCROLLBAR_ALLOWANCE = 17;

/** Largura de cada item numa grade que enche a linha sem estourar. */
export function getGridItemWidth(available: number, minItemWidth: number, gap: number): number {
    const columns = Math.max(1, Math.floor((available + gap) / (minItemWidth + gap)));
    return Math.floor((available - gap * (columns - 1)) / columns);
}

export function isDesktopWidth(width: number, os: string = Platform.OS): boolean {
    return os === 'web' && Number.isFinite(width) && width >= DESKTOP_BREAKPOINT;
}

export function useDesktop(size: keyof typeof DESKTOP_WIDTH = 'page') {
    const { width } = useWindowDimensions();
    const isDesktop = isDesktopWidth(width);
    const maxWidth = DESKTOP_WIDTH[size];
    const content: ViewStyle | null = isDesktop
        ? { width: '100%', maxWidth, alignSelf: 'center' }
        : null;
    return {
        isDesktop,
        windowWidth: width,
        /** Largura útil do conteúdo centralizado (cálculo de grades). */
        contentWidth: isDesktop ? Math.min(width - SCROLLBAR_ALLOWANCE, maxWidth) : width,
        /** Aplicar no contentContainerStyle: centraliza sem encolher a área de rolagem. */
        content,
        /** Aplicar no container da tela. */
        page: isDesktop ? { backgroundColor: DESKTOP_BACKGROUND } : null,
    };
}

/** Faixa de título das telas principais: continua a cor do menu do topo. */
export const DESKTOP_BAND_COLORS = ['#11323b', '#1b4d54'] as const;

/** Estilos compartilhados do computador, na linguagem visual da Home V6. */
export const desktopStyles = StyleSheet.create({
    title: {
        fontFamily: 'VamoDisplay', fontSize: 42, lineHeight: 48, fontWeight: '400', letterSpacing: -1,
        color: '#102e37',
    },
    titleOnBand: {
        fontFamily: 'VamoDisplay', fontSize: 44, lineHeight: 50, fontWeight: '400', letterSpacing: -1,
        color: '#fff',
    },
    sectionTitle: {
        fontFamily: 'VamoDisplay', fontSize: 30, lineHeight: 36, fontWeight: '400', letterSpacing: -0.5,
        color: '#102e37',
    },
    band: { paddingTop: 36, paddingBottom: 36, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch', gap: 20 },
    /** Painéis que sobem do rodapé no celular viram janelas centralizadas. */
    sheet: {
        width: '100%', maxWidth: 560, height: 'fit-content', top: 0, margin: 'auto', borderRadius: 24,
    } as unknown as ViewStyle,
    noTopRadius: { borderTopLeftRadius: 0, borderTopRightRadius: 0 },
});
