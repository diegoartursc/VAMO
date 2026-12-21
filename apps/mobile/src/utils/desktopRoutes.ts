/**
 * Rotas que NÃO recebem o cabeçalho padrão do computador: ou já trazem o
 * próprio (Home, login) ou são fluxos em que sair pelo menu perderia trabalho
 * (criação e prévia do roteiro, entrada do roteirista).
 */
const OWN_HEADER = new Set([
    '/', '/welcome',
    '/login', '/register', '/forgot-password', '/reset-password',
    '/new-itinerary', '/itinerary-preview', '/become-creator',
]);

export function hasOwnDesktopHeader(pathname: string): boolean {
    const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
    return OWN_HEADER.has(clean || '/');
}
