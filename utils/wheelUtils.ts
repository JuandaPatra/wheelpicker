/**
 * Logic for generating wheel items based on repeat and disable settings
 */

import { shuffleArray } from './validation';

export interface WheelItemMap {
    wheelItems: string[];
    originalIndices: number[];
}

export interface WheelList {
    id: string;
    name: string;
    items: string[];
    disabledIndices: number[];
    enabledOnWheel: boolean;
}

export interface CombinedWheelRef {
    listId: string;
    itemIndex: number;
    key: string;
}

export interface CombinedWheelItemMap {
    wheelItems: string[];
    refs: CombinedWheelRef[];
}

export function makeWheelItemKey(listId: string, itemIndex: number): string {
    return `${listId}::${itemIndex}`;
}

export function parseWheelItemKey(key: string): { listId: string; itemIndex: number } | null {
    const sep = key.lastIndexOf('::');
    if (sep <= 0) return null;
    const listId = key.slice(0, sep);
    const itemIndex = Number(key.slice(sep + 2));
    if (!Number.isInteger(itemIndex) || itemIndex < 0) return null;
    return { listId, itemIndex };
}

export function createDefaultWheelList(
    items: string[] = [],
    disabledIndices: number[] = []
): WheelList {
    return {
        id: 'list-1',
        name: 'List 1',
        items,
        disabledIndices,
        enabledOnWheel: true,
    };
}

/**
 * Calculates the items to be displayed on the wheel
 * @param items Original source items
 * @param disabledIndices Indices of items that should be excluded
 * @param repeatCount Number of times to repeat the resulting list
 * @returns Object containing the flattened wheel items and their mapping to original indices
 */
export function getWheelItems(
    items: string[],
    disabledIndices: number[],
    repeatCount: number
): WheelItemMap {
    if (!items || items.length === 0) {
        return { wheelItems: [], originalIndices: [] };
    }

    // 1. Get enabled items and their original indices
    const activeItems: { text: string; originalIndex: number }[] = [];

    items.forEach((text, index) => {
        if (!disabledIndices.includes(index)) {
            activeItems.push({ text, originalIndex: index });
        }
    });

    if (activeItems.length === 0) {
        return { wheelItems: [], originalIndices: [] };
    }

    // 2. Repeat the list
    const wheelItems: string[] = [];
    const originalIndices: number[] = [];

    for (let r = 0; r < repeatCount; r++) {
        activeItems.forEach(item => {
            wheelItems.push(item.text);
            originalIndices.push(item.originalIndex);
        });
    }

    return { wheelItems, originalIndices };
}

/**
 * Combines enabled items across all wheel lists marked `enabledOnWheel`
 * and repeats them `repeatCount` times while preserving source list/index refs.
 */
export function getCombinedWheelItems(
    lists: WheelList[],
    repeatCount: number
): CombinedWheelItemMap {
    if (!lists || lists.length === 0) {
        return { wheelItems: [], refs: [] };
    }

    const activeEntries: { text: string; ref: CombinedWheelRef }[] = [];

    for (const list of lists) {
        if (!list.enabledOnWheel || list.items.length === 0) continue;
        const disabledSet = new Set(list.disabledIndices);
        list.items.forEach((text, itemIndex) => {
            if (!disabledSet.has(itemIndex)) {
                activeEntries.push({
                    text,
                    ref: {
                        listId: list.id,
                        itemIndex,
                        key: makeWheelItemKey(list.id, itemIndex),
                    },
                });
            }
        });
    }

    if (activeEntries.length === 0) {
        return { wheelItems: [], refs: [] };
    }

    const repeats = Math.max(1, repeatCount);
    const wheelItems: string[] = [];
    const refs: CombinedWheelRef[] = [];

    for (let r = 0; r < repeats; r++) {
        for (const entry of activeEntries) {
            wheelItems.push(entry.text);
            refs.push(entry.ref);
        }
    }

    return { wheelItems, refs };
}

/** Toggle disabled state for a single item inside the target list. */
export function toggleItemDisabledInLists(
    lists: WheelList[],
    listId: string,
    itemIndex: number
): WheelList[] {
    return lists.map((list) => {
        if (list.id !== listId) return list;
        return {
            ...list,
            disabledIndices: list.disabledIndices.includes(itemIndex)
                ? list.disabledIndices.filter((i) => i !== itemIndex)
                : [...list.disabledIndices, itemIndex],
        };
    });
}

/** Disable a batch of composite `listId::itemIndex` keys across wheel lists. */
export function disableKeysInLists(lists: WheelList[], keys: string[]): WheelList[] {
    const byList = new Map<string, number[]>();
    for (const key of keys) {
        const parsed = parseWheelItemKey(key);
        if (!parsed) continue;
        byList.set(parsed.listId, [...(byList.get(parsed.listId) ?? []), parsed.itemIndex]);
    }
    if (byList.size === 0) return lists;

    return lists.map((list) => {
        const toDisable = byList.get(list.id);
        if (!toDisable) return list;
        return {
            ...list,
            disabledIndices: [...new Set([...list.disabledIndices, ...toDisable])],
        };
    });
}

/** Re-enable a batch of composite `listId::itemIndex` keys across wheel lists. */
export function enableKeysInLists(lists: WheelList[], keys: string[]): WheelList[] {
    const byList = new Map<string, Set<number>>();
    for (const key of keys) {
        const parsed = parseWheelItemKey(key);
        if (!parsed) continue;
        const set = byList.get(parsed.listId) ?? new Set<number>();
        set.add(parsed.itemIndex);
        byList.set(parsed.listId, set);
    }
    if (byList.size === 0) return lists;

    return lists.map((list) => {
        const toEnable = byList.get(list.id);
        if (!toEnable) return list;
        return {
            ...list,
            disabledIndices: list.disabledIndices.filter((i) => !toEnable.has(i)),
        };
    });
}

function getUniqueActiveBulkEntries(
    lists: WheelList[],
    repeatCount: number
): { text: string; index: string }[] {
    const { wheelItems, refs } = getCombinedWheelItems(lists, repeatCount);
    if (refs.length === 0) return [];

    const seen = new Set<string>();
    const uniqueEntries: { text: string; index: string }[] = [];
    refs.forEach((ref, i) => {
        if (!seen.has(ref.key)) {
            seen.add(ref.key);
            uniqueEntries.push({ text: wheelItems[i], index: ref.key });
        }
    });
    return uniqueEntries;
}

function mulberry32(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * Stable signature of which lists, items, repeatCount, and bulkCount are selected
 * (excludes disabledIndices so per-item disabling inside a round keeps the batch intact).
 */
export function getListSelectionSignature(
    lists: WheelList[],
    repeatCount: number,
    bulkCount: number
): string {
    return `${repeatCount}:${bulkCount}:${lists
        .filter((l) => l.enabledOnWheel)
        .map((l) => `${l.id}=${l.items.join('\u0000')}`)
        .join('\u0001')}`;
}

/**
 * Deterministic Fisher-Yates draw of up to `count` unique active items from enabled wheel lists.
 */
export function pickSeededBulkResults(
    lists: WheelList[],
    repeatCount: number,
    count: number,
    seed: number
): { text: string; index: string }[] {
    if (count <= 0) return [];
    const entries = getUniqueActiveBulkEntries(lists, repeatCount);
    if (entries.length === 0) return [];

    const nextRand = mulberry32(seed);
    const shuffled = [...entries];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(nextRand() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled.slice(0, count);
}

/**
 * Pick up to `count` unique active items across enabled wheel lists using Fisher-Yates Shuffle.
 */
export function pickRandomBulkResults(
    lists: WheelList[],
    repeatCount: number,
    count: number
): { text: string; index: string }[] {
    if (count <= 0) return [];
    const uniqueEntries = getUniqueActiveBulkEntries(lists, repeatCount);
    if (uniqueEntries.length === 0) return [];
    return shuffleArray(uniqueEntries).slice(0, count);
}
