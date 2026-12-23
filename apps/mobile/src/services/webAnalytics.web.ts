/**
 * Vercel Web Analytics no navegador: conta visitas e os cliques da lista em
 * `webAnalyticsEvents.ts`. Só envia algo no site publicado; em desenvolvimento
 * o pacote apenas escreve os eventos no console.
 *
 * Docs: https://vercel.com/docs/analytics/package
 */
import { inject, pageview, track } from '@vercel/analytics';
import { sanitizeAnalyticsUrl, type WebEventName, type WebEventProps } from './webAnalyticsEvents';

/** Chamar uma única vez, no layout raiz. */
export function startWebAnalytics(): void {
    inject({
        mode: __DEV__ ? 'development' : 'production',
        // Contamos as páginas em `trackPageView`: a contagem automática não vê a
        // troca de tela dentro das abas (o Expo Router usa replaceState nela).
        disableAutoTrack: true,
        beforeSend: (event) => ({ ...event, url: sanitizeAnalyticsUrl(event.url) }),
    });
}

/** `route` agrupa páginas iguais no painel, ex.: `/itinerary/[id]`. */
export function trackPageView(route: string, path: string): void {
    pageview({ route, path });
}

/** Medição nunca pode atrapalhar a ação da pessoa: qualquer erro é ignorado. */
export function trackWebEvent<N extends WebEventName>(name: N, ...[props]: WebEventProps<N>): void {
    try {
        track(name, props);
    } catch {
        // sem medição, a tela segue normalmente
    }
}

/**
 * Conta o evento uma só vez por `onceKey` neste navegador. Serve para telas que
 * podem ser recarregadas ou reabertas, como a volta do pagamento. A chave fica
 * só no aparelho: nunca é enviada nos eventos.
 */
export function trackWebEventOnce<N extends WebEventName>(
    onceKey: string,
    name: N,
    ...props: WebEventProps<N>
): void {
    const storageKey = `vamo:event-sent:${name}:${onceKey}`;
    try {
        if (window.localStorage.getItem(storageKey)) return;
        window.localStorage.setItem(storageKey, '1');
    } catch {
        // navegador sem armazenamento: melhor contar do que perder a compra
    }
    trackWebEvent(name, ...props);
}
