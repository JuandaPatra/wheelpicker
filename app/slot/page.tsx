'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Link from 'next/link';
import confetti from 'canvas-confetti';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import {
  BulkDisableControls,
  BulkResultCard,
  type BulkResultItem,
} from '@/components/BulkResultCard';
import SlotResultMachine, {
  clampSlotReelCount,
  type SlotReelCount,
  type SlotResultMachineHandle,
} from '@/components/SlotResultMachine';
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

interface HistoryEntry {
  winner: string;
  timestamp: number;
}

export default function SlotPage() {
  const [lists, setLists] = useLocalStorage<WheelList[]>('wheelLists', [createDefaultWheelList()]);
  const [bulkCount] = useLocalStorage<number>('bulkCount', 5);
  const [, setHistory] = useLocalStorage<HistoryEntry[]>('spinHistory', []);
  const [storedReelCount, setStoredReelCount] = useLocalStorage<SlotReelCount | null>('slotReelCount', null);
  const [effectsEnabled] = useLocalStorage<boolean>('effectsEnabled', true);
  const [repeatCount] = useLocalStorage<number>('repeatCount', 1);

  const [drawSeed] = useState(() => Math.floor(Math.random() * 0xffffffff));
  const [manualBatch, setManualBatch] = useState<{
    sig: string;
    items: BulkResultItem<string>[];
  } | null>(null);
  const [revealedState, setRevealedState] = useState<{
    sig: string;
    set: Set<number>;
  }>({ sig: '', set: new Set() });
  const [viewStage, setViewStage] = useState<'slot' | 'grid'>('slot');
  const [isTabletOrDesktop, setIsTabletOrDesktop] = useState<boolean | null>(null);
  const [wildSeed, setWildSeed] = useState(() => Math.random());
  const machineRef = useRef<SlotResultMachineHandle<string>>(null);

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

  const safeLists = useMemo(
    () => (lists.length > 0 ? lists : [createDefaultWheelList()]),
    [lists]
  );

  const targetCount = Math.max(2, bulkCount || 5);

  const selectionSig = useMemo(
    () => getListSelectionSignature(safeLists, repeatCount, targetCount),
    [safeLists, repeatCount, targetCount]
  );

  const seededBatch = useMemo(
    () => pickSeededBulkResults(safeLists, repeatCount, targetCount, drawSeed),
    [safeLists, repeatCount, targetCount, drawSeed]
  );

  const slotResults = useMemo(
    () => (manualBatch && manualBatch.sig === selectionSig ? manualBatch.items : seededBatch),
    [manualBatch, selectionSig, seededBatch]
  );

  const revealed = useMemo(
    () => (revealedState.sig === selectionSig ? revealedState.set : new Set<number>()),
    [revealedState, selectionSig]
  );

  const wildIndex = slotResults.length > 0 ? Math.floor(wildSeed * slotResults.length) : 0;
  const reelCount: SlotReelCount =
    storedReelCount !== null
      ? clampSlotReelCount(storedReelCount)
      : clampSlotReelCount(slotResults.length);

  const { wheelItems } = useMemo(
    () => getCombinedWheelItems(safeLists, repeatCount),
    [safeLists, repeatCount]
  );

  const disabledSet = useMemo(
    () =>
      new Set(
        safeLists.flatMap((list) =>
          list.disabledIndices.map((idx) => makeWheelItemKey(list.id, idx))
        )
      ),
    [safeLists]
  );

  const uniqueResultIndices = useMemo(
    () => Array.from(new Set(slotResults.map((r) => r.index))),
    [slotResults]
  );

  const disabledInBulkCount = useMemo(
    () => uniqueResultIndices.filter((idx) => disabledSet.has(idx)).length,
    [uniqueResultIndices, disabledSet]
  );

  const allRevealed = slotResults.length > 0 && revealed.size >= slotResults.length;
  const enabledListCount = safeLists.filter((l) => l.enabledOnWheel).length;

  const freezeCurrentBatchIfNeeded = () => {
    if (!manualBatch || manualBatch.sig !== selectionSig) {
      setManualBatch({ sig: selectionSig, items: slotResults });
    }
  };

  const fireCardConfetti = (i: number, sourceEl?: HTMLElement | null) => {
    if (!effectsEnabled) return;
    const origin = sourceEl
      ? (() => {
          const r = sourceEl.getBoundingClientRect();
          return {
            x: (r.left + r.width / 2) / window.innerWidth,
            y: (r.top + r.height / 2) / window.innerHeight,
          };
        })()
      : { x: 0.5, y: 0.45 };

    if (i === wildIndex) {
      confetti({
        particleCount: 80,
        spread: 140,
        origin,
        shapes: ['star'],
        scalar: 1.6,
        colors: ['#FFD700', '#FFEA00', '#FFC400', '#FFF176'],
        zIndex: 100,
      });
    }
    confetti({
      particleCount: i === wildIndex ? 180 : 60,
      spread: i === wildIndex ? 120 : 70,
      origin,
      colors:
        i === wildIndex
          ? ['#ff0080', '#ffd000', '#00ff9d', '#00c8ff', '#a64dff', '#ffffff']
          : ['#FFD700', '#FFA500', '#FF4500', '#FFFFFF', '#E6BE8A'],
      zIndex: 100,
    });
  };

  const handleRevealCard = (i: number, sourceEl: HTMLElement | null) => {
    freezeCurrentBatchIfNeeded();
    setRevealedState((prev) => {
      const base = prev.sig === selectionSig ? prev.set : new Set<number>();
      const next = new Set(base);
      next.add(i);
      return { sig: selectionSig, set: next };
    });
    fireCardConfetti(i, sourceEl);
  };

  const handleSlotRevealIndices = (indices: number[], sourceEl?: HTMLElement | null) => {
    freezeCurrentBatchIfNeeded();
    setRevealedState((prev) => {
      const base = prev.sig === selectionSig ? prev.set : new Set<number>();
      const next = new Set(base);
      indices.forEach((idx) => next.add(idx));
      return { sig: selectionSig, set: next };
    });
    if (indices.includes(wildIndex)) {
      fireCardConfetti(wildIndex, sourceEl);
    }
  };

  const handleToggleDisable = (key: string) => {
    freezeCurrentBatchIfNeeded();
    const parsed = parseWheelItemKey(key);
    if (!parsed) return;
    setLists((prev) =>
      toggleItemDisabledInLists(
        prev.length > 0 ? prev : [createDefaultWheelList()],
        parsed.listId,
        parsed.itemIndex
      )
    );
  };

  const handleDisableAll = (keys: string[]) => {
    freezeCurrentBatchIfNeeded();
    setLists((prev) =>
      disableKeysInLists(prev.length > 0 ? prev : [createDefaultWheelList()], keys)
    );
  };

  const handleEnableAll = (keys: string[]) => {
    freezeCurrentBatchIfNeeded();
    setLists((prev) =>
      enableKeysInLists(prev.length > 0 ? prev : [createDefaultWheelList()], keys)
    );
  };

  const handleToggleListEnabled = (listId: string) => {
    setLists((prev) =>
      (prev.length > 0 ? prev : [createDefaultWheelList()]).map((list) =>
        list.id === listId ? { ...list, enabledOnWheel: !list.enabledOnWheel } : list
      )
    );
    setViewStage('slot');
  };

  const handleReloadSlot = () => {
    if (wheelItems.length < 2) return;
    const nextBatch = pickRandomBulkResults(safeLists, repeatCount, targetCount);
    if (nextBatch.length === 0) return;

    const nextReelCount: SlotReelCount =
      storedReelCount !== null
        ? clampSlotReelCount(storedReelCount)
        : clampSlotReelCount(nextBatch.length);

    flushSync(() => {
      setManualBatch({ sig: selectionSig, items: nextBatch });
      setRevealedState({ sig: selectionSig, set: new Set() });
      setWildSeed(Math.random());
      setViewStage('slot');
    });

    setHistory((prev) => [
      ...nextBatch.map((r) => ({ winner: r.text, timestamp: Date.now() })),
      ...prev,
    ]);
    machineRef.current?.spinFreshBatch(nextBatch, nextReelCount);
  };

  return (
    <div className="min-h-dvh w-full bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 text-white">
      <header className="border-b border-gray-800 bg-gray-900/70 backdrop-blur-sm">
        <div className="container mx-auto max-w-5xl px-4 py-4 flex items-center justify-between gap-4">
          <h1 className="text-xl sm:text-2xl font-extrabold flex items-center gap-2 text-amber-300">
            <span aria-hidden="true">🎰</span>
            <span>Slot Machine Results</span>
          </h1>
          <nav aria-label="Slot page navigation">
            <Link
              href="/"
              className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-gray-800 hover:bg-gray-700 border border-gray-700 px-4 py-2 text-sm font-semibold text-gray-100 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
            >
              <span aria-hidden="true">←</span>
              <span>Back to Wheel</span>
            </Link>
          </nav>
        </div>
      </header>

      <main className="container mx-auto max-w-5xl px-4 py-8">
        {isTabletOrDesktop === null ? (
          <div className="rounded-2xl border border-gray-700 bg-gray-800/60 p-8 text-center text-gray-300">
            Loading slot machine...
          </div>
        ) : !isTabletOrDesktop ? (
          <div className="rounded-2xl border border-amber-500/35 bg-gray-800/75 p-8 text-center max-w-lg mx-auto">
            <p className="text-3xl mb-3" aria-hidden="true">
              📱
            </p>
            <h2 className="text-xl font-bold text-white mb-2">
              Mode Slot Hanya di Tablet &amp; Desktop
            </h2>
            <p className="text-sm text-gray-300 mb-6">
              Halaman Mesin Slot dinonaktifkan untuk tampilan HP agar 3 sampai 5 reel tetap nyaman dibaca. Buka di tablet atau desktop (lebar minimal 768px), atau kembali ke roda utama.
            </p>
            <Link
              href="/"
              className="min-h-[44px] inline-flex items-center justify-center rounded-xl bg-blue-600 hover:bg-blue-500 px-6 py-3 text-sm font-bold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
            >
              Kembali ke Wheel Picker
            </Link>
          </div>
        ) : (
          <div className="rounded-2xl border border-gray-700 bg-gray-800/55 p-6 lg:p-8 shadow-2xl">
            {/* Active List Selection Bar (synced with ListManager) */}
            <div className="mb-6 pb-4 border-b border-gray-700/80">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-300">
                  Selected Lists ({enabledListCount} of {safeLists.length})
                </span>
                <span className="text-xs text-gray-400">
                  Active items: {wheelItems.length}
                </span>
              </div>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Slot source lists">
                {safeLists.map((list) => {
                  const disabledInList = list.disabledIndices.filter(
                    (i) => i >= 0 && i < list.items.length
                  ).length;
                  const activeInList = Math.max(0, list.items.length - disabledInList);
                  return (
                    <label
                      key={list.id}
                      className={`inline-flex items-center gap-2 min-h-[40px] px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                        list.enabledOnWheel
                          ? 'bg-blue-600/20 border-blue-500 text-white'
                          : 'bg-gray-800/80 border-gray-700 text-gray-400 hover:text-gray-200'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={list.enabledOnWheel}
                        onChange={() => handleToggleListEnabled(list.id)}
                        aria-label={`Use ${list.name} in slot machine`}
                        className="h-4 w-4 rounded border-gray-500 bg-gray-900 accent-blue-500 cursor-pointer"
                      />
                      <span>{list.name}</span>
                      <span className="rounded bg-gray-900/70 px-1.5 py-0.5 text-[11px] text-gray-300">
                        {activeInList}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            {slotResults.length === 0 ? (
              <div className="rounded-xl border border-gray-700 bg-gray-900/50 p-8 text-center max-w-lg mx-auto">
                <p className="text-3xl mb-3" aria-hidden="true">
                  🎰
                </p>
                <h2 className="text-xl font-bold text-white mb-2">
                  Belum Ada Item Aktif di List Terpilih
                </h2>
                <p className="text-sm text-gray-300 mb-6">
                  Centang minimal 1 list dengan minimal 2 item aktif di atas, atau tambah item terlebih dahulu di Wheel Picker.
                </p>
                <Link
                  href="/"
                  className="min-h-[44px] inline-flex items-center justify-center rounded-xl bg-blue-600 hover:bg-blue-500 px-6 py-3 text-sm font-bold text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
                >
                  Kelola List di Wheel Picker
                </Link>
              </div>
            ) : (
              <>
                <p className="text-gray-300 text-sm text-center mb-5">
                  Opened {revealed.size} of {slotResults.length}.{' '}
                  {viewStage === 'slot'
                    ? `Pull the lever to draw up to ${reelCount} cards, then click each card to reveal.`
                    : 'Click a closed card to reveal.'}
                  {disabledInBulkCount > 0 && (
                    <span className="ml-2 inline-flex items-center rounded-md bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-300 border border-amber-400/30">
                      {disabledInBulkCount} of {uniqueResultIndices.length} disabled
                    </span>
                  )}
                </p>

                {viewStage === 'slot' ? (
                  <SlotResultMachine
                    key={selectionSig}
                    results={slotResults}
                    revealed={revealed}
                    wildIndex={wildIndex}
                    disabledSet={disabledSet}
                    effectsEnabled={effectsEnabled}
                    reelCount={reelCount}
                    canReload={wheelItems.length >= 2}
                    machineRef={machineRef}
                    onChangeReelCount={setStoredReelCount}
                    onRevealIndices={handleSlotRevealIndices}
                    onToggleDisable={handleToggleDisable}
                    onReloadBatch={handleReloadSlot}
                    onViewGrid={() => setViewStage('grid')}
                  />
                ) : (
                  <>
                    <div className="flex justify-center mb-4">
                      <button
                        type="button"
                        onClick={() => setViewStage('slot')}
                        className="min-h-[44px] inline-flex items-center justify-center rounded-xl bg-gray-700 hover:bg-gray-600 text-gray-100 text-sm font-semibold px-4 py-2 border border-gray-600 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                      >
                        {allRevealed
                          ? 'Back to Slot Machine'
                          : `Back to Slot Machine (${revealed.size}/${slotResults.length})`}
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 lg:gap-6 mb-8">
                      {slotResults.map(({ text, index }, i) => (
                        <BulkResultCard
                          key={i}
                          text={text}
                          itemIndex={index}
                          cardPosition={i}
                          isOpen={revealed.has(i)}
                          isWild={i === wildIndex}
                          isDisabled={disabledSet.has(index)}
                          effectsEnabled={effectsEnabled}
                          onReveal={handleRevealCard}
                          onToggleDisable={handleToggleDisable}
                        />
                      ))}
                    </div>
                  </>
                )}

                <BulkDisableControls
                  resultsCount={slotResults.length}
                  revealedCount={revealed.size}
                  uniqueResultIndices={uniqueResultIndices}
                  disabledSet={disabledSet}
                  onToggleDisable={handleToggleDisable}
                  onDisableAll={handleDisableAll}
                  onEnableAll={handleEnableAll}
                />

                {wheelItems.length < 2 && (
                  <p className="text-amber-300 text-xs text-center mt-2" role="status">
                    At least 2 active items are required on the wheel to pull the lever again.
                  </p>
                )}
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
