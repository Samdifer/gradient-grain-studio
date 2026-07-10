# Panel Overhaul + Canvas Quick Wins — Design

Date: 2026-07-09 · Approved approach: A (compact spatial grid + collapsible sections + sticky export)

## Problem

The control panel is 3,461px of content in a ~708px viewport (5 screens of scroll):

1. The Color Points list renders 24 full-width rows labeled with shader coordinates
   (`0.00,0.00 · s1.0`) — ~1,200px before any creative control appears.
2. `export PNG`, the app's primary action, is the last element of the scroll.
3. Sections cannot collapse; there is no jump navigation.
4. The 24 canvas handles permanently overlay the artwork — no clean view.
5. Polish: favicon 404, header says "library" while the drawer says "Saved",
   the randomize-all label wraps, sliders/color inputs lack accessible names.

Desktop-first; responsive layout explicitly out of scope (user decision).

## Design

### Color Points → spatial swatch grid

- When `gradientMode === "grid"` and `points.length === gridW × gridH`, render the
  points as a CSS grid with `gridW` columns — a miniature of the canvas layout.
  Otherwise (mesh/freeform) render the same cells flow-wrapped at 8 per row.
- Each cell is a `<button>` painted with the point color; clicking selects the point
  (same `sel` state used by canvas handles). Selected cell gets an accent ring.
- A single **detail card** below the grid shows the *selected* point:
  native color picker, hex readout, `x·y` position, remove button, and the existing
  size slider. Coordinates leave the overview and appear only here.

### Collapsible sections

- New `Section` component: header row (title + chevron) toggles content.
- Open/closed state persists to `localStorage` key `ggs.sections.v1` (map id→bool).
- Defaults: **Color Points** and **Texture** open; Randomize, Distribution, Gradient,
  Grain Overlay, Tone, Lens FX, Output closed.
- Randomize becomes its own section (it was embedded in the points section).

### Sticky export bar

- Panel gains a footer pinned with `position: sticky; bottom: 0`: current output
  dimensions + full-width `↓ export PNG` primary button. Visible at every scroll
  position. The Output section keeps width/height/seed; its duplicate export
  button is removed.

### Canvas quick wins

- **dots toggle** in the header hides/shows the `.handles` layer so the artwork can
  be judged clean. Double-click-to-add still works (bound to the frame).
- Inline SVG favicon (gradient dot) via data URI in `index.html` — kills the 404.
- Drawer heading renamed `Saved · N` → `Library · N` to match the header button.
- Randomize-all label shortened to `⟳ randomize all` (explainer text already covers
  the details).
- `aria-label` on every range input (from its label prop), color input, and swatch.

## Non-goals

Responsive/mobile layout, new export formats, preset management changes.

## Verification

No test infra exists; verify by driving the app in a headless browser:
panel fits ~2 screens with defaults, grid selects points, collapse state survives
reload, dots toggle hides handles, export bar visible at top and bottom scroll,
typecheck passes.
