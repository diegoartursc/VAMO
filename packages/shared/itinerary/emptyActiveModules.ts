/**
 * Trava de aprovação: um módulo ligado no roteiro precisa ter conteúdo.
 * Usado pelo admin em POST /api/admin/itineraries/:id/approve para recusar
 * casos como "15 dias em branco" mesmo que o envio antigo tenha passado.
 */

export interface StoredActivity {
    title?: string | null;
    description?: string | null;
    location?: string | null;
    mapLink?: string | null;
}

export interface StoredDay {
    dayNumber?: number | null;
    description?: string | null;
    activities?: StoredActivity[] | null;
}

export interface StoredItineraryModules {
    activeModules?: string[] | null;
    duration?: number | null;
    days?: StoredDay[] | null;
    flightInfo?: unknown;
    accommodations?: Array<{ name?: string | null }> | null;
    attractions?: unknown;
    transports?: Array<{ description?: string | null; passTypes?: string | null }> | null;
    restaurants?: unknown;
    generalTips?: string[] | null;
    checklists?: Array<{ item?: string | null }> | null;
    extraSpendingItems?: unknown;
}

export interface EmptyActiveModule {
    module: string;
    message: string;
}

const MODULE_LABEL: Record<string, string> = {
    itinerario: "Daily Itinerary",
    voo: "My Flight",
    hospedagem: "Lodging",
    passeios: "Tours & Attractions",
    transporte: "Transportation",
    restaurantes: "Restaurants",
    dicas: "Insider Tips",
    gastos_extras: "Extra Expenses",
    checklist: "Interactive Checklist",
    gasto: "Spending estimate",
};

function activityHasContent(a: StoredActivity | null | undefined): boolean {
    if (!a) return false;
    return !!(
        String(a.title || "").trim()
        || String(a.description || "").trim()
        || String(a.location || "").trim()
        || String(a.mapLink || "").trim()
    );
}

function dayIsComplete(d: StoredDay | null | undefined): boolean {
    if (!d) return false;
    if (!String(d.description || "").trim()) return false;
    const activities = Array.isArray(d.activities) ? d.activities : [];
    const real = activities.filter(activityHasContent);
    if (real.length === 0) return false;
    return real.every((a) => !!String(a.title || "").trim());
}

function asArray<T>(value: unknown): T[] {
    return Array.isArray(value) ? (value as T[]) : [];
}

function moduleIssue(key: string, it: StoredItineraryModules): string | null {
    const duration = Number(it.duration);
    const days = asArray<StoredDay>(it.days).slice().sort((a, b) => (a.dayNumber ?? 0) - (b.dayNumber ?? 0));

    if (key === "itinerario") {
        if (!Number.isFinite(duration) || duration < 1) {
            return "Daily Itinerary is on, but the duration is missing.";
        }
        if (days.length < duration) {
            return `Daily Itinerary is on, but only ${days.length} of ${duration} days are filled in.`;
        }
        const slice = days.slice(0, duration);
        const blank = slice.filter((d) => !dayIsComplete(d)).length;
        if (blank > 0) {
            return `Daily Itinerary is on, but ${blank} of ${duration} days are empty.`;
        }
        return null;
    }
    if (key === "voo") {
        const flight = it.flightInfo && typeof it.flightInfo === "object" ? it.flightInfo as {
            outbound?: { originCity?: string | null; departureDate?: string | null; arrivalDate?: string | null } | null;
            return?: { originCity?: string | null; departureDate?: string | null; arrivalDate?: string | null } | null;
        } : null;
        const out = flight?.outbound;
        const ret = flight?.return;
        const ok = !!(out?.originCity && out?.departureDate && out?.arrivalDate && ret?.originCity && ret?.departureDate && ret?.arrivalDate);
        return ok ? null : "My Flight is on, but outbound or return details are missing.";
    }
    if (key === "hospedagem") {
        const rows = asArray<{ name?: string | null }>(it.accommodations);
        return rows.length > 0 && rows.every((a) => String(a.name || "").trim())
            ? null
            : "Lodging is on, but no stay with a name was added.";
    }
    if (key === "passeios") {
        const rows = asArray<{ name?: string | null }>(it.attractions);
        return rows.length > 0 && rows.every((a) => String(a.name || "").trim())
            ? null
            : "Tours & Attractions is on, but no attraction with a name was added.";
    }
    if (key === "transporte") {
        const rows = asArray<{ description?: string | null; passTypes?: string | null }>(it.transports);
        return rows.length > 0 && rows.every((t) => String(t.description || "").trim() && String(t.passTypes || "").trim())
            ? null
            : "Transportation is on, but the tips are incomplete.";
    }
    if (key === "dicas") {
        const rows = asArray<string>(it.generalTips).filter((t) => String(t || "").trim());
        return rows.length >= 2 ? null : "Insider Tips is on, but fewer than 2 tips were added.";
    }
    if (key === "restaurantes") {
        const rows = asArray<{ name?: string | null; location?: string | null }>(it.restaurants);
        return rows.length > 0 && rows.every((r) => String(r.name || "").trim() && String(r.location || "").trim())
            ? null
            : "Restaurants is on, but no restaurant with a name and location was added.";
    }
    if (key === "checklist") {
        const rows = asArray<{ item?: string | null }>(it.checklists).filter((c) => String(c.item || "").trim());
        return rows.length >= 5 ? null : "Interactive Checklist is on, but fewer than 5 items were added.";
    }
    if (key === "gastos_extras") {
        const rows = asArray<{ title?: string | null }>(it.extraSpendingItems);
        return rows.length > 0 && rows.every((e) => String(e.title || "").trim())
            ? null
            : "Extra Expenses is on, but no expense with a title was added.";
    }
    if (key === "gasto") {
        return "Spending estimate is on, but this legacy module has no content check — turn it off or fill Extra Expenses.";
    }
    return `${MODULE_LABEL[key] || key} is on, but it has no content.`;
}

/** Lista os módulos ativos que estão vazios ou incompletos. */
export function findEmptyActiveModules(itinerary: StoredItineraryModules): EmptyActiveModule[] {
    const active = asArray<string>(itinerary.activeModules).map((m) => String(m || "").trim()).filter(Boolean);
    const issues: EmptyActiveModule[] = [];
    for (const moduleKey of active) {
        const message = moduleIssue(moduleKey, itinerary);
        if (message) issues.push({ module: moduleKey, message });
    }
    return issues;
}
