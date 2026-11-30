import { render, screen, fireEvent } from '@testing-library/react';
import BulkResultModal from '@/components/BulkResultModal';

describe('components/BulkResultModal', () => {
  const results = [
    { text: 'Alpha', index: 0 },
    { text: 'Beta', index: 1 },
    { text: 'Gamma', index: 2 },
  ];

  const defaultProps = {
    results,
    disabledIndices: [] as number[],
    onToggleDisable: jest.fn(),
    onDisableAll: jest.fn(),
    onEnableAll: jest.fn(),
    canSpinAgain: true,
    effectsEnabled: false,
    onClose: jest.fn(),
    onSpinAgain: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('reveals a card and toggles per-card disable state', () => {
    render(<BulkResultModal {...defaultProps} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open result 1' }));

    const disableBtn = screen.getByRole('button', { name: 'Disable Alpha from wheel' });
    expect(disableBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(disableBtn);
    expect(defaultProps.onToggleDisable).toHaveBeenCalledWith(0);
  });

  it('shows Disable All Results when none are disabled', () => {
    render(<BulkResultModal {...defaultProps} />);
    const bulkBtn = screen.getByRole('button', { name: /Disable All Results \(3\)/i });
    fireEvent.click(bulkBtn);
    expect(defaultProps.onDisableAll).toHaveBeenCalledWith([0, 1, 2]);
  });

  it('shows split Disable Remaining and Re-enable Disabled when partially disabled', () => {
    render(<BulkResultModal {...defaultProps} disabledIndices={[1]} />);
    expect(screen.getByText('1 of 3 disabled')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Disable Remaining \(2\)/i }));
    expect(defaultProps.onDisableAll).toHaveBeenCalledWith([0, 2]);

    fireEvent.click(screen.getByRole('button', { name: /Re-enable Disabled \(1\)/i }));
    expect(defaultProps.onEnableAll).toHaveBeenCalledWith([1]);
  });

  it('switches to Re-enable All Results when all results are disabled', () => {
    render(<BulkResultModal {...defaultProps} disabledIndices={[0, 1, 2]} />);
    const reenableBtn = screen.getByRole('button', { name: /Re-enable All Results \(3\)/i });
    fireEvent.click(reenableBtn);
    expect(defaultProps.onEnableAll).toHaveBeenCalledWith([0, 1, 2]);
  });

  it('disables Spin Again when fewer than 2 active items remain', () => {
    render(<BulkResultModal {...defaultProps} canSpinAgain={false} />);
    expect(screen.getByRole('button', { name: /Spin Again/i })).toBeDisabled();
    expect(
      screen.getByText('At least 2 active items are required on the wheel to spin again.')
    ).toBeInTheDocument();
  });

  it('closes when Escape is pressed', () => {
    render(<BulkResultModal {...defaultProps} />);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(defaultProps.onClose).toHaveBeenCalledTimes(1);
  });
});
