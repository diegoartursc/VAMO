/**
 * Vercel Web Analytics no navegador: conta visitas e os cliques da lista em
 * `webAnalyticsEvents.ts`. Só envia algo no site publicado; em desenvolvimento
 * o pacote apenas escreve os eventos no console.
 *
 * Docs: https://vercel.com/docs/analytics/package
 */
import { inject, track } from '@vercel/analytics';
import { sanitizeAnalyticsUrl, type WebEventName, type WebEventProps } from './webAnalyticsEvents';

/** Chamar uma única vez, no layout raiz. */
export function startWebAnalytics(): void {
    inject({
        mode: __DEV__ ? 'development' : 'production',
        beforeSend: (event) => ({ ...event, url: sanitizeAnalyticsUrl(event.url) }),
    });
}

/** Medição nunca pode atrapalhar a ação da pessoa: qualquer erro é ignorado. */
export function trackWebEvent<N extends WebEventName>(name: N, ...[props]: WebEventProps<N>): void {
    try {
        track(name, props);
    } catch {
        // sem medição, a tela segue normalmente
    }
}
