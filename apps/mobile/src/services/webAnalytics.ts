/**
 * Vercel Web Analytics no app Android/iOS: não faz nada.
 * A versão do navegador está em `webAnalytics.web.ts`; o Metro escolhe sozinho.
 */
import type { WebEventName, WebEventProps } from './webAnalyticsEvents';

export function startWebAnalytics(): void {}

export function trackPageView(_route: string, _path: string): void {}

export function trackWebEvent<N extends WebEventName>(_name: N, ..._props: WebEventProps<N>): void {}

export function trackWebEventOnce<N extends WebEventName>(
    _onceKey: string,
    _name: N,
    ..._props: WebEventProps<N>
): void {}
