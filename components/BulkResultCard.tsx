'use client';

import { EyeOffIcon, EyeOnIcon } from './EyeIcons';

export type BulkOpenMode = 'standard' | 'brewek' | 'slot';

export interface BulkResultItem<T extends string | number = number | string> {
  text: string;
  index: T;
}

export const FUT_CARD_SHAPE =
  'polygon(0 5%, 8% 4%, 15% 0, 85% 0, 92% 4%, 100% 5%, 100% 82%, 50% 100%, 0 82%)';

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
export function BulkResultCard<T extends string | number>({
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
  const outer = 'absolute inset-0 p-[3px]';
  const inner =
    'relative w-full h-full flex flex-col items-center justify-center gap-1.5 px-3 pt-4 pb-[22%] text-center';
  const shape = { clipPath: FUT_CARD_SHAPE };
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
      className={`aspect-[5/8] w-full ${
        isOpen && isWild && !isDisabled && effectsEnabled ? 'animate-wild-shake' : ''
      }`}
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
        <button
          type="button"
          onClick={(e) => onReveal(cardPosition, e.currentTarget)}
          tabIndex={isOpen ? -1 : 0}
          aria-label={`Open result ${cardPosition + 1}${isDisabled ? ' (disabled on wheel)' : ''}`}
          className={`${outer} ${
            isDisabled ? 'bg-slate-500' : 'bg-amber-200'
          } hover:scale-105 transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300`}
          style={{ ...shape, backfaceVisibility: 'hidden', pointerEvents: isOpen ? 'none' : 'auto' }}
        >
          <div
            className={`${inner} ${
              isDisabled ? 'text-slate-200' : 'text-amber-900/70'
            } text-6xl font-extrabold`}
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
                <span
                  className={`shrink-0 text-2xl sm:text-3xl leading-none ${
                    isDisabled ? 'text-slate-300' : ''
                  }`}
                >
                  CIHUY
                </span>
                <span
                  className={`shrink-0 text-[11px] tracking-widest uppercase ${
                    isDisabled ? 'text-slate-400' : ''
                  }`}
                >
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
                      isDisabled
                        ? 'border-slate-500/50 focus-visible:outline-slate-300'
                        : 'border-amber-300/60 focus-visible:outline-amber-300'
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

interface BulkDisableControlsProps<T extends string | number> {
  resultsCount: number;
  revealedCount: number;
  uniqueResultIndices: T[];
  disabledSet: Set<T>;
  onToggleDisable: (index: T) => void;
  onDisableAll: (indices: T[]) => void;
  onEnableAll?: (indices: T[]) => void;
}

/** Adaptive bulk Disable / Re-enable controls locked until every card is opened. */
export function BulkDisableControls<T extends string | number>({
  resultsCount,
  revealedCount,
  uniqueResultIndices,
  disabledSet,
  onToggleDisable,
  onDisableAll,
  onEnableAll,
}: BulkDisableControlsProps<T>) {
  const disabledInBulkIndices = uniqueResultIndices.filter((idx) => disabledSet.has(idx));
  const activeInBulkIndices = uniqueResultIndices.filter((idx) => !disabledSet.has(idx));
  const disabledInBulkCount = disabledInBulkIndices.length;
  const activeInBulkCount = activeInBulkIndices.length;
  const allDisabled = uniqueResultIndices.length > 0 && activeInBulkCount === 0;
  const partiallyDisabled = disabledInBulkCount > 0 && activeInBulkCount > 0;
  const unrevealedCount = Math.max(0, resultsCount - revealedCount);
  const allRevealed = resultsCount > 0 && unrevealedCount === 0;

  const handleEnableAllBulk = () => {
    if (onEnableAll) {
      onEnableAll(disabledInBulkIndices);
    } else {
      disabledInBulkIndices.forEach((idx) => onToggleDisable(idx));
    }
  };

  return (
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
          Open all {resultsCount} cards to enable Disable All ({unrevealedCount} remaining).
        </p>
      )}
    </div>
  );
}
