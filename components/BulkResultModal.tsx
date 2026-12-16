'use client';

import { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';

export type BulkOpenMode = 'standard' | 'brewek';

export interface BulkResultItem<T extends string | number = number | string> {
  text: string;
  index: T;
}

interface BulkResultModalProps<T extends string | number = number | string> {
  results: BulkResultItem<T>[];
  disabledIndices: T[];
  onToggleDisable: (index: T) => void;
  onDisableAll: (indices: T[]) => void;
  onEnableAll?: (indices: T[]) => void;
  canSpinAgain?: boolean;
  openMode?: BulkOpenMode;
  effectsEnabled: boolean;
  onClose: () => void;
  onSpinAgain: () => void;
}

const FUT_SHAPE = 'polygon(0 5%, 8% 4%, 15% 0, 85% 0, 92% 4%, 100% 5%, 100% 82%, 50% 100%, 0 82%)';
const SWIPE_THRESHOLD_PX = 75;

function EyeOffIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3.5 w-3.5 shrink-0"
    >
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );
}

function EyeOnIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3.5 w-3.5 shrink-0"
    >
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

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

interface BulkResultCardProps<T extends string | number> {
  text: string;
  itemIndex: T;
  cardPosition: number;
  isOpen: boolean;
  isWild: boolean;
  isDisabled: boolean;
  effectsEnabled: boolean;
  onReveal: (cardPosition: number, sourceEl: HTMLElement) => void;
  onToggleDisable: (index: T) => void;
}

/** Single FUT-styled bulk result card with front '?' face and revealed back face. */
function BulkResultCard<T extends string | number>({
  text,
  itemIndex,
  cardPosition,
  isOpen,
  isWild,
  isDisabled,
  effectsEnabled,
  onReveal,
  onToggleDisable,
}: BulkResultCardProps<T>) {
  // FUT-style card outline; the outer layer is the border colour, the inner one the fill
  const outer = 'absolute inset-0 p-[3px]';
  const inner = 'relative w-full h-full flex flex-col items-center justify-center gap-1.5 px-3 pt-4 pb-[22%] text-center';
  const shape = { clipPath: FUT_SHAPE };
  const outerBg = isDisabled
    ? 'bg-slate-500'
    : isWild
      ? 'bg-amber-300'
      : 'bg-amber-200';
  const backInnerBg = isDisabled
    ? isWild
      ? 'linear-gradient(160deg, #1e293b, #0f172a 60%, #090d16)'
      : 'linear-gradient(160deg, #4b5563, #374151 55%, #1f2937)'
    : isWild
      ? 'linear-gradient(135deg, transparent 55%, rgba(96,165,250,0.45) 70%, transparent 82%), linear-gradient(60deg, transparent 60%, rgba(147,197,253,0.35) 75%, transparent 88%), linear-gradient(160deg, #0a1240, #1d3a9e 50%, #0a1a5c)'
      : 'linear-gradient(160deg, #f8e9b0, #e7c56e 55%, #c99a3e)';

  return (
    <div
      className={`aspect-[5/8] w-full ${isOpen && isWild && !isDisabled && effectsEnabled ? 'animate-wild-shake' : ''}`}
      style={{ perspective: '1000px' }}
    >
      <div
        className="relative w-full h-full"
        style={{
          transformStyle: 'preserve-3d',
          transition: effectsEnabled ? 'transform 0.7s' : 'none',
          transform: isOpen ? 'rotateY(180deg)' : 'none',
        }}
      >
        {/* front: closed card, identical for every card (gold, with disabled indicator if disabled before flip) */}
        <button
          type="button"
          onClick={(e) => onReveal(cardPosition, e.currentTarget)}
          tabIndex={isOpen ? -1 : 0}
          aria-label={`Open result ${cardPosition + 1}${isDisabled ? ' (disabled on wheel)' : ''}`}
          className={`${outer} ${isDisabled ? 'bg-slate-500' : 'bg-amber-200'} hover:scale-105 transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300`}
          style={{ ...shape, backfaceVisibility: 'hidden', pointerEvents: isOpen ? 'none' : 'auto' }}
        >
          <div
            className={`${inner} ${isDisabled ? 'text-slate-200' : 'text-amber-900/70'} text-6xl font-extrabold`}
            style={{
              ...shape,
              background: isDisabled
                ? 'linear-gradient(160deg, #4b5563, #374151 55%, #1f2937)'
                : 'linear-gradient(120deg, transparent 38%, rgba(194,120,30,0.55) 42%, rgba(255,230,150,0.7) 48%, transparent 52%), linear-gradient(160deg, #f8e9b0, #e7c56e 55%, #c99a3e)',
            }}
          >
            <span>?</span>
            {isDisabled && (
              <span className="rounded-md bg-slate-900/80 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-200 border border-amber-300/30">
                Disabled
              </span>
            )}
          </div>
        </button>

        {/* back: revealed result */}
        <div
          className={`${outer} ${outerBg}`}
          style={{
            ...shape,
            backfaceVisibility: 'hidden',
            transform: 'rotateY(180deg)',
            pointerEvents: isOpen ? 'auto' : 'none',
            visibility: isOpen ? 'visible' : 'hidden',
          }}
        >
          <div
            className={`${inner} font-extrabold break-words ${
              isDisabled
                ? 'text-slate-200'
                : isWild
                  ? `holo text-amber-300 ${effectsEnabled ? 'holo-anim' : ''}`
                  : 'text-amber-950'
            }`}
            style={{ ...shape, background: backInnerBg }}
          >
            {isWild && (
              <>
                <span className={`shrink-0 text-2xl sm:text-3xl leading-none ${isDisabled ? 'text-slate-300' : ''}`}>
                  CIHUY
                </span>
                <span className={`shrink-0 text-[11px] tracking-widest uppercase ${isDisabled ? 'text-slate-400' : ''}`}>
                  ★ Wild ★
                </span>
              </>
            )}
            {isDisabled && (
              <span className="shrink-0 inline-flex items-center rounded-md bg-slate-900/80 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-200 border border-amber-300/30">
                Disabled
              </span>
            )}
            <div
              data-testid={`bulk-card-text-${cardPosition}`}
              tabIndex={isOpen ? 0 : -1}
              className={`w-full min-h-0 overflow-y-auto overscroll-contain px-1 text-center break-words text-sm sm:text-base lg:text-lg leading-tight uppercase rounded focus-visible:outline-2 focus-visible:outline-offset-1 ${
                isWild
                  ? `max-h-[3.75rem] sm:max-h-[4.25rem] border-y py-1 ${
                      isDisabled ? 'border-slate-500/50 focus-visible:outline-slate-300' : 'border-amber-300/60 focus-visible:outline-amber-300'
                    }`
                  : `max-h-[5.5rem] sm:max-h-[6.25rem] ${
                      isDisabled ? 'focus-visible:outline-slate-300' : 'focus-visible:outline-amber-950'
                    }`
              } ${isDisabled ? 'line-through text-slate-200' : ''}`}
            >
              {text}
            </div>
            <button
              type="button"
              onClick={() => onToggleDisable(itemIndex)}
              aria-pressed={isDisabled}
              aria-label={isDisabled ? `Enable ${text} on wheel` : `Disable ${text} from wheel`}
              className={`shrink-0 min-h-[40px] sm:min-h-[44px] w-full max-w-[132px] inline-flex items-center justify-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border transition-colors active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 ${
                isDisabled
                  ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-100 border-emerald-400/50 focus-visible:outline-emerald-300'
                  : isWild
                    ? 'bg-amber-300/15 hover:bg-amber-300/25 text-amber-200 border-amber-300/45 focus-visible:outline-amber-300'
                    : 'bg-amber-950/15 hover:bg-amber-950/25 text-amber-950 border-amber-950/35 focus-visible:outline-amber-950'
              }`}
            >
              {isDisabled ? <EyeOnIcon /> : <EyeOffIcon />}
              <span>{isDisabled ? 'Enable' : 'Disable'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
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
  const disabledInBulkIndices = uniqueResultIndices.filter((idx) => disabledSet.has(idx));
  const activeInBulkIndices = uniqueResultIndices.filter((idx) => !disabledSet.has(idx));
  const disabledInBulkCount = disabledInBulkIndices.length;
  const activeInBulkCount = activeInBulkIndices.length;
  const allDisabled = uniqueResultIndices.length > 0 && activeInBulkCount === 0;
  const partiallyDisabled = disabledInBulkCount > 0 && activeInBulkCount > 0;
  const unrevealedCount = Math.max(0, results.length - revealed.size);
  const allRevealed = results.length > 0 && unrevealedCount === 0;

  const handleEnableAllBulk = () => {
    if (onEnableAll) {
      onEnableAll(disabledInBulkIndices);
    } else {
      disabledInBulkIndices.forEach((idx) => onToggleDisable(idx));
    }
  };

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

  // Switch to grid view without revealing unswiped cards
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
              {/* Top foil crimp + peeling tear strip */}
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
                  {/* Custom foil zipper track driven by invisible accessible range input */}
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

              {/* Glowing seam revealed as the top flap is pulled */}
              <div
                aria-hidden="true"
                className="h-1 w-full bg-gradient-to-r from-transparent via-amber-200 to-transparent transition-opacity"
                style={{ opacity: tearProgress > 0 ? Math.min(1, tearProgress / 60) : 0 }}
              />

              {/* Pack artwork body */}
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

              {/* Bottom foil crimp */}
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
              {/* Layered deck cards peeking beneath */}
              {stackCursor < results.length - 2 && (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 translate-x-3.5 translate-y-3 -rotate-2 bg-amber-200/15 border border-amber-300/20 pointer-events-none"
                  style={{ clipPath: FUT_SHAPE }}
                />
              )}
              {hasNextInStack && (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 translate-x-2 translate-y-1.5 rotate-2 bg-amber-200/25 border border-amber-300/35 pointer-events-none"
                  style={{ clipPath: FUT_SHAPE }}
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

        <div className="mb-3">
          {allDisabled ? (
            <button
              type="button"
              onClick={handleEnableAllBulk}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 bg-emerald-600/20 hover:bg-emerald-600/30 active:scale-[0.99] text-emerald-200 px-6 py-3 rounded-xl font-bold border border-emerald-400/40 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
            >
              <EyeOnIcon />
              <span>Re-enable All Results ({uniqueResultIndices.length})</span>
            </button>
          ) : partiallyDisabled ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={!allRevealed}
                aria-describedby={!allRevealed ? 'bulk-disable-lock-hint' : undefined}
                onClick={() => onDisableAll(activeInBulkIndices)}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 bg-amber-500/15 enabled:hover:bg-amber-500/25 enabled:active:scale-[0.99] disabled:bg-gray-700/60 disabled:border-gray-600 disabled:text-slate-300 disabled:opacity-65 text-amber-300 px-5 py-3 rounded-xl font-bold border border-amber-400/35 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
              >
                <EyeOffIcon />
                <span>Disable Remaining ({activeInBulkCount})</span>
              </button>
              <button
                type="button"
                onClick={handleEnableAllBulk}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 bg-emerald-600/20 hover:bg-emerald-600/30 active:scale-[0.99] text-emerald-200 px-5 py-3 rounded-xl font-bold border border-emerald-400/40 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
              >
                <EyeOnIcon />
                <span>Re-enable Disabled ({disabledInBulkCount})</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={!allRevealed}
              aria-describedby={!allRevealed ? 'bulk-disable-lock-hint' : undefined}
              onClick={() => onDisableAll(activeInBulkIndices)}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 bg-amber-500/15 enabled:hover:bg-amber-500/25 enabled:active:scale-[0.99] disabled:bg-gray-700/60 disabled:border-gray-600 disabled:text-slate-300 disabled:opacity-65 text-amber-300 px-6 py-3 rounded-xl font-bold border border-amber-400/35 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
            >
              <EyeOffIcon />
              <span>Disable All Results ({uniqueResultIndices.length})</span>
            </button>
          )}
          {!allDisabled && !allRevealed && (
            <p id="bulk-disable-lock-hint" className="text-gray-300 text-xs text-center mt-2" role="status">
              Open all {results.length} cards to enable Disable All ({unrevealedCount} remaining).
            </p>
          )}
        </div>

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
