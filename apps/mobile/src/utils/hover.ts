/**
 * Resposta ao mouse no navegador, igual ao protótipo da Home V6. O CSS fica em
 * app/_layout.tsx; aqui só se marca o tipo do elemento. No app nativo não faz nada.
 *   chip: atalhos translúcidos sobre foto · card: cartão com capa (a foto aproxima)
 *   button: botão cheio (escurece)
 */
import { Platform } from 'react-native';

export function hover(kind: 'chip' | 'card' | 'button'): object {
    return Platform.OS === 'web' ? { dataSet: { hover: kind } } : {};
}

/** A parte do cartão que aproxima quando o mouse passa. */
export function hoverZoom(): object {
    return Platform.OS === 'web' ? { dataSet: { hoverzoom: 'true' } } : {};
}
