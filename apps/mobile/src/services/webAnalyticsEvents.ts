/**
 * Lista ÚNICA dos eventos enviados ao painel Analytics da Vercel.
 *
 * Regra: nunca incluir nome, e-mail, telefone, id de usuário, id de pedido nem
 * texto digitado pela pessoa. Só o código do roteiro (o mesmo da página pública)
 * e opções fixas da tela. Os nomes aparecem no painel como estão aqui; renomear
 * um evento separa o histórico dele em dois.
 */
export type WebEvents = {
    'Clicou em comprar': { roteiro: string; origem: 'roteiro' | 'carrinho'; logado: boolean; destino?: string };
    'Adicionou ao carrinho': { roteiro: string };
    'Preencheu dados da compra': { roteiro: string };
    'Foi para o pagamento': { roteiro: string };
    'Compra concluída': { roteiro: string; gratis: boolean };
    'Pediu suporte': { categoria: string };
    'Compartilhou roteiro': { meio: 'link copiado' | 'menu do aparelho' };
    'Criou conta': undefined;
    'Enviou roteiro para análise': undefined;
    'Enviou avaliação': undefined;
};

export type WebEventName = keyof WebEvents;
export type WebEventProps<N extends WebEventName> =
    WebEvents[N] extends undefined ? [] : [props: WebEvents[N]];

/**
 * Tira do endereço tudo depois de `?` ou `#` antes de enviar à Vercel.
 * Necessário: o checkout leva nome, e-mail e telefone na URL, e o link de
 * redefinir senha leva o token.
 */
export function sanitizeAnalyticsUrl(url: string): string {
    return url.split(/[?#]/)[0];
}

/** Segmentos do Expo Router → rota do painel: ['(tabs)', 'itinerary', '[id]'] vira '/itinerary/[id]'. */
export function routeFromSegments(segments: readonly string[]): string {
    return '/' + segments.filter((part) => !/^\(.*\)$/.test(part)).join('/');
}
