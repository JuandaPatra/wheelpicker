'use client';

import { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  BulkDisableControls,
  BulkResultCard,
  FUT_CARD_SHAPE,
  type BulkOpenMode,
  type BulkResultItem,
} from './BulkResultCard';

export type { BulkOpenMode, BulkResultItem };

interface BulkResultModalProps<T extends string | number = number | string> {
  results: BulkResultItem<T>[];
  disabledIndices: T[];
  onToggleDisable: (index: T) => void;
  onDisableAll: (indices: T[]) => void;
  onEnableAll?: (indices: T[]) => void;
  canSpinAgain?: boolean;
  openMode?: Exclude<BulkOpenMode, 'slot'>;
  effectsEnabled: boolean;
  onClose: () => void;
  onSpinAgain: () => void;
}

const SWIPE_THRESHOLD_PX = 75;

function PackEmblem() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 64"
      fill="none"
      className="h-14 w-14 text-amber-300 drop-shadow"
    >
      <rect x="12" y="14" width="24" height="34" rx="4" transform="rotate(-10 12 14)" stroke="currentColor" strokeWidth="2.5" fill="rgba(251,191,36,0.12)" />
      <rect x="24" y="12" width="24" height="34" rx="4" transform="rotate(8 24 12)" stroke="currentColor" strokeWidth="2.5" fill="rgba(30,58,138,0.65)" />
      <circle cx="33" cy="30" r="8" stroke="currentColor" strokeWidth="2.5" fill="rgba(15,23,42,0.9)" />
      <path d="M33 22v16M25 30h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export default function BulkResultModal<T extends string | number = number | string>({
  results,
  disabledIndices,
  onToggleDisable,
  onDisableAll,
  onEnableAll,
  canSpinAgain = true,
  openMode = 'standard',
  effectsEnabled,
  onClose,
  onSpinAgain,
}: BulkResultModalProps<T>) {
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [brewekStage, setBrewekStage] = useState<'sealed' | 'stack' | 'grid'>(() =>
    openMode === 'brewek' ? 'sealed' : 'grid'
  );
  const [tearProgress, setTearProgress] = useState(0);
  const [stackCursor, setStackCursor] = useState(0);
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [isDraggingCard, setIsDraggingCard] = useState(false);

  const packRef = useRef<HTMLDivElement>(null);
  const cardStageRef = useRef<HTMLDivElement>(null);
  const dragStartXRef = useRef<number | null>(null);

  // exactly one wild card per bulk, position fixed for the lifetime of the modal
  const [wildIndex] = useState(() => Math.floor(Math.random() * results.length));

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const uniqueResultIndices = Array.from(new Set(results.map((r) => r.index)));
  const disabledSet = new Set(disabledIndices);
  const disabledInBulkCount = uniqueResultIndices.filter((idx) => disabledSet.has(idx)).length;
  const allRevealed = results.length > 0 && revealed.size >= results.length;

  const fireCardConfetti = (i: number, sourceEl?: HTMLElement | null) => {
    if (!effectsEnabled) return;
    const origin = sourceEl
      ? (() => {
          const r = sourceEl.getBoundingClientRect();
          return { x: (r.left + r.width / 2) / window.innerWidth, y: (r.top + r.height / 2) / window.innerHeight };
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
      colors: i === wildIndex
        ? ['#ff0080', '#ffd000', '#00ff9d', '#00c8ff', '#a64dff', '#ffffff']
        : ['#FFD700', '#FFA500', '#FF4500', '#FFFFFF', '#E6BE8A'],
      zIndex: 100,
    });
  };

  const reveal = (i: number, sourceEl: HTMLElement | null) => {
    setRevealed((prev) => new Set(prev).add(i));
    fireCardConfetti(i, sourceEl);
  };

  const openPack = () => {
    if (brewekStage !== 'sealed') return;
    setTearProgress(100);
    if (effectsEnabled) {
      const r = packRef.current?.getBoundingClientRect();
      const origin = r
        ? { x: (r.left + r.width / 2) / window.innerWidth, y: (r.top + r.height * 0.22) / window.innerHeight }
        : { x: 0.5, y: 0.35 };
      confetti({
        particleCount: 70,
        spread: 100,
        origin,
        colors: ['#FDE68A', '#F59E0B', '#60A5FA', '#FFFFFF'],
        zIndex: 100,
      });
    }
    setBrewekStage('stack');
  };

  const handleTearChange = (nextValue: number) => {
    const clamped = Math.min(100, Math.max(0, nextValue));
    setTearProgress(clamped);
    if (clamped >= 85) {
      openPack();
    }
  };

  const handleViewInGrid = () => {
    setBrewekStage('grid');
  };

  const currentCard = results[stackCursor];
  const isCurrentCardOpen = currentCard ? revealed.has(stackCursor) : false;
  const hasNextInStack = stackCursor < results.length - 1;

  const handleNextInStack = () => {
    if (hasNextInStack) {
      setStackCursor((prev) => prev + 1);
    } else {
      setBrewekStage('grid');
    }
  };

  const handleCardPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    dragStartXRef.current = e.clientX;
    setIsDraggingCard(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartXRef.current === null) return;
    setDragOffsetX(e.clientX - dragStartXRef.current);
  };

  const handleCardPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartXRef.current === null) return;
    const delta = e.clientX - dragStartXRef.current;
    dragStartXRef.current = null;
    setIsDraggingCard(false);
    setDragOffsetX(0);

    if (Math.abs(delta) >= SWIPE_THRESHOLD_PX) {
      if (!isCurrentCardOpen) {
        reveal(stackCursor, cardStageRef.current);
      } else {
        handleNextInStack();
      }
    }
  };

  const crimpPattern = {
    backgroundImage:
      'repeating-linear-gradient(90deg, rgba(253,230,138,0.22) 0px, rgba(253,230,138,0.22) 3px, rgba(15,23,42,0.55) 3px, rgba(15,23,42,0.55) 7px)',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-results-title"
    >
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-gradient-to-br from-gray-800 to-gray-900 rounded-2xl p-6 lg:p-10 max-w-5xl w-full mx-4 max-h-[92dvh] overflow-y-auto shadow-2xl border border-gray-700">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg text-gray-300 hover:text-white hover:bg-gray-700/60 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          aria-label="Close"
        >
          ✕
        </button>
        <h2 id="bulk-results-title" className="text-2xl font-bold text-white mb-1 text-center">
          {openMode === 'brewek' ? '🧧' : '🎁'} {results.length} Results
        </h2>
        <p className="text-gray-300 text-sm text-center mb-5">
          {brewekStage === 'sealed'
            ? `Pack sealed with ${results.length} cards. Tear the foil strip or tap below to open.`
            : `Opened ${revealed.size} of ${results.length}. ${
                brewekStage === 'stack'
                  ? 'Swipe or click each card to reveal.'
                  : 'Click a closed card to reveal.'
              }`}
          {disabledInBulkCount > 0 && (
            <span className="ml-2 inline-flex items-center rounded-md bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-300 border border-amber-400/30">
              {disabledInBulkCount} of {uniqueResultIndices.length} disabled
            </span>
          )}
        </p>

        {brewekStage === 'sealed' && (
          <div className="flex flex-col items-center gap-5 mb-8">
            <div
              ref={packRef}
              className={`relative w-full max-w-[264px] aspect-[2/3] flex flex-col rounded-2xl border-2 border-amber-300/75 bg-gradient-to-b from-slate-900 via-indigo-950 to-slate-950 shadow-2xl overflow-hidden ${
                effectsEnabled ? 'animate-pack-hover' : ''
              }`}
            >
              <div
                className="relative shrink-0 bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-400 text-amber-950 transition-transform"
                style={{
                  transform: `translate(${tearProgress * 0.28}px, ${-tearProgress * 0.14}px) rotate(${tearProgress * 0.08}deg)`,
                  opacity: Math.max(0.25, 1 - tearProgress / 150),
                }}
              >
                <div className="h-3 w-full opacity-75" style={crimpPattern} />
                <div className="relative px-3.5 py-2.5 border-b-2 border-dashed border-amber-950/60">
                  <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider mb-1.5">
                    <span>Tear Strip</span>
                    <span>{tearProgress}%</span>
                  </div>
                  <div className="relative h-7 rounded-full bg-amber-950/20 border border-amber-950/30 overflow-hidden flex items-center">
                    <div
                      className="h-full bg-gradient-to-r from-amber-500/70 to-yellow-100/90 transition-[width] duration-75"
                      style={{ width: `${tearProgress}%` }}
                    />
                    <div
                      className="absolute top-0.5 bottom-0.5 flex items-center justify-center rounded-full bg-amber-950 text-amber-200 px-2.5 text-[10px] font-extrabold tracking-wider uppercase shadow pointer-events-none"
                      style={{
                        left: `calc(${tearProgress}% - ${tearProgress * 0.68}px)`,
                      }}
                    >
                      {'Slide >>'}
                    </div>
                    <label htmlFor="brewek-tear-slider" className="sr-only">
                      Slide right to tear open pack
                    </label>
                    <input
                      id="brewek-tear-slider"
                      type="range"
                      min={0}
                      max={100}
                      value={tearProgress}
                      onChange={(e) => handleTearChange(Number(e.target.value))}
                      onMouseUp={() => tearProgress < 85 && setTearProgress(0)}
                      onTouchEnd={() => tearProgress < 85 && setTearProgress(0)}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-grab active:cursor-grabbing"
                    />
                  </div>
                </div>
              </div>

              <div
                aria-hidden="true"
                className="h-1 w-full bg-gradient-to-r from-transparent via-amber-200 to-transparent transition-opacity"
                style={{ opacity: tearProgress > 0 ? Math.min(1, tearProgress / 60) : 0 }}
              />

              <div
                className="relative flex-1 flex flex-col items-center justify-between px-5 py-5 text-center"
                style={{
                  background:
                    'linear-gradient(125deg, transparent 30%, rgba(251,191,36,0.14) 46%, rgba(96,165,250,0.18) 54%, transparent 70%)',
                }}
              >
                <div className="w-full rounded-xl border border-amber-300/35 bg-slate-950/35 px-4 py-5 flex-1 flex flex-col items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-amber-300/90">
                    Wheel Picker
                  </span>

                  <div className="flex flex-col items-center gap-2.5">
                    <PackEmblem />
                    <span className="inline-flex items-center rounded-md bg-amber-300/15 border border-amber-300/45 px-3 py-1 text-xs font-extrabold uppercase tracking-widest text-amber-200">
                      Brewek Pack
                    </span>
                    <p className="text-3xl font-extrabold tracking-tight text-white">
                      {results.length} CARDS
                    </p>
                  </div>

                  <p className="text-xs font-medium text-blue-200/90">
                    1 Wild card inside
                  </p>
                </div>
              </div>

              <div
                className="h-3.5 w-full shrink-0 bg-gradient-to-r from-amber-400 via-yellow-200 to-amber-400 opacity-85"
                style={crimpPattern}
              />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={openPack}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-amber-950 font-extrabold px-6 py-3 shadow-lg transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
              >
                <span>Tear Open Pack</span>
              </button>
              <button
                type="button"
                onClick={handleViewInGrid}
                className="min-h-[44px] inline-flex items-center justify-center rounded-xl bg-gray-700 hover:bg-gray-600 text-gray-100 font-semibold px-4 py-3 border border-gray-600 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Open All in Grid
              </button>
            </div>
          </div>
        )}

        {brewekStage === 'stack' && currentCard && (
          <div className="flex flex-col items-center gap-5 mb-8">
            <div className="flex items-center justify-between w-full max-w-[320px] text-xs font-semibold text-gray-300">
              <span>Card {stackCursor + 1} of {results.length}</span>
              <button
                type="button"
                onClick={handleViewInGrid}
                className="underline hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white rounded"
              >
                Switch to Grid View
              </button>
            </div>

            <div
              ref={cardStageRef}
              onPointerDown={handleCardPointerDown}
              onPointerMove={handleCardPointerMove}
              onPointerUp={handleCardPointerEnd}
              onPointerCancel={handleCardPointerEnd}
              style={{
                touchAction: 'pan-y',
                transform: `translateX(${dragOffsetX}px) rotate(${dragOffsetX * 0.04}deg)`,
                transition: isDraggingCard ? 'none' : 'transform 0.2s ease-out',
              }}
              className="relative w-full max-w-[240px] sm:max-w-[260px] select-none cursor-grab active:cursor-grabbing"
            >
              {stackCursor < results.length - 2 && (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 translate-x-3.5 translate-y-3 -rotate-2 bg-amber-200/15 border border-amber-300/20 pointer-events-none"
                  style={{ clipPath: FUT_CARD_SHAPE }}
                />
              )}
              {hasNextInStack && (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 translate-x-2 translate-y-1.5 rotate-2 bg-amber-200/25 border border-amber-300/35 pointer-events-none"
                  style={{ clipPath: FUT_CARD_SHAPE }}
                />
              )}
              <BulkResultCard
                text={currentCard.text}
                itemIndex={currentCard.index}
                cardPosition={stackCursor}
                isOpen={isCurrentCardOpen}
                isWild={stackCursor === wildIndex}
                isDisabled={disabledSet.has(currentCard.index)}
                effectsEnabled={effectsEnabled}
                onReveal={reveal}
                onToggleDisable={onToggleDisable}
              />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              {isCurrentCardOpen ? (
                <button
                  type="button"
                  onClick={handleNextInStack}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white font-bold px-6 py-3 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
                >
                  <span>{hasNextInStack ? `Next Card (${stackCursor + 2}/${results.length})` : 'View All in Grid'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => reveal(stackCursor, cardStageRef.current)}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-amber-950 font-extrabold px-6 py-3 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
                >
                  <span>Reveal Card {stackCursor + 1}</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleViewInGrid}
                className="min-h-[44px] inline-flex items-center justify-center rounded-xl bg-gray-700 hover:bg-gray-600 text-gray-100 font-semibold px-4 py-3 border border-gray-600 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Open All in Grid
              </button>
            </div>
          </div>
        )}

        {brewekStage === 'grid' && (
          <>
            {openMode === 'brewek' && !allRevealed && (
              <div className="flex justify-center mb-4">
                <button
                  type="button"
                  onClick={() => setBrewekStage('stack')}
                  className="min-h-[44px] inline-flex items-center justify-center rounded-xl bg-gray-700 hover:bg-gray-600 text-gray-100 text-sm font-semibold px-4 py-2 border border-gray-600 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  Back to Stack Swipe ({revealed.size}/{results.length})
                </button>
              </div>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 lg:gap-6 mb-8">
              {results.map(({ text, index }, i) => (
                <BulkResultCard
                  key={i}
                  text={text}
                  itemIndex={index}
                  cardPosition={i}
                  isOpen={revealed.has(i)}
                  isWild={i === wildIndex}
                  isDisabled={disabledSet.has(index)}
                  effectsEnabled={effectsEnabled}
                  onReveal={reveal}
                  onToggleDisable={onToggleDisable}
                />
              ))}
            </div>
          </>
        )}

        <BulkDisableControls
          resultsCount={results.length}
          revealedCount={revealed.size}
          uniqueResultIndices={uniqueResultIndices}
          disabledSet={disabledSet}
          onToggleDisable={onToggleDisable}
          onDisableAll={onDisableAll}
          onEnableAll={onEnableAll}
        />

        <button
          type="button"
          onClick={onSpinAgain}
          disabled={!canSpinAgain}
          className="w-full min-h-[44px] bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 disabled:from-gray-700 disabled:to-gray-700 disabled:text-gray-400 disabled:opacity-75 text-white px-6 py-3 rounded-xl font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
        >
          🎡 Spin Again
        </button>
        {!canSpinAgain && (
          <p className="text-amber-300 text-xs text-center mt-2" role="status">
            At least 2 active items are required on the wheel to spin again.
          </p>
        )}
      </div>
    </div>
  );
}
