// Colors + distributions derived from the ElevenLabs pricing-card references.

export const EL_WARM = ["#d69165", "#cf8c75", "#b64c3c", "#a54130", "#9c5640"];
export const EL_MID = ["#976789", "#947193", "#533046", "#5660bd"];
export const EL_COOL = ["#5e8fc4", "#2e669e", "#2c5c96", "#182f62", "#504dad", "#676ecb", "#132c4c"];
export const EL_NEUTRAL = ["#dbd2db", "#0b1220", "#fdfdfd"];

// Flat swatch set shown in the UI (warm → mid → cool → neutral)
export const EL_PALETTE = [...EL_WARM, ...EL_MID, ...EL_COOL, ...EL_NEUTRAL];

// counts the user can step through
export const POINT_COUNTS = [4, 8, 16, 25, 32];

export type LayoutName = "grid" | "diagonal" | "corner glow" | "center bloom" | "dual blobs" | "scatter";
export const LAYOUTS: LayoutName[] = ["grid", "diagonal", "corner glow", "center bloom", "dual blobs", "scatter"];

function mulberry32(seed: number) {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function gridDims(count: number): [number, number] {
  const m: Record<number, [number, number]> = { 4: [2, 2], 8: [4, 2], 16: [4, 4], 24: [6, 4], 25: [5, 5], 32: [8, 4] };
  if (m[count]) return m[count];
  const rows = Math.max(1, Math.round(Math.sqrt(count / 1.33)));
  return [Math.ceil(count / rows), rows];
}

export function layoutPositions(name: LayoutName, count: number, seed = 1): { x: number; y: number }[] {
  if (name === "grid") {
    const [cols, rows] = gridDims(count);
    const out: { x: number; y: number }[] = [];
    for (let r = 0; r < rows && out.length < count; r++)
      for (let c = 0; c < cols && out.length < count; c++)
        out.push({ x: cols > 1 ? c / (cols - 1) : 0.5, y: rows > 1 ? r / (rows - 1) : 0.5 });
    return out;
  }
  const rng = mulberry32(seed * 1009 + count * 7);
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0.5;
    let x = 0.5, y = 0.5;
    if (name === "diagonal") { x = t + (rng() - 0.5) * 0.28; y = (1 - t) + (rng() - 0.5) * 0.28; }
    else if (name === "corner glow") { if (i < count * 0.6) { x = rng() * 0.5; y = rng() * 0.5; } else { x = 0.35 + rng() * 0.65; y = 0.35 + rng() * 0.65; } }
    else if (name === "center bloom") { const a = rng() * Math.PI * 2; const rr = i === 0 ? 0 : 0.14 + rng() * 0.42; x = 0.5 + Math.cos(a) * rr * 1.2; y = 0.5 + Math.sin(a) * rr; }
    else if (name === "dual blobs") { if (i % 2 === 0) { x = 0.16 + rng() * 0.24; y = 0.22 + rng() * 0.5; } else { x = 0.6 + rng() * 0.24; y = 0.28 + rng() * 0.5; } }
    else { x = rng(); y = rng(); } // scatter
    out.push({ x: clamp01(x), y: clamp01(y) });
  }
  return out;
}

// Pick an ElevenLabs-flavored color for a position: warm on the left, cool on the right.
export function elColorFor(x: number, rng: () => number): string {
  const pick = (arr: string[]) => arr[Math.floor(rng() * arr.length)];
  if (x < 0.4) return pick(EL_WARM);
  if (x > 0.6) return pick(EL_COOL);
  return pick(EL_MID);
}

export function buildLayout(name: LayoutName, count: number, seed: number, keepColors?: string[]) {
  const pos = layoutPositions(name, count, seed);
  const rng = mulberry32(seed * 31 + count);
  return pos.map((p, i) => ({
    x: +p.x.toFixed(3), y: +p.y.toFixed(3),
    color: keepColors && keepColors[i] ? keepColors[i] : elColorFor(p.x, rng),
    size: 1,
  }));
}
