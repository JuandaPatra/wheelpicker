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

  function openAllCards(count: number) {
    for (let i = 1; i <= count; i++) {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`Open result ${i}`) }));
    }
  }

  it('reveals a card and toggles per-card disable state', () => {
    render(<BulkResultModal {...defaultProps} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open result 1' }));

    const disableBtn = screen.getByRole('button', { name: 'Disable Alpha from wheel' });
    expect(disableBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(disableBtn);
    expect(defaultProps.onToggleDisable).toHaveBeenCalledWith(0);
  });

  it('renders long result text in a scrollable max-height box without line-clamp ellipsis', () => {
    const longTitle = 'THE LORD OF THE RINGS: THE TWO TOWERS EXTENDED EDITION';
    render(
      <BulkResultModal
        {...defaultProps}
        results={[
          { text: longTitle, index: 0 },
          { text: 'Short', index: 1 },
        ]}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Open result 1' }));

    const textContainer = screen.getByTestId('bulk-card-text-0');
    expect(textContainer).toHaveTextContent(longTitle);
    expect(textContainer.className).toContain('overflow-y-auto');
    expect(textContainer.className).not.toContain('line-clamp');
  });

  it('disables Disable All Results until all cards are opened', () => {
    render(<BulkResultModal {...defaultProps} />);

    const bulkBtn = screen.getByRole('button', { name: /Disable All Results \(3\)/i });
    expect(bulkBtn).toBeDisabled();
    expect(
      screen.getByText('Open all 3 cards to enable Disable All (3 remaining).')
    ).toBeInTheDocument();

    fireEvent.click(bulkBtn);
    expect(defaultProps.onDisableAll).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Open result 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open result 2' }));
    expect(bulkBtn).toBeDisabled();
    expect(
      screen.getByText('Open all 3 cards to enable Disable All (1 remaining).')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Open result 3' }));
    expect(bulkBtn).toBeEnabled();
    expect(
      screen.queryByText(/Open all 3 cards to enable Disable All/i)
    ).not.toBeInTheDocument();

    fireEvent.click(bulkBtn);
    expect(defaultProps.onDisableAll).toHaveBeenCalledWith([0, 1, 2]);
  });

  it('locks Disable Remaining until all cards are opened while keeping Re-enable Disabled clickable', () => {
    render(<BulkResultModal {...defaultProps} disabledIndices={[1]} />);
    expect(screen.getByText('1 of 3 disabled')).toBeInTheDocument();

    const disableRemainingBtn = screen.getByRole('button', { name: /Disable Remaining \(2\)/i });
    const reenableBtn = screen.getByRole('button', { name: /Re-enable Disabled \(1\)/i });

    expect(disableRemainingBtn).toBeDisabled();
    expect(reenableBtn).toBeEnabled();

    openAllCards(3);
    expect(disableRemainingBtn).toBeEnabled();

    fireEvent.click(disableRemainingBtn);
    expect(defaultProps.onDisableAll).toHaveBeenCalledWith([0, 2]);

    fireEvent.click(reenableBtn);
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
