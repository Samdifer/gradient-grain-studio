import { useRef, useState, type ReactNode } from "react";
import type { Params, EffectMode } from "../types";
import type { LayoutName } from "../palettes";
import { paramsToCSS } from "../cssExport";

const SIZE_PRESETS = [
  { label: "1200×900", w: 1200, h: 900 },
  { label: "FHD", w: 1920, h: 1080 },
  { label: "4K", w: 3840, h: 2160 },
  { label: "square", w: 2048, h: 2048 },
  { label: "4:5 post", w: 1080, h: 1350 },
  { label: "9:16 story", w: 1080, h: 1920 },
];

function Slider({ label, value, min, max, step, fmt, onChange }: {
  label: string; value: number; min: number; max: number; step: number;
  fmt?: (v: number) => string; onChange: (v: number) => void;
}) {
  return (
    <div className="slider-row">
      <div className="head">
        <label>{label}</label>
        <span className="val">{fmt ? fmt(value) : value}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} aria-label={label}
        onChange={(e) => onChange(parseFloat(e.target.value))} />
    </div>
  );
}

const SECTIONS_KEY = "ggs.sections.v1";
function loadSections(): Record<string, boolean> {
  try { return JSON.parse(localStorage.getItem(SECTIONS_KEY) || "{}"); } catch { return {}; }
}

function Section({ id, title, defaultOpen = false, children }: {
  id: string; title: ReactNode; defaultOpen?: boolean; children: ReactNode;
}) {
  const [open, setOpen] = useState<boolean>(() => loadSections()[id] ?? defaultOpen);
  const toggle = () => setOpen((o) => {
    const next = !o;
    const all = loadSections(); all[id] = next;
    try { localStorage.setItem(SECTIONS_KEY, JSON.stringify(all)); } catch {}
    return next;
  });
  return (
    <section className={open ? "" : "closed"}>
      <h3 className="sec-head" role="button" aria-expanded={open} onClick={toggle}>
        <span>{title}</span>
        <span className="chev">{open ? "▾" : "▸"}</span>
      </h3>
      {open && children}
    </section>
  );
}

export function Controls({ p, patch, sel, setSel, addPoint, removePoint, setPointColor, setPointSize, randomizePositions, randomizeSizes, randomizeColors, randomizeAll, elPalette, applySwatch, fillFromPalette, counts, setCount, layouts, layout, chooseLayout, extract, randomize, exportPNG }: {
  p: Params;
  patch: (x: Partial<Params>) => void;
  sel: number;
  setSel: (i: number) => void;
  addPoint: () => void;
  removePoint: (i: number) => void;
  setPointColor: (i: number, c: string) => void;
  setPointSize: (i: number, s: number) => void;
  randomizePositions: () => void;
  randomizeSizes: () => void;
  randomizeColors: () => void;
  randomizeAll: () => void;
  elPalette: string[];
  applySwatch: (hex: string) => void;
  fillFromPalette: () => void;
  counts: number[];
  setCount: (n: number) => void;
  layouts: LayoutName[];
  layout: LayoutName;
  chooseLayout: (n: LayoutName) => void;
  extract: () => void;
  randomize: () => void;
  exportPNG: () => void;
}) {
  const effects: EffectMode[] = ["none", "grain", "dither", "halftone", "analog", "scanlines", "fractal"];
  const cur = p.points[sel];
  const spatial = p.gradientMode === "grid" && p.points.length === p.gridW * p.gridH;
  return (
    <aside className="panel">
      <Section id="points" title={<>Color Points · {p.points.length}</>} defaultOpen>
        <div className="point-grid" style={{ gridTemplateColumns: `repeat(${spatial ? p.gridW : 8}, 1fr)` }}>
          {p.points.map((pt, i) => (
            <button key={i} className={"cell" + (i === sel ? " sel" : "")} style={{ background: pt.color }}
              title={`point ${i + 1} · ${pt.color}`} aria-label={`select point ${i + 1}, color ${pt.color}`}
              onClick={() => setSel(i)} />
          ))}
        </div>
        {spatial
          ? <p className="mini" style={{ marginTop: 6 }}>The grid mirrors the canvas — click a cell to select that color point. Arrow keys nudge it (⇧ = coarse).</p>
          : <p className="mini" style={{ marginTop: 6 }}>Freeform points in canvas order — click to select, drag the dots on the canvas to move. Arrow keys nudge (⇧ = coarse).</p>}

        {cur && (
          <div className="pt-detail">
            <input type="color" value={cur.color} aria-label={`point ${sel + 1} color`}
              onChange={(e) => setPointColor(sel, e.target.value)} />
            <span className="hex">{cur.color}</span>
            <span className="xy">x {cur.x.toFixed(2)} · y {cur.y.toFixed(2)}</span>
            <button onClick={() => removePoint(sel)} title="remove this point" aria-label={`remove point ${sel + 1}`}>×</button>
          </div>
        )}
        {cur && (
          <Slider label={`point ${sel + 1} size`} value={cur.size ?? 1} min={0.2} max={3} step={0.05}
            fmt={(v) => v.toFixed(2)} onChange={(v) => setPointSize(sel, v)} />
        )}

        <div className="mini" style={{ marginTop: 10 }}>ElevenLabs swatches — click to apply to point {sel + 1}</div>
        <div className="swatches">
          {elPalette.map((c) => (
            <button key={c} className="swatch" style={{ background: c }} title={c}
              aria-label={`apply ${c} to point ${sel + 1}`} onClick={() => applySwatch(c)} />
          ))}
        </div>
        <button onClick={fillFromPalette} style={{ width: "100%", marginTop: 6 }}>↺ recolor all from EL palette</button>

        <div className="row" style={{ marginTop: 8 }}>
          <button onClick={addPoint}>+ point</button>
          <button onClick={extract} title="Sample the current reference into a 6×4 color grid">⟳ extract from ref</button>
        </div>
      </Section>

      <Section id="randomize" title="Randomize">
        <div className="seg">
          <button onClick={randomizePositions}>positions</button>
          <button onClick={randomizeSizes}>sizes</button>
          <button onClick={randomizeColors}>colors</button>
        </div>
        <button className="primary" style={{ width: "100%", marginTop: 8 }} onClick={randomizeAll}
          title="new layout + colors + grain seed">⟳ randomize all</button>
        <p className="mini">Positions &amp; sizes randomize in <b>mesh</b> mode. Drag dots on the canvas to move them; double-click to add.</p>
      </Section>

      <Section id="distribution" title="Distribution">
        <label style={{ fontSize: 11, color: "var(--dim)" }}>point count</label>
        <div className="seg" style={{ margin: "6px 0 12px" }}>
          {counts.map((n) => (
            <button key={n} className={p.points.length === n ? "on" : ""} onClick={() => setCount(n)}>{n}</button>
          ))}
        </div>
        <label style={{ fontSize: 11, color: "var(--dim)" }}>layout template</label>
        <div className="layouts">
          {layouts.map((L) => (
            <button key={L} className={layout === L ? "on" : ""} onClick={() => chooseLayout(L)}>{L}</button>
          ))}
        </div>
        <p className="mini">Counts step 4 → 32. <b>grid</b> keeps the smooth bilinear field; the others scatter points (mesh) into ElevenLabs-style distributions.</p>
      </Section>

      <Section id="gradient" title="Gradient">
        <div className="seg" style={{ marginBottom: 10 }}>
          <button className={p.gradientMode === "grid" ? "on" : ""} onClick={() => patch({ gradientMode: "grid" })}>grid {p.gridW}×{p.gridH}</button>
          <button className={p.gradientMode === "mesh" ? "on" : ""} onClick={() => patch({ gradientMode: "mesh" })}>mesh</button>
        </div>
        {p.gradientMode === "mesh" && (
          <Slider label="blend softness" value={p.power} min={0.6} max={8} step={0.1} fmt={(v) => v.toFixed(1)} onChange={(v) => patch({ power: v })} />
        )}
        <Slider label="organic flow" value={p.flow} min={0} max={1} step={0.01} fmt={(v) => v.toFixed(2)} onChange={(v) => patch({ flow: v })} />
        {p.flow > 0 && (
          <Slider label="warp scale" value={p.warpScale ?? 3} min={0.5} max={8} step={0.1} fmt={(v) => v.toFixed(1)} onChange={(v) => patch({ warpScale: v })} />
        )}
        <div className="row"><label>base color</label><input type="color" value={p.bg} aria-label="base color" onChange={(e) => patch({ bg: e.target.value })} /></div>
      </Section>

      <Section id="texture" title="Texture" defaultOpen>
        <div className="effects">
          {effects.map((e) => (
            <button key={e} className={p.effect === e ? "on" : ""} onClick={() => patch({ effect: e })}>{e}</button>
          ))}
        </div>
        {p.effect !== "none" && (
          <Slider label="amount" value={p.amount} min={0} max={1} step={0.01} fmt={(v) => v.toFixed(2)} onChange={(v) => patch({ amount: v })} />
        )}
        {(p.effect === "grain" || p.effect === "analog" || p.effect === "scanlines" || p.effect === "fractal") && (
          <Slider label={p.effect === "scanlines" ? "line spacing" : p.effect === "fractal" ? "cloud scale" : "grain size"}
            value={p.grainScale} min={1} max={14} step={0.5} fmt={(v) => v.toFixed(1)} onChange={(v) => patch({ grainScale: v })} />
        )}
        {(p.effect === "halftone" || p.effect === "scanlines") && (
          <Slider label="angle" value={p.halftoneAngle} min={0} max={90} step={1} fmt={(v) => v + "°"} onChange={(v) => patch({ halftoneAngle: v })} />
        )}
        {p.effect === "halftone" && (
          <Slider label="cell size" value={p.halftoneSize} min={2} max={30} step={1} fmt={(v) => v + "px"} onChange={(v) => patch({ halftoneSize: v })} />
        )}
        {p.effect === "dither" && (
          <Slider label="levels" value={p.levels} min={2} max={16} step={1} onChange={(v) => patch({ levels: v })} />
        )}
        {p.effect === "grain" && (
          <div className="row"><label>monochrome grain</label>
            <button className={p.mono ? "primary" : ""} onClick={() => patch({ mono: !p.mono })}>{p.mono ? "mono" : "rgb"}</button>
          </div>
        )}
        {(p.effect === "grain" || p.effect === "analog") && (
          <Slider label="noise bias (shadow↔light)" value={p.noiseBias ?? 0} min={-1} max={1} step={0.05} fmt={(v) => v.toFixed(2)} onChange={(v) => patch({ noiseBias: v })} />
        )}
        {p.effect === "analog" && <p className="mini">Stochastic print dither — ink density follows luminance. Pair with <b>monochrome</b> + <b>flow</b> for the halftone look.</p>}
        {p.effect === "fractal" && <p className="mini">Organic fbm cloud mottle — atmospheric texture, not per-pixel grain.</p>}
      </Section>

      <Section id="grain-overlay" title="Grain Overlay">
        <Slider label="overlay amount" value={p.grainOverlay ?? 0} min={0} max={0.6} step={0.01} fmt={(v) => v.toFixed(2)} onChange={(v) => patch({ grainOverlay: v })} />
        {(p.grainOverlay ?? 0) > 0 && (
          <Slider label="overlay grain size" value={p.grainOverlaySize ?? 1.5} min={1} max={10} step={0.5} fmt={(v) => v.toFixed(1) + "px"} onChange={(v) => patch({ grainOverlaySize: v })} />
        )}
        <p className="mini">A fine grain layered on top of <i>any</i> texture (or a clean gradient) — stack it for extra grit.</p>
      </Section>

      <Section id="tone" title="Tone">
        <div className="row"><label>monochrome (B&amp;W)</label>
          <button className={p.desaturate ? "primary" : ""} onClick={() => patch({ desaturate: !p.desaturate })}>{p.desaturate ? "on" : "off"}</button>
        </div>
        <Slider label="blur" value={p.blur ?? 0} min={0} max={40} step={1} fmt={(v) => v + "px"} onChange={(v) => patch({ blur: v })} />
        {(p.blur ?? 0) > 0 && (
          <>
            <div className="seg" style={{ margin: "2px 0 8px" }}>
              <button className={(p.blurMode ?? "gaussian") === "gaussian" ? "on" : ""} onClick={() => patch({ blurMode: "gaussian" })}>gaussian</button>
              <button className={p.blurMode === "motion" ? "on" : ""} onClick={() => patch({ blurMode: "motion" })}>motion</button>
            </div>
            {p.blurMode === "motion" && (
              <Slider label="motion angle" value={p.blurAngle ?? 0} min={0} max={180} step={1} fmt={(v) => v + "°"} onChange={(v) => patch({ blurAngle: v })} />
            )}
          </>
        )}
        <Slider label="contrast" value={p.contrast} min={0.5} max={2.4} step={0.01} fmt={(v) => v.toFixed(2)} onChange={(v) => patch({ contrast: v })} />
        <Slider label="brightness" value={p.brightness} min={-0.3} max={0.3} step={0.01} fmt={(v) => v.toFixed(2)} onChange={(v) => patch({ brightness: v })} />
        <Slider label="vignette (edge fade)" value={p.vignette} min={0} max={0.8} step={0.01} fmt={(v) => v.toFixed(2)} onChange={(v) => patch({ vignette: v })} />
      </Section>

      <Section id="lens-fx" title="Lens FX">
        <Slider label="chromatic aberration" value={p.chroma ?? 0} min={0} max={24} step={0.5} fmt={(v) => v.toFixed(1) + "px"} onChange={(v) => patch({ chroma: v })} />
        {(p.chroma ?? 0) > 0 && (
          <Slider label="split angle" value={p.chromaAngle ?? 0} min={0} max={180} step={1} fmt={(v) => v + "°"} onChange={(v) => patch({ chromaAngle: v })} />
        )}
        <p className="mini">RGB-split fringing — pairs with blur for a glassy / lens look.</p>
      </Section>

      <Section id="output" title="Output">
        <div className="sizes">
          {SIZE_PRESETS.map((s) => (
            <button key={s.label} className={p.width === s.w && p.height === s.h ? "on" : ""}
              title={`${s.w}×${s.h}`} onClick={() => patch({ width: s.w, height: s.h })}>{s.label}</button>
          ))}
        </div>
        <div className="row"><label>width</label><input type="number" value={p.width} style={{ width: 90 }} aria-label="output width" onChange={(e) => patch({ width: Math.max(16, +e.target.value | 0) })} /></div>
        <div className="row"><label>height</label><input type="number" value={p.height} style={{ width: 90 }} aria-label="output height" onChange={(e) => patch({ height: Math.max(16, +e.target.value | 0) })} /></div>
        <div className="row"><label>seed {p.seed.toFixed(0)}</label><button onClick={randomize}>⟳ randomize</button></div>
      </Section>

      <div className="export-bar">
        <span className="dims">{p.width}×{p.height}</span>
        <CopyCSSButton p={p} />
        <button className="primary" onClick={exportPNG}>↓ export PNG</button>
      </div>
    </aside>
  );
}

function CopyCSSButton({ p }: { p: Params }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const copy = async () => {
    const css = paramsToCSS(p);
    try {
      await navigator.clipboard.writeText(css);
    } catch {
      const ta = Object.assign(document.createElement("textarea"), { value: css });
      document.body.appendChild(ta); ta.select();
      document.execCommand("copy"); ta.remove();
    }
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1400);
  };
  return (
    <button onClick={copy} title="copy the current design as a CSS background approximation">
      {copied ? "✓ copied" : "⧉ CSS"}
    </button>
  );
}
