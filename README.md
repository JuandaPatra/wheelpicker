# Wheel Picker

An interactive random-selection web application built with Next.js, React, TypeScript, and Tailwind CSS. Manage multiple item lists, customize the spinning wheel, and draw single winners or bulk results across Standard, Brewek Pack, and Slot Machine modes.

## Features

### Interactive Spinning Wheel
- **Canvas Physics & Adaptive Text**: Smooth spin deceleration with pointer tick animation, optional particle sparks, and automatic text scaling/truncation for up to 100 items per list.
- **Wheel Styles**: Switch between `classic`, `neon`, `wooden`, `donut`, and `tiles` wheel shapes.
- **Spin Speeds**: Choose `Fast`, `Normal`, `Slow Stop`, or `Very Slow`.
- **Repeat List Multiplier**: Repeat active items `1x` to `10x` on the wheel for probability adjustments.
- **Visual Customization**: Pick color presets or custom colors, extract palettes from an uploaded background image, and toggle confetti and motion effects via `Visual Effects`.

### Multi-List Management & History
- **Multi-Select List Tabs**: Create multiple lists (`+ New List`), toggle which lists are included on the wheel with per-tab checkboxes, and switch tabs to edit items independently.
- **Import, Export & Utilities**: Add single items, paste multiline or comma-separated text, import `.csv` / `.txt` files, export items to RFC 4180 CSV, sort (`A -> Z`, `Z -> A`), Fisher-Yates shuffle, disable/enable individual items, or clear a list.
- **Spin History**: View past winners across `All` or grouped `Per Day`, persisted locally in `localStorage`.

### Bulk Results & Open Modes
Enable **Bulk Results** (or pass `?bulk=N` in the URL) to draw multiple unique items in a single round:
- **Standar**: Opens a grid of cards directly (`2/3/5` columns), with one random `Wild` card per round, scrollable long-title containers, per-card `Disable`/`Enable`, and `Disable All Results` unlocked once every card is revealed.
- **Brewek**: Seals results inside a foil booster pack with a tear strip (`Slide >>` slider or `Tear Open Pack` button), followed by swipeable stacked cards or grid inspection where unswiped cards stay face-down until opened.
- **Slot (`/slot`, Tablet & Desktop `>= 768px`)**: Disables roulette clicks when selected and runs on a dedicated `/slot` page. Features a 3-to-5 reel cabinet (`Reels: 3 | 4 | 5`) with a clickable/draggable side lever, draws remaining items with Fisher-Yates Shuffle, keeps landed reel cards hidden (`Tap to reveal`) until clicked, syncs directly with selected lists, and lets you keep pulling new batches while excluding disabled items. Disabled on mobile viewports (`< 768px`).

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **UI**: React 19, TypeScript 5, Tailwind CSS v4
- **Effects**: `canvas-confetti`
- **Testing & Linting**: Jest 30, React Testing Library, ESLint 9

## Getting Started

Install dependencies and start the development server:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Create an optimized production build |
| `npm run start` | Run the production server |
| `npm run lint` | Run ESLint across the project |
| `npm test` | Run the Jest test suite |

## Project Structure

```text
app/
  globals.css          # Tailwind v4 setup, base cursor rules, animations, reduced-motion overrides
  layout.tsx           # Root HTML layout and Inter font metadata
  page.tsx             # Main Wheel Picker page and control panels
  slot/page.tsx        # Dedicated Slot Machine page (tablet and desktop)
components/
  BulkResultCard.tsx   # Shared FUT-style result card and adaptive Disable/Re-enable controls
  BulkResultModal.tsx  # Modal for Standar and Brewek bulk result modes
  ColorPicker.tsx      # Palette presets, custom colors, and background image uploader
  EyeIcons.tsx         # Shared visibility toggle SVG icons
  ListManager.tsx      # Multi-list tabs, item editor, CSV/TXT import/export, and item toggles
  ResultModal.tsx      # Single-winner modal with Spin Again, Remove, and Disable actions
  SlotResultMachine.tsx# 3-to-5 reel slot cabinet with Fisher-Yates draw and click-to-reveal cards
  SpinHistory.tsx      # Spin history viewer (All / Per Day)
  WheelCanvas.tsx      # HTML5 canvas wheel renderer and spin physics loop
hooks/
  useLocalStorage.ts   # localStorage persistence hook with cross-tab sync
utils/
  colors.ts            # Default palettes and color presets
  validation.ts        # Item parsing, CSV helpers, sort, and Fisher-Yates shuffleArray
  wheelUtils.ts        # Multi-list wheel mapping, key helpers, and seeded/random bulk draws
__tests__/             # Component, hook, and utility unit tests
```
