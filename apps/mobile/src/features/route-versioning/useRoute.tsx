/**
 * useRoute — dados do roteiro comprado: o Original (snapshot da compra) e a
 * cópia do viajante (snapshot + customização), com todas as edições.
 *
 * - O Original nunca é alterado nem trocado pelos dados atuais do roteiro.
 * - Cada edição aparece na hora e é gravada na conta; se o servidor recusar,
 *   volta ao último estado confirmado.
 * - `modals` são as janelas de adicionar e editar item: a tela só as desenha.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { notify } from '../../utils/notify';
import { useAuth } from '../../contexts/AuthContext';

import {
    getSnapshot,
    getCustomization,
    putCustomization,
    type RouteSnapshot,
    type TravelerItineraryCustomization,
    type CustomizationPatch,
    type AddedItem,
    type AddedItemsMap,
    type EditedPatchMap,
    type ItemKind,
} from '../../services/routeCustomization';
import {
    mergeItineraryWithCustomization,
    generateAddedId,
    dayKeyOf,
    type MergedItinerary,
    type MergedItem,
    type MergedDay,
} from './mergeEngine';

import EditItemModal from './EditItemModal';
import AddItemModal from './AddItemModal';

export function useRoute(itineraryId: string, liveItinerary: any) {
    const { accessToken, isAuthenticated } = useAuth();
    const hasAuth = !!accessToken && isAuthenticated;

    const [loading, setLoading] = useState(true);
    const [snapshot, setSnapshot] = useState<RouteSnapshot | null>(null);
    const [customization, setCustomization] = useState<TravelerItineraryCustomization | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [creatorChecklistPending, setCreatorChecklistPending] = useState(false);

    // Mantém o último customization confirmado pelo backend, para rollback.
    const lastCommittedRef = useRef<TravelerItineraryCustomization | null>(null);

    // ─── Carregamento inicial ────────────────────────────────

    const load = useCallback(async () => {
        setLoading(true);
        setLoadError(null);

        // Sem token: usa apenas liveItinerary como snapshot e termina.
        if (!hasAuth) {
            setSnapshot((liveItinerary as RouteSnapshot) ?? null);
            setCustomization(null);
            lastCommittedRef.current = null;
            setLoading(false);
            return;
        }

        try {
            // Em paralelo — cada chamada captura seu próprio erro para que
            // uma falha pontual não derrube a outra.
            const [snapRes, custRes] = await Promise.allSettled([
                getSnapshot(itineraryId, accessToken!),
                getCustomization(itineraryId, accessToken!),
            ]);

            // Nunca substitui o Original comprado pelos dados atuais.
            if (snapRes.status === 'fulfilled') {
                setSnapshot(snapRes.value ?? null);
            } else {
                setSnapshot(null);
                setLoadError(
                    snapRes.reason?.message ||
                    'We couldn\'t load the purchased original version.',
                );
            }

            if (custRes.status === 'fulfilled') {
                setCustomization(custRes.value);
                lastCommittedRef.current = custRes.value;
            } else {
                setCustomization(null);
                lastCommittedRef.current = null;
                // Customization é opcional — se falhar, o usuário só não
                // verá personalizações; não é bloqueante.
            }
        } finally {
            setLoading(false);
        }
    }, [hasAuth, accessToken, itineraryId, liveItinerary]);

    useEffect(() => {
        void load();
    }, [load]);

    // ─── Merge (memo) ────────────────────────────────────────

    const merged: MergedItinerary = useMemo(
        () => mergeItineraryWithCustomization(snapshot, customization),
        [snapshot, customization],
    );

    // ─── Mutação (optimistic + PUT + rollback) ────────────────

    /**
     * Atualiza o customization no backend de forma otimista. O caller
     * passa o `nextLocal` (estado já calculado para a UI mostrar imediato)
     * e o `patch` (delta a enviar ao backend). Em caso de falha, voltamos
     * para `lastCommittedRef.current` e notificamos o usuário.
     *
     * Exposto via `onMutateCustomization` para o MyRouteView consumir.
     * Mantido aqui mesmo sem MyRouteView ainda implementado — fica
     * pronto para a Task seguinte.
     */
    const mutateCustomization = useCallback(
        async (
            nextLocal: TravelerItineraryCustomization,
            patch: CustomizationPatch,
        ): Promise<boolean> => {
            if (!hasAuth) return false;

            // Optimistic — atualiza UI antes do PUT.
            setCustomization(nextLocal);

            try {
                const committed = await putCustomization(itineraryId, patch, accessToken!);
                setCustomization(committed);
                lastCommittedRef.current = committed;
                return true;
            } catch (e: any) {
                // Rollback
                setCustomization(lastCommittedRef.current);
                notify({
                    title: 'Couldn\'t save',
                    message: e?.message || 'Please try again in a moment.',
                    variant: 'error',
                });
                return false;
            }
        },
        [hasAuth, accessToken, itineraryId],
    );

    // ─── Helpers de mutação (compõem o `nextLocal` + `patch`) ──

    /**
     * Constrói o "skeleton" de customization a partir do estado atual
     * (ou do default vazio). Usado como base para qualquer mutação local
     * antes do PUT.
     */
    const buildBase = useCallback((): TravelerItineraryCustomization => {
        const current = customization;
        return {
            id: current?.id ?? '__local__',
            travelerId: current?.travelerId ?? '__local__',
            itineraryId,
            saleId: current?.saleId ?? null,
            notes: current?.notes ?? null,
            addedItems: current?.addedItems ?? {},
            hiddenOriginalIds: Array.isArray(current?.hiddenOriginalIds)
                ? [...current!.hiddenOriginalIds]
                : [],
            editedOriginalItems: { ...(current?.editedOriginalItems ?? {}) },
            createdAt: current?.createdAt ?? new Date().toISOString(),
            updatedAt: current?.updatedAt ?? new Date().toISOString(),
        };
    }, [customization, itineraryId]);

    /**
     * Computa o diff entre `original` e `next` — retorna patch onde
     * campos novos/atualizados aparecem com o valor, e campos removidos
     * (existiam em original e sumiram em next) aparecem como `null`.
     */
    const computePatch = useCallback(
        (original: Record<string, any>, next: Record<string, any>): Record<string, any | null> => {
            const patch: Record<string, any | null> = {};
            // Campos presentes no original.
            for (const key of Object.keys(original ?? {})) {
                const a = original[key];
                const b = next[key];
                if (b === undefined || b === null || b === '') {
                    // Removido: marca para delete via null.
                    if (a !== undefined && a !== null && a !== '') {
                        patch[key] = null;
                    }
                } else if (!shallowEqual(a, b)) {
                    patch[key] = b;
                }
            }
            // Campos novos em next.
            for (const key of Object.keys(next ?? {})) {
                if (!(key in (original ?? {}))) {
                    if (next[key] !== undefined && next[key] !== null && next[key] !== '') {
                        patch[key] = next[key];
                    }
                }
            }
            return patch;
        },
        [],
    );

    // ─── Mutações específicas ──────────────────────────────────

    const applyEdit = useCallback(
        async (target: MergedItem, nextData: Record<string, any>) => {
            const base = buildBase();
            if (target.source === 'added' && target.addedId) {
                // Editou um item adicionado pelo viajante: substitui o `data`
                // no array correspondente.
                const map: AddedItemsMap = { ...(base.addedItems || {}) };
                if (target.kind === 'flightOutbound' || target.kind === 'flightReturn') {
                    map[target.kind] = { addedId: target.addedId, kind: target.kind, data: nextData };
                } else {
                    // dayActivity → bucket 'dayActivities'; day → bucket 'days'.
                    // Demais kinds usam o nome literal (já bate plural).
                    const bucketKey = bucketKeyOfKind(target.kind);
                    const bucket = Array.isArray((map as any)[bucketKey])
                        ? [...((map as any)[bucketKey] as AddedItem[])]
                        : [];
                    const idx = bucket.findIndex((a) => a.addedId === target.addedId);
                    const updated: AddedItem = {
                        ...(idx >= 0 ? bucket[idx] : { addedId: target.addedId, kind: target.kind }),
                        kind: target.kind,
                        data: nextData,
                    };
                    if (idx >= 0) bucket[idx] = updated;
                    else bucket.push(updated);
                    (map as any)[bucketKey] = bucket;
                }
                base.addedItems = map;
                await mutateCustomization(base, { addedItems: map });
            } else if (target.originalId) {
                // Editou um original: calcula patch (diff vs snapshot puro)
                // e grava em editedOriginalItems[originalId].
                const snapshotData = findSnapshotItem(snapshot, target.kind, target.originalId);
                const patch = computePatch(snapshotData ?? {}, nextData);
                const nextEdited: EditedPatchMap = { ...base.editedOriginalItems };
                if (Object.keys(patch).length === 0) {
                    delete nextEdited[target.originalId];
                } else {
                    nextEdited[target.originalId] = patch;
                }
                base.editedOriginalItems = nextEdited;
                await mutateCustomization(base, { editedOriginalItems: nextEdited });
            }
        },
        [buildBase, computePatch, snapshot, mutateCustomization],
    );

    const applyAdd = useCallback(
        async (kind: ItemKind, data: Record<string, any>, defaults?: Record<string, any> | null) => {
            const base = buildBase();
            const map: AddedItemsMap = { ...(base.addedItems || {}) };
            const addedId = generateAddedId();
            // Para `dayActivity`, o `dayNumber` vem dos defaults (qual dia
            // o usuário tocou em "+ Adicionar atividade"). Para `day`, vem
            // do próprio `data.dayNumber` informado no modal.
            const dayNumber = kind === 'dayActivity'
                ? (defaults?.dayNumber as number | undefined)
                : undefined;
            const item: AddedItem = {
                addedId,
                kind,
                data,
                ...(dayNumber !== undefined ? { dayNumber } : {}),
            };
            if (kind === 'flightOutbound' || kind === 'flightReturn') {
                map[kind] = item;
            } else {
                const bucketKey = bucketKeyOfKind(kind);
                const bucket = Array.isArray((map as any)[bucketKey])
                    ? [...((map as any)[bucketKey] as AddedItem[])]
                    : [];
                bucket.push(item);
                (map as any)[bucketKey] = bucket;
            }
            base.addedItems = map;
            await mutateCustomization(base, { addedItems: map });
        },
        [buildBase, mutateCustomization],
    );

    const applyHide = useCallback(
        async (target: MergedItem) => {
            const base = buildBase();
            if (target.source === 'added' && target.addedId) {
                // "Ocultar" um adicionado significa removê-lo (não temos
                // estado de hidden para added — o usuário pode sempre
                // adicionar de novo).
                const map: AddedItemsMap = { ...(base.addedItems || {}) };
                if (target.kind === 'flightOutbound' || target.kind === 'flightReturn') {
                    map[target.kind] = null;
                } else {
                    const bucketKey = bucketKeyOfKind(target.kind);
                    const bucket = Array.isArray((map as any)[bucketKey])
                        ? ((map as any)[bucketKey] as AddedItem[]).filter((a) => a.addedId !== target.addedId)
                        : [];
                    (map as any)[bucketKey] = bucket;
                }
                // Se o item é um dia adicionado: também removemos as
                // atividades vinculadas a ele (mesmo dayNumber) — não
                // adianta manter atividade órfã sem dia.
                if (target.kind === 'day') {
                    const dayNumber = (target.data as any)?.dayNumber;
                    if (typeof dayNumber === 'number') {
                        const acts = Array.isArray(map.dayActivities) ? map.dayActivities : [];
                        map.dayActivities = acts.filter((a) => a.dayNumber !== dayNumber);
                    }
                }
                base.addedItems = map;
                await mutateCustomization(base, { addedItems: map });
            } else if (target.originalId) {
                const set = new Set(base.hiddenOriginalIds);
                set.add(target.originalId);
                const nextHidden = Array.from(set);
                base.hiddenOriginalIds = nextHidden;
                await mutateCustomization(base, { hiddenOriginalIds: nextHidden });
            }
        },
        [buildBase, mutateCustomization],
    );

    /**
     * Move um dia da Minha Versão para cima ou para baixo. O movimento é
     * salvo na `addedItems.dayOrder` (array de chaves estáveis) — assim
     * dia editado/oculto/adicionado mantém identidade entre reorders.
     *
     * Cobertura de casos:
     *  - Se ainda NÃO existe dayOrder: inicializamos com a ordem visual
     *    atual (baseada no `merged.days` recém-renderizado), aplicamos o
     *    swap, e persistimos. Próximos moves apenas mutam esse array.
     *  - Movimentar pra cima no topo / pra baixo no fim: no-op silencioso
     *    (a UI já desabilita os botões, mas defendemos no handler).
     *  - Dia que não está em `merged.days` (ex.: ocultado): rejeita o move,
     *    mas em condições normais o caller não chega aqui.
     */
    const applyMoveDay = useCallback(
        async (target: MergedDay, direction: 'up' | 'down') => {
            // Ordem visual atual derivada do merged — fonte de verdade
            // estável dentro deste tick.
            const currentDays = merged.days;
            const idx = currentDays.findIndex(d => d.key === target.key);
            if (idx < 0) return;
            const newIdx = direction === 'up' ? idx - 1 : idx + 1;
            if (newIdx < 0 || newIdx >= currentDays.length) return;

            // Constroi novo dayOrder a partir da ordem atual + swap.
            const nextKeys = currentDays.map(d => d.key);
            const tmp = nextKeys[idx];
            nextKeys[idx] = nextKeys[newIdx];
            nextKeys[newIdx] = tmp;

            const base = buildBase();
            const map: AddedItemsMap = { ...(base.addedItems || {}) };
            map.dayOrder = nextKeys;
            base.addedItems = map;
            await mutateCustomization(base, { addedItems: map });
        },
        [merged.days, buildBase, mutateCustomization],
    );

    const applyRestore = useCallback(
        async (target: MergedItem) => {
            if (!target.originalId) return;
            const base = buildBase();
            const nextHidden = base.hiddenOriginalIds.filter((id) => id !== target.originalId);
            base.hiddenOriginalIds = nextHidden;
            await mutateCustomization(base, { hiddenOriginalIds: nextHidden });
        },
        [buildBase, mutateCustomization],
    );

    const applyPatchOnly = useCallback(
        async (patch: CustomizationPatch) => {
            const base = buildBase();
            // Aplica patch localmente para o optimistic state.
            if (patch.notes !== undefined) base.notes = patch.notes;
            if (patch.addedItems !== undefined) base.addedItems = patch.addedItems;
            if (patch.hiddenOriginalIds !== undefined) base.hiddenOriginalIds = patch.hiddenOriginalIds;
            if (patch.editedOriginalItems !== undefined) base.editedOriginalItems = patch.editedOriginalItems;
            await mutateCustomization(base, patch);
        },
        [buildBase, mutateCustomization],
    );

    // ─── Checklist do criador na aba Original (progresso pessoal) ──
    // Mesmo campo `creatorChecklistProgress` que a Central da Viagem usa,
    // com a mesma convenção de chave → marcar na Original reflete na Minha
    // Versão (e vice-versa) após o próximo carregamento. Estrutura do
    // checklist NUNCA muda; só o progresso (privado do comprador).
    const creatorChecklistProgress = useMemo(
        () => ((customization?.addedItems as any)?.creatorChecklistProgress ?? {}) as Record<string, boolean>,
        [customization],
    );

    const updateCreatorChecklistProgress = useCallback(
        async (nextProgress: Record<string, boolean>) => {
            if (creatorChecklistPending) return;
            setCreatorChecklistPending(true);
            try {
                const base = buildBase();
                const currentAdded = (base.addedItems ?? {}) as Record<string, any>;
                base.addedItems = {
                    ...currentAdded,
                    creatorChecklistProgress: nextProgress,
                };
                const saved = await mutateCustomization(base, { addedItems: base.addedItems });
                if (!saved) throw new Error('We couldn\'t save the checklist.');
            } finally {
                setCreatorChecklistPending(false);
            }
        },
        [buildBase, creatorChecklistPending, mutateCustomization],
    );

    // ─── Modais ────────────────────────────────────────────────

    const [editTarget, setEditTarget] = useState<MergedItem | null>(null);
    const [addContext, setAddContext] = useState<{
        kind: ItemKind;
        defaults?: Record<string, any> | null;
    } | null>(null);

    const modals = (
        <>
            {editTarget ? (
                <EditItemModal
                    visible={!!editTarget}
                    onClose={() => setEditTarget(null)}
                    kind={editTarget.kind}
                    initial={editTarget.data}
                    isOriginal={editTarget.source !== 'added'}
                    onSave={async (data) => { await applyEdit(editTarget, data); }}
                />
            ) : null}

            {addContext ? (
                <AddItemModal
                    visible={!!addContext}
                    onClose={() => setAddContext(null)}
                    kind={addContext.kind}
                    defaults={addContext.defaults}
                    onSave={async (data) => {
                        await applyAdd(addContext.kind, data, addContext.defaults);
                    }}
                />
            ) : null}
        </>
    );

    /** O Original no mesmo formato da cópia, para a tela desenhar os dois igual. */
    const original: MergedItinerary = useMemo(() => mergeItineraryWithCustomization(snapshot, null), [snapshot]);

    return {
        loading, loadError, reload: load, canEdit: hasAuth && !loading,
        snapshot, original, personal: merged, modals,
        checklistProgress: creatorChecklistProgress,
        checklistPending: creatorChecklistPending,
        updateChecklistProgress: updateCreatorChecklistProgress,
        saveNotes: (notes: string | null) => applyPatchOnly({ notes }),
        addItem: (kind: ItemKind, defaults?: Record<string, any> | null) => setAddContext({ kind, defaults }),
        editItem: setEditTarget,
        hideItem: applyHide,
        restoreItem: applyRestore,
        moveDay: applyMoveDay,
    };
}

export type Route = ReturnType<typeof useRoute>;

// ─── Utilitários internos ───────────────────────────────────

/**
 * Mapeia um `ItemKind` para a chave correspondente em `AddedItemsMap`.
 * A maioria dos kinds bate o nome literal; as exceções são:
 *   - `dayActivity` → `dayActivities`
 *   - `day`         → `days`
 *
 * Centralizar essa lógica num único lugar evita os "lookups inline" que
 * já estavam espalhados antes e tinham bug latente (sem entrada pra `day`).
 */
function bucketKeyOfKind(kind: ItemKind): keyof AddedItemsMap {
    if (kind === 'dayActivity') return 'dayActivities';
    if (kind === 'day') return 'days';
    return kind as keyof AddedItemsMap;
}

function shallowEqual(a: any, b: any): boolean {
    if (a === b) return true;
    if (typeof a !== typeof b) return false;
    if (a == null || b == null) return false;
    if (typeof a !== 'object') return false;
    const ka = Object.keys(a);
    const kb = Object.keys(b);
    if (ka.length !== kb.length) return false;
    for (const k of ka) {
        if (a[k] !== b[k]) return false;
    }
    return true;
}

/**
 * Localiza um item do snapshot por `(kind, originalId)` para diffing.
 * Replica a indexação do mergeEngine — necessário porque os items do
 * snapshot não têm um lookup direto por originalId.
 */
function findSnapshotItem(
    snapshot: RouteSnapshot | null,
    kind: ItemKind,
    originalId: string,
): Record<string, any> | null {
    if (!snapshot) return null;
    // Singletons de voo
    if (kind === 'flightOutbound') return snapshot?.flightInfo?.outbound ?? null;
    if (kind === 'flightReturn')  return snapshot?.flightInfo?.return ?? null;
    // Dia inteiro: originalId = "day:<dayNumber>"
    if (kind === 'day') {
        // Aceita o formato "day:N" e fallback caso venha só "N".
        const n = originalId.startsWith('day:')
            ? Number(originalId.slice(4))
            : Number(originalId);
        if (!Number.isFinite(n)) return null;
        const days = Array.isArray(snapshot.days) ? snapshot.days : [];
        const day = days.find((d: any) => d?.dayNumber === n);
        if (!day) return null;
        // Devolvemos só os campos editáveis (não atividades) — o diff em
        // computePatch compara contra esses 4 campos.
        return {
            dayNumber: day.dayNumber,
            title: day.title ?? '',
            summary: day.summary ?? '',
            description: day.description ?? '',
        };
    }
    // Atividade do dia: originalId = "<dayNumber>:<idx>"
    if (kind === 'dayActivity') {
        const [dayStr, idxStr] = originalId.split(':');
        const dayNumber = Number(dayStr);
        const idx = Number(idxStr);
        const days = Array.isArray(snapshot.days) ? snapshot.days : [];
        const day = days.find((d: any) => d?.dayNumber === dayNumber);
        const activities = Array.isArray(day?.activities) ? day.activities : [];
        return activities[idx] ?? null;
    }
    // Listas: tenta por id (se houver) e, em fallback, por `<kind>:<idx>`
    const sourceMap: Record<string, any> = {
        accommodations: snapshot.accommodations,
        transports: snapshot.transports,
        attractions: snapshot.attractions,
        restaurants: snapshot.restaurants,
        generalTips: snapshot.generalTips,
        checklistItems: snapshot.checklists ?? snapshot.checklist,
        extraSpendingItems: snapshot.extraSpendingItems,
    };
    const list = Array.isArray(sourceMap[kind]) ? sourceMap[kind] : [];
    // Tenta por id direto.
    const byId = list.find((it: any) => it?.id === originalId);
    if (byId) return byId;
    // Fallback: parse `<kind>:<idx>`.
    if (originalId.startsWith(`${kind}:`)) {
        const idx = Number(originalId.slice(kind.length + 1));
        return list[idx] ?? null;
    }
    return null;
}
