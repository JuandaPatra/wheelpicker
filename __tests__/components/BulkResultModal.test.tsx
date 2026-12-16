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

  describe('brewek mode', () => {
    it('starts sealed, tears open into stack, reveals cards sequentially, and unlocks Disable All in grid', () => {
      render(<BulkResultModal {...defaultProps} openMode="brewek" />);

      const disableAllBtn = screen.getByRole('button', { name: /Disable All Results \(3\)/i });
      expect(disableAllBtn).toBeDisabled();
      expect(screen.getByText('Brewek Pack')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Tear Open Pack' }));
      expect(screen.getByText('Card 1 of 3')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Reveal Card 1' }));
      expect(disableAllBtn).toBeDisabled();

      fireEvent.click(screen.getByRole('button', { name: 'Next Card (2/3)' }));
      expect(screen.getByText('Card 2 of 3')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Reveal Card 2' }));

      fireEvent.click(screen.getByRole('button', { name: 'Next Card (3/3)' }));
      expect(screen.getByText('Card 3 of 3')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Reveal Card 3' }));

      expect(disableAllBtn).toBeEnabled();
      fireEvent.click(screen.getByRole('button', { name: 'View All in Grid' }));

      expect(screen.getByTestId('bulk-card-text-0')).toHaveTextContent('Alpha');
      expect(screen.getByTestId('bulk-card-text-1')).toHaveTextContent('Beta');
      expect(screen.getByTestId('bulk-card-text-2')).toHaveTextContent('Gamma');
    });

    it('keeps unswiped cards closed when switching to grid via Open All in Grid', () => {
      render(<BulkResultModal {...defaultProps} openMode="brewek" />);

      const slider = screen.getByLabelText('Slide right to tear open pack');
      fireEvent.change(slider, { target: { value: '90' } });
      expect(screen.getByText('Card 1 of 3')).toBeInTheDocument();

      // Reveal only card 1, leave cards 2 and 3 unswiped
      fireEvent.click(screen.getByRole('button', { name: 'Reveal Card 1' }));

      fireEvent.click(screen.getByRole('button', { name: 'Open All in Grid' }));

      // Card 1 is open, while cards 2 and 3 remain closed and Disable All stays locked
      expect(screen.getByTestId('bulk-card-text-0')).toHaveTextContent('Alpha');
      expect(screen.getByRole('button', { name: 'Open result 2' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Open result 3' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Disable All Results \(3\)/i })).toBeDisabled();

      // Clicking the closed cards in grid reveals them and unlocks Disable All
      fireEvent.click(screen.getByRole('button', { name: 'Open result 2' }));
      fireEvent.click(screen.getByRole('button', { name: 'Open result 3' }));
      expect(screen.getByRole('button', { name: /Disable All Results \(3\)/i })).toBeEnabled();
    });
  });
});
