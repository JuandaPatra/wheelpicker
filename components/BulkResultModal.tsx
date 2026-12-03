'use client';

import { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';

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
  effectsEnabled: boolean;
  onClose: () => void;
  onSpinAgain: () => void;
}

const FUT_SHAPE = 'polygon(0 5%, 8% 4%, 15% 0, 85% 0, 92% 4%, 100% 5%, 100% 82%, 50% 100%, 0 82%)';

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

export default function BulkResultModal<T extends string | number = number | string>({
  results,
  disabledIndices,
  onToggleDisable,
  onDisableAll,
  onEnableAll,
  canSpinAgain = true,
  effectsEnabled,
  onClose,
  onSpinAgain,
}: BulkResultModalProps<T>) {
  const [revealed, setRevealed] = useState<Set<number>>(new Set());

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

  const reveal = (i: number, e: React.MouseEvent<HTMLButtonElement>) => {
    setRevealed((prev) => new Set(prev).add(i));
    if (!effectsEnabled) return;
    // burst from the clicked card
    const r = e.currentTarget.getBoundingClientRect();
    const origin = { x: (r.left + r.width / 2) / window.innerWidth, y: (r.top + r.height / 2) / window.innerHeight };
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
          🎁 {results.length} Results
        </h2>
        <p className="text-gray-300 text-sm text-center mb-5">
          Opened {revealed.size} of {results.length}. Click a card to reveal.
          {disabledInBulkCount > 0 && (
            <span className="ml-2 inline-flex items-center rounded-md bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-300 border border-amber-400/30">
              {disabledInBulkCount} of {uniqueResultIndices.length} disabled
            </span>
          )}
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 lg:gap-6 mb-8">
          {results.map(({ text, index }, i) => {
            const open = revealed.has(i);
            const wild = i === wildIndex;
            const isDisabled = disabledSet.has(index);
            // FUT-style card outline; the outer layer is the border colour, the inner one the fill
            const outer = 'absolute inset-0 p-[3px]';
            const inner = 'relative w-full h-full flex flex-col items-center justify-center gap-1.5 px-3 pt-4 pb-[22%] text-center';
            const shape = { clipPath: FUT_SHAPE };
            const outerBg = isDisabled
              ? 'bg-slate-500'
              : wild
                ? 'bg-amber-300'
                : 'bg-amber-200';
            const backInnerBg = isDisabled
              ? wild
                ? 'linear-gradient(160deg, #1e293b, #0f172a 60%, #090d16)'
                : 'linear-gradient(160deg, #4b5563, #374151 55%, #1f2937)'
              : wild
                ? 'linear-gradient(135deg, transparent 55%, rgba(96,165,250,0.45) 70%, transparent 82%), linear-gradient(60deg, transparent 60%, rgba(147,197,253,0.35) 75%, transparent 88%), linear-gradient(160deg, #0a1240, #1d3a9e 50%, #0a1a5c)'
                : 'linear-gradient(160deg, #f8e9b0, #e7c56e 55%, #c99a3e)';

            return (
              // perspective on the wrapper, 3D flip on the inner card
              <div
                key={i}
                className={`aspect-[5/8] ${open && wild && !isDisabled && effectsEnabled ? 'animate-wild-shake' : ''}`}
                style={{ perspective: '1000px' }}
              >
                <div
                  className="relative w-full h-full"
                  style={{
                    transformStyle: 'preserve-3d',
                    transition: effectsEnabled ? 'transform 0.7s' : 'none',
                    transform: open ? 'rotateY(180deg)' : 'none',
                  }}
                >
                  {/* front: closed card, identical for every card (gold, with disabled indicator if disabled before flip) */}
                  <button
                    type="button"
                    onClick={(e) => reveal(i, e)}
                    tabIndex={open ? -1 : 0}
                    aria-label={`Open result ${i + 1}${isDisabled ? ' (disabled on wheel)' : ''}`}
                    className={`${outer} ${isDisabled ? 'bg-slate-500' : 'bg-amber-200'} hover:scale-105 transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300`}
                    style={{ ...shape, backfaceVisibility: 'hidden', pointerEvents: open ? 'none' : 'auto' }}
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
                      pointerEvents: open ? 'auto' : 'none',
                      visibility: open ? 'visible' : 'hidden',
                    }}
                  >
                    <div
                      className={`${inner} font-extrabold break-words ${
                        isDisabled
                          ? 'text-slate-200'
                          : wild
                            ? `holo text-amber-300 ${effectsEnabled ? 'holo-anim' : ''}`
                            : 'text-amber-950'
                      }`}
                      style={{ ...shape, background: backInnerBg }}
                    >
                      {wild && (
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
                        data-testid={`bulk-card-text-${i}`}
                        tabIndex={open ? 0 : -1}
                        className={`w-full min-h-0 overflow-y-auto overscroll-contain px-1 text-center break-words text-sm sm:text-base lg:text-lg leading-tight uppercase rounded focus-visible:outline-2 focus-visible:outline-offset-1 ${
                          wild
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
                        onClick={() => onToggleDisable(index)}
                        aria-pressed={isDisabled}
                        aria-label={isDisabled ? `Enable ${text} on wheel` : `Disable ${text} from wheel`}
                        className={`shrink-0 min-h-[40px] sm:min-h-[44px] w-full max-w-[132px] inline-flex items-center justify-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border transition-colors active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 ${
                          isDisabled
                            ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-100 border-emerald-400/50 focus-visible:outline-emerald-300'
                            : wild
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
          })}
        </div>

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
