/**
 * Lógica de seleção/ordenação das seções dinâmicas da Home.
 *
 * Tudo aqui é puro (sem React, sem I/O) para ser testável e reutilizável
 * tanto na Home quanto na tela "Ver todos". A regra de ouro: uma seção só
 * existe se devolver itens — quem renderiza decide esconder título/subtítulo/
 * "Ver todos" quando o array volta vazio.
 */

import {
    normalizeText,
    itineraryMatchesCategory,
    filterItinerariesByDestination,
    getItinerarySearchableCategories,
} from './searchUtils';

// ─── Histórico de intenção do usuário ───────────────────────────
export interface SearchIntent {
    /** Texto livre da última busca (ex.: "México", "praia"). */
    lastSearchQuery?: string;
    /** País da última intenção (vindo de busca/filtro/detalhe). */
    lastCountry?: string;
    /** Cidade/destino da última intenção. */
    lastCity?: string;
    /** Categorias temáticas tocadas/filtradas/visualizadas. */
    lastCategories?: string[];
    /** Estilo de viagem (economico/moderado/luxo/aventura/...). */
    lastStyle?: string | null;
    /** IDs dos últimos roteiros abertos (mais recente primeiro). */
    lastViewedIds?: string[];
    /** epoch ms da última atualização. */
    updatedAt?: number;
}

const MAX_VIEWED = 10;
const MAX_CATEGORIES = 6;

const cleanStr = (v: unknown): string | undefined => {
    const s = typeof v === 'string' ? v.trim() : '';
    return s.length ? s : undefined;
};

const uniq = (arr: string[]): string[] => Array.from(new Set(arr.filter(Boolean)));

/**
 * Mescla um pedaço de intenção sobre a intenção anterior. Campos ausentes
 * (undefined) preservam o valor antigo; arrays acumulam com dedupe.
 */
export function mergeSearchIntent(
    prev: SearchIntent | null,
    partial: Partial<SearchIntent>,
    now: number,
): SearchIntent {
    const base: SearchIntent = prev ? { ...prev } : {};

    const q = cleanStr(partial.lastSearchQuery);
    if (q) base.lastSearchQuery = q;

    const country = cleanStr(partial.lastCountry);
    if (country) base.lastCountry = country;

    const city = cleanStr(partial.lastCity);
    if (city) base.lastCity = city;

    if (partial.lastStyle !== undefined) {
        base.lastStyle = cleanStr(partial.lastStyle) ?? null;
    }

    if (partial.lastCategories && partial.lastCategories.length) {
        const incoming = partial.lastCategories.map((c) => String(c).trim()).filter(Boolean);
        if (incoming.length) {
            base.lastCategories = uniq([...incoming, ...(base.lastCategories ?? [])]).slice(0, MAX_CATEGORIES);
        }
    }

    if (partial.lastViewedIds && partial.lastViewedIds.length) {
        const incoming = partial.lastViewedIds.map((id) => String(id).trim()).filter(Boolean);
        base.lastViewedIds = uniq([...incoming, ...(base.lastViewedIds ?? [])]).slice(0, MAX_VIEWED);
    }

    base.updatedAt = now;
    return base;
}

/** Há sinal suficiente para montar "Continue sua busca"? */
export function hasUsableIntent(intent: SearchIntent | null | undefined): boolean {
    if (!intent) return false;
    return Boolean(
        intent.lastSearchQuery ||
        intent.lastCountry ||
        intent.lastCity ||
        (intent.lastCategories && intent.lastCategories.length) ||
        intent.lastStyle ||
        (intent.lastViewedIds && intent.lastViewedIds.length),
    );
}

// ─── Validade de vitrine ────────────────────────────────────────
const PUBLIC_STATUSES = new Set([
    'active', 'ativo', 'approved', 'aprovado', 'published', 'publicado',
]);

/**
 * Roteiro válido para aparecer em qualquer vitrine da Home: publicado/ativo,
 * com título, preço numérico (>= 0) e criador identificável. Evita "roteiro
 * fantasma" (rascunho, em análise, sem preço, sem criador).
 */
export function isShowcaseItinerary(it: any): boolean {
    if (!it || typeof it !== 'object') return false;
    const status = String(it.status ?? it.approvalStatus ?? 'active').toLowerCase();
    if (!PUBLIC_STATUSES.has(status)) return false;
    if (!cleanStr(it.title)) return false;
    const price = Number(it.price);
    if (!Number.isFinite(price) || price < 0) return false;
    const creatorName = cleanStr(it.creator?.name) || cleanStr(it.creator?.traveler?.name);
    if (!creatorName) return false;
    return true;
}

// ─── "Experiências inesquecíveis" ───────────────────────────────
/** Categorias com forte apelo emocional/experiencial. */
export const EMOTIONAL_CATEGORIES = [
    'natureza', 'aventura', 'gastronomia', 'cultura', 'romantico',
    'praia', 'historico', 'festivais', 'cruzeiros', 'relax',
];

/** Score mínimo para um roteiro entrar em "Experiências inesquecíveis". */
export const UNFORGETTABLE_MIN_SCORE = 50;

const hasCostReference = (it: any): boolean => {
    const s = it?.estimatedSpending;
    if (!s || typeof s !== 'object') return false;
    if (Array.isArray(s.manualEntries) && s.manualEntries.length > 0) return true;
    if (Array.isArray(s.breakdown) && s.breakdown.length > 0) return true;
    return Number(s.max) > 0 || Number(s.min) > 0;
};

/**
 * Pontua o quão "inesquecível" um roteiro aparenta ser, a partir do que
 * temos na listagem da Home. Rubrica calibrada com os campos reais.
 */
export function calculateUnforgettableScore(it: any): number {
    let score = 0;

    const images = Array.isArray(it?.images) ? it.images.filter(Boolean) : [];
    if (images.length >= 1) score += 25;                 // fotos reais

    const highlights = Array.isArray(it?.highlights)
        ? it.highlights.filter((h: any) => String(h).trim())
        : [];
    if (highlights.length >= 1) score += 20;             // destaques da viagem

    if (itineraryMatchesCategory(it, EMOTIONAL_CATEGORIES)) score += 15; // categoria emocional

    const quality = Number(it?.qualityScore);
    if (Number.isFinite(quality) && quality >= 80) score += 15;

    const rating = Number(it?.rating);
    if (Number.isFinite(rating) && rating >= 4.5) score += 10;

    // Vendas REAIS por roteiro (Itinerary._count.sales). Fallback no agregado
    // do criador só pra não regredir quando o backend não devolve o top-level.
    const sales = Number(it?.salesCount ?? it?.creator?.salesCount);
    if (Number.isFinite(sales) && sales > 0) score += 10; // vendas/popularidade

    if (hasCostReference(it)) score += 5;

    return score;
}

/**
 * Seleciona e ordena os roteiros de "Experiências inesquecíveis".
 * Vazio quando nenhum roteiro atinge o score mínimo (seção fica oculta).
 */
export function selectUnforgettable(itineraries: any[], limit = 8): any[] {
    return (itineraries || [])
        .filter(isShowcaseItinerary)
        .map((it) => ({ it, score: calculateUnforgettableScore(it) }))
        .filter(({ score }) => score >= UNFORGETTABLE_MIN_SCORE)
        .sort((a, b) =>
            b.score - a.score ||
            (Number(b.it.rating) || 0) - (Number(a.it.rating) || 0) ||
            (Number(b.it.salesCount ?? b.it.creator?.salesCount) || 0) - (Number(a.it.salesCount ?? a.it.creator?.salesCount) || 0),
        )
        .slice(0, limit)
        .map(({ it }) => it);
}

// ─── "Continue sua busca" ───────────────────────────────────────
/**
 * Relevância de um roteiro frente à intenção do usuário. Apenas sinais
 * relacionais contam para o corte (país, destino, categoria, estilo, item
 * já visto) — sem isso o roteiro não entra. Rating/recência entram só como
 * desempate na ordenação.
 */
function relevanceCore(it: any, intent: SearchIntent): number {
    let score = 0;

    const country = normalizeText(intent.lastCountry);
    if (country && normalizeText(it?.country).includes(country)) score += 50;

    const destinationQueries = [intent.lastCity, intent.lastSearchQuery]
        .map((v) => (typeof v === 'string' ? v.trim() : ''))
        .filter(Boolean);
    if (destinationQueries.some((q) => filterItinerariesByDestination([it], q).length > 0)) {
        score += 35;
    }

    if (intent.lastCategories?.length && itineraryMatchesCategory(it, intent.lastCategories)) {
        score += 30;
    }

    const style = normalizeText(intent.lastStyle);
    if (style) {
        const searchable = getItinerarySearchableCategories(it);
        if (searchable.some((s) => s.includes(style) || style.includes(s))) score += 15;
    }

    if (intent.lastViewedIds?.length && intent.lastViewedIds.includes(String(it?.id))) {
        score += 20;
    }

    return score;
}

/**
 * Seleciona "Continue sua busca": só quando há histórico real e existem
 * roteiros relacionados a ele. Vazio (seção oculta) caso contrário.
 */
export function selectContinueSearch(
    itineraries: any[],
    intent: SearchIntent | null | undefined,
    limit = 8,
): any[] {
    if (!hasUsableIntent(intent) || !Array.isArray(itineraries) || itineraries.length === 0) return [];
    const safeIntent = intent as SearchIntent;

    return (itineraries || [])
        .filter(isShowcaseItinerary)
        .map((it) => ({ it, rel: relevanceCore(it, safeIntent) }))
        .filter(({ rel }) => rel > 0)
        .sort((a, b) =>
            b.rel - a.rel ||
            (Number(b.it.rating) || 0) - (Number(a.it.rating) || 0) ||
            (Number(b.it.salesCount ?? b.it.creator?.salesCount) || 0) - (Number(a.it.salesCount ?? a.it.creator?.salesCount) || 0),
        )
        .slice(0, limit)
        .map(({ it }) => it);
}

// ─── "Roteiros em Destaque" ─────────────────────────────────────
/** Nota mínima para aparecer em Destaque (copy: "mais bem avaliados"). */
export const FEATURED_MIN_RATING = 4.5;
/** Mínimo de reviews REAIS — 1 review já basta enquanto o catálogo é pequeno. */
export const FEATURED_MIN_REVIEWS = 1;

/**
 * Volume de reviews a partir do qual confiamos na nota "como ela é". Abaixo
 * disso a média bayesiana puxa a nota em direção à BASELINE_RATING — então
 * 5.0 com 3 reviews vale menos que 4.9 com 300.
 */
export const MIN_CONFIDENCE_REVIEWS = 25;
/** Nota-âncora usada pela média bayesiana quando há poucos reviews. */
export const BASELINE_RATING = 4.5;

/**
 * Pontuação de CONFIANÇA para ranking de Destaque. Pura e determinística.
 *
 * ⚠️ Esta fórmula e suas constantes (MIN_CONFIDENCE_REVIEWS, BASELINE_RATING)
 * DEVEM permanecer sincronizadas com a versão do backend em
 * `apps/backend/src/utils/featuredRanking.ts`. Mobile e backend não
 * compartilham pacote para essa regra hoje — qualquer ajuste aqui precisa
 * ser replicado lá, e vice-versa.
 *
 * Intenção (não é rating puro):
 *  - a nota continua importando (peso dominante);
 *  - volume de reviews aumenta a confiança na nota (média bayesiana);
 *  - vendas reais do roteiro são prova social;
 *  - qualidade técnica ajuda no desempate de score.
 */
export function calculateFeaturedRankScore(it: any): number {
    const rating = Number(it?.averageRating ?? it?.rating) || 0;
    const reviewCount = Number(it?.reviewCount) || 0;
    // Vendas REAIS DESTE roteiro (Itinerary._count.sales no payload). Fallback
    // defensivo no agregado do criador SÓ pra não regredir quando o backend
    // não devolve o salesCount top-level — `creator.salesCount` é o total
    // acumulado do criador, NÃO as vendas deste roteiro específico.
    const salesCount = Number(it?.salesCount ?? it?.creator?.salesCount) || 0;
    const qualityScore = Number(it?.qualityScore) || 0;

    // Média bayesiana: poucos reviews ⇒ nota puxada para BASELINE_RATING.
    const weightedRating =
        (reviewCount / (reviewCount + MIN_CONFIDENCE_REVIEWS)) * rating +
        (MIN_CONFIDENCE_REVIEWS / (reviewCount + MIN_CONFIDENCE_REVIEWS)) * BASELINE_RATING;

    // log1p dá peso a volume (reviews + vendas) sem deixar números enormes
    // esmagarem totalmente a nota — diferença marginal decresce com a escala.
    return (
        weightedRating * 100 +
        Math.log1p(reviewCount) * 12 +
        Math.log1p(salesCount) * 10 +
        qualityScore * 0.25
    );
}

/**
 * "Roteiros em Destaque" = os mais bem avaliados E validados pela comunidade.
 *
 * Promessa da copy = critério real:
 *  - publicado/ativo (isShowcaseItinerary já cobre);
 *  - reviewCount >= 1 (sem review, "Novo" — não vai pra Destaque);
 *  - rating >= 4.5 (piso de qualidade do prompt);
 *  - ordem: featuredRankScore DESC (confiança ponderada, não rating puro);
 *  - desempates: reviewCount DESC, salesCount DESC, rating DESC,
 *    qualityScore DESC, featured (flag manual) DESC, recência DESC.
 *
 * NÃO usa `creator.rating` em nenhum momento — reputação do criador é OUTRA
 * métrica. `featured` (flag manual) NÃO é gate; entra só como desempate fraco,
 * pra não sumir com curadoria humana eventual.
 */
export function selectFeatured(itineraries: any[], limit = 5): any[] {
    if (!Array.isArray(itineraries)) return [];
    return itineraries
        .filter(isShowcaseItinerary)
        .filter((it) => {
            const reviews = Number(it.reviewCount) || 0;
            const rating = Number(it.averageRating ?? it.rating) || 0;
            return reviews >= FEATURED_MIN_REVIEWS && rating >= FEATURED_MIN_RATING;
        })
        .map((it) => ({ it, score: calculateFeaturedRankScore(it) }))
        .sort((a, b) => {
            // Critério principal: score de confiança ponderado.
            if (b.score !== a.score) return b.score - a.score;
            // Desempates explícitos (mesma ordem do backend).
            const x = a.it, y = b.it;
            const na = Number(x.reviewCount) || 0, nb = Number(y.reviewCount) || 0;
            if (nb !== na) return nb - na;
            const sa = Number(x.salesCount ?? x.creator?.salesCount) || 0;
            const sb = Number(y.salesCount ?? y.creator?.salesCount) || 0;
            if (sb !== sa) return sb - sa;
            const ra = Number(x.averageRating ?? x.rating) || 0;
            const rb = Number(y.averageRating ?? y.rating) || 0;
            if (rb !== ra) return rb - ra;
            const qa = Number(x.qualityScore) || 0, qb = Number(y.qualityScore) || 0;
            if (qb !== qa) return qb - qa;
            if (!!y.featured !== !!x.featured) return (y.featured ? 1 : 0) - (x.featured ? 1 : 0);
            return publishedTime(y) - publishedTime(x);
        })
        .slice(0, limit)
        .map(({ it }) => it);
}

// ─── "Novos Roteiros" ───────────────────────────────────────────
/**
 * "Novos Roteiros" = recém-publicados. NÃO filtra por rating — roteiros sem
 * review entram aqui (com badge "Novo" no card). Ordem: approvedAt DESC
 * quando disponível; cai pra createdAt em legado/ACTIVE direto.
 */
export function selectNew(itineraries: any[], limit = 5): any[] {
    if (!Array.isArray(itineraries)) return [];
    return itineraries
        .filter(isShowcaseItinerary)
        .slice()
        .sort((a, b) => publishedTime(b) - publishedTime(a))
        .slice(0, limit);
}

function publishedTime(it: any): number {
    const candidate = it?.approvedAt ?? it?.publishedAt ?? it?.createdAt;
    if (!candidate) return 0;
    const t = new Date(candidate).getTime();
    return Number.isFinite(t) ? t : 0;
}

// ─── Capa da Home (fundo animado) ───────────────────────────────
export interface HeroSlide { url: string; itinerary: any }

/**
 * Fotos do fundo da capa da Home: roteiros em destaque primeiro, depois os
 * mais vendidos (e, se faltar, os de melhor qualidade). As fotos são
 * INTERCALADAS entre roteiros (1ª de cada, depois 2ª de cada…), então duas
 * fotos seguidas nunca são do mesmo roteiro enquanto houver mais de um.
 * Cada foto leva o roteiro dela: a capa mostra o nome do lugar e abre a página.
 */
export function selectHeroSlides(
    itineraries: any[],
    opts: { maxItineraries?: number; perItinerary?: number; max?: number } = {},
): HeroSlide[] {
    const { maxItineraries = 6, perItinerary = 3, max = 12 } = opts;
    if (!Array.isArray(itineraries)) return [];
    const photosOf = (it: any): string[] =>
        (Array.isArray(it?.images) ? it.images : [])
            .filter((u: unknown): u is string => typeof u === 'string' && /^https?:\/\//.test(u));

    const featured = selectFeatured(itineraries, maxItineraries);
    const featuredIds = new Set(featured.map((it) => it.id));
    const rest = itineraries
        .filter(isShowcaseItinerary)
        .filter((it) => !featuredIds.has(it.id))
        .sort((a, b) =>
            (Number(b.salesCount) || 0) - (Number(a.salesCount) || 0)
            || (Number(b.qualityScore) || 0) - (Number(a.qualityScore) || 0)
            || publishedTime(b) - publishedTime(a));

    const chosen = [...featured, ...rest]
        .map((itinerary) => ({ itinerary, photos: photosOf(itinerary).slice(0, perItinerary) }))
        .filter(({ photos }) => photos.length > 0)
        .slice(0, maxItineraries);

    const out: HeroSlide[] = [];
    const seen = new Set<string>();
    for (let round = 0; round < perItinerary && out.length < max; round++) {
        const inRound = chosen.filter(({ photos }) => photos[round]);
        // Com um único roteiro restante, parar evita fotos seguidas do mesmo lugar.
        if (round > 0 && inRound.length < 2) break;
        for (const { itinerary, photos } of inRound) {
            const url = photos[round];
            if (!seen.has(url)) { seen.add(url); out.push({ url, itinerary }); }
            if (out.length >= max) break;
        }
    }
    return out;
}

/** Só as fotos de selectHeroSlides. */
export function selectHeroImages(...args: Parameters<typeof selectHeroSlides>): string[] {
    return selectHeroSlides(...args).map(({ url }) => url);
}

/** Tira de cada lista o que já apareceu nas anteriores (ou em `shown`). */
export function withoutRepeats(shown: any[], lists: any[][], limit: number): any[][] {
    const seen = new Set(shown.map((it) => it.id));
    return lists.map((list) => {
        const kept = list.filter((it) => !seen.has(it.id)).slice(0, limit);
        kept.forEach((it) => seen.add(it.id));
        return kept;
    });
}
