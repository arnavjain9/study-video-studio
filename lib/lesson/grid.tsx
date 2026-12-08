// The plane under a map: a grid that bends, with the basis arrows riding along. The picture for linear algebra
// (matrices as motions of space, determinants as area, eigenvectors as directions that stay put) and for what a
// neural-network layer does: a matrix (`m`), then an activation (`fn`) that bends the straight lines.
//   const m = track(f, [[0, [1, 0, 0, 1]], [at("stretches"), [2, 0, 0, 1]], [at("shears"), [2, 1, 0, 1]]]);
//   const t = track(f, [[0, 0], [at("activation"), 1, 40]]);
//   <PlaneMap m={m} fn={([x, y]) => [Math.tanh(x), Math.tanh(y)]} t={t} />
import React from "react";
import { useTheme, alpha } from "./theme";
import { Arrow } from "./diagram";

export type Mat2 = number[]; // [a, b, c, d]: x' = a·x + b·y, y' = c·x + d·y. Columns (a, c) and (b, d) are where î and ĵ land.
export type P2 = [number, number];

/** Apply a 2×2 matrix to a point. */
export const apply2 = (m: Mat2, [x, y]: P2): P2 => [m[0] * x + m[1] * y, m[2] * x + m[3] * y];

/** Common activations as plane maps (applied to each coordinate), for PlaneMap `fn`. */
export const act = {
  relu: ([x, y]: P2): P2 => [Math.max(0, x), Math.max(0, y)],
  tanh: ([x, y]: P2): P2 => [Math.tanh(x), Math.tanh(y)],
  sigmoid: ([x, y]: P2): P2 => [1 / (1 + Math.exp(-x)), 1 / (1 + Math.exp(-y))],
};

/**
 * The plane under `m` (a 2×2 matrix, default identity) and then `fn` (any map of the plane), with `fn` blended in by
 * `t` (0 = matrix only, 1 = the full map; animate it with track()). Without `fn` lines stay straight and are drawn
 * as segments; with it they are sampled into curves. The original grid stays as a faint ghost; î / ĵ ride along in
 * `iColor` / `jColor`. `unit` px per unit, centred in a w×h box that takes its size in layout (centres in Split /
 * Center; left/top are offsets); the plane fades out toward the box edges. `vectors` ride along with the grid.
 * `square` shades the unit square's image (its area is the determinant). `p` fades the moving grid in; `basis`
 * (0..1) the arrows. `range` limits the moving grid to [-range, range] (default: enough to fill the box under a
 * stretch or shear; use a small range for maps like tanh that pull far-away points in).
 */
export const PlaneMap: React.FC<{
  m?: Mat2; fn?: (p: P2) => P2; t?: number; range?: number;
  w?: number; h?: number; unit?: number; left?: number; top?: number;
  color?: string; iColor?: string; jColor?: string; p?: number; ghost?: boolean; basis?: number; size?: number;
  vectors?: { v: P2; color?: string; label?: React.ReactNode; o?: number }[];
  square?: { o?: number; color?: string; label?: React.ReactNode };
}> = ({ m = [1, 0, 0, 1], fn, t = 1, range, w = 1000, h = 700, unit = 80, left = 0, top = 0, color, iColor, jColor, p = 1, ghost = true, basis = 1, size = 30, vectors = [], square }) => {
  const { c, font } = useTheme();
  const col = color ?? c.s1, ci = iColor ?? c.s3, cj = jColor ?? c.s5;
  const cx = w / 2, cy = h / 2;
  const curved = !!fn && t > 0.0005;
  const map = (q: P2): P2 => {
    const a = apply2(m, q);
    if (!curved) return a;
    const b = fn!(a);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
  const px = ([x, y]: P2): P2 => [cx + x * unit, cy - y * unit];
  const N = Math.ceil(Math.max(w, h) / 2 / unit) + 1;
  const M = range ?? N * 3; // far enough out that a stretch or shear still fills the box
  const step = M > 8 ? 1 : 0.5;
  const ks: number[] = [];
  for (let k = -M; k <= M + 1e-9; k += step) ks.push(Math.round(k * 2) / 2);
  // a line from a to b in the source plane, mapped: two points if straight, sampled if curved
  const line = (a: P2, b: P2) => {
    const n = curved ? 64 : 1;
    let d = "";
    for (let i = 0; i <= n; i++) {
      const s = i / n;
      const [x, y] = px(map([a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s]));
      d += `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    return d;
  };
  const tip = (v: P2, label: React.ReactNode, colr: string, o: number) => {
    const [x, y] = px(map(v));
    const len = Math.hypot(x - cx, y - cy) || 1;
    return label ? (
      <text x={x + ((x - cx) / len) * 26} y={y + ((y - cy) / len) * 26} fontSize={size} fontWeight={700} fill={colr} opacity={o} textAnchor="middle" dominantBaseline="middle" fontFamily={font.sans} paintOrder="stroke" stroke={c.bg} strokeWidth={6}>{label}</text>
    ) : null;
  };
  const sq = square ? [line([0, 0], [1, 0]), line([1, 0], [1, 1]), line([1, 1], [0, 1]), line([0, 1], [0, 0])].map((d, i) => (i ? d.replace(/^M/, "L") : d)).join("") + "Z" : "";
  const arrow = (v: P2, colr: string, wid: number, o: number) => {
    const [x2, y2] = px(map(v));
    return <Arrow x1={px(map([0, 0]))[0]} y1={px(map([0, 0]))[1]} x2={x2} y2={y2} color={colr} w={wid} o={o} />;
  };
  // the plane fades out toward the box edges, so it reads as an endless plane on the canvas, not a framed panel
  const fadeMask = "radial-gradient(ellipse 50% 50% at 50% 50%, #000 70%, transparent 100%)";
  return (
    <svg width={w} height={h} style={{ position: "relative", display: "block", left, top, overflow: "visible", flexShrink: 0, fontFamily: font.sans, WebkitMaskImage: fadeMask, maskImage: fadeMask }}>
      {ghost ? (
        <g stroke={c.line} strokeWidth={1.5} opacity={0.55}>
          {Array.from({ length: 2 * N + 1 }, (_, i) => i - N).map((k) => <path key={`g${k}`} d={`M${cx + k * unit} 0V${h}M0 ${cy - k * unit}H${w}`} />)}
        </g>
      ) : null}
      <g opacity={p} fill="none">
        {ks.map((k) => (k === 0 ? null : <path key={`v${k}`} d={line([k, -M], [k, M]) + line([-M, k], [M, k])} stroke={alpha(col, Number.isInteger(k) ? 0.55 : 0.28)} strokeWidth={Number.isInteger(k) ? 2 : 1.5} />))}
        <path d={line([0, -M], [0, M]) + line([-M, 0], [M, 0])} stroke={alpha(c.ink, 0.8)} strokeWidth={3} />
        {square ? <path d={sq} fill={alpha(square.color ?? c.s6, 0.22 * (square.o ?? 1))} stroke={square.color ?? c.s6} strokeWidth={3} opacity={square.o ?? 1} /> : null}
      </g>
      {square?.label ? (() => {
        const [x, y] = px(map([0.5, 0.5]));
        return <text x={x} y={y} fontSize={size} fontWeight={700} fill={square.color ?? c.s6} opacity={square.o ?? 1} textAnchor="middle" dominantBaseline="middle" paintOrder="stroke" stroke={c.bg} strokeWidth={6}>{square.label}</text>;
      })() : null}
      {vectors.map((vec, i) => (
        <g key={i}>
          {arrow(vec.v, vec.color ?? c.s2, 5, vec.o ?? 1)}
          {tip(vec.v, vec.label, vec.color ?? c.s2, vec.o ?? 1)}
        </g>
      ))}
      {basis > 0 ? (
        <>
          {arrow([1, 0], ci, 6, basis)}
          {arrow([0, 1], cj, 6, basis)}
          {tip([1, 0], "î", ci, basis)}
          {tip([0, 1], "ĵ", cj, basis)}
        </>
      ) : null}
    </svg>
  );
};

/** The plane under a matrix only (PlaneMap without `fn`); kept for scenes that use the name. */
export const LinearMap = PlaneMap;
