/** Rotas em que o header desktop mostra só logo e voltar. */
export function isMinimalDesktopHeaderPath(pathname: string): boolean {
    const path = pathname.split('?')[0] || '/';
    return (
        path === '/login' ||
        path.startsWith('/login/') ||
        path === '/register' ||
        path.startsWith('/register/') ||
        path === '/forgot-password' ||
        path.startsWith('/forgot-password/') ||
        path === '/reset-password' ||
        path.startsWith('/reset-password/') ||
        path === '/checkout' ||
        path.startsWith('/checkout/')
    );
}

export type DesktopNavKey = 'search' | 'saved' | 'my-trips' | 'cart' | 'profile';

export function desktopNavKeyFromPath(pathname: string): DesktopNavKey | null {
    const path = pathname.split('?')[0] || '/';
    if (path === '/' || path === '/index' || path.startsWith('/itineraries') || path.startsWith('/itinerary')) {
        return 'search';
    }
    if (path.startsWith('/saved')) return 'saved';
    if (path.startsWith('/my-trips') || path.startsWith('/purchased-itinerary')) return 'my-trips';
    if (path.startsWith('/cart')) return 'cart';
    if (
        path.startsWith('/profile') ||
        path.startsWith('/account') ||
        path.startsWith('/help') ||
        path.startsWith('/creator') ||
        path.startsWith('/created-itineraries')
    ) {
        return 'profile';
    }
    return null;
}
