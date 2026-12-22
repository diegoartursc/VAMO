import { uniqueChecklist } from './uniqueChecklist';
import { Btn, C, H3, T, Ic, Small } from '../../components/v6';
/**
 * ChecklistTab separa itens originais e pessoais. Itens do criador só
 * podem ser marcados; itens do viajante têm CRUD completo.
 *
 * Padrão de UX usado em TODAS as ações:
 *   haptics.light() → otimista → API → sucesso/rollback + notify.
 */

import React, { useMemo, useRef, useState } from 'react';
import { View, TouchableOpacity } from 'react-native';

import { haptics } from '../../services/haptics';
import { notify } from '../../utils/notify';
import { confirm } from '../../utils/confirm';
import {
    addChecklistItem,
    updateChecklistItem,
    deleteChecklistItem,
    type TravelerChecklistItem,
} from '../../services/tripCenter';
import AddChecklistItemModal from './AddChecklistItemModal';

// Tipos amplos para aceitar tanto o shape vindo do roteiro quanto strings puras.
type CreatorChecklistItem =
    | string
    | {
          id?: string;
          text?: string;
          item?: string;
          category?: string;
      };

export interface ChecklistTabProps {
    itineraryId: string;
    token: string | null;
    creatorChecklist: CreatorChecklistItem[];
    items: TravelerChecklistItem[];
    onItemsChange: (next: TravelerChecklistItem[]) => void;
    canEdit: boolean;
    creatorProgress?: Record<string, boolean>;
    creatorProgressPending?: boolean;
    onUpdateCreatorProgress?: (next: Record<string, boolean>) => Promise<void>;
}

/**
 * Alvo de edição abstrato. Origem decide como persistir:
 *   - traveler → updateChecklistItem API
 *   - creator  → onUpdateCreatorOverrides com edits[key]
 */
type EditTarget = { origin: 'traveler'; ref: TravelerChecklistItem };

/**
 * Item visualizado na lista unificada. Carrega origem internamente para
 * decidir o caminho de persistência das ações.
 */
interface UnifiedItem {
    /** Composite id estável usado como key React. */
    id: string;
    origin: 'creator' | 'traveler';
    /** Para creator: chave estável pra usar em overrides ("id:..."/"idx:..."). */
    creatorKey?: string;
    keys?: string[];
    /** Para traveler: referência ao TravelerChecklistItem original. */
    travelerRef?: TravelerChecklistItem;
    item: string;
    category: string;
    completed: boolean;
    /** Sinaliza visualmente que o item creator foi editado. */
    edited?: boolean;
}

function normalizeCreatorText(it: CreatorChecklistItem): string {
    if (typeof it === 'string') return it;
    return (it.text || it.item || '').toString();
}

function normalizeCreatorCategory(it: CreatorChecklistItem): string {
    if (typeof it === 'string') return '';
    return (it.category || '').toString().trim();
}

/**
 * Mapeia categorias (DB en-US ou legado en) para rótulos visíveis ao
 * usuário, com fallback "Geral" para itens sem categoria.
 *
 * Critério: aceita ambos os formatos para não quebrar roteiros antigos
 * cujos checklists ainda venham só como string[] (sem categoria) ou que
 * usem as chaves em inglês do mock antigo.
 */
function formatCategoryLabel(rawCategory: string): string {
    const cat = (rawCategory || '').toString().trim().toLowerCase();
    if (!cat) return 'General';
    const map: Record<string, string> = {
        // en-US (formato canônico do banco)
        documentos: 'Documents',
        mala: 'Packing',
        'pre-viagem': 'Pre-trip',
        'pré-viagem': 'Pre-trip',
        saúde: 'Health',
        saude: 'Health',
        transporte: 'Transportation',
        hospedagem: 'Lodging',
        finanças: 'Finances',
        financas: 'Finances',
        dinheiro: 'Money',
        segurança: 'Safety',
        seguranca: 'Safety',
        'apps úteis': 'Useful Apps',
        'apps uteis': 'Useful Apps',
        personalizado: 'Custom',
        custom: 'Custom',
        outros: 'Other',
        // legado en (mock antigo)
        documents: 'Documents',
        packing: 'Packing',
        'pre-trip': 'Pre-trip',
        general: 'General',
    };
    if (map[cat]) return map[cat];
    // Sem mapeamento — capitaliza primeira letra como fallback elegante.
    return cat.charAt(0).toUpperCase() + cat.slice(1);
}

function tmpId(): string {
    return `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function ChecklistTab({
    itineraryId,
    token,
    creatorChecklist,
    items,
    onItemsChange,
    canEdit,
    creatorProgress = {},
    creatorProgressPending = false,
    onUpdateCreatorProgress,
}: ChecklistTabProps) {
    const [modalVisible, setModalVisible] = useState(false);
    const [editing, setEditing] = useState<EditTarget | null>(null);
    const [pendingIds, setPendingIds] = useState<Set<string>>(new Set());
    const pendingIdsRef = useRef<Set<string>>(new Set());

    // Normaliza creator items uma vez. Aceita string pura (legado) ou
    // objeto com { id, category, item/text }.
    const creatorRows = useMemo(() => {
        return creatorChecklist
            .map((raw, idx) => {
                const text = normalizeCreatorText(raw);
                if (!text) return null;
                const key = typeof raw === 'object' && raw?.id ? `id:${raw.id}` : `idx:${idx}`;
                const category = normalizeCreatorCategory(raw);
                return { key, text, category };
            })
            .filter(Boolean) as Array<{ key: string; text: string; category: string }>;
    }, [creatorChecklist]);

    /** Lista de apresentação; a origem controla as ações permitidas. */
    const unified = useMemo<UnifiedItem[]>(() => {
        const out: UnifiedItem[] = [];

        for (const row of uniqueChecklist(creatorRows)) {
            out.push({
                id: `creator:${row.key}`,
                origin: 'creator',
                creatorKey: row.key,
                item: row.text,
                category: row.category,
                keys: row.keys,
                completed: row.keys.some((k) => creatorProgress[k]),
            });
        }

        for (const it of items) {
            out.push({
                id: `traveler:${it.id}`,
                origin: 'traveler',
                travelerRef: it,
                item: it.item,
                category: it.category,
                completed: it.completed,
            });
        }

        return out;
    }, [creatorRows, items, creatorProgress]);

    /**
     * Lista unificada agrupada por categoria. "Geral" no fim, demais
     * ordenadas alfabeticamente em en-US. Vazias somem.
     */
    const grouped = useMemo<Array<[string, UnifiedItem[]]>>(() => {
        const map = new Map<string, UnifiedItem[]>();
        for (const u of unified) {
            const label = `${u.origin}|${formatCategoryLabel(u.category)}`;
            const list = map.get(label) ?? [];
            list.push(u);
            map.set(label, list);
        }
        return [...map.entries()].sort(([a], [b]) => {
            return a.localeCompare(b, 'en-US');
        });
    }, [unified]);

    const markPending = (id: string, on: boolean) => {
        const immediate = new Set(pendingIdsRef.current);
        if (on) immediate.add(id);
        else immediate.delete(id);
        pendingIdsRef.current = immediate;
        setPendingIds((prev) => {
            const next = new Set(prev);
            if (on) next.add(id);
            else next.delete(id);
            return next;
        });
    };

    // ─── Toggle (marcar/desmarcar) — roteia pela origem ───
    const handleToggle = async (u: UnifiedItem) => {
        if (!canEdit) return;
        if (u.origin === 'creator' && u.creatorKey) {
            if (creatorProgressPending || pendingIdsRef.current.has(u.id)) return;
            haptics.light();
            const next = { ...creatorProgress };
            for (const key of u.keys ?? [u.creatorKey]) next[key] = !u.completed;
            markPending(u.id, true);
            try {
                await onUpdateCreatorProgress?.(next);
                haptics.success();
            } catch {
                haptics.error();
            } finally {
                markPending(u.id, false);
            }
            return;
        }
        if (u.origin === 'traveler' && u.travelerRef && token) {
            const it = u.travelerRef;
            if (pendingIdsRef.current.has(u.id)) return;
            haptics.light();
            const prev = items;
            const next = items.map((x) => (x.id === it.id ? { ...x, completed: !x.completed } : x));
            onItemsChange(next);
            markPending(u.id, true);
            try {
                const saved = await updateChecklistItem(itineraryId, it.id, { completed: !it.completed }, token);
                onItemsChange(next.map((x) => (x.id === it.id ? saved : x)));
                haptics.success();
            } catch (e: any) {
                onItemsChange(prev);
                haptics.error();
                notify({ title: "Couldn't save", message: e?.message || 'Please try again.', variant: 'error' });
            } finally {
                markPending(u.id, false);
            }
        }
    };

    // ─── Add / Edit (modal compartilhado) ───
    const handleAdd = async (payload: { category: string; item: string }) => {
        if (editing) {
            // Editando: rota depende da origem do alvo.
            const target = editing;
            if (target.origin === 'traveler' && token) {
                const ref = target.ref;
                const prev = items;
                const next = items.map((x) =>
                    x.id === ref.id ? { ...x, category: payload.category, item: payload.item } : x,
                );
                onItemsChange(next);
                try {
                    const saved = await updateChecklistItem(itineraryId, ref.id, payload, token);
                    onItemsChange(next.map((x) => (x.id === ref.id ? saved : x)));
                    haptics.success();
                    setEditing(null);
                } catch (e: any) {
                    onItemsChange(prev);
                    haptics.error();
                    notify({ title: "Couldn't save", message: e?.message || 'Please try again.', variant: 'error' });
                    throw e;
                }
                return;
            }
            return;
        }

        // Criação — sempre adiciona como traveler item via API.
        if (!token) throw new Error('Session expired.');
        const tmp: TravelerChecklistItem = {
            id: tmpId(),
            travelerId: '',
            itineraryId,
            purchaseId: null,
            saleId: null,
            category: payload.category,
            item: payload.item,
            completed: false,
            order: items.length,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };
        const prev = items;
        onItemsChange([...items, tmp]);
        try {
            const saved = await addChecklistItem(itineraryId, payload, token);
            onItemsChange([...prev, saved]);
            haptics.success();
        } catch (e: any) {
            onItemsChange(prev);
            haptics.error();
            notify({ title: "Couldn't add", message: e?.message || 'Please try again.', variant: 'error' });
            throw e;
        }
    };

    const handleEdit = (u: UnifiedItem) => {
        if (!canEdit) return;
        if (u.origin === 'traveler' && u.travelerRef) {
            setEditing({ origin: 'traveler', ref: u.travelerRef });
            setModalVisible(true);
            return;
        }
    };

    // ─── Delete — creator vira hidden override; traveler vira DELETE API ───
    const handleDelete = async (u: UnifiedItem) => {
        if (!canEdit) return;
        if (u.origin !== 'traveler') return;
        const ok = await confirm({
            title: 'Delete item?',
            message: 'This item will be removed from your personal trip checklist.',
            confirmText: 'Delete',
            action: 'checklistRemove',
        });
        if (!ok) return;

        if (u.origin === 'traveler' && u.travelerRef && token) {
            const it = u.travelerRef;
            haptics.light();
            const prev = items;
            const idx = items.findIndex((x) => x.id === it.id);
            const next = items.filter((x) => x.id !== it.id);
            onItemsChange(next);
            try {
                await deleteChecklistItem(itineraryId, it.id, token);
                haptics.success();
            } catch (e: any) {
                // Re-insere na posição original.
                const restored = [...next];
                restored.splice(Math.max(0, idx), 0, it);
                onItemsChange(restored.length === next.length ? prev : restored);
                haptics.error();
                notify({ title: "Couldn't remove", message: e?.message || 'Please try again.', variant: 'error' });
            }
        }
    };

    const openAdd = () => {
        if (!canEdit) return;
        setEditing(null);
        setModalVisible(true);
    };

    /** Initial values pro modal de add/edit. */
    const editingInitial = editing ? { category: editing.ref.category, item: editing.ref.item } : null;

    const [remaining, setRemaining] = useState(false);
    const count = unified.filter((u) => u.completed).length;
    return (
        <View style={{ gap: 14 }}>
            <H3 first>Trip checklist</H3>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <T>
                    {count} of {unified.length}
                </T>
                <Btn
                    soft
                    label={remaining ? 'Show all' : 'Show remaining'}
                    onPress={() => setRemaining(!remaining)}
                />
            </View>
            <View style={{ height: 8, backgroundColor: C.soft, borderRadius: 4 }}>
                <View
                    style={{
                        height: 8,
                        borderRadius: 4,
                        backgroundColor: C.green,
                        width: `${(100 * count) / (unified.length || 1)}%`,
                    }}
                />
            </View>
            {grouped.map(([group, rows]) => {
                const visible = rows.filter((u) => !remaining || !u.completed);
                if (!visible.length) return null;
                return (
                    <View key={group}>
                        <Small>
                            {group.startsWith('creator|') ? 'From itinerary' : 'My checklist'} · {group.split('|')[1]}
                        </Small>
                        {visible.map((u) => {
                            const pending =
                                pendingIds.has(u.id) || (u.origin === 'creator' && creatorProgressPending);
                            return (
                                <View
                                    key={u.id}
                                    style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        borderBottomColor: C.line,
                                        borderBottomWidth: 1,
                                    }}
                                >
                                    <TouchableOpacity
                                        accessibilityRole="checkbox"
                                        accessibilityLabel={u.item}
                                        accessibilityState={{ checked: u.completed }}
                                        style={{
                                            flex: 1,
                                            minHeight: 44,
                                            paddingVertical: 12,
                                            flexDirection: 'row',
                                            gap: 10,
                                            alignItems: 'flex-start',
                                        }}
                                        onPress={() => void handleToggle(u)}
                                        disabled={!canEdit || pending}
                                    >
                                        <View
                                            style={{
                                                width: 22,
                                                height: 22,
                                                borderWidth: 1,
                                                borderRadius: 4,
                                                borderColor: C.green,
                                                backgroundColor: u.completed ? C.green : C.paper,
                                            }}
                                        >
                                            {u.completed && <Ic name="Check" color="#fff" />}
                                        </View>
                                        <T
                                            style={{
                                                flex: 1,
                                                textDecorationLine: u.completed ? 'line-through' : 'none',
                                            }}
                                        >
                                            {u.item}
                                        </T>
                                    </TouchableOpacity>
                                    {u.origin === 'traveler' && canEdit && (
                                        <>
                                            <TouchableOpacity
                                                disabled={pending}
                                                style={{ padding: 12 }}
                                                onPress={() => handleEdit(u)}
                                            >
                                                <T>Edit</T>
                                            </TouchableOpacity>
                                            <TouchableOpacity
                                                disabled={pending}
                                                style={{ padding: 12 }}
                                                accessibilityLabel={'Remove ' + u.item}
                                                onPress={() => void handleDelete(u)}
                                            >
                                                <Ic name="X" />
                                            </TouchableOpacity>
                                        </>
                                    )}
                                </View>
                            );
                        })}
                    </View>
                );
            })}
            {!!count && count === unified.length && <T>All packed. Enjoy your trip!</T>}
            {canEdit && <Btn label="+ Add item" onPress={openAdd} />}
            <AddChecklistItemModal
                visible={modalVisible}
                onClose={() => {
                    setModalVisible(false);
                    setEditing(null);
                }}
                onSave={handleAdd}
                initial={editingInitial}
            />
        </View>
    );
}
