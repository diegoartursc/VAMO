/**
 * VAMO — Site Auth Utility
 * Autenticação real baseada em traveler/creator (Portal do Criador)
 * + fallback para agência/employee (legacy, retrocompatibilidade)
 */

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333/api';

const TOKEN_KEY = 'vamo_access_token';
const REFRESH_KEY = 'vamo_refresh_token';
const TRAVELER_SESSION_KEY = 'vamo_traveler_session';
const AGENCY_SESSION_KEY = 'vamo_agency_session';

// ─── Token Management ───

export function getToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(TOKEN_KEY);
}

export function getRefreshToken(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(REFRESH_KEY);
}

function setTokens(accessToken: string, refreshToken: string) {
    localStorage.setItem(TOKEN_KEY, accessToken);
    localStorage.setItem(REFRESH_KEY, refreshToken);
}

function clearAllSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(TRAVELER_SESSION_KEY);
    localStorage.removeItem(AGENCY_SESSION_KEY);
}

export function getAuthHeaders(): Record<string, string> {
    const token = getToken();
    return token ? { Authorization: `Bearer ${token}` } : {};
}

export interface RefreshedTokens {
    accessToken: string;
    refreshToken: string;
}

type RefreshOutcome =
    | { status: 'ok'; tokens: RefreshedTokens }
    | { status: 'invalid' }
    | { status: 'transient' };

// Refresh rotativo: cada refresh só vale uma vez. Duas chamadas simultâneas
// precisam compartilhar a MESMA Promise (single-flight).
let refreshInFlight: Promise<RefreshOutcome> | null = null;
let sessionEpoch = 0;
let loggingOut = false;

const REFRESH_TIMEOUT_MS = 4000;

async function requestRefresh(refreshToken: string, epoch: number): Promise<RefreshOutcome> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REFRESH_TIMEOUT_MS);
    try {
        const res = await fetch(`${API_BASE_URL}/auth/traveler/refresh`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refreshToken }),
            signal: controller.signal,
        });
        // Logout no meio do voo: não regravar tokens depois de limpar o navegador.
        if (sessionEpoch !== epoch) return { status: 'transient' };
        if (res.status === 400 || res.status === 401 || res.status === 403) {
            return { status: 'invalid' };
        }
        if (!res.ok) return { status: 'transient' };
        const data = await res.json().catch(() => null);
        if (sessionEpoch !== epoch) return { status: 'transient' };
        if (!data?.accessToken || !data?.refreshToken) return { status: 'transient' };
        setTokens(data.accessToken, data.refreshToken);
        return { status: 'ok', tokens: { accessToken: data.accessToken, refreshToken: data.refreshToken } };
    } catch {
        return { status: 'transient' };
    } finally {
        clearTimeout(timer);
    }
}

async function doRefreshSession(): Promise<RefreshOutcome> {
    const epoch = sessionEpoch;
    const refreshToken = getRefreshToken();
    if (!refreshToken) return { status: 'invalid' };
    const first = await requestRefresh(refreshToken, epoch);
    if (first.status !== 'transient' || sessionEpoch !== epoch) return first;
    // Abortar pode ter perdido a resposta depois da rotação. Um retry imediato
    // ainda cai na janela de graça do servidor e recupera o par atual.
    const current = getRefreshToken() || refreshToken;
    return requestRefresh(current, epoch);
}

function refreshSessionOutcome(): Promise<RefreshOutcome> {
    if (typeof window === 'undefined') return Promise.resolve({ status: 'invalid' });
    if (refreshInFlight) return refreshInFlight;
    refreshInFlight = doRefreshSession().finally(() => { refreshInFlight = null; });
    return refreshInFlight;
}

/** Renova access + refresh no servidor. Chamadas paralelas reutilizam o mesmo voo. */
export function refreshSession(): Promise<RefreshedTokens | null> {
    if (loggingOut) return Promise.resolve(null);
    return refreshSessionOutcome().then((outcome) => (outcome.status === 'ok' ? outcome.tokens : null));
}

function readAccessExpMs(token: string | null): number | null {
    if (!token) return null;
    try {
        const payload = token.split('.')[1];
        if (!payload) return null;
        const json = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')));
        return typeof json.exp === 'number' ? json.exp * 1000 : null;
    } catch {
        return null;
    }
}

function accessTokenNeedsRefresh(token: string | null): boolean {
    const expMs = readAccessExpMs(token);
    return expMs == null || expMs <= Date.now() + 15_000;
}

function accessTokenStillUsable(token: string | null): boolean {
    const expMs = readAccessExpMs(token);
    return expMs != null && expMs > Date.now();
}

async function ensureFreshAccessToken(): Promise<{ token: string | null; invalid: boolean }> {
    const token = getToken();
    if (token && !accessTokenNeedsRefresh(token)) return { token, invalid: false };
    const outcome = await refreshSessionOutcome();
    if (outcome.status === 'ok') return { token: outcome.tokens.accessToken, invalid: false };
    if (outcome.status === 'transient') {
        // Rede, 429 ou 5xx: não apagar um refresh ainda válido.
        if (accessTokenStillUsable(token)) return { token, invalid: false };
        return { token: null, invalid: false };
    }
    return { token: null, invalid: true };
}

function travelerSessionFromMe(data: any): TravelerSession | null {
    const t = data?.traveler;
    if (!t?.id || !t?.email) return null;
    return {
        travelerId: t.id,
        creatorId: data.creator?.id ?? null,
        name: t.name,
        email: t.email,
        avatar: t.avatar ?? null,
        role: data.creator?.id ? 'CREATOR' : 'TRAVELER',
    };
}

/**
 * Retorna true apenas se houver token + sessão real persistida.
 * NUNCA retorna true sem usuário real autenticado.
 */
export function isAuthenticated(): boolean {
    if (typeof window === 'undefined') return false;
    const token = getToken();
    if (!token) return false;
    const traveler = getTravelerSession();
    const agency = getAgencySessionRaw();
    return !!(traveler || agency);
}

// ─── Traveler Session (Creators) ───

export interface TravelerSession {
    travelerId: string;
    creatorId: string | null;
    name: string;
    email: string;
    avatar: string | null;
    role: 'CREATOR' | 'TRAVELER';
}

export function getTravelerSession(): TravelerSession | null {
    if (typeof window === 'undefined') return null;
    const raw = localStorage.getItem(TRAVELER_SESSION_KEY);
    try { return raw ? JSON.parse(raw) : null; } catch { return null; }
}

function setTravelerSession(session: TravelerSession) {
    localStorage.setItem(TRAVELER_SESSION_KEY, JSON.stringify(session));
}

// ─── Agency Session (Legacy) ───

export interface AuthEmployee {
    id: string;
    name: string;
    email: string;
    role: string;
}

export interface AuthAgency {
    id: string;
    name: string;
    verified: boolean;
    logo: string | null;
    cpf?: string;
    cnpj?: string;
}

export interface AuthSession {
    employee: AuthEmployee;
    agency: AuthAgency;
}

/**
 * Type guard: diferencia a sessão legada de agência (employee + agency) da
 * sessão de traveler/creator. Usado pelas rotas legadas (/agencia, /dashboard,
 * /criador) que só sabem operar com AuthSession — quando a sessão ativa é de
 * traveler, elas tratam como "sem sessão de agência" em vez de quebrar.
 */
export function isAgencySession(
    session: TravelerSession | AuthSession | null | undefined,
): session is AuthSession {
    return !!session && "agency" in session && "employee" in session;
}

function getAgencySessionRaw(): AuthSession | null {
    if (typeof window === 'undefined') return null;
    const raw = localStorage.getItem(AGENCY_SESSION_KEY);
    try { return raw ? JSON.parse(raw) : null; } catch { return null; }
}

function setAgencySession(session: AuthSession) {
    localStorage.setItem(AGENCY_SESSION_KEY, JSON.stringify(session));
}

export interface LoginResponse {
    message: string;
    employee: AuthEmployee;
    agency: AuthAgency;
    accessToken: string;
    refreshToken: string;
}

export interface RegisterResponse extends LoginResponse {}

// ─── Resolve creatorId a partir do travelerId ───
async function resolveCreatorId(travelerId: string): Promise<string | null> {
    try {
        const res = await fetch(`${API_BASE_URL}/creators/by-traveler/${travelerId}`, {
            headers: getAuthHeaders(),
        });
        if (!res.ok) return null;
        const data = await res.json();
        return data.id ?? null;
    } catch {
        return null;
    }
}

// ─── Auth Actions ───

/**
 * Login do Portal do Criador.
 * Tenta primeiro como traveler/creator (rota correta).
 * Fallback para agency/employee (legacy).
 * Lança erro se credenciais inválidas (NÃO faz silent fallback para mock).
 */
// Lock para evitar double-call (React StrictMode chama 2x em dev)
let loginInFlight: Promise<TravelerSession | AuthSession> | null = null;

export async function login(email: string, password: string): Promise<TravelerSession | AuthSession> {
    if (loginInFlight) return loginInFlight;
    loginInFlight = doLogin(email, password).finally(() => { loginInFlight = null; });
    return loginInFlight;
}

/**
 * Lê o body da resposta de forma robusta: tenta JSON, se falhar (ex: 429
 * com body em texto puro como "Too many requests"), captura como texto e
 * embrulha em um objeto `{ error }`. Garante que o caller NUNCA recebe
 * um SyntaxError de JSON.parse vazando para a UI.
 */
async function safeParseBody(res: Response): Promise<any> {
    const text = await res.text().catch(() => '');
    if (!text) return {};
    try { return JSON.parse(text); } catch {
        return { error: text.slice(0, 200) };
    }
}

/** Detecta resposta de rate-limit (429) e devolve mensagem amigável. */
function rateLimitMessage(res: Response | null): string | null {
    if (!res) return null;
    if (res.status === 429) {
        return 'Too many attempts. Please wait a minute or two and try again.';
    }
    return null;
}

async function doLogin(email: string, password: string): Promise<TravelerSession | AuthSession> {
    // 1. Tenta como traveler/creator
    let travelerResp: Response | null = null;
    try {
        travelerResp = await fetch(`${API_BASE_URL}/auth/traveler/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password }),
        });
    } catch (err) {
        console.error('[auth.login] traveler request failed:', err);
        throw new Error('We couldn\'t reach the server. Please try again in a moment.');
    }

    // Tratamento explícito de rate-limit antes de tentar fallback
    const rateLimitMsg = rateLimitMessage(travelerResp);
    if (rateLimitMsg) throw new Error(rateLimitMsg);

    if (travelerResp.ok) {
        const data = await travelerResp.json();
        setTokens(data.accessToken, data.refreshToken);
        const creatorId = await resolveCreatorId(data.traveler.id);

        const session: TravelerSession = {
            travelerId: data.traveler.id,
            creatorId,
            name: data.traveler.name,
            email: data.traveler.email,
            avatar: data.traveler.avatar ?? null,
            role: creatorId ? 'CREATOR' : 'TRAVELER',
        };
        setTravelerSession(session);
        // Limpa eventual agency session pra evitar contaminação
        localStorage.removeItem(AGENCY_SESSION_KEY);
        console.log('[auth.login] traveler logged in:', { id: data.traveler.id, creatorId, name: data.traveler.name });
        return session;
    }

    // 2. Fallback: tenta como agency/employee
    let agencyResp: Response | null = null;
    try {
        agencyResp = await fetch(`${API_BASE_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password }),
        });
    } catch (err) {
        console.error('[auth.login] agency request failed:', err);
        throw new Error('We couldn\'t reach the server. Please try again in a moment.');
    }

    const agencyRateLimitMsg = rateLimitMessage(agencyResp);
    if (agencyRateLimitMsg) throw new Error(agencyRateLimitMsg);

    if (agencyResp.ok) {
        const data: LoginResponse = await agencyResp.json();
        setTokens(data.accessToken, data.refreshToken);
        const session: AuthSession = { employee: data.employee, agency: data.agency };
        setAgencySession(session);
        localStorage.removeItem(TRAVELER_SESSION_KEY);
        console.log('[auth.login] agency logged in:', { id: data.employee.id, name: data.employee.name });
        return session;
    }

    // 3. Credenciais inválidas — lança erro de verdade (sem mock!)
    const errBody = await safeParseBody(travelerResp);
    throw new Error(errBody?.error || 'Incorrect email or password');
}

/**
 * Registro de criador.
 * Cria traveler + creator no backend e persiste sessão real.
 * Lança erro se algo der errado (sem fallback para mock).
 */
export async function register(payload: {
    agencyName: string;
    cpf?: string;
    phone?: string;
    employeeName: string;
    email: string;
    password: string;
    /** Aceite explícito dos termos (checkbox). O backend recusa o cadastro sem ele. */
    acceptTerms: boolean;
}): Promise<TravelerSession> {
    clearAllSession();

    let resp: Response;
    try {
        resp = await fetch(`${API_BASE_URL}/auth/traveler/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: payload.employeeName,
                email: payload.email,
                password: payload.password,
                profileName: payload.agencyName,
                cpf: payload.cpf,
                phone: payload.phone,
                acceptTerms: payload.acceptTerms,
            }),
        });
    } catch (err) {
        console.error('[auth.register] request failed:', err);
        throw new Error('We couldn\'t reach the server. Please try again in a moment.');
    }

    if (!resp.ok) {
        const errBody = await resp.json().catch(() => ({ error: "We couldn't create your account" }));
        throw new Error(errBody.error || "We couldn't create your account");
    }

    const data = await resp.json();
    setTokens(data.accessToken, data.refreshToken);

    // O backend deve criar automaticamente o creator junto com o traveler
    const creatorId = await resolveCreatorId(data.traveler.id);

    const session: TravelerSession = {
        travelerId: data.traveler.id,
        creatorId,
        name: data.traveler.name,
        email: data.traveler.email,
        avatar: data.traveler.avatar ?? null,
        role: creatorId ? 'CREATOR' : 'TRAVELER',
    };
    setTravelerSession(session);
    console.log('[auth.register] new creator registered:', session);
    return session;
}

/**
 * Retorna a sessão ativa.
 * NÃO retorna mock. Retorna null se não houver usuário autenticado.
 */
export async function getSession(): Promise<TravelerSession | AuthSession | null> {
    if (typeof window === 'undefined') return null;
    if (loggingOut) return null;

    const traveler = getTravelerSession();
    if (traveler) {
        const fresh = await ensureFreshAccessToken();
        if (!fresh.token) {
            if (fresh.invalid) {
                clearAllSession();
                return null;
            }
            // Falha transitória com access já vencido: mantém o refresh no disco.
            return getRefreshToken() ? traveler : null;
        }
        return traveler;
    }

    const agency = getAgencySessionRaw();
    if (agency) return agency;

    const token = getToken();
    if (!token) return null;

    try {
        const fresh = await ensureFreshAccessToken();
        if (!fresh.token) {
            if (fresh.invalid) {
                clearAllSession();
                return null;
            }
            return null;
        }
        const access = fresh.token;

        const travelerMe = await fetch(`${API_BASE_URL}/auth/traveler/me`, {
            headers: { Authorization: `Bearer ${access}` },
        });
        if (travelerMe.ok) {
            const session = travelerSessionFromMe(await travelerMe.json());
            if (session) {
                setTravelerSession(session);
                localStorage.removeItem(AGENCY_SESSION_KEY);
                return session;
            }
        }

        // Fallback legado de agência. /api/auth/me não é a rota do viajante.
        const res = await fetch(`${API_BASE_URL}/auth/me`, {
            headers: { Authorization: `Bearer ${access}` },
        });
        if (!res.ok) {
            clearAllSession();
            return null;
        }
        const data = await res.json();
        if (data.employee && data.agency) {
            const s: AuthSession = { employee: data.employee, agency: data.agency };
            setAgencySession(s);
            return s;
        }
        return null;
    } catch {
        return null;
    }
}

/**
 * Helper: retorna o creatorId atual ou null.
 * Usado pelos dashboards para filtrar dados do usuário logado.
 */
export function getCurrentCreatorId(): string | null {
    const t = getTravelerSession();
    return t?.creatorId ?? null;
}

// ─── Unified User (Airbnb-style, multi-role) ───
export type UserRole = 'TRAVELER' | 'CREATOR' | 'ADMIN';

export interface CurrentUser {
    id: string;
    name: string;
    email: string;
    avatar: string | null;
    roles: UserRole[];
    creatorId: string | null;
}

/**
 * Retorna o usuário logado unificado, com lista de roles.
 * Um mesmo usuário pode ser TRAVELER + CREATOR (e futuramente + ADMIN).
 * Null se não houver sessão.
 */
export function getCurrentUser(): CurrentUser | null {
    if (typeof window === 'undefined') return null;
    const t = getTravelerSession();
    if (t) {
        const roles: UserRole[] = ['TRAVELER'];
        if (t.creatorId) roles.push('CREATOR');
        return {
            id: t.travelerId,
            name: t.name,
            email: t.email,
            avatar: t.avatar,
            roles,
            creatorId: t.creatorId,
        };
    }
    const a = getAgencySessionRaw();
    if (a) {
        return {
            id: a.employee.id,
            name: a.employee.name,
            email: a.employee.email,
            avatar: null,
            roles: ['CREATOR'],
            creatorId: null,
        };
    }
    return null;
}

/**
 * Helper: retorna o nome do usuário atualmente logado, ou null se não houver sessão.
 * NUNCA retorna "Diego Artur" fixo.
 */
export function getCurrentUserName(): string | null {
    const t = getTravelerSession();
    if (t) return t.name;
    const a = getAgencySessionRaw();
    if (a) return a.employee.name;
    return null;
}

/**
 * Encerra a sessão NO SERVIDOR (R-07) e depois limpa o navegador. Sem a chamada,
 * o token copiado antes de sair continuava abrindo a conta até expirar.
 * Se a rede falhar, o navegador é limpo mesmo assim (quem clicou quer sair) e o
 * aviso fica no console; o token expira sozinho em até 24h.
 */
export async function revokeServerSession(): Promise<boolean> {
    const token = getToken();
    const refreshToken = getRefreshToken();
    if ((!token && !refreshToken) || typeof window === 'undefined') return true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (token) headers.Authorization = `Bearer ${token}`;
        const res = await fetch(`${API_BASE_URL}/auth/traveler/logout`, {
            method: 'POST',
            headers,
            body: JSON.stringify(refreshToken ? { refreshToken } : {}),
            keepalive: true,
            signal: controller.signal,
        });
        // 401 = sessão já não valia (expirada ou revogada): nada a revogar.
        return res.ok || res.status === 401;
    } catch {
        return false;
    } finally {
        clearTimeout(timer);
    }
}

export async function logout() {
    loggingOut = true;
    // Impede um refresh atrasado de regravar tokens enquanto o logout revoga.
    sessionEpoch += 1;
    try {
        // O servidor aceita o refresh no body, então o logout não depende de
        // renovar um access já vencido nem de esperar o refresh em voo.
        const revoked = await revokeServerSession();
        if (!revoked) console.warn('[auth] não foi possível encerrar a sessão no servidor; ela expira sozinha em até 24h.');
    } finally {
        clearAllSession();
        loggingOut = false;
        if (typeof window !== 'undefined') {
            window.location.replace('/login');
        }
    }
}
