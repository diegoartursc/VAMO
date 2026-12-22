/**
 * Rotas que NÃO recebem o cabeçalho padrão do computador: ou já trazem o
 * próprio (Home, boas-vindas) ou são fluxos em que sair pelo menu perderia
 * trabalho (criação e prévia do roteiro).
 */
const OWN_HEADER = new Set([
    '/', '/welcome',
    '/new-itinerary', '/itinerary-preview',
]);

export function hasOwnDesktopHeader(pathname: string): boolean {
    const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
    return OWN_HEADER.has(clean || '/');
}
