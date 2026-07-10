# AVLY · Gradient + Grain Studio

A browser tool that reproduces the ElevenLabs-style **multicolor gradient + grain/dither/halftone**
artifacts (like the reference pricing cards), with full control over colors and texture — and a
built-in way to compare your output against the references.

## What it reproduces

The reference artifacts are a **smooth multicolor mesh gradient** (warm ↔ cool) overlaid with a
**fine monochromatic film grain**. This tool rebuilds that with a WebGL2 fragment shader so every
parameter is live and pixel-exact, and exports a PNG at any size.

## Run it

```bash
npm install      # first time only
npm run dev      # opens a dev server on http://localhost:5191
```

Open **http://localhost:5191** in a browser (Chrome/Safari/Edge — needs WebGL2).

> **Note on reference images:** the original reference screenshots (ElevenLabs pricing cards) are
> **not included** in this repo — they're third-party assets. Every preset still works, because the
> color grids were pre-sampled into `src/presets.json`; only the reference thumbnail strip, the
> `compare` overlay, and the live match % need the actual images. To use those features, drop your
> own reference PNGs into `public/refs/` with the filenames listed in `src/presets.json` (or add
> your own entries — see "How presets were built").

## Controls

**References (bottom strip).** Click any of the 7 reference cards (Pro, Creator, Starter, Free,
Scale, Business, Enterprise) to load it as a starting point. The header shows a live **match %**
vs that reference as you tweak.

**The panel (right).** Every section header collapses/expands (state persists in the browser), and
**↓ export PNG** is pinned to the bottom of the panel so it's always reachable.

**Color Points.**
- The swatch grid **mirrors the canvas layout** (6×4 in grid mode) — click a cell to select that
  point; the detail card below shows its color picker, position, and size.
- **Drag the dots on the canvas** to move colors (this switches to *mesh* mode — see below).
  **◎ hide dots** in the top bar clears the overlay so you can judge the artwork clean.
- **+ point** adds a freeform color; **⟳ extract from ref** re-samples the active reference into a
  fresh 6×4 grid.

**Gradient.**
- **grid 6×4** — smooth bilinear interpolation of the color grid. Best for faithfully reproducing a
  reference (the references are smooth fields).
- **mesh** — inverse-distance blend of freeform points, for hand-designed gradients. Exposes
  *blend softness*.
- **organic flow** — adds a domain-warp so the gradient flows instead of sitting on a rigid grid.
- **base color** — fallback behind everything.

**Texture** (the "dither / grain / halftone" control).
- **grain** — film grain (matches the colored references). `amount` = strength, `grain size` = coarseness, `mono/rgb` = monochrome vs colored noise.
- **dither** — ordered Bayer dither (posterized retro look). `levels` = color steps.
- **halftone** — ink dots. `cell size` + `angle`.
- **analog** — luminance-driven stochastic print dither (ink density follows luminance: dense in shadows, sparse in highlights). This is the **abstract-halftone-background** texture. `amount` blends from grayscale → fully 1-bit; `grain size` sets the speckle.
- **scanlines** — directional line texture (CRT/print). `line spacing` + `angle`.
- **fractal** — organic fbm cloud mottle (atmospheric, not per-pixel grain). `cloud scale`.
- **none** — clean gradient.

**Noise bias** (grain & analog): a `shadow ↔ light` slider that concentrates the noise in the shadows (−) or highlights (+).

**Grain Overlay** (its own section): an independent fine grain layered on top of *any* texture (even a clean gradient) — `overlay amount` + `overlay grain size`. Stack it on a dithered or fractal base for extra grit.

**Blur** (Tone): softens the gradient field *before* the texture — so forms go dreamy while the grain stays crisp. Two modes:
- **gaussian** — even 5×5 soft blur (defocus).
- **motion** — directional streak along a `motion angle` (light trails).

**Lens FX → chromatic aberration**: RGB-split that shifts the red/blue channels along a `split angle` (px). Subtle on soft gradients (gentle lens fringe), stronger near sharp edges. Pairs well with blur for a glassy look. The **vignette** slider is the edge-fade.

**FX demo presets:** *Defocused Bokeh* (heavy gaussian blur + CA + grain overlay), *Fractal Fog* (fractal mottle + blur), *Motion Streak* (directional motion blur + CA).

**Monochrome backgrounds (analog halftone style).** To recreate the flowing B&W "retro grain / analog print" backgrounds: set **Tone → monochrome (B&W)** on, **Texture → analog**, and push **organic flow** (with **warp scale**) to bend the value field into smoke/silk drapes. The four **Halftone** presets (Smoke / Silk / Sweep / Grit) are tuned demos of this.

**Tone.** contrast · brightness · vignette.

**Output.** size presets (FHD · 4K · square · 4:5 post · 9:16 story) or custom width/height · seed
(⟳ randomize re-rolls the grain) · **↓ export PNG** (pinned to the panel bottom) · **⧉ CSS** copies
the design as a CSS `background` approximation (radial-gradient stack + SVG-turbulence grain).

**Point size.** Select a point → the **point N size** slider scales that color's influence radius (mesh mode). Bigger = that color dominates more area.

**Randomize.** Separate **positions / sizes / colors** buttons, plus **⟳ randomize all** (scatter + fresh palette + new grain seed). Color randomization generates a cohesive HSL palette.

**ElevenLabs swatches.** A 19-color palette derived from the reference cards (warm ambers/corals → mauve → cool blues/indigos → neutrals). Click a swatch to paint the selected point, or **recolor all from EL palette** (warm-left / cool-right, ElevenLabs style).

**Distribution.**
- **Point count:** 4 / 8 / 16 / 25 / 32 — step the number of color points (max 32). Existing colors are kept where possible; new points pull from the EL palette.
- **Layout templates** (derived from the ElevenLabs card distributions): `grid` (smooth bilinear), `diagonal`, `corner glow`, `center bloom`, `dual blobs`, `scatter`. Grid stays in bilinear mode; the others scatter points into mesh mode.

**Save / Library.** Hit **★ save** in the top bar, name the design, and it's stored (with a thumbnail) in the **Library** drawer — reopen any saved design or delete it. Favorites persist in the browser (localStorage).

**Compare.** The `compare` button toggles a reference overlay; the **ref overlay** slider
(bottom-right) cross-fades the reference on top of your output so you can dial in an exact match.

## Reproduction accuracy (verification)

During development, generated outputs were compared side-by-side against the references
(`verification/` — not committed, since the comparisons contain the third-party reference imagery).
With the bilinear **grid** mode the gradients match closely (color-field match ≈ 78–86%; the
remaining delta is mostly grain phase, which is random by design). The default grain
(`amount 0.30`, `grain size 2.2`) was tuned against a 3× zoom of the reference grain at matched
pixel density.

> **Grain & resolution:** grain is applied per *output* pixel. The references are ~540px wide with
> ~1px grain. If you export much larger and then display small, the grain looks finer — render near
> your final display size, or raise `grain size`, to match the reference coarseness.

## How presets were built

`src/presets.json` is generated by sampling each reference image into a 6×4 color grid
(ImageMagick). That grid + bilinear interpolation reconstructs the reference's color field; grain is
added on top. You can regenerate or add references by dropping PNGs in `public/refs/` and extending
`presets.json`.

## Stack

Vite · React · TypeScript · WebGL2 (single fragment shader in `src/renderer.ts`). No runtime UI
deps. The shader supports up to 32 color points.

## License

MIT © AVLY AI — see [LICENSE](LICENSE). Reference imagery used during development belongs to its
respective owners and is not distributed with this repository.
