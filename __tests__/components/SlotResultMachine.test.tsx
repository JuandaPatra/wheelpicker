import { createRef } from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import SlotResultMachine, {
  clampSlotReelCount,
  type SlotResultMachineHandle,
} from '@/components/SlotResultMachine';

describe('components/SlotResultMachine', () => {
  const results = [
    { text: 'Alpha', index: 'list-1::0' },
    { text: 'Beta', index: 'list-1::1' },
    { text: 'Gamma', index: 'list-1::2' },
    { text: 'Delta', index: 'list-1::3' },
    { text: 'Epsilon', index: 'list-1::4' },
  ];

  it('clamps slot reel count strictly between 3 and 5', () => {
    expect(clampSlotReelCount(1)).toBe(3);
    expect(clampSlotReelCount(2)).toBe(3);
    expect(clampSlotReelCount(3)).toBe(3);
    expect(clampSlotReelCount(4)).toBe(4);
    expect(clampSlotReelCount(5)).toBe(5);
    expect(clampSlotReelCount(8)).toBe(5);
  });

  it('keeps drawn reel cards hidden after pulling lever until each card is clicked', () => {
    const onRevealIndices = jest.fn();
    const onToggleDisable = jest.fn();
    const onViewGrid = jest.fn();
    const onChangeReelCount = jest.fn();

    const { rerender } = render(
      <SlotResultMachine
        results={results}
        revealed={new Set()}
        wildIndex={2}
        disabledSet={new Set()}
        effectsEnabled={false}
        reelCount={3}
        onChangeReelCount={onChangeReelCount}
        onRevealIndices={onRevealIndices}
        onToggleDisable={onToggleDisable}
        onViewGrid={onViewGrid}
      />
    );

    expect(screen.getByText('Slot Machine (3 Reels)')).toBeInTheDocument();
    expect(screen.getByText('5 remaining (2 pulls left at 3 reels)')).toBeInTheDocument();

    // Switch to 5 reels
    fireEvent.click(screen.getByRole('button', { name: '5', exact: true }));
    expect(onChangeReelCount).toHaveBeenCalledWith(5);

    rerender(
      <SlotResultMachine
        results={results}
        revealed={new Set()}
        wildIndex={2}
        disabledSet={new Set()}
        effectsEnabled={false}
        reelCount={5}
        onChangeReelCount={onChangeReelCount}
        onRevealIndices={onRevealIndices}
        onToggleDisable={onToggleDisable}
        onViewGrid={onViewGrid}
      />
    );

    expect(screen.getByText('Slot Machine (5 Reels)')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Pull Lever \(5 of 5 remaining\)/i }));

    // Pulling lever must NOT reveal cards yet; it lands 5 clickable hidden cards
    expect(onRevealIndices).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Tap 5 hidden cards to reveal' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Pull slot lever' })).toBeDisabled();

    const revealedIndices: number[] = [];
    for (let col = 0; col < 5; col++) {
      const cardBtn = screen.getByTestId(`slot-reveal-card-${col}`);
      fireEvent.click(cardBtn);
      const lastCall = onRevealIndices.mock.calls[onRevealIndices.mock.calls.length - 1][0] as number[];
      revealedIndices.push(lastCall[0]);
    }

    expect(onRevealIndices).toHaveBeenCalledTimes(5);
    expect(new Set(revealedIndices).size).toBe(5);
    expect([...revealedIndices].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4]);

    rerender(
      <SlotResultMachine
        results={results}
        revealed={new Set(revealedIndices)}
        wildIndex={2}
        disabledSet={new Set()}
        effectsEnabled={false}
        reelCount={5}
        onChangeReelCount={onChangeReelCount}
        onRevealIndices={onRevealIndices}
        onToggleDisable={onToggleDisable}
        onViewGrid={onViewGrid}
      />
    );

    expect(screen.getByText('All 5 results opened')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Disable Alpha from wheel' }));
    expect(onToggleDisable).toHaveBeenCalledWith('list-1::0');

    fireEvent.click(screen.getByRole('button', { name: /View All in Grid \(5\)/i }));
    expect(onViewGrid).toHaveBeenCalledTimes(1);
  });

  it('lands hidden cards via machineRef.spinFreshBatch and reveals them only on click', () => {
    const machineRef = createRef<SlotResultMachineHandle<string>>();
    const onRevealIndices = jest.fn();

    render(
      <SlotResultMachine
        results={results}
        revealed={new Set()}
        wildIndex={0}
        disabledSet={new Set()}
        effectsEnabled={false}
        reelCount={4}
        machineRef={machineRef}
        onChangeReelCount={jest.fn()}
        onRevealIndices={onRevealIndices}
        onToggleDisable={jest.fn()}
        onViewGrid={jest.fn()}
      />
    );

    const newBatch = [
      { text: 'One', index: 'list-1::0' },
      { text: 'Two', index: 'list-1::1' },
      { text: 'Three', index: 'list-1::2' },
      { text: 'Four', index: 'list-1::3' },
    ];

    act(() => {
      machineRef.current?.spinFreshBatch(newBatch, 4);
    });

    expect(onRevealIndices).not.toHaveBeenCalled();

    const drawn: number[] = [];
    for (let col = 0; col < 4; col++) {
      fireEvent.click(screen.getByTestId(`slot-reveal-card-${col}`));
      const call = onRevealIndices.mock.calls[col][0] as number[];
      drawn.push(call[0]);
    }
    expect([...drawn].sort((a, b) => a - b)).toEqual([0, 1, 2, 3]);
  });

  it('keeps lever enabled after batch finishes when canReload is true and disables it when false', () => {
    const onReloadBatch = jest.fn();

    const { rerender } = render(
      <SlotResultMachine
        results={results}
        revealed={new Set([0, 1, 2, 3, 4])}
        wildIndex={0}
        disabledSet={new Set()}
        effectsEnabled={false}
        reelCount={5}
        canReload={true}
        onChangeReelCount={jest.fn()}
        onRevealIndices={jest.fn()}
        onToggleDisable={jest.fn()}
        onReloadBatch={onReloadBatch}
        onViewGrid={jest.fn()}
      />
    );

    const lever = screen.getByRole('button', { name: 'Pull slot lever' });
    const newDrawBtn = screen.getByRole('button', { name: 'Pull Lever (New Draw)' });
    expect(lever).toBeEnabled();
    expect(newDrawBtn).toBeEnabled();

    fireEvent.click(lever);
    expect(onReloadBatch).toHaveBeenCalledTimes(1);

    fireEvent.click(newDrawBtn);
    expect(onReloadBatch).toHaveBeenCalledTimes(2);

    rerender(
      <SlotResultMachine
        results={results}
        revealed={new Set([0, 1, 2, 3, 4])}
        wildIndex={0}
        disabledSet={new Set()}
        effectsEnabled={false}
        reelCount={5}
        canReload={false}
        onChangeReelCount={jest.fn()}
        onRevealIndices={jest.fn()}
        onToggleDisable={jest.fn()}
        onReloadBatch={onReloadBatch}
        onViewGrid={jest.fn()}
      />
    );

    expect(screen.getByRole('button', { name: 'Pull slot lever' })).toBeDisabled();
  });

  it('skips items in disabledSet when drawing unrevealed indices', () => {
    const onRevealIndices = jest.fn();

    render(
      <SlotResultMachine
        results={results}
        revealed={new Set()}
        wildIndex={0}
        disabledSet={new Set(['list-1::1', 'list-1::3'])}
        effectsEnabled={false}
        reelCount={3}
        onChangeReelCount={jest.fn()}
        onRevealIndices={onRevealIndices}
        onToggleDisable={jest.fn()}
        onViewGrid={jest.fn()}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Pull Lever \(3 of 3 remaining\)/i }));
    expect(onRevealIndices).not.toHaveBeenCalled();

    const drawn: number[] = [];
    for (let col = 0; col < 3; col++) {
      fireEvent.click(screen.getByTestId(`slot-reveal-card-${col}`));
      const call = onRevealIndices.mock.calls[col][0] as number[];
      drawn.push(call[0]);
    }
    expect([...drawn].sort((a, b) => a - b)).toEqual([0, 2, 4]);
  });
});
