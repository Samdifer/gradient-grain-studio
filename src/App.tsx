import { useEffect, useRef, useState, useCallback } from "react";
import { GLRenderer } from "./renderer";
import type { Params, Point, Preset } from "./types";
import { Controls } from "./components/Controls";
import { Drawer } from "./components/Drawer";
import { EL_PALETTE, POINT_COUNTS, LAYOUTS, buildLayout, gridDims, elColorFor, type LayoutName } from "./palettes";
import { loadFavorites, persistFavorites, type Favorite } from "./storage";
import presetData from "./presets.json";

const PRESETS = presetData as unknown as Preset[];

function nearestColor(pts: Point[], fx: number, fy: number): string {
  let best = pts[0], bd = Infinity;
  for (const p of pts) {
    const d = (p.x - fx) * (p.x - fx) + (p.y - fy) * (p.y - fy);
    if (d < bd) { bd = d; best = p; }
  }
  return best.color;
}

// CSS approximation of a preset's gradient, used when the reference PNG
// isn't present (reference images are not distributed with the repo).
function fallbackThumb(pr: Preset): string {
  const c = (fx: number, fy: number) => nearestColor(pr.points, fx, fy);
  return [
    `radial-gradient(at 15% 20%, ${c(0, 0)}, transparent 60%)`,
    `radial-gradient(at 85% 20%, ${c(1, 0)}, transparent 60%)`,
    `radial-gradient(at 15% 80%, ${c(0, 1)}, transparent 60%)`,
    `radial-gradient(at 85% 80%, ${c(1, 1)}, transparent 60%)`,
    `linear-gradient(135deg, ${c(0.25, 0.25)}, ${c(0.5, 0.5)}, ${c(0.75, 0.75)})`,
  ].join(", ");
}

function PresetThumb({ pr }: { pr: Preset }) {
  const [missing, setMissing] = useState(false);
  if (missing) return <div className="thumb" style={{ background: fallbackThumb(pr) }} title={pr.name} />;
  return <img src={pr.ref} alt={pr.name} onError={() => setMissing(true)} />;
}

function presetToParams(pr: Preset, base?: Partial<Params>): Params {
  const { id, name, ref, ...rest } = pr;
  return { ...rest, width: base?.width ?? 1200, height: base?.height ?? 900, seed: base?.seed ?? 12 } as Params;
}

export function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const glRef = useRef<GLRenderer | null>(null);
  const refImgRef = useRef<HTMLImageElement | null>(null);

  const [presetId, setPresetId] = useState(PRESETS[0].id);
  const [params, setParams] = useState<Params>(() => presetToParams(PRESETS[0]));
  const [sel, setSel] = useState(0);
  const [err, setErr] = useState<string | null>(null);

  const [showRef, setShowRef] = useState(true);
  const [showHandles, setShowHandles] = useState(true);
  const [refOpacity, setRefOpacity] = useState(0);
  const [match, setMatch] = useState<number | null>(null);

  const [layout, setLayout] = useState<LayoutName>("grid");
  const [favorites, setFavorites] = useState<Favorite[]>(() => loadFavorites());
  const [drawerOpen, setDrawerOpen] = useState(false);

  const patch = useCallback((x: Partial<Params>) => setParams((p) => ({ ...p, ...x })), []);

  // init renderer
  useEffect(() => {
    try { glRef.current = new GLRenderer(canvasRef.current!); }
    catch (e: any) { setErr(String(e.message || e)); }
  }, []);

  // load reference image for the active preset
  useEffect(() => {
    const pr = PRESETS.find((x) => x.id === presetId)!;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => { refImgRef.current = img; computeMatch(); };
    img.src = pr.ref;
  }, [presetId]);

  const computeMatch = useCallback(() => {
    const gl = canvasRef.current, ref = refImgRef.current;
    if (!gl || !ref) return;
    const s = 56;
    const ca = Object.assign(document.createElement("canvas"), { width: s, height: s }).getContext("2d")!;
    const cb = Object.assign(document.createElement("canvas"), { width: s, height: s }).getContext("2d")!;
    ca.drawImage(gl, 0, 0, s, s); cb.drawImage(ref, 0, 0, s, s);
    const A = ca.getImageData(0, 0, s, s).data, B = cb.getImageData(0, 0, s, s).data;
    let se = 0;
    for (let i = 0; i < A.length; i += 4) for (let k = 0; k < 3; k++) { const d = (A[i + k] - B[i + k]) / 255; se += d * d; }
    setMatch(Math.max(0, 100 * (1 - Math.sqrt(se / (s * s * 3)))));
  }, []);

  // render on param change
  useEffect(() => {
    const gl = glRef.current; if (!gl) return;
    gl.render(params, params.width, params.height);
    const t = setTimeout(computeMatch, 0);
    return () => clearTimeout(t);
  }, [params, computeMatch]);

  function loadPreset(id: string) {
    const pr = PRESETS.find((x) => x.id === id)!;
    setPresetId(id);
    setParams((p) => presetToParams(pr, p));
    setLayout("grid");
    setSel(0);
  }

  // ---- ElevenLabs swatches ----
  const applySwatch = (hex: string) => { if (params.points[sel]) setPointColor(sel, hex); };
  const fillFromPalette = () => setParams((p) => ({ ...p, points: p.points.map((pt) => ({ ...pt, color: elColorFor(pt.x, Math.random) })) }));

  // ---- point-count + layout templates ----
  const setCount = (n: number) => setParams((p) => {
    const pts = buildLayout(layout, n, p.seed, p.points.map((q) => q.color));
    const [gw, gh] = gridDims(n);
    return { ...p, points: pts, gradientMode: layout === "grid" ? "grid" : "mesh", gridW: gw, gridH: gh };
  });
  const chooseLayout = (name: LayoutName) => { setLayout(name); setParams((p) => {
    const pts = buildLayout(name, p.points.length, p.seed, p.points.map((q) => q.color));
    const [gw, gh] = gridDims(p.points.length);
    return { ...p, points: pts, gradientMode: name === "grid" ? "grid" : "mesh", gridW: gw, gridH: gh };
  }); };

  // ---- favorites ----
  const saveFavorite = () => {
    const name = window.prompt("Name this design:", `Design ${favorites.length + 1}`);
    if (!name) return;
    const gl = canvasRef.current!;
    const t = Object.assign(document.createElement("canvas"), { width: 160, height: 120 });
    t.getContext("2d")!.drawImage(gl, 0, 0, 160, 120);
    const fav: Favorite = { id: String(Date.now()), name, thumb: t.toDataURL("image/jpeg", 0.72), params: JSON.parse(JSON.stringify(params)) };
    const next = [fav, ...favorites]; setFavorites(next); persistFavorites(next); setDrawerOpen(true);
  };
  const loadFavorite = (f: Favorite) => { setParams(f.params); setLayout(f.params.gradientMode === "grid" ? "grid" : layout); setDrawerOpen(false); };
  const deleteFavorite = (id: string) => { const next = favorites.filter((f) => f.id !== id); setFavorites(next); persistFavorites(next); };

  // ---- point editing ----
  const setPointColor = (i: number, c: string) => setParams((p) => {
    const pts = p.points.slice(); pts[i] = { ...pts[i], color: c }; return { ...p, points: pts };
  });
  const addPoint = () => setParams((p) => ({ ...p, gradientMode: "mesh", points: [...p.points, { x: 0.5, y: 0.5, color: "#ffffff" }] }));
  const removePoint = (i: number) => setParams((p) => ({ ...p, points: p.points.filter((_, k) => k !== i) }));
  const setPointSize = (i: number, s: number) => setParams((p) => {
    const pts = p.points.slice(); pts[i] = { ...pts[i], size: s }; return { ...p, gradientMode: "mesh", points: pts };
  });

  // ---- randomization (positions / sizes / colors) ----
  const rnd = (a: number, b: number) => +(a + Math.random() * (b - a)).toFixed(3);
  function hslToHex(h: number, s: number, l: number) {
    s /= 100; l /= 100;
    const k = (n: number) => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = (n: number) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))));
    return "#" + [f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, "0")).join("");
  }
  function randomPalette(n: number) {
    const h0 = Math.random() * 360;
    return Array.from({ length: n }, () => {
      const h = (h0 + (Math.random() * 150 - 75) + (Math.random() < 0.25 ? 180 : 0) + 360) % 360;
      return hslToHex(h, 55 + Math.random() * 35, 34 + Math.random() * 36);
    });
  }
  const randomizePositions = () => setParams((p) => ({ ...p, gradientMode: "mesh", points: p.points.map((pt) => ({ ...pt, x: rnd(0.05, 0.95), y: rnd(0.05, 0.95) })) }));
  const randomizeSizes = () => setParams((p) => ({ ...p, gradientMode: "mesh", points: p.points.map((pt) => ({ ...pt, size: rnd(0.4, 2.2) })) }));
  const randomizeColors = () => setParams((p) => { const pal = randomPalette(p.points.length); return { ...p, points: p.points.map((pt, i) => ({ ...pt, color: pal[i] })) }; });
  const randomizeAll = () => setParams((p) => {
    const pal = randomPalette(p.points.length);
    return { ...p, gradientMode: "mesh", seed: Math.floor(Math.random() * 1000),
      points: p.points.map((pt, i) => ({ ...pt, x: rnd(0.05, 0.95), y: rnd(0.05, 0.95), size: rnd(0.4, 2.2), color: pal[i] })) };
  });

  const dragging = useRef<number | null>(null);
  const ptFromEvent = (e: React.PointerEvent) => {
    const r = frameRef.current!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  };
  const onHandleDown = (i: number) => (e: React.PointerEvent) => { e.stopPropagation(); dragging.current = i; setSel(i); setParams((p) => p.gradientMode === "grid" ? { ...p, gradientMode: "mesh" } : p); (e.target as Element).setPointerCapture(e.pointerId); };
  const onMove = (e: React.PointerEvent) => {
    if (dragging.current === null) return;
    const { x, y } = ptFromEvent(e); const i = dragging.current;
    setParams((p) => { const pts = p.points.slice(); pts[i] = { ...pts[i], x, y }; return { ...p, points: pts }; });
  };
  const onUp = () => { dragging.current = null; };

  // arrow keys nudge the selected point (shift = coarse); mirrors drag's mesh-mode switch
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      e.preventDefault();
      const step = e.shiftKey ? 0.05 : 0.01;
      const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
      const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
      setParams((p) => {
        const pt = p.points[sel]; if (!pt) return p;
        const pts = p.points.slice();
        pts[sel] = { ...pt, x: Math.min(1, Math.max(0, pt.x + dx)), y: Math.min(1, Math.max(0, pt.y + dy)) };
        return { ...p, gradientMode: "mesh", points: pts };
      });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sel]);
  const onDoubleClick = (e: React.PointerEvent) => {
    const { x, y } = ptFromEvent(e);
    setParams((p) => ({ ...p, points: [...p.points, { x, y, color: p.points[sel]?.color ?? "#ffffff" }] }));
  };

  // extract a 6x4 color grid from the active reference
  const extract = () => {
    const ref = refImgRef.current; if (!ref) return;
    const GX = 6, GY = 4, c = Object.assign(document.createElement("canvas"), { width: GX, height: GY }).getContext("2d")!;
    c.drawImage(ref, 0, 0, GX, GY); const d = c.getImageData(0, 0, GX, GY).data;
    const pts: { x: number; y: number; color: string }[] = [];
    for (let y = 0; y < GY; y++) for (let x = 0; x < GX; x++) {
      const i = (y * GX + x) * 4;
      const hex = "#" + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, "0")).join("");
      pts.push({ x: x / (GX - 1), y: y / (GY - 1), color: hex });
    }
    setParams((p) => ({ ...p, points: pts, gradientMode: "grid", gridW: GX, gridH: GY }));
  };

  const randomize = () => patch({ seed: Math.floor(Math.random() * 1000) });

  const exportPNG = async () => {
    const gl = glRef.current; if (!gl) return;
    const blob = await gl.exportBlob(params);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `avly_${params.effect}_${params.width}x${params.height}_seed${params.seed}.png`;
    a.click(); URL.revokeObjectURL(a.href);
    gl.render(params, params.width, params.height); // restore preview
  };

  const activeRef = PRESETS.find((x) => x.id === presetId)!.ref;

  if (err) return <div style={{ padding: 40, fontFamily: "monospace", color: "#f88" }}>WebGL error: {err}</div>;

  return (
    <div className="app">
      <header className="bar">
        <span className="logo">AVLY</span>
        <span className="sub">Gradient · Grain Studio</span>
        <span className="spacer" />
        <div className="match" style={{ width: 220 }}>
          <span className="badge">match vs ref</span>
          <div className="bar"><i style={{ width: `${match ?? 0}%` }} /></div>
          <span className="pct">{match === null ? "—" : match.toFixed(1) + "%"}</span>
        </div>
        <button className={showHandles ? "" : "primary"} title={showHandles ? "hide the color-point dots to see the artwork clean" : "show the color-point dots"}
          onClick={() => setShowHandles((v) => !v)}>{showHandles ? "◎ hide dots" : "◉ show dots"}</button>
        <button onClick={saveFavorite}>★ save</button>
        <button onClick={() => setDrawerOpen(true)}>library · {favorites.length}</button>
        <button className={showRef ? "primary" : ""} onClick={() => setShowRef((v) => !v)}>compare</button>
      </header>

      <main className="stage">
        <div className="canvas-wrap" onPointerMove={onMove} onPointerUp={onUp}>
          <div className="frame" ref={frameRef} onDoubleClick={onDoubleClick as any}>
            <canvas id="out" ref={canvasRef} />
            {showRef && <div className="ref-overlay" style={{ backgroundImage: `url(${activeRef})`, opacity: refOpacity }} />}
            {showHandles && (
              <div className="handles">
                {params.points.map((pt, i) => (
                  <div key={i} className={"handle" + (i === sel ? " sel" : "")}
                    style={{ left: `${pt.x * 100}%`, top: `${pt.y * 100}%`, background: pt.color }}
                    onPointerDown={onHandleDown(i)} />
                ))}
              </div>
            )}
          </div>
        </div>
        <Controls p={params} patch={patch} sel={sel} setSel={setSel}
          addPoint={addPoint} removePoint={removePoint} setPointColor={setPointColor} setPointSize={setPointSize}
          randomizePositions={randomizePositions} randomizeSizes={randomizeSizes} randomizeColors={randomizeColors} randomizeAll={randomizeAll}
          elPalette={EL_PALETTE} applySwatch={applySwatch} fillFromPalette={fillFromPalette}
          counts={POINT_COUNTS} setCount={setCount} layouts={LAYOUTS} layout={layout} chooseLayout={chooseLayout}
          extract={extract} randomize={randomize} exportPNG={exportPNG} />
      </main>

      <div className="presets">
        <span className="lbl">references</span>
        {PRESETS.map((pr) => (
          <div key={pr.id} className={"preset" + (pr.id === presetId ? " on" : "")} onClick={() => loadPreset(pr.id)}>
            <PresetThumb pr={pr} />
            <div className="name">{pr.name}</div>
          </div>
        ))}
        <span className="spacer" style={{ flex: 1 }} />
        <div className="match" style={{ width: 240 }}>
          <span className="badge">ref overlay</span>
          <input type="range" min={0} max={1} step={0.02} value={refOpacity} onChange={(e) => setRefOpacity(parseFloat(e.target.value))} />
        </div>
      </div>

      <Drawer open={drawerOpen} favorites={favorites} onClose={() => setDrawerOpen(false)} onLoad={loadFavorite} onDelete={deleteFavorite} />
    </div>
  );
}
