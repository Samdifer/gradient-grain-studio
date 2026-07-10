import type { Params } from "./types";

// CSS can't reproduce the WebGL shader exactly — this emits the closest
// portable approximation: a stack of radial-gradients for the color field
// plus an inline-SVG feTurbulence layer for the grain.
export function paramsToCSS(p: Params): string {
  const layers: string[] = [];

  const grainAmt = (p.effect === "grain" || p.effect === "analog" ? p.amount : 0) + (p.grainOverlay ?? 0);
  if (grainAmt > 0) {
    const freq = Math.min(1, Math.max(0.05, 0.9 / Math.max(1, p.grainScale))).toFixed(2);
    const opacity = Math.min(0.5, grainAmt).toFixed(2);
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 240 240'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='${freq}' numOctaves='2' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(%23n)' opacity='${opacity}'/></svg>`;
    layers.push(`url("data:image/svg+xml,${svg.replace(/</g, "%3C").replace(/>/g, "%3E").replace(/#/g, "%23")}")`);
  }

  for (const pt of p.points) {
    const reach = p.gradientMode === "grid"
      ? 60
      : Math.round(Math.min(95, 30 + 30 * (pt.size ?? 1)));
    layers.push(`radial-gradient(at ${(pt.x * 100).toFixed(0)}% ${(pt.y * 100).toFixed(0)}%, ${pt.color} 0%, transparent ${reach}%)`);
  }

  return [
    `/* AVLY · Gradient + Grain Studio — CSS approximation (grain & blend are close, not pixel-exact) */`,
    `.gradient-grain {`,
    `  background-color: ${p.bg};`,
    `  background-image:`,
    layers.map((l, i) => `    ${l}${i < layers.length - 1 ? "," : ";"}`).join("\n"),
    `}`,
  ].join("\n");
}
