'use client';

import { useState, useCallback, useRef, useMemo, useEffect } from 'react';
import Link from 'next/link';
import BulkResultModal, { type BulkOpenMode } from '@/components/BulkResultModal';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import WheelCanvas, { WHEEL_SHAPES, type WheelShape } from '@/components/WheelCanvas';
import ListManager from '@/components/ListManager';
import ResultModal from '@/components/ResultModal';
import SpinHistory from '@/components/SpinHistory';
import ColorPicker from '@/components/ColorPicker';
import { DEFAULT_COLORS } from '@/utils/colors';
import {
  createDefaultWheelList,
  disableKeysInLists,
  enableKeysInLists,
  getCombinedWheelItems,
  makeWheelItemKey,
  parseWheelItemKey,
  toggleItemDisabledInLists,
  type CombinedWheelRef,
  type WheelList,
} from '@/utils/wheelUtils';
import { shuffleArray, MAX_ITEMS } from '@/utils/validation';

interface HistoryEntry {
  winner: string;
  timestamp: number;
}

export default function Home() {
  const wheelContainerRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showTop, setShowTop] = useState(false);

  // Persistent state
  const [lists, setLists] = useLocalStorage<WheelList[]>('wheelLists', [createDefaultWheelList()]);
  const [activeListId, setActiveListId] = useLocalStorage<string>('activeListId', 'list-1');
  const [colors, setColors] = useLocalStorage<string[]>('wheelColors', DEFAULT_COLORS);
  const [backgroundImage, setBackgroundImage] = useLocalStorage<string | null>('wheelBackground', null);
  const [history, setHistory] = useLocalStorage<HistoryEntry[]>('spinHistory', []);
  const [effectsEnabled, setEffectsEnabled] = useLocalStorage<boolean>('effectsEnabled', true);
  const [shape, setShape] = useLocalStorage<WheelShape>('wheelShape', 'classic');
  const [repeatCount, setRepeatCount] = useLocalStorage<number>('repeatCount', 1);

  // Migrate legacy single-list keys (`wheelItems` / `disabledIndices`) once if `wheelLists` is not stored yet
  useEffect(() => {
    try {
      const hasLists = window.localStorage.getItem('wheelLists');
      if (hasLists !== null) return;
      const rawItems = window.localStorage.getItem('wheelItems');
      const rawDisabled = window.localStorage.getItem('disabledIndices');
      if (!rawItems && !rawDisabled) return;
      const parsedItems = rawItems ? JSON.parse(rawItems) : [];
      const parsedDisabled = rawDisabled ? JSON.parse(rawDisabled) : [];
      if (Array.isArray(parsedItems) && (parsedItems.length > 0 || (Array.isArray(parsedDisabled) && parsedDisabled.length > 0))) {
        setLists([
          createDefaultWheelList(
            parsedItems.filter((item): item is string => typeof item === 'string'),
            Array.isArray(parsedDisabled) ? parsedDisabled.filter((i): i is number => typeof i === 'number') : []
          ),
        ]);
        setActiveListId('list-1');
      }
    } catch {
      // Ignore malformed legacy storage
    }
  }, [setLists, setActiveListId]);

  const safeLists = useMemo(
    () => (lists.length > 0 ? lists : [createDefaultWheelList()]),
    [lists]
  );

  const activeList = useMemo(
    () => safeLists.find((l) => l.id === activeListId) ?? safeLists[0],
    [safeLists, activeListId]
  );

  // UI state
  const [isSpinning, setIsSpinning] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [winner, setWinner] = useState<{ text: string; listId: string; itemIndex: number } | null>(null);
  const [spinDuration, setSpinDuration] = useState<'short' | 'normal' | 'long' | 'epic'>('normal');

  // Calculate items actually shown on the wheel across all enabled lists
  const { wheelItems, refs: wheelMapping } = useMemo(
    () => getCombinedWheelItems(safeLists, repeatCount),
    [safeLists, repeatCount]
  );

  const combinedDisabledKeys = useMemo(
    () => safeLists.flatMap((list) => list.disabledIndices.map((idx) => makeWheelItemKey(list.id, idx))),
    [safeLists]
  );

  // ?bulk=N: one spin yields N results, each opened by click
  const [bulkEnabled, setBulkEnabled] = useLocalStorage<boolean>('bulkEnabled', false);
  const [bulkCount, setBulkCount] = useLocalStorage<number>('bulkCount', 5);
  const [bulkMode, setBulkMode] = useLocalStorage<BulkOpenMode>('bulkMode', 'standard');
  const [isTabletOrDesktop, setIsTabletOrDesktop] = useState(false);

  useEffect(() => {
    const checkViewport = () => {
      if (typeof window.matchMedia === 'function') {
        setIsTabletOrDesktop(window.matchMedia('(min-width: 768px)').matches);
      } else {
        setIsTabletOrDesktop(window.innerWidth >= 768);
      }
    };
    checkViewport();
    if (typeof window.matchMedia === 'function') {
      const mql = window.matchMedia('(min-width: 768px)');
      mql.addEventListener('change', checkViewport);
      return () => mql.removeEventListener('change', checkViewport);
    }
    window.addEventListener('resize', checkViewport);
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  const effectiveBulkMode: BulkOpenMode =
    bulkMode === 'slot' && !isTabletOrDesktop ? 'standard' : bulkMode;
  const [urlBulk] = useState<number | null>(() => {
    if (typeof window === 'undefined') return null;
    const n = parseInt(new URLSearchParams(window.location.search).get('bulk') ?? '', 10);
    return Number.isFinite(n) ? Math.min(Math.max(n, 1), MAX_ITEMS) : null;
  });
  // ?bulk=N seeds the controls; once the user touches them, they take over
  const [urlActive, setUrlActive] = useState(urlBulk !== null);
  const bulkOn = urlActive || bulkEnabled;
  const bulkShown = urlActive ? urlBulk! : bulkCount;
  const bulk = bulkOn ? bulkShown : 1;
  const isSlotModeActive = bulkOn && effectiveBulkMode === 'slot';
  const toggleBulk = () => {
    setUrlActive(false);
    setBulkEnabled(!bulkOn);
    if (urlActive) setBulkCount(bulkShown);
  };
  const [bulkResults, setBulkResults] = useState<{ text: string; index: string }[] | null>(null);

  // Handle spin end
  const handleSpinEnd = useCallback(
    (winnerText: string, winnerIndex: number) => {
      const winnerRef = wheelMapping[winnerIndex];
      if (!winnerRef) return;

      if (bulk > 1) {
        // Every card is a distinct item across all enabled lists; fewer unique items than `bulk` yields fewer cards
        const seen = new Set<string>([winnerRef.key]);
        const uniqueOthers: CombinedWheelRef[] = [];
        for (const ref of wheelMapping) {
          if (!seen.has(ref.key)) {
            seen.add(ref.key);
            uniqueOthers.push(ref);
          }
        }
        const picked = [winnerRef, ...shuffleArray(uniqueOthers).slice(0, bulk - 1)];
        const all = picked.map((ref) => ({
          text: safeLists.find((l) => l.id === ref.listId)?.items[ref.itemIndex] ?? winnerText,
          index: ref.key,
        }));
        setHistory((prev) => [...all.map((r) => ({ winner: r.text, timestamp: Date.now() })), ...prev]);
        if (effectiveBulkMode === 'slot') {
          return;
        }
        setBulkResults(all);
        return;
      }

      setWinner({ text: winnerText, listId: winnerRef.listId, itemIndex: winnerRef.itemIndex });
      setShowModal(true);
      setHistory((prev) => [{ winner: winnerText, timestamp: Date.now() }, ...prev]);
    },
    [setHistory, wheelMapping, bulk, safeLists, effectiveBulkMode]
  );

  // List update helpers
  const updateListById = useCallback(
    (listId: string, updater: (list: WheelList) => WheelList) => {
      setLists((prev) => {
        const base = prev.length > 0 ? prev : [createDefaultWheelList()];
        return base.map((list) => (list.id === listId ? updater(list) : list));
      });
    },
    [setLists]
  );

  const setActiveItems = useCallback(
    (nextItems: string[]) => {
      updateListById(activeList.id, (list) => ({
        ...list,
        items: nextItems,
        disabledIndices: list.disabledIndices.filter((i) => i >= 0 && i < nextItems.length),
      }));
    },
    [activeList.id, updateListById]
  );

  const toggleDisableInList = useCallback(
    (listId: string, itemIndex: number) => {
      setLists((prev) =>
        toggleItemDisabledInLists(
          prev.length > 0 ? prev : [createDefaultWheelList()],
          listId,
          itemIndex
        )
      );
    },
    [setLists]
  );

  const removeItemFromList = useCallback(
    (listId: string, removedIndex: number) => {
      updateListById(listId, (list) => ({
        ...list,
        items: list.items.filter((_, i) => i !== removedIndex),
        disabledIndices: list.disabledIndices
          .filter((i) => i !== removedIndex)
          .map((i) => (i > removedIndex ? i - 1 : i)),
      }));
    },
    [updateListById]
  );

  const handleToggleListEnabled = useCallback(
    (listId: string) => {
      updateListById(listId, (list) => ({
        ...list,
        enabledOnWheel: !list.enabledOnWheel,
      }));
    },
    [updateListById]
  );

  const handleAddList = useCallback(() => {
    const existingIds = new Set(safeLists.map((l) => l.id));
    const existingNames = new Set(safeLists.map((l) => l.name));
    let num = safeLists.length + 1;
    while (existingIds.has(`list-${num}`) || existingNames.has(`List ${num}`)) {
      num += 1;
    }
    const newList: WheelList = {
      id: `list-${num}`,
      name: `List ${num}`,
      items: [],
      disabledIndices: [],
      enabledOnWheel: true,
    };
    setLists((prev) => [...(prev.length > 0 ? prev : [createDefaultWheelList()]), newList]);
    setActiveListId(newList.id);
  }, [safeLists, setLists, setActiveListId]);

  // Handle spin again from modal
  const handleSpinAgain = () => {
    setShowModal(false);
    if (wheelItems.length < 2) return;
    setTimeout(() => {
      setIsSpinning(true);
    }, 200);
  };

  // Handle remove item from modal
  const handleRemoveItem = () => {
    if (winner !== null) {
      removeItemFromList(winner.listId, winner.itemIndex);
    }
    setShowModal(false);
    setTimeout(() => {
      if (wheelItems.length >= 2) {
        setIsSpinning(true);
      }
    }, 200);
  };

  // Shuffle active list items AND remap disabledIndices so disabled states follow their items
  const handleShuffle = useCallback(() => {
    const indices = activeList.items.map((_, i) => i);
    const shuffledIndices = shuffleArray(indices);
    const newItems = shuffledIndices.map((i) => activeList.items[i]);

    const oldToNew = new Map<number, number>();
    shuffledIndices.forEach((oldIdx, newIdx) => {
      oldToNew.set(oldIdx, newIdx);
    });

    const newDisabled = activeList.disabledIndices
      .map((oldIdx) => oldToNew.get(oldIdx))
      .filter((i): i is number => i !== undefined);

    updateListById(activeList.id, (list) => ({
      ...list,
      items: newItems,
      disabledIndices: newDisabled,
    }));
  }, [activeList.id, activeList.items, activeList.disabledIndices, updateListById]);

  const handleBulkToggleDisable = useCallback(
    (key: string) => {
      const parsed = parseWheelItemKey(key);
      if (!parsed) return;
      toggleDisableInList(parsed.listId, parsed.itemIndex);
    },
    [toggleDisableInList]
  );

  const handleBulkDisableAll = useCallback(
    (keys: string[]) => {
      setLists((prev) =>
        disableKeysInLists(prev.length > 0 ? prev : [createDefaultWheelList()], keys)
      );
    },
    [setLists]
  );

  const handleBulkEnableAll = useCallback(
    (keys: string[]) => {
      setLists((prev) =>
        enableKeysInLists(prev.length > 0 ? prev : [createDefaultWheelList()], keys)
      );
    },
    [setLists]
  );

  return (
    <div
      ref={scrollRef}
      onScroll={(e) => setShowTop(e.currentTarget.scrollTop > 300)}
      className={`h-dvh w-full overflow-y-auto snap-y snap-mandatory ${!backgroundImage ? 'bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900' : ''}`}
      style={
        backgroundImage
          ? {
              backgroundImage: `url(${backgroundImage})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              backgroundRepeat: 'no-repeat',
            }
          : undefined
      }
    >
      {/* Section 1: Wheel (Full Screen Snap) */}
      <section className="h-dvh w-full snap-center flex flex-col items-center justify-center p-4">
        <header className="absolute top-0 left-0 right-0 py-4 px-4 text-left z-10">
          <h1 className="text-3xl md:text-5xl font-extrabold bg-gradient-to-r from-yellow-400 via-pink-500 to-purple-500 text-transparent bg-clip-text drop-shadow-lg">
            🎡 Wheel Picker
          </h1>
        </header>

        <div ref={wheelContainerRef} className="flex-1 flex items-center justify-center w-full max-h-full relative">
          <WheelCanvas
            items={wheelItems}
            colors={colors}
            onSpinEnd={handleSpinEnd}
            isSpinning={isSpinning}
            setIsSpinning={setIsSpinning}
            spinDuration={spinDuration}
            effectsEnabled={effectsEnabled}
            shape={shape}
            disabled={isSlotModeActive}
            containerRef={wheelContainerRef}
          />
          {isSlotModeActive && (
            <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none px-4">
              <div className="pointer-events-auto max-w-sm rounded-2xl border border-amber-400/50 bg-gray-900/95 p-5 text-center shadow-2xl">
                <p className="text-base font-extrabold text-amber-300 mb-1">
                  🎰 Slot Mode Active
                </p>
                <p className="text-xs text-gray-200 mb-4">
                  Roulette spin is disabled while Slot mode is selected.
                </p>
                <Link
                  href="/slot"
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 px-5 py-2.5 text-sm font-extrabold text-slate-950 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
                >
                  <span>Open Slot Machine</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          )}
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 z-10 flex gap-1 rounded-full bg-gray-900/70 p-1">
            {WHEEL_SHAPES.map((s) => (
              <button
                key={s}
                type="button"
                disabled={isSpinning || isSlotModeActive}
                aria-pressed={shape === s}
                onClick={() => setShape(s)}
                className={`px-3 py-1 rounded-full text-sm capitalize disabled:opacity-50 ${shape === s ? 'bg-pink-500 text-white' : 'text-gray-300 hover:bg-gray-700'}`}
              >
                {s}
              </button>
            ))}
          </div>
          {/* Vignette Overlay (Full Screen) */}
          <div
            className={`fixed inset-0 pointer-events-none transition-opacity duration-1000 z-50
              bg-[radial-gradient(circle_at_center,transparent_40%,rgba(0,0,0,0.8)_100%)]
              ${isSpinning && effectsEnabled ? 'opacity-100' : 'opacity-0'}`}
          />
        </div>
      </section>

      {/* Section 2: Controls (Snap Start) */}
      <section className="min-h-screen w-full snap-start container mx-auto px-4 py-8 max-w-6xl">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 bg-gray-800/50 backdrop-blur-sm p-6 rounded-2xl border border-gray-700 shadow-xl">
          <ListManager
            items={activeList.items}
            setItems={setActiveItems}
            disabledIndices={activeList.disabledIndices}
            onToggleDisable={(idx) => toggleDisableInList(activeList.id, idx)}
            onEnableAll={() => updateListById(activeList.id, (list) => ({ ...list, disabledIndices: [] }))}
            onRemoveItem={(idx) => removeItemFromList(activeList.id, idx)}
            onClearAll={() => updateListById(activeList.id, (list) => ({ ...list, items: [], disabledIndices: [] }))}
            onShuffle={handleShuffle}
            lists={safeLists}
            activeListId={activeList.id}
            onSelectList={setActiveListId}
            onToggleListEnabled={handleToggleListEnabled}
            onAddList={handleAddList}
          />
          {/* Height follows the list; history scrolls inside it instead of growing */}
          <div className="h-80 md:h-auto md:relative">
            <div className="h-full md:absolute md:inset-0">
              <SpinHistory history={history} />
            </div>
          </div>
          <div className="md:col-span-2 flex flex-col md:grid md:grid-cols-2 gap-6 items-start">
            <div className="w-full bg-gray-800/50 backdrop-blur-sm rounded-xl p-6 border border-gray-700">
              <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                <span className="text-2xl">⚡</span> Spin Speed
              </h2>
              <div className="grid grid-cols-4 gap-2">
                {(['short', 'normal', 'long', 'epic'] as const).map((duration) => (
                  <button
                    key={duration}
                    type="button"
                    onClick={() => setSpinDuration(duration)}
                    className={`px-3 py-2 rounded-lg text-sm font-medium capitalize transition-all ${
                      spinDuration === duration
                        ? 'bg-blue-600 text-white shadow-lg scale-105'
                        : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                    }`}
                  >
                    {duration === 'short'
                      ? 'Fast'
                      : duration === 'normal'
                        ? 'Normal'
                        : duration === 'long'
                          ? 'Slow Stop'
                          : 'Very Slow 🐢'}
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-gray-800/50 backdrop-blur-sm rounded-xl p-6 border border-gray-700">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <span className="text-2xl">🎁</span> Bulk Results
                </h2>
                <button
                  type="button"
                  onClick={toggleBulk}
                  aria-label="Toggle bulk results"
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${bulkOn ? 'bg-blue-600' : 'bg-gray-600'}`}
                >
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${bulkOn ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
              </div>
              <div className="flex items-center justify-between mt-3">
                <label htmlFor="bulkCount" className="text-gray-300">
                  Cards per spin (max {MAX_ITEMS})
                </label>
                <input
                  id="bulkCount"
                  type="number"
                  min={2}
                  max={MAX_ITEMS}
                  value={bulkShown}
                  disabled={!bulkOn}
                  onChange={(e) => {
                    setUrlActive(false);
                    setBulkEnabled(true);
                    setBulkCount(Math.min(Math.max(parseInt(e.target.value) || 2, 2), MAX_ITEMS));
                  }}
                  className="w-20 bg-gray-700 border border-gray-600 rounded-lg px-2 py-1 text-white disabled:opacity-50"
                />
              </div>
              <div className="mt-3 pt-3 border-t border-gray-700/80">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span id="bulk-open-mode-label" className="text-gray-300 text-sm">
                    Open mode
                  </span>
                  <div
                    role="group"
                    aria-labelledby="bulk-open-mode-label"
                    className="grid grid-cols-3 gap-1 rounded-lg bg-gray-900/60 p-1 border border-gray-700"
                  >
                    {([
                      ['standard', 'Standar'],
                      ['brewek', 'Brewek'],
                      ['slot', 'Slot'],
                    ] as const).map(([mode, label]) => {
                      const isSlotDisabled = mode === 'slot' && !isTabletOrDesktop;
                      const isSelected = effectiveBulkMode === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          disabled={!bulkOn || isSlotDisabled}
                          aria-pressed={isSelected}
                          title={isSlotDisabled ? 'Slot mode is available on tablet and desktop only' : undefined}
                          onClick={() => setBulkMode(mode)}
                          className={`min-h-[44px] px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold transition-colors disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 ${
                            isSelected
                              ? 'bg-blue-600 text-white shadow'
                              : 'text-gray-300 enabled:hover:bg-gray-700/80'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <p className="text-gray-400 text-xs mt-1.5">
                  {effectiveBulkMode === 'brewek'
                    ? 'Brewek: robek kemasan pack terlebih dahulu, lalu buka kartu satu per satu.'
                    : effectiveBulkMode === 'slot'
                      ? 'Slot: spin roulette dinonaktifkan. Buka halaman Mesin Slot untuk mengundi dari list terpilih.'
                      : 'Standar: langsung tampilkan semua kartu di grid untuk dibuka.'}
                </p>
                {effectiveBulkMode === 'slot' && isTabletOrDesktop && (
                  <div className="mt-2">
                    <Link
                      href="/slot"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-300 hover:text-blue-200 underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 rounded"
                    >
                      <span>Buka halaman Slot</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                )}
                {!isTabletOrDesktop && (
                  <p className="text-amber-300/90 text-xs mt-1" role="note">
                    Mode Slot hanya tersedia di tablet dan desktop (nonaktif di HP).
                  </p>
                )}
              </div>
            </div>

            <div className="bg-gray-800/50 backdrop-blur-sm rounded-xl p-6 border border-gray-700">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <span className="text-2xl">✨</span> Visual Effects
                </h2>
                <button
                  type="button"
                  onClick={() => setEffectsEnabled(!effectsEnabled)}
                  aria-label="Toggle visual effects"
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${
                    effectsEnabled ? 'bg-blue-600' : 'bg-gray-600'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      effectsEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
              <p className="text-gray-400 text-sm mt-2">
                Disable animations, confetti, and sparkles for a simpler experience.
              </p>
            </div>

            <div className="bg-gray-800/50 backdrop-blur-sm rounded-xl p-6 border border-gray-700">
              <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                <span className="text-2xl">🔄</span> Repeat List
              </h2>
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <span className="text-gray-300">Multiplier: {repeatCount}x</span>
                  <span className="text-sm text-gray-400">Total slices: {wheelItems.length}</span>
                </div>
                <input
                  type="range"
                  min="1"
                  max="10"
                  step="1"
                  value={repeatCount}
                  onChange={(e) => setRepeatCount(parseInt(e.target.value))}
                  aria-label="Repeat multiplier"
                  className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-blue-600 mb-1"
                />
                <div className="flex justify-between text-xs text-gray-500 px-1">
                  <span>1x</span>
                  <span>4x</span>
                  <span>7x</span>
                  <span>10x</span>
                </div>
              </div>
              <p className="text-gray-400 text-xs mt-3">
                Repeats the active list multiple times on the wheel. Useful for probability adjustments.
              </p>
            </div>

            <ColorPicker
              colors={colors}
              setColors={setColors}
              backgroundImage={backgroundImage}
              setBackgroundImage={setBackgroundImage}
            />
          </div>
        </div>
        <footer className="text-center text-gray-500 py-8">
          Scroll up to spin! ↑
        </footer>
      </section>

      {bulkResults && (
        <BulkResultModal
          results={bulkResults}
          disabledIndices={combinedDisabledKeys}
          onToggleDisable={handleBulkToggleDisable}
          onDisableAll={handleBulkDisableAll}
          onEnableAll={handleBulkEnableAll}
          canSpinAgain={wheelItems.length >= 2}
          openMode={effectiveBulkMode === 'slot' ? 'standard' : effectiveBulkMode}
          effectsEnabled={effectsEnabled}
          onClose={() => setBulkResults(null)}
          onSpinAgain={() => {
            if (wheelItems.length < 2) return;
            setBulkResults(null);
            setTimeout(() => setIsSpinning(true), 200);
          }}
        />
      )}

      {showTop && (
        <button
          type="button"
          onClick={() => scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Scroll to top"
          className="fixed bottom-6 right-6 z-40 h-12 w-12 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-2xl shadow-xl transition-colors"
        >
          ↑
        </button>
      )}

      {/* Result Modal */}
      <ResultModal
        isOpen={showModal}
        winner={winner?.text || ''}
        onClose={() => setShowModal(false)}
        onSpinAgain={handleSpinAgain}
        onRemoveItem={handleRemoveItem}
        onDisableItem={() => {
          if (winner !== null) {
            toggleDisableInList(winner.listId, winner.itemIndex);
          }
          setShowModal(false);
        }}
        effectsEnabled={effectsEnabled}
      />
    </div>
  );
}
