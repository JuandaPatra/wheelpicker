/**
 * Logic for generating wheel items based on repeat and disable settings
 */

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
