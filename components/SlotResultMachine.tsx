'use client';

import { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { shuffleArray } from '@/utils/validation';
import type { BulkResultItem } from './BulkResultCard';
import { EyeOffIcon, EyeOnIcon } from './EyeIcons';

export const MIN_SLOT_REELS = 3;
export const MAX_SLOT_REELS = 5;
export const SLOT_REEL_OPTIONS = [3, 4, 5] as const;
export type SlotReelCount = (typeof SLOT_REEL_OPTIONS)[number];

export interface SlotResultMachineHandle<T extends string | number = string | number> {
  spinFreshBatch: (freshResults: BulkResultItem<T>[], nextReelCount?: SlotReelCount) => void;
}

interface SlotResultMachineProps<T extends string | number> {
  results: BulkResultItem<T>[];
  revealed: Set<number>;
  wildIndex: number;
  disabledSet: Set<T>;
  effectsEnabled: boolean;
  reelCount: SlotReelCount;
  canReload?: boolean;
  machineRef?: React.Ref<SlotResultMachineHandle<T>>;
  onChangeReelCount: (count: SlotReelCount) => void;
  onRevealIndices: (indices: number[], sourceEl?: HTMLElement | null) => void;
  onToggleDisable: (index: T) => void;
  onReloadBatch?: () => void;
  onViewGrid: () => void;
}

const LEVER_PULL_THRESHOLD_PX = 48;

export function clampSlotReelCount(count: number): SlotReelCount {
  if (count <= MIN_SLOT_REELS) return 3;
  if (count >= MAX_SLOT_REELS) return 5;
  return 4;
}

/** Multi-reel (3 to 5 reels) mechanical slot machine drawing unrevealed results via Fisher-Yates Shuffle. */
export default function SlotResultMachine<T extends string | number>({
  results,
  revealed,
  wildIndex,
  disabledSet,
  effectsEnabled,
  reelCount,
  canReload = false,
  machineRef,
  onChangeReelCount,
  onRevealIndices,
  onToggleDisable,
  onReloadBatch,
  onViewGrid,
}: SlotResultMachineProps<T>) {
  const safeReelCount = clampSlotReelCount(reelCount);

  const [landedIndices, setLandedIndices] = useState<(number | null)[]>(() =>
    Array.from({ length: safeReelCount }, () => null)
  );
  const [spinningReels, setSpinningReels] = useState<boolean[]>(() =>
    Array.from({ length: safeReelCount }, () => false)
  );
  const [reelStrips, setReelStrips] = useState<BulkResultItem<T>[][]>(() =>
    Array.from({ length: safeReelCount }, () => shuffleArray(results))
  );
  const [leverPullPx, setLeverPullPx] = useState(0);
  const [isDraggingLever, setIsDraggingLever] = useState(false);

  const timersRef = useRef<number[]>([]);
  const leverStartYRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const isAnySpinning = spinningReels.some(Boolean);

  const pendingHiddenCount = useMemo(
    () =>
      landedIndices.filter(
        (idx) => idx !== null && !revealed.has(idx) && !disabledSet.has(results[idx]?.index)
      ).length,
    [landedIndices, revealed, disabledSet, results]
  );

  const unrevealedIndices = useMemo(
    () =>
      results
        .map((_, idx) => idx)
        .filter((idx) => !revealed.has(idx) && !disabledSet.has(results[idx].index)),
    [results, revealed, disabledSet]
  );

  const remainingCount = unrevealedIndices.length;
  const remainingRounds = Math.ceil(remainingCount / safeReelCount);

  const clearSpinTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  const handleSelectReelCount = (nextCount: SlotReelCount) => {
    if (isAnySpinning || nextCount === safeReelCount) return;
    clearSpinTimers();
    setLandedIndices(Array.from({ length: nextCount }, () => null));
    setSpinningReels(Array.from({ length: nextCount }, () => false));
    setReelStrips(Array.from({ length: nextCount }, () => shuffleArray(results)));
    onChangeReelCount(nextCount);
  };

  const runPull = (
    sourceResults: BulkResultItem<T>[],
    candidatePool: number[],
    targetReelCount: SlotReelCount
  ) => {
    if (candidatePool.length === 0) return;
    clearSpinTimers();

    // Draw next targetReelCount items using Fisher-Yates Shuffle
    const picked = shuffleArray(candidatePool).slice(0, targetReelCount);
    const nextSlots: (number | null)[] = Array.from(
      { length: targetReelCount },
      (_, col) => picked[col] ?? null
    );
    setLandedIndices(nextSlots);

    // Shuffle each active reel's visual spin strip via Fisher-Yates
    setReelStrips(Array.from({ length: targetReelCount }, () => shuffleArray(sourceResults)));

    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!effectsEnabled || prefersReduced) {
      setSpinningReels(Array.from({ length: targetReelCount }, () => false));
      return;
    }

    setSpinningReels(nextSlots.map((slotIdx) => slotIdx !== null));

    nextSlots.forEach((resultIdx, col) => {
      if (resultIdx === null) return;
      const delay = 650 + col * 350;
      const timerId = window.setTimeout(() => {
        setSpinningReels((prev) => prev.map((val, idx) => (idx === col ? false : val)));
      }, delay);
      timersRef.current.push(timerId);
    });
  };

  useImperativeHandle(machineRef, () => ({
    spinFreshBatch: (freshResults, nextReelCount) => {
      const targetCount = clampSlotReelCount(nextReelCount ?? safeReelCount);
      const allIndices = freshResults.map((_, idx) => idx);
      runPull(freshResults, allIndices, targetCount);
    },
  }));

  const canPullLever =
    !isAnySpinning &&
    pendingHiddenCount === 0 &&
    (remainingCount > 0 || (canReload && Boolean(onReloadBatch)));

  const handlePullAction = () => {
    if (!canPullLever) return;
    if (remainingCount === 0) {
      if (canReload && onReloadBatch) {
        onReloadBatch();
      }
      return;
    }
    runPull(results, unrevealedIndices, safeReelCount);
  };

  const handleLeverPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!canPullLever) return;
    leverStartYRef.current = e.clientY;
    setIsDraggingLever(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handleLeverPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (leverStartYRef.current === null) return;
    const deltaY = Math.max(0, Math.min(84, e.clientY - leverStartYRef.current));
    setLeverPullPx(deltaY);
  };

  const handleLeverPointerEnd = () => {
    if (leverStartYRef.current === null) return;
    const pulledEnough = leverPullPx >= LEVER_PULL_THRESHOLD_PX;
    leverStartYRef.current = null;
    setIsDraggingLever(false);
    setLeverPullPx(0);
    if (pulledEnough) {
      handlePullAction();
    }
  };

  const getPreviewText = (strip: BulkResultItem<T>[], resultIndex: number, offset: number): string => {
    if (strip.length === 0) return '--';
    const targetItem = results[resultIndex];
    const pos = strip.findIndex((item) => item.index === targetItem?.index);
    const base = pos >= 0 ? pos : resultIndex;
    const wrapped = ((base + offset) % strip.length + strip.length) % strip.length;
    return strip[wrapped]?.text ?? '--';
  };

  const cabinetWidthClass =
    safeReelCount === 5
      ? 'max-w-[820px]'
      : safeReelCount === 4
        ? 'max-w-[680px]'
        : 'max-w-[560px]';
  const gridColsClass =
    safeReelCount === 5
      ? 'grid-cols-5'
      : safeReelCount === 4
        ? 'grid-cols-4'
        : 'grid-cols-3';

  return (
    <div className="flex flex-col items-center gap-5 mb-8">
      {/* Top status & reel count bar (3 to 5 reels) */}
      <div className={`flex flex-wrap items-center justify-between gap-3 w-full ${cabinetWidthClass} text-xs font-semibold text-gray-300`}>
        <span>
          {remainingCount > 0
            ? `${remainingCount} remaining (${remainingRounds} ${remainingRounds === 1 ? 'pull' : 'pulls'} left at ${safeReelCount} reels)`
            : `All ${results.length} results opened`}
        </span>

        <div className="flex items-center gap-2">
          <span id="slot-reel-count-label" className="text-gray-300">
            Reels:
          </span>
          <div
            role="group"
            aria-labelledby="slot-reel-count-label"
            className="inline-flex rounded-lg bg-gray-900/70 p-0.5 border border-gray-700"
          >
            {SLOT_REEL_OPTIONS.map((count) => (
              <button
                key={count}
                type="button"
                disabled={isAnySpinning}
                aria-pressed={safeReelCount === count}
                onClick={() => handleSelectReelCount(count)}
                className={`min-h-[44px] min-w-[44px] px-3 py-1 rounded-md text-xs font-extrabold transition-colors disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 ${
                  safeReelCount === count
                    ? 'bg-amber-400 text-slate-950 shadow'
                    : 'text-gray-200 enabled:hover:bg-gray-700/80'
                }`}
              >
                {count}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Slot cabinet + right-side pull lever */}
      <div className={`relative flex items-center justify-center pr-11 sm:pr-12 w-full ${cabinetWidthClass}`}>
        <div className="relative w-full rounded-2xl border-2 border-[#5c4a72] bg-gradient-to-b from-[#332742] via-[#261d32] to-[#1b1424] p-4 sm:p-5 shadow-2xl">
          {/* Mechanical side pull lever bolted flush to the right cabinet wall */}
          <div className="absolute -right-[46px] top-1/2 -translate-y-1/2 flex items-center">
            <div className="h-5 w-4 rounded-r bg-gradient-to-b from-gray-300 to-gray-500 border-y border-r border-gray-600 shadow" />
            <div className="relative h-36 w-10 flex items-start justify-center">
              <div
                aria-hidden="true"
                className="absolute top-3 bottom-3 w-2.5 rounded-full bg-gradient-to-r from-gray-400 via-gray-100 to-gray-400 border border-gray-600 shadow-inner"
              />
              <button
                type="button"
                onClick={handlePullAction}
                onPointerDown={handleLeverPointerDown}
                onPointerMove={handleLeverPointerMove}
                onPointerUp={handleLeverPointerEnd}
                onPointerCancel={handleLeverPointerEnd}
                disabled={!canPullLever}
                aria-label="Pull slot lever"
                title="Pull or click lever to spin reels"
                style={{
                  touchAction: 'none',
                  transform: `translateY(${isAnySpinning ? 68 : leverPullPx}px)`,
                  transition: isDraggingLever ? 'none' : 'transform 0.22s ease-out',
                }}
                className="relative z-10 h-11 w-11 rounded-full bg-gradient-to-br from-red-400 via-red-600 to-red-900 border-2 border-red-200/70 shadow-xl hover:brightness-110 active:scale-95 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-300"
              >
                <span className="sr-only">Pull lever</span>
              </button>
            </div>
          </div>

          {/* Top cabinet marquee */}
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="inline-flex items-center gap-2 rounded-lg bg-[#181121] border border-[#524066] px-3 py-1.5 text-xs font-bold text-amber-200">
              <span aria-hidden="true">🎰</span>
              <span>{revealed.size}/{results.length}</span>
            </div>

            <div className="rounded-lg bg-[#181121] border border-amber-400/50 px-4 py-1.5 text-sm font-extrabold tracking-widest uppercase text-amber-300 shadow-inner">
              Slot Machine ({safeReelCount} Reels)
            </div>

            <button
              type="button"
              onClick={onViewGrid}
              aria-label="Open grid view"
              className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-[#181121] hover:bg-[#22192e] border border-[#524066] px-3 py-1.5 text-xs font-semibold text-gray-200 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
            >
              <span>Grid</span>
            </button>
          </div>

          {/* 3 to 5 Reel Windows */}
          <div className={`relative grid ${gridColsClass} gap-2 sm:gap-2.5 rounded-xl bg-[#16101e] border-2 border-[#4a3b5c] p-2 sm:p-3 shadow-inner`}>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-0.5 top-1/2 -translate-y-1/2 z-20 text-amber-400 text-sm font-bold"
            >
              ▸
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-0.5 top-1/2 -translate-y-1/2 z-20 text-amber-400 text-sm font-bold"
            >
              ◂
            </div>

            {Array.from({ length: safeReelCount }, (_, col) => {
              const resultIndex = landedIndices[col] ?? null;
              const item = resultIndex !== null ? results[resultIndex] : null;
              const isSpinning = spinningReels[col] ?? false;
              const isOpen = resultIndex !== null && item !== undefined && revealed.has(resultIndex);
              const isWild = resultIndex !== null && resultIndex === wildIndex;
              const isDisabled = item !== null && item !== undefined && disabledSet.has(item.index);
              const strip = reelStrips[col] ?? results;

              return (
                <div key={col} className="flex flex-col gap-2 min-w-0">
                  <div
                    data-testid={`slot-reel-${col}`}
                    className={`relative h-[186px] rounded-lg border-2 overflow-hidden flex flex-col justify-between shadow-inner ${
                      isOpen && isWild && !isDisabled
                        ? 'border-amber-300 bg-[#0f1f56]'
                        : isOpen && isDisabled
                          ? 'border-slate-500 bg-slate-700'
                          : 'border-[#7a7368] bg-[#d6d0c4]'
                    }`}
                  >
                    {isSpinning ? (
                      <div className="h-full overflow-hidden relative">
                        <div className="animate-slot-reel flex flex-col">
                          {[...strip, ...strip].map((candidate, rIdx) => (
                            <div
                              key={rIdx}
                              className="h-[62px] px-2 flex items-center justify-center text-center text-xs font-extrabold uppercase text-[#1d1724] border-b border-black/10 truncate"
                            >
                              <span className="truncate">{candidate.text}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <>
                        <div
                          className={`h-[52px] px-2 flex items-center justify-center text-center text-[11px] font-semibold uppercase select-none ${
                            isOpen && isWild && !isDisabled
                              ? 'text-blue-200/45'
                              : isOpen && isDisabled
                                ? 'text-slate-400/70'
                                : 'text-[#6c655b]'
                          }`}
                        >
                          <span className="truncate">
                            {isOpen && resultIndex !== null ? getPreviewText(strip, resultIndex, -1) : '?'}
                          </span>
                        </div>

                        <div
                          data-testid={`slot-payline-${col}`}
                          className={`relative h-[82px] px-1.5 py-1 flex flex-col items-center justify-center text-center border-y-2 ${
                            isOpen && isWild && !isDisabled
                              ? 'border-amber-300/80 bg-blue-900/60 text-amber-200'
                              : isOpen && isDisabled
                                ? 'border-slate-400/50 bg-slate-800/80 text-slate-200'
                                : 'border-amber-500/70 bg-[#e7e1d5] text-[#17121e]'
                          }`}
                        >
                          {resultIndex === null || !item ? (
                            <span className="text-xl font-extrabold text-[#5b5349]">
                              {remainingCount === 0 && revealed.size > 0 ? 'Empty' : '?'}
                            </span>
                          ) : !isOpen ? (
                            <button
                              type="button"
                              data-testid={`slot-reveal-card-${col}`}
                              onClick={(e) => onRevealIndices([resultIndex], e.currentTarget)}
                              aria-label={`Reveal card in reel ${col + 1}`}
                              className="h-full w-full rounded bg-gradient-to-b from-amber-300 via-amber-200 to-amber-300 border border-amber-500/80 text-amber-950 flex flex-col items-center justify-center gap-0.5 px-1 shadow-sm hover:brightness-105 active:scale-[0.97] transition-transform focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-amber-950"
                            >
                              <span className="text-2xl font-extrabold leading-none">?</span>
                              <span className="text-[10px] font-bold uppercase tracking-wide">
                                Tap to reveal
                              </span>
                            </button>
                          ) : (
                            <>
                              {isWild && (
                                <span className="shrink-0 text-[10px] font-extrabold tracking-widest uppercase text-amber-300">
                                  ★ Wild ★
                                </span>
                              )}
                              {isDisabled && (
                                <span className="shrink-0 rounded bg-slate-950/80 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-200">
                                  Disabled
                                </span>
                              )}
                              <div
                                tabIndex={0}
                                className={`w-full min-h-0 max-h-[54px] overflow-y-auto overscroll-contain text-xs font-extrabold uppercase leading-tight break-words rounded focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-amber-400 ${
                                  isDisabled ? 'line-through' : ''
                                }`}
                              >
                                {item.text}
                              </div>
                            </>
                          )}
                        </div>

                        <div
                          className={`h-[52px] px-2 flex items-center justify-center text-center text-[11px] font-semibold uppercase select-none ${
                            isOpen && isWild && !isDisabled
                              ? 'text-blue-200/45'
                              : isOpen && isDisabled
                                ? 'text-slate-400/70'
                                : 'text-[#6c655b]'
                          }`}
                        >
                          <span className="truncate">
                            {isOpen && resultIndex !== null ? getPreviewText(strip, resultIndex, 1) : '?'}
                          </span>
                        </div>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={!isOpen || isSpinning || !item}
                    onClick={() => item && onToggleDisable(item.index)}
                    aria-pressed={isDisabled}
                    aria-label={
                      item && isOpen
                        ? isDisabled
                          ? `Enable ${item.text} on wheel`
                          : `Disable ${item.text} from wheel`
                        : `Reel ${col + 1} control`
                    }
                    className={`min-h-[44px] w-full inline-flex items-center justify-center gap-1 rounded-lg border px-1.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
                      !isOpen || isSpinning || !item
                        ? 'bg-[#2a2037] border-[#433556] text-gray-400 opacity-60'
                        : isDisabled
                          ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-100 border-emerald-400/50 focus-visible:outline-emerald-300'
                          : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border-amber-400/40 focus-visible:outline-amber-300'
                    }`}
                  >
                    {isDisabled ? <EyeOnIcon /> : <EyeOffIcon />}
                    <span>{isDisabled ? 'Enable' : 'Disable'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Primary lever button + grid toggle */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        {canPullLever ? (
          <button
            type="button"
            onClick={handlePullAction}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-amber-950 font-extrabold px-6 py-3 shadow-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
          >
            <span>
              {remainingCount > 0
                ? `Pull Lever (${Math.min(safeReelCount, remainingCount)} of ${remainingCount} remaining)`
                : 'Pull Lever (New Draw)'}
            </span>
          </button>
        ) : isAnySpinning ? (
          <button
            type="button"
            disabled
            className="min-h-[44px] inline-flex items-center justify-center rounded-xl bg-gray-700 text-gray-300 font-bold px-6 py-3 border border-gray-600"
          >
            Spinning Reels...
          </button>
        ) : pendingHiddenCount > 0 ? (
          <button
            type="button"
            disabled
            className="min-h-[44px] inline-flex items-center justify-center rounded-xl bg-gray-700 text-amber-200 font-bold px-6 py-3 border border-amber-400/35"
          >
            {`Tap ${pendingHiddenCount} hidden ${pendingHiddenCount === 1 ? 'card' : 'cards'} to reveal`}
          </button>
        ) : (
          <button
            type="button"
            onClick={onViewGrid}
            className="min-h-[44px] inline-flex items-center justify-center rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold px-6 py-3 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
          >
            View All in Grid ({results.length})
          </button>
        )}

        {(canPullLever || isAnySpinning || pendingHiddenCount > 0) && (
          <button
            type="button"
            onClick={onViewGrid}
            className="min-h-[44px] inline-flex items-center justify-center rounded-xl bg-gray-700 hover:bg-gray-600 text-gray-100 font-semibold px-4 py-3 border border-gray-600 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            Open All in Grid
          </button>
        )}
      </div>
    </div>
  );
}
