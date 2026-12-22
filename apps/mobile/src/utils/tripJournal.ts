/**
 * Diário da viagem: o que o viajante marca no roteiro comprado e fica só neste
 * aparelho (dia aberto, data de chegada, paradas feitas, notas e orçamento).
 * A versão editada do roteiro NÃO passa por aqui: ela é salva na conta.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface TripExpense { label: string; cents: number; day: number }

export interface TripJournal {
    /** Dia aberto, começando em 0. */
    day: number;
    /** Data de chegada, 'YYYY-MM-DD', ou vazio. */
    arrival: string;
    /** Paradas concluídas, como 'dia:parada'. */
    done: string[];
    /** Nota de cada dia. */
    memos: Record<string, string>;
    expenses: TripExpense[];
    /** Limite do orçamento em centavos; 0 = sem limite. */
    limitCents: number;
}

export const EMPTY_JOURNAL: TripJournal = { day: 0, arrival: '', done: [], memos: {}, expenses: [], limitCents: 0 };

const keyFor = (travelerId: string, itineraryId: string) => `@vamo_journal:${travelerId}:${itineraryId}`;

/** Aceita só o que tem o formato esperado: dado velho ou corrompido vira vazio. */
export function parseJournal(raw: string | null): TripJournal {
    if (!raw) return EMPTY_JOURNAL;
    try {
        const v = JSON.parse(raw);
        return {
            day: Number.isInteger(v.day) && v.day >= 0 ? v.day : 0,
            arrival: typeof v.arrival === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.arrival) ? v.arrival : '',
            done: Array.isArray(v.done) ? v.done.filter((x: unknown) => typeof x === 'string') : [],
            memos: v.memos && typeof v.memos === 'object' ? v.memos : {},
            expenses: Array.isArray(v.expenses)
                ? v.expenses.filter((e: any) => typeof e?.label === 'string' && Number.isFinite(e?.cents) && Number.isInteger(e?.day))
                : [],
            limitCents: Number.isFinite(v.limitCents) && v.limitCents > 0 ? v.limitCents : 0,
        };
    } catch {
        return EMPTY_JOURNAL;
    }
}

/** null = este roteiro ainda não foi aberto neste aparelho. */
export async function loadJournal(travelerId: string, itineraryId: string): Promise<TripJournal | null> {
    const raw = await AsyncStorage.getItem(keyFor(travelerId, itineraryId)).catch(() => null);
    return raw ? parseJournal(raw) : null;
}

export async function saveJournal(travelerId: string, itineraryId: string, journal: TripJournal): Promise<void> {
    await AsyncStorage.setItem(keyFor(travelerId, itineraryId), JSON.stringify(journal));
}

/** "Mon, Jan 4" do dia `index` da viagem; vazio sem data de chegada. */
export function dateOfDay(arrival: string, index: number): string {
    if (!arrival) return '';
    const date = new Date(`${arrival}T12:00:00`);
    if (Number.isNaN(date.getTime())) return '';
    date.setDate(date.getDate() + index);
    return date.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' });
}

/** Texto digitado em centavos; null se não for um valor acima de zero com até duas casas. */
export function centsFrom(text: string): number | null {
    const value = text.trim().replace(',', '.');
    if (!/^\d{1,9}(\.\d{1,2})?$/.test(value) || Number(value) <= 0) return null;
    return Math.round(Number(value) * 100);
}
