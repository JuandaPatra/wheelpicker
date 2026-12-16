import {
  createDefaultWheelList,
  disableKeysInLists,
  enableKeysInLists,
  getCombinedWheelItems,
  getListSelectionSignature,
  makeWheelItemKey,
  parseWheelItemKey,
  pickRandomBulkResults,
  pickSeededBulkResults,
  toggleItemDisabledInLists,
  type WheelList,
} from '@/utils/wheelUtils';

describe('utils/wheelUtils', () => {
  it('combines items from enabled lists only while excluding disabled indices', () => {
    const lists: WheelList[] = [
      {
        id: 'list-1',
        name: 'List 1',
        items: ['Alpha', 'Beta', 'Gamma'],
        disabledIndices: [1],
        enabledOnWheel: true,
      },
      {
        id: 'list-2',
        name: 'List 2',
        items: ['Delta', 'Epsilon'],
        disabledIndices: [],
        enabledOnWheel: false,
      },
      {
        id: 'list-3',
        name: 'List 3',
        items: ['Zeta'],
        disabledIndices: [],
        enabledOnWheel: true,
      },
    ];

    const result = getCombinedWheelItems(lists, 2);
    expect(result.wheelItems).toEqual([
      'Alpha',
      'Gamma',
      'Zeta',
      'Alpha',
      'Gamma',
      'Zeta',
    ]);
    expect(result.refs.map((r) => r.key)).toEqual([
      'list-1::0',
      'list-1::2',
      'list-3::0',
      'list-1::0',
      'list-1::2',
      'list-3::0',
    ]);
  });

  it('returns empty arrays when no lists are enabled', () => {
    const lists = [
      { ...createDefaultWheelList(['A', 'B']), enabledOnWheel: false },
    ];
    expect(getCombinedWheelItems(lists, 1)).toEqual({
      wheelItems: [],
      refs: [],
    });
  });

  it('round-trips composite item keys safely', () => {
    const key = makeWheelItemKey('list-2', 4);
    expect(key).toBe('list-2::4');
    expect(parseWheelItemKey(key)).toEqual({ listId: 'list-2', itemIndex: 4 });
    expect(parseWheelItemKey('invalid')).toBeNull();
  });

  it('toggles, disables, and re-enables items across multiple wheel lists by key', () => {
    const lists: WheelList[] = [
      { id: 'list-1', name: 'List 1', items: ['A', 'B'], disabledIndices: [], enabledOnWheel: true },
      { id: 'list-2', name: 'List 2', items: ['C', 'D'], disabledIndices: [1], enabledOnWheel: true },
    ];

    const toggled = toggleItemDisabledInLists(lists, 'list-1', 0);
    expect(toggled[0].disabledIndices).toEqual([0]);

    const disabledBatch = disableKeysInLists(toggled, ['list-1::1', 'list-2::0']);
    expect(disabledBatch[0].disabledIndices).toEqual([0, 1]);
    expect(disabledBatch[1].disabledIndices).toEqual([1, 0]);

    const reenabled = enableKeysInLists(disabledBatch, ['list-1::0', 'list-2::1']);
    expect(reenabled[0].disabledIndices).toEqual([1]);
    expect(reenabled[1].disabledIndices).toEqual([0]);
  });

  it('picks unique active items across enabled lists using Fisher-Yates shuffle', () => {
    const lists: WheelList[] = [
      { id: 'list-1', name: 'List 1', items: ['A', 'B', 'C'], disabledIndices: [1], enabledOnWheel: true },
      { id: 'list-2', name: 'List 2', items: ['D', 'E'], disabledIndices: [], enabledOnWheel: true },
      { id: 'list-3', name: 'List 3', items: ['F'], disabledIndices: [], enabledOnWheel: false },
    ];

    const picked = pickRandomBulkResults(lists, 3, 3);
    expect(picked).toHaveLength(3);
    expect(new Set(picked.map((p) => p.index)).size).toBe(3);
    picked.forEach((entry) => {
      expect(['list-1::0', 'list-1::2', 'list-2::0', 'list-2::1']).toContain(entry.index);
    });
  });

  it('produces deterministic seeded draws and detects list selection signature changes', () => {
    const listsA: WheelList[] = [
      { id: 'list-1', name: 'List 1', items: ['A', 'B', 'C'], disabledIndices: [], enabledOnWheel: true },
      { id: 'list-2', name: 'List 2', items: ['D', 'E'], disabledIndices: [], enabledOnWheel: false },
    ];
    const listsB: WheelList[] = [
      { id: 'list-1', name: 'List 1', items: ['A', 'B', 'C'], disabledIndices: [0], enabledOnWheel: true },
      { id: 'list-2', name: 'List 2', items: ['D', 'E'], disabledIndices: [], enabledOnWheel: false },
    ];
    const listsC: WheelList[] = [
      { id: 'list-1', name: 'List 1', items: ['A', 'B', 'C'], disabledIndices: [], enabledOnWheel: false },
      { id: 'list-2', name: 'List 2', items: ['D', 'E'], disabledIndices: [], enabledOnWheel: true },
    ];

    expect(getListSelectionSignature(listsA, 1, 5)).toBe(getListSelectionSignature(listsB, 1, 5));
    expect(getListSelectionSignature(listsA, 1, 5)).not.toBe(getListSelectionSignature(listsC, 1, 5));

    const draw1 = pickSeededBulkResults(listsA, 1, 3, 12345);
    const draw2 = pickSeededBulkResults(listsA, 1, 3, 12345);
    expect(draw1).toEqual(draw2);
    expect(draw1.map((d) => d.index).every((k) => k.startsWith('list-1::'))).toBe(true);
  });
});
