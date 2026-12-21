/**
 * Decide se quem abriu a Home deve ver antes a página de boas-vindas.
 *
 * Regras:
 *  - só no navegador (quem instalou o app já sabe o que é a VAMO);
 *  - só para quem chegou pela Home, nunca por um link direto de roteiro;
 *  - nunca para quem tem sessão salva;
 *  - some depois que a pessoa entra no app uma vez neste navegador.
 *
 * A leitura é síncrona (localStorage) de propósito: com AsyncStorage a Home
 * piscaria na tela antes da troca.
 */
export const WELCOME_SEEN_KEY = '@vamo_welcome_seen';
/** Mesma chave que utils/secureSession.ts usa no web. */
export const WEB_SESSION_KEY = '@vamo_session';

export interface ReadableStorage {
    getItem(key: string): string | null;
}

export function shouldShowWelcome(landingPath: string | null, storage: ReadableStorage | null): boolean {
    if (!storage || landingPath !== '/') return false;
    try {
        return !storage.getItem(WELCOME_SEEN_KEY) && !storage.getItem(WEB_SESSION_KEY);
    } catch {
        // Navegador com armazenamento bloqueado: não dá para lembrar da visita,
        // então não prende a pessoa na página de boas-vindas.
        return false;
    }
}

const isBrowser = typeof window !== 'undefined' && typeof window.location !== 'undefined';

/**
 * Endereço em que a pessoa abriu o site; não muda ao navegar dentro do app.
 * app/_layout.tsx importa este arquivo para a leitura acontecer na abertura do
 * site: as telas só são carregadas quando alguém navega até elas.
 */
const landingPath: string | null = isBrowser ? window.location.pathname ?? null : null;

function browserStorage(): Storage | null {
    try {
        return isBrowser ? window.localStorage ?? null : null;
    } catch {
        return null;
    }
}

/** Vale até recarregar a página, mesmo se o navegador recusar a gravação. */
let seenThisVisit = false;

export function isFirstVisit(): boolean {
    return !seenThisVisit && shouldShowWelcome(landingPath, browserStorage());
}

export function markWelcomeSeen(): void {
    seenThisVisit = true;
    try {
        browserStorage()?.setItem(WELCOME_SEEN_KEY, '1');
    } catch {
        // Gravação recusada: seenThisVisit evita prender a pessoa nesta visita.
    }
}
