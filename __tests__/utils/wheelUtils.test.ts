import {
  createDefaultWheelList,
  getCombinedWheelItems,
  makeWheelItemKey,
  parseWheelItemKey,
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
});
