/**
 * VAMO Mobile — AuthContext
 * Gerencia sessão real do usuário via secureSession
 * (SecureStore no nativo, AsyncStorage no web).
 * Sem mock, sem usuário fantasma.
 */

import React, {
    createContext,
    useContext,
    useState,
    useEffect,
    useCallback,
    useRef,
    ReactNode,
} from 'react';
import {
    loginWithEmail,
    registerWithEmail,
    refreshAccessToken,
    logoutRemote,
    fetchMe,
    type TravelerSession,
} from '../services/auth';
import {
    getSession as getStoredSession,
    setSession as setStoredSession,
    removeSession as removeStoredSession,
} from '../utils/secureSession';
import { setAuthRefresher, setOnUnauthorized, getTravelerTermsVersion } from '../services/api';
import { needsLegalReaccept } from '@vamo/shared/legal';

/** Lê o travelerId do access token sem validar a assinatura. Só decide se o 401 ainda é da sessão atual. */
function travelerIdFromAccessToken(token: string): string | null {
    const payload = token.split('.')[1];
    if (!payload) return null;
    try {
        const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
        const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
        const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
        let bits = 0;
        let bitCount = 0;
        const bytes: number[] = [];
        for (const char of padded) {
            if (char === '=') break;
            const value = alphabet.indexOf(char);
            if (value < 0) return null;
            bits = (bits << 6) | value;
            bitCount += 6;
            if (bitCount >= 8) {
                bitCount -= 8;
                bytes.push((bits >> bitCount) & 0xff);
            }
        }
        const json = decodeURIComponent(bytes.map((b) => `%${b.toString(16).padStart(2, '0')}`).join(''));
        const parsed = JSON.parse(json) as { travelerId?: unknown };
        return typeof parsed.travelerId === 'string' ? parsed.travelerId : null;
    } catch {
        return null;
    }
}

// ─── Types ─────────────────────────────────────────────────────
export interface AuthUser {
    travelerId: string;
    creatorId: string | null;
    name: string;
    email: string;
    avatar: string | null;
    coverUrl: string | null;
    verificationLevel: string | null;
    phone: string | null;
    cpf: string | null;
    termsVersion: string | null;
}

interface AuthContextType {
    user: AuthUser | null;
    accessToken: string | null;
    isLoading: boolean;      // aguardando hidratação inicial
    isAuthenticated: boolean;
    login: (email: string, password: string) => Promise<void>;
    register: (params: {
        name: string;
        email: string;
        password: string;
        profileName?: string;
        cpf?: string;
        phone?: string;
        acceptTerms: true;
    }) => Promise<void>;
    logout: () => Promise<void>;
    /** Atualiza o usuário localmente (ex.: após upload de avatar/cover).
     *  Não toca no backend — chame o endpoint apropriado antes e passe o
     *  retorno aqui para refletir na UI sem precisar de re-login. */
    updateUser: (patch: Partial<AuthUser>) => void;
    /** True when the signed-in traveler must accept the current LEGAL_VERSION. */
    needsTermsReaccept: boolean;
    markTermsAccepted: (version: string) => void;
}

// ─── Context ───────────────────────────────────────────────────
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// ─── Provider ──────────────────────────────────────────────────
export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<AuthUser | null>(null);
    const [accessToken, setAccessToken] = useState<string | null>(null);
    // Token atual também numa ref: o logout é estável (useCallback sem deps) e
    // precisa do valor mais recente para revogar a sessão no servidor.
    const accessTokenRef = useRef<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [termsVersion, setTermsVersion] = useState<string | null>(null);

    // ── Hidratar sessão salva no storage ─────────────────────
    useEffect(() => {
        (async () => {
            try {
                const session = await getStoredSession();
                if (!session) {
                    console.log('[auth] sem sessão salva — estado deslogado');
                    return;
                }

                console.log('[auth] sessão encontrada, travelerId:', session.traveler?.id);

                // Tenta usar o accessToken atual para validar com /me
                const me = await fetchMe(session.accessToken);

                if (me) {
                    console.log('[auth] sessão válida — carregando usuário:', me.traveler.email);
                    applySession(session.accessToken, session.refreshToken, me.traveler, me.creator);
                    return;
                }

                // Token expirou — tenta refresh
                console.log('[auth] accessToken expirado, tentando refresh...');
                const tokens = await refreshAccessToken(session.refreshToken);
                if (tokens) {
                    // Refresh é rotativo: o refreshToken antigo deixou de valer.
                    const updatedSession: TravelerSession = { ...session, ...tokens };
                    await setStoredSession(updatedSession);
                    const me2 = await fetchMe(tokens.accessToken);
                    if (me2) {
                        console.log('[auth] sessão renovada — usuário:', me2.traveler.email);
                        applySession(tokens.accessToken, tokens.refreshToken, me2.traveler, me2.creator);
                        return;
                    }
                }

                // Sessão inválida — limpar
                console.warn('[auth] sessão inválida — limpando storage');
                await removeStoredSession();
            } catch (err) {
                console.error('[auth] erro ao hidratar sessão:', err);
            } finally {
                setIsLoading(false);
            }
        })();
    }, []);

    function applySession(
        token: string,
        _refreshToken: string,
        traveler: TravelerSession['traveler'],
        creator: TravelerSession['creator'],
    ) {
        setAccessToken(token);
        accessTokenRef.current = token;
        setUser({
            travelerId: traveler.id,
            creatorId: creator?.id ?? null,
            name: traveler.name,
            email: traveler.email,
            avatar: traveler.avatar,
            coverUrl: traveler.coverUrl ?? null,
            verificationLevel: creator?.verificationLevel ?? null,
            phone: traveler.phone ?? null,
            cpf: traveler.cpf ?? null,
            termsVersion: (traveler as { termsVersion?: string | null }).termsVersion ?? null,
        });
        setTermsVersion((traveler as { termsVersion?: string | null }).termsVersion ?? null);
        console.log('[auth] usuário aplicado:', {
            travelerId: traveler.id,
            creatorId: creator?.id,
            email: traveler.email,
        });
    }

    // ── Login ────────────────────────────────────────────────
    const login = useCallback(async (email: string, password: string) => {
        const session = await loginWithEmail(email, password);

        // Persistir no storage (SecureStore no nativo, AsyncStorage no web)
        await setStoredSession(session);

        applySession(session.accessToken, session.refreshToken, session.traveler, session.creator);
        try {
            const version = await getTravelerTermsVersion(session.accessToken);
            setTermsVersion(version);
            setUser((current) => (current ? { ...current, termsVersion: version } : current));
        } catch {
            // Sem /me a barreira usa o que o login já trouxe.
        }
    }, []);

    // ── Registro ─────────────────────────────────────────────
    const register = useCallback(async (params: Parameters<AuthContextType['register']>[0]) => {
        const session = await registerWithEmail(params);
        await setStoredSession(session);
        applySession(session.accessToken, session.refreshToken, session.traveler, session.creator);
        try {
            const version = await getTravelerTermsVersion(session.accessToken);
            setTermsVersion(version);
            setUser((current) => (current ? { ...current, termsVersion: version } : current));
        } catch {
            // Sem /me a barreira usa o que o cadastro já trouxe.
        }
    }, []);

    // ── Update local user (avatar/cover post-upload, etc.) ──
    const updateUser = useCallback((patch: Partial<AuthUser>) => {
        setUser((current) => (current ? { ...current, ...patch } : current));
    }, []);

    // ── Logout ───────────────────────────────────────────────
    const logout = useCallback(async () => {
        console.log('[auth] logout — limpando sessão');
        // Revoga no servidor antes de apagar o token local.
        await logoutRemote(accessTokenRef.current);
        accessTokenRef.current = null;
        await removeStoredSession();
        setUser(null);
        setAccessToken(null);
        setTermsVersion(null);
    }, []);

    // ── 401 global (token expirado/inválido) ─────────────────
    // O client de API (services/api.ts) dispara este callback APENAS quando
    // uma requisição que ENVIOU Authorization recebeu 401 — sessão morta.
    // Desloga para o app voltar a um estado consistente.
    useEffect(() => {
        // One refresh at a time. Parallel 401s must share the same call:
        // the refresh token rotates, and a second use of the old one signs the traveler out.
        let refreshInFlight: { travelerId: string; promise: Promise<string | null> } | null = null;
        setAuthRefresher((failedAccessToken) => {
            const failedTravelerId = travelerIdFromAccessToken(failedAccessToken);
            if (refreshInFlight && failedTravelerId && refreshInFlight.travelerId === failedTravelerId) {
                return refreshInFlight.promise;
            }
            const promise = (async () => {
                const session = await getStoredSession();
                if (!session?.refreshToken) return null;
                // The 401 belongs to the token that was sent. If another traveler
                // is signed in now, do not refresh or retry as that account.
                const failedTravelerId = travelerIdFromAccessToken(failedAccessToken);
                if (!failedTravelerId || failedTravelerId !== session.traveler?.id) {
                    throw new Error('session-changed');
                }
                // Temporary failure (network/5xx) throws so the API client does not log out.
                const tokens = await refreshAccessToken(session.refreshToken);
                const latest = await getStoredSession();
                // Logout or a new login happened while this refresh was in flight.
                // Do not write the previous session back, and do not treat that as a dead session.
                if (!latest) return null;
                if (latest.refreshToken !== session.refreshToken) {
                    // Same traveler, token already rotated by another refresh: retry with that token.
                    // A different traveler signed in: do not retry the old request as the new account.
                    if (latest.traveler?.id && latest.traveler.id === session.traveler?.id && latest.accessToken) {
                        return latest.accessToken;
                    }
                    throw new Error('session-changed');
                }
                if (!tokens) return null;
                await setStoredSession({ ...session, ...tokens });
                accessTokenRef.current = tokens.accessToken;
                setAccessToken(tokens.accessToken);
                return tokens.accessToken;
            })().finally(() => {
                if (refreshInFlight?.promise === promise) refreshInFlight = null;
            });
            if (failedTravelerId) refreshInFlight = { travelerId: failedTravelerId, promise };
            return promise;
        });
        setOnUnauthorized(() => {
            console.warn('[auth] 401 em chamada autenticada — sessão expirada, deslogando');
            logout().catch((err) => console.error('[auth] erro ao deslogar após 401:', err));
        });
        return () => {
            setAuthRefresher(null);
            setOnUnauthorized(null);
        };
    }, [logout]);

    const markTermsAccepted = useCallback((version: string) => {
        setTermsVersion(version);
        setUser((current) => (current ? { ...current, termsVersion: version } : current));
    }, []);

    return (
        <AuthContext.Provider value={{
            user,
            accessToken,
            isLoading,
            isAuthenticated: !!user,
            login,
            register,
            logout,
            updateUser,
            needsTermsReaccept: !!user && needsLegalReaccept(termsVersion),
            markTermsAccepted,
        }}>
            {children}
        </AuthContext.Provider>
    );
}

// ─── Hook ──────────────────────────────────────────────────────
export function useAuth(): AuthContextType {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
    return ctx;
}

export default useAuth;
