// Shapes that become other shapes: a circle unrolling into a line, a histogram smoothing into a curve, a blob
// collapsing to a point, one region turning into another. The same object turns into the next one instead of a
// cut. Works on any SVG paths: each is resampled into evenly spaced points, closed shapes are rotated (and flipped
// if needed) so their points line up before they blend, so a shape doesn't twist on its way.
//   <Svg><ShapeMorph shapes={[shape.circle(400, 380, 160), shape.rect(240, 300, 320, 160)]} at={[at("circle"), at("box")]} /></Svg>
import React, { useMemo } from "react";
import { getLength, getPointAtLength } from "@remotion/paths";
import { useCurrentFrame } from "remotion";
import { useTheme, alpha, mix } from "./theme";
import { lin, smootherstep, stepIndex } from "./motion";

type P = [number, number];
const N = 160;

const isClosed = (d: string) => /z\s*$/i.test(d.trim());
const resample = (d: string, n = N): P[] => {
  const L = getLength(d);
  const closed = isClosed(d);
  return Array.from({ length: n }, (_, i) => {
    const pt = getPointAtLength(d, (L * i) / (closed ? n : n - 1));
    return [pt?.x ?? 0, pt?.y ?? 0] as P;
  });
};
// rotate (and maybe reverse) b so its points sit closest to a's: the shapes then morph without twisting
const align = (a: P[], b: P[]): P[] => {
  const n = a.length;
  let best = b, bestCost = Infinity;
  for (const cand of [b, [...b].reverse()]) {
    for (let r = 0; r < n; r += 2) {
      let cost = 0;
      for (let i = 0; i < n; i += 4) {
        const q = cand[(i + r) % n];
        cost += (a[i][0] - q[0]) ** 2 + (a[i][1] - q[1]) ** 2;
      }
      if (cost < bestCost) { bestCost = cost; best = cand.slice(r).concat(cand.slice(0, r)); }
    }
  }
  return best;
};
const toD = (pts: P[], closed: boolean) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("") + (closed ? "Z" : "");

/**
 * A shape (SVG path `d`, in the enclosing Svg's pixels) that turns into the next one at each frame in `at`
 * (at[0]: when the first shape draws in, its outline first and then its fill). `colors` per shape (blended as it
 * morphs; default s1); `fill` false for outlines only (open paths are never filled). `dur` frames per morph.
 */
export const ShapeMorph: React.FC<{ shapes: string[]; at: number[]; colors?: string[]; fill?: boolean; w?: number; dur?: number; o?: number }> = ({ shapes, at, colors, fill = true, w = 4, dur = 30, o = 1 }) => {
  const f = useCurrentFrame();
  const { c } = useTheme();
  const pts = useMemo(() => {
    const raw = shapes.map((d) => resample(d));
    const out = [raw[0]];
    for (let i = 1; i < raw.length; i++) out.push(isClosed(shapes[i]) && isClosed(shapes[i - 1]) ? align(out[i - 1], raw[i]) : raw[i]);
    return out;
  }, [shapes.join("|")]);
  const cols = shapes.map((_, i) => colors?.[i] ?? colors?.[colors.length - 1] ?? c.s1);
  // morph i (shape i-1 → i) starts at at[i], but never before the previous one has finished (or the first has drawn)
  const starts: number[] = [];
  at.forEach((v, i) => starts.push(i === 0 ? v : Math.max(v, starts[i - 1] + (i === 1 ? 26 : dur))));
  const k = Math.max(0, stepIndex(f, starts.slice(0, shapes.length)));
  const t = k > 0 ? smootherstep(lin(f, starts[k], starts[k] + dur)) : 1;
  const from = pts[Math.max(0, k - 1)], to = pts[k];
  const cur = from.map(([x, y], i) => [x + (to[i][0] - x) * t, y + (to[i][1] - y) * t] as P);
  const closed = t > 0.5 ? isClosed(shapes[k]) : isClosed(shapes[Math.max(0, k - 1)]);
  const col = mix(cols[Math.max(0, k - 1)], cols[k], t);
  // entrance: outline draws, then the fill fades in
  const draw = lin(f, at[0], at[0] + 24), fillIn = lin(f, at[0] + 14, at[0] + 32);
  if (f < at[0]) return null;
  return (
    <path d={toD(cur, closed)} pathLength={k === 0 && draw < 1 ? 1 : undefined} strokeDasharray={k === 0 && draw < 1 ? "1 1" : undefined} strokeDashoffset={k === 0 && draw < 1 ? 1 - draw : undefined}
      fill={fill && closed ? alpha(col, 0.22 * fillIn) : "none"} stroke={col} strokeWidth={w} strokeLinejoin="round" strokeLinecap="round" opacity={o} />
  );
};

/** Path builders for ShapeMorph (pixels). Closed shapes end in Z. */
export const shape = {
  circle: (cx: number, cy: number, r: number) => `M${cx + r} ${cy}A${r} ${r} 0 1 1 ${cx - r} ${cy}A${r} ${r} 0 1 1 ${cx + r} ${cy}Z`,
  rect: (x: number, y: number, w: number, h: number) => `M${x} ${y}H${x + w}V${y + h}H${x}Z`,
  polygon: (pts: P[]) => toD(pts, true),
  /** an open curve y = fn(x) for x in [x0, x1], mapped to pixels by sx / sy */
  curve: (fn: (x: number) => number, x0: number, x1: number, sx: (x: number) => number, sy: (y: number) => number, n = 80) =>
    toD(Array.from({ length: n + 1 }, (_, i) => { const x = x0 + ((x1 - x0) * i) / n; return [sx(x), sy(fn(x))] as P; }), false),
  /** a closed bar-chart outline (bars of width bw from baseline y0, heights in px), for "histogram becomes a curve" */
  bars: (x0: number, y0: number, bw: number, heights: number[]) =>
    `M${x0} ${y0}` + heights.map((h, i) => `V${y0 - h}H${x0 + (i + 1) * bw}`).join("") + `V${y0}Z`,
};
