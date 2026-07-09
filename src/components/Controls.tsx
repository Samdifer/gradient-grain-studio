import type { Params, EffectMode } from "../types";
import type { LayoutName } from "../palettes";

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
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))} />
    </div>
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
  return (
    <aside className="panel">
      <section>
        <h3>Color Points · {p.points.length}</h3>
        <div className="points">
          {p.points.map((pt, i) => (
            <div key={i} className={"pt" + (i === sel ? " sel" : "")} onClick={() => setSel(i)}>
              <span className="sw" style={{ background: pt.color }} />
              <input type="color" value={pt.color} onClick={(e) => e.stopPropagation()}
                onChange={(e) => setPointColor(i, e.target.value)} />
              <span className="xy">{pt.x.toFixed(2)},{pt.y.toFixed(2)} · s{(pt.size ?? 1).toFixed(1)}</span>
              <button onClick={(e) => { e.stopPropagation(); removePoint(i); }} title="remove">×</button>
            </div>
          ))}
        </div>

        {p.points[sel] && (
          <Slider label={`point ${sel + 1} size`} value={p.points[sel].size ?? 1} min={0.2} max={3} step={0.05}
            fmt={(v) => v.toFixed(2)} onChange={(v) => setPointSize(sel, v)} />
        )}

        <div className="mini" style={{ marginTop: 10 }}>ElevenLabs swatches — click to apply to point {sel + 1}</div>
        <div className="swatches">
          {elPalette.map((c) => (
            <button key={c} className="swatch" style={{ background: c }} title={c} onClick={() => applySwatch(c)} />
          ))}
        </div>
        <button onClick={fillFromPalette} style={{ width: "100%", marginTop: 6 }}>↺ recolor all from EL palette</button>

        <div className="row" style={{ marginTop: 8 }}>
          <button onClick={addPoint}>+ point</button>
          <button onClick={extract} title="Sample the current reference into a 6×4 color grid">⟳ extract from ref</button>
        </div>

        <h3 style={{ marginTop: 16 }}>Randomize</h3>
        <div className="seg">
          <button onClick={randomizePositions}>positions</button>
          <button onClick={randomizeSizes}>sizes</button>
          <button onClick={randomizeColors}>colors</button>
        </div>
        <button className="primary" style={{ width: "100%", marginTop: 8 }} onClick={randomizeAll}>⟳ randomize all (layout + colors + seed)</button>
        <p className="mini">Positions &amp; sizes randomize in <b>mesh</b> mode. Drag dots on the canvas to move them; double-click to add.</p>
      </section>

      <section>
        <h3>Distribution</h3>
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
      </section>

      <section>
        <h3>Gradient</h3>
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
        <div className="row"><label>base color</label><input type="color" value={p.bg} onChange={(e) => patch({ bg: e.target.value })} /></div>
      </section>

      <section>
        <h3>Texture</h3>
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
      </section>

      <section>
        <h3>Grain Overlay</h3>
        <Slider label="overlay amount" value={p.grainOverlay ?? 0} min={0} max={0.6} step={0.01} fmt={(v) => v.toFixed(2)} onChange={(v) => patch({ grainOverlay: v })} />
        {(p.grainOverlay ?? 0) > 0 && (
          <Slider label="overlay grain size" value={p.grainOverlaySize ?? 1.5} min={1} max={10} step={0.5} fmt={(v) => v.toFixed(1) + "px"} onChange={(v) => patch({ grainOverlaySize: v })} />
        )}
        <p className="mini">A fine grain layered on top of <i>any</i> texture (or a clean gradient) — stack it for extra grit.</p>
      </section>

      <section>
        <h3>Tone</h3>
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
      </section>

      <section>
        <h3>Lens FX</h3>
        <Slider label="chromatic aberration" value={p.chroma ?? 0} min={0} max={24} step={0.5} fmt={(v) => v.toFixed(1) + "px"} onChange={(v) => patch({ chroma: v })} />
        {(p.chroma ?? 0) > 0 && (
          <Slider label="split angle" value={p.chromaAngle ?? 0} min={0} max={180} step={1} fmt={(v) => v + "°"} onChange={(v) => patch({ chromaAngle: v })} />
        )}
        <p className="mini">RGB-split fringing — pairs with blur for a glassy / lens look.</p>
      </section>

      <section>
        <h3>Output</h3>
        <div className="row"><label>width</label><input type="number" value={p.width} style={{ width: 90 }} onChange={(e) => patch({ width: Math.max(16, +e.target.value | 0) })} /></div>
        <div className="row"><label>height</label><input type="number" value={p.height} style={{ width: 90 }} onChange={(e) => patch({ height: Math.max(16, +e.target.value | 0) })} /></div>
        <div className="row"><label>seed {p.seed.toFixed(0)}</label><button onClick={randomize}>⟳ randomize</button></div>
        <button className="primary" style={{ width: "100%", marginTop: 10, padding: 11 }} onClick={exportPNG}>↓ export PNG</button>
      </section>
    </aside>
  );
}
