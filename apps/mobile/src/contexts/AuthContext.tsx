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
import { setOnUnauthorized } from '../services/api';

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
    const previousToken = useRef<string | null>(null);
    const [isLoading, setIsLoading] = useState(true);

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
        previousToken.current = null;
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
        });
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
    }, []);

    // ── Registro ─────────────────────────────────────────────
    const register = useCallback(async (params: Parameters<AuthContextType['register']>[0]) => {
        const session = await registerWithEmail(params);
        await setStoredSession(session);
        applySession(session.accessToken, session.refreshToken, session.traveler, session.creator);
    }, []);

    // ── Update local user (avatar/cover post-upload, etc.) ──
    const updateUser = useCallback((patch: Partial<AuthUser>) => {
        setUser((current) => (current ? { ...current, ...patch } : current));
    }, []);

    // ── Logout ───────────────────────────────────────────────
    const logout = useCallback(async () => {
        console.log('[auth] logout — limpando sessão');
        const expired = accessTokenRef.current;
        accessTokenRef.current = null;
        previousToken.current = null;
        setUser(null);
        setAccessToken(null);
        await Promise.all([removeStoredSession(), logoutRemote(expired)]);
    }, []);

    useEffect(() => {
        let pending: {token:string; task:Promise<string|null>}|undefined;
        const renew = async (token:string) => {
            const session = await getStoredSession();
            if(!session || session.traveler.id !== user?.travelerId || accessTokenRef.current !== token) return null;
            // Other clients (uploads and Trip Center) may already have rotated it.
            const tokens = session.accessToken !== token ? session : await refreshAccessToken(session.refreshToken);
            if(accessTokenRef.current !== token) return null;
            const latest = await getStoredSession();
            if(accessTokenRef.current !== token || latest?.traveler.id !== session.traveler.id) return null;
            if(!tokens){
                if(latest.accessToken === token) await logout();
                return null;
            }
            if(latest.accessToken===token) await setStoredSession({...latest,accessToken:tokens.accessToken,refreshToken:tokens.refreshToken});
            if(accessTokenRef.current!==token)return null;
            previousToken.current=token;
            accessTokenRef.current=latest.accessToken===token?tokens.accessToken:latest.accessToken;
            setAccessToken(accessTokenRef.current);
            return accessTokenRef.current;
        };
        setOnUnauthorized(async (token,retried)=>{
            if(!token || !user)return null;
            if(token!==accessTokenRef.current)return !retried && previousToken.current===token ? accessTokenRef.current : null;
            if(retried){await logout();return null;}
            if(pending?.token===token)return pending.task;
            pending={token,task:renew(token)};
            try{return await pending.task}finally{if(pending?.token===token)pending=undefined}
        });
        return () => setOnUnauthorized(null);
    }, [logout,user?.travelerId]);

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
