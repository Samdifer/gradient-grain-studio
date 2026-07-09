export type EffectMode = "none" | "grain" | "dither" | "halftone" | "analog" | "scanlines" | "fractal";

export interface Point {
  x: number;      // 0..1
  y: number;      // 0..1
  color: string;  // #rrggbb
  size?: number;  // influence radius multiplier (mesh mode), default 1
}

export type GradientMode = "mesh" | "grid";

export interface Params {
  points: Point[];
  gradientMode: GradientMode;
  gridW: number;
  gridH: number;
  power: number;        // IDW blend sharpness (lower = softer mesh)
  bg: string;
  flow: number;         // organic domain-warp amount
  warpScale: number;    // warp frequency (lower = bigger, smoother flows)
  desaturate: boolean;  // force monochrome
  blur: number;         // blur radius (px) on the gradient field
  blurMode: "gaussian" | "motion";
  blurAngle: number;    // motion-blur direction (deg)
  chroma: number;       // chromatic aberration / RGB-split (px)
  chromaAngle: number;  // split axis (deg)
  contrast: number;
  brightness: number;
  vignette: number;
  effect: EffectMode;
  amount: number;       // grain/dither/halftone strength
  grainScale: number;   // grain pixel size (1 = per-pixel)
  mono: boolean;        // monochrome vs colored grain
  levels: number;       // dither posterize levels
  halftoneSize: number; // halftone cell px
  halftoneAngle: number;
  grainOverlay: number;     // independent fine grain layered on top (0 = off)
  grainOverlaySize: number; // overlay grain size (px)
  noiseBias: number;        // -1 noise into shadows, +1 into highlights
  seed: number;
  width: number;
  height: number;
}

export interface Preset extends Omit<Params, "width" | "height" | "seed"> {
  id: string;
  name: string;
  ref: string;
}
