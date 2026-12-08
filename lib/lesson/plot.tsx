// Plots: function curves, data series, scatter, straight "econ" curves with shifts, bar charts.
// Label lines directly at their ends (no legends), keep ticks sparse, and draw curves in on the keyword.
//
//   <Plot x={[0, 10]} y={[0, 10]} w={900} h={560}>
//     <Axes xLabel="Real GDP" yLabel="Price level" ticks={false} arrows />
//     <Seg a={[1, 9]} b={[9, 1]} label="AD" color={c.s1} p={draw} />
//   </Plot>
import React, { createContext, useContext, useMemo } from "react";
import { scaleLinear, scaleLog, type ScaleLinear } from "d3-scale";
import { line as d3line, curveMonotoneX, curveLinear, area as d3area } from "d3-shape";
import { evolvePath } from "@remotion/paths";
import { useCurrentFrame } from "remotion";
import { useTheme, alpha, seriesOf } from "./theme";
import { lin } from "./motion";
import { Arrow } from "./diagram";

export type Pt = [number, number];
type Ctx = { sx: ScaleLinear<number, number>; sy: ScaleLinear<number, number>; w: number; h: number; x: [number, number]; y: [number, number] };
const PlotCtx = createContext<Ctx | null>(null);
/** Scales of the enclosing <Plot>: sx(dataX) → px, sy(dataY) → px. */
export const usePlot = () => {
  const p = useContext(PlotCtx);
  if (!p) throw new Error("usePlot: use inside <Plot>");
  return p;
};

/**
 * A plotting frame. Data ranges x / y map onto a w × h box, offset by (left, top) from where it sits in layout
 * (top-left of the content area, or centred in a Split column). Children are SVG plot elements (Axes, Fn, Series, Scatter, Seg, Dot, …). `logY` for log scales.
 */
export const Plot: React.FC<{ x: [number, number]; y: [number, number]; w?: number; h?: number; left?: number; top?: number; logY?: boolean; children: React.ReactNode; style?: React.CSSProperties }> = ({ x, y, w = 900, h = 560, left = 90, top = 40, logY, children, style }) => {
  const { font } = useTheme();
  const ctx = useMemo<Ctx>(() => ({ sx: scaleLinear().domain(x).range([0, w]), sy: (logY ? scaleLog() : scaleLinear()).domain(y).range([h, 0]) as ScaleLinear<number, number>, w, h, x, y }), [x[0], x[1], y[0], y[1], w, h, logY]);
  return (
    <PlotCtx.Provider value={ctx}>
      <svg width={w} height={h} style={{ position: "relative", display: "block", left, top, overflow: "visible", fontFamily: font.sans, flexShrink: 0, ...style }}>{children}</svg>
    </PlotCtx.Provider>
  );
};

/**
 * Axes. `ticks` (default true) draws ~5 nice ticks with numbers and light gridlines (`grid`); econ-style schematic
 * graphs use ticks={false} arrows. `p` draws them in. `xTicks` / `yTicks` override tick values; `fmt` formats.
 */
export const Axes: React.FC<{ xLabel?: React.ReactNode; yLabel?: React.ReactNode; ticks?: boolean; grid?: boolean; arrows?: boolean; p?: number; size?: number; xTicks?: number[]; yTicks?: number[]; fmt?: (v: number) => string; nTicks?: number; zeroLines?: boolean }> = ({
  xLabel, yLabel, ticks = true, grid = true, arrows = false, p = 1, size = 26, xTicks, yTicks, fmt = (v) => String(+v.toFixed(3)), nTicks = 5, zeroLines = false,
}) => {
  const { sx, sy, w, h, x, y } = usePlot();
  const { c, font } = useTheme();
  if (p <= 0.001) return null;
  const xt = xTicks ?? sx.ticks(nTicks);
  const yt = yTicks ?? sy.ticks(nTicks);
  // axes cross at 0 if 0 is in range and zeroLines is set, else at the bottom-left
  const ax = zeroLines && x[0] < 0 && x[1] > 0 ? sx(0) : 0;
  const ay = zeroLines && y[0] < 0 && y[1] > 0 ? sy(0) : h;
  const o = Math.min(1, p * 1.5);
  return (
    <g opacity={o}>
      {ticks && grid ? (
        <g>
          {xt.map((t) => <line key={`gx${t}`} x1={sx(t)} x2={sx(t)} y1={0} y2={h} stroke={c.line} strokeWidth={1} opacity={0.7} />)}
          {yt.map((t) => <line key={`gy${t}`} x1={0} x2={w} y1={sy(t)} y2={sy(t)} stroke={c.line} strokeWidth={1} opacity={0.7} />)}
        </g>
      ) : null}
      <line x1={ax} y1={h} x2={ax} y2={h - (h + (arrows ? 20 : 0)) * p} stroke={c.dim} strokeWidth={2.5} strokeLinecap="round" />
      <line x1={0} y1={ay} x2={(w + (arrows ? 20 : 0)) * p} y2={ay} stroke={c.dim} strokeWidth={2.5} strokeLinecap="round" />
      {arrows && p > 0.95 ? (
        <>
          <polygon points={`${ax},${-34} ${ax - 10},${-14} ${ax + 10},${-14}`} fill={c.dim} />
          <polygon points={`${w + 34},${ay} ${w + 14},${ay - 10} ${w + 14},${ay + 10}`} fill={c.dim} />
        </>
      ) : null}
      {ticks ? (
        <g fontFamily={font.mono} fontSize={size * 0.8} fill={c.dim}>
          {xt.map((t) => <text key={`tx${t}`} x={sx(t)} y={ay + size + 8} textAnchor="middle">{fmt(t)}</text>)}
          {yt.map((t) => <text key={`ty${t}`} x={ax - 12} y={sy(t) + size * 0.3} textAnchor="end">{fmt(t)}</text>)}
        </g>
      ) : null}
      {yLabel ? <text x={ax + 14} y={-14} fontSize={size} fill={c.dim} fontWeight={700} fontFamily={font.sans}>{yLabel}</text> : null}
      {xLabel ? <text x={w} y={ay + (ticks ? size * 2.4 + 8 : 40)} fontSize={size} fill={c.dim} fontWeight={700} textAnchor="end" fontFamily={font.sans}>{xLabel}</text> : null}
    </g>
  );
};

/** Label text at the end of a curve, nudged off it, with a halo so it stays legible over gridlines. */
const EndLabel: React.FC<{ x: number; y: number; dx?: number; dy?: number; color: string; size: number; anchor?: "start" | "end" | "middle"; children: React.ReactNode; o?: number }> = ({ x, y, dx = 12, dy = 0, color, size, anchor = "start", children, o = 1 }) => {
  const { c, font } = useTheme();
  return <text x={x + dx} y={y + dy + size * 0.35} fontSize={size} fill={color} fontWeight={800} textAnchor={anchor} fontFamily={font.sans} paintOrder="stroke" stroke={c.bg} strokeWidth={6} opacity={o}>{children}</text>;
};

const pathProps = (d: string, p: number, dash?: boolean) => (dash || p >= 0.999 ? { strokeDasharray: dash ? "12 10" : undefined } : evolvePath(p, d));

/**
 * y = fn(x), sampled over the plot's x range (or `domain`). `p` draws it in left → right. `morph` = {to, t}
 * blends into another function (show a curve changing: training, a shift, a parameter sweep).
 */
export const Fn: React.FC<{ fn: (x: number) => number; color?: string; p?: number; o?: number; w?: number; dash?: boolean; label?: React.ReactNode; labelAt?: number; ldx?: number; ldy?: number; size?: number; domain?: [number, number]; samples?: number; morph?: { to: (x: number) => number; t: number }; fill?: boolean }> = ({
  fn, color, p = 1, o = 1, w = 5, dash, label, labelAt, ldx = 12, ldy = 0, size = 26, domain, samples = 160, morph, fill,
}) => {
  const { sx, sy, x, h } = usePlot();
  const { c } = useTheme();
  const col = color ?? c.s1;
  if (p <= 0.001 || o <= 0.001) return null;
  const [a, b] = domain ?? x;
  const g = (v: number) => (morph ? fn(v) * (1 - morph.t) + morph.to(v) * morph.t : fn(v));
  const pts: Pt[] = Array.from({ length: samples + 1 }, (_, i) => a + ((b - a) * i) / samples).map((v) => [v, g(v)]);
  const [y0, y1] = sy.domain();
  const ok = (q: Pt) => Number.isFinite(q[1]) && q[1] >= Math.min(y0, y1) - (y1 - y0) && q[1] <= Math.max(y0, y1) + (y1 - y0);
  const d = d3line<Pt>().defined(ok).x((q) => sx(q[0])).y((q) => sy(q[1])).curve(curveLinear)(pts) ?? "";
  const la = labelAt ?? b;
  return (
    <g opacity={o}>
      {fill ? <path d={d3area<Pt>().defined(ok).x((q) => sx(q[0])).y0(h).y1((q) => sy(q[1]))(pts) ?? ""} fill={alpha(col, 0.12)} opacity={p} /> : null}
      <path d={d} fill="none" stroke={col} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" {...pathProps(d, p, dash)} opacity={dash ? 0.6 : 1} />
      {label && p > 0.95 ? <EndLabel x={sx(la)} y={sy(g(la))} dx={ldx} dy={ldy} color={col} size={size}>{label}</EndLabel> : null}
    </g>
  );
};

/** A data series (line chart). `smooth` uses a monotone curve. `dots` marks the points. Label sits at the last point. */
export const Series: React.FC<{ data: Pt[]; color?: string; p?: number; o?: number; w?: number; smooth?: boolean; dots?: boolean; dash?: boolean; label?: React.ReactNode; size?: number; ldx?: number; ldy?: number }> = ({ data, color, p = 1, o = 1, w = 5, smooth = true, dots, dash, label, size = 26, ldx = 12, ldy = 0 }) => {
  const { sx, sy } = usePlot();
  const { c } = useTheme();
  const col = color ?? c.s1;
  if (p <= 0.001 || o <= 0.001 || data.length < 2) return null;
  const d = d3line<Pt>().x((q) => sx(q[0])).y((q) => sy(q[1])).curve(smooth ? curveMonotoneX : curveLinear)(data) ?? "";
  const last = data[data.length - 1];
  return (
    <g opacity={o}>
      <path d={d} fill="none" stroke={col} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" {...pathProps(d, p, dash)} />
      {dots ? data.map((q, i) => (i / Math.max(1, data.length - 1) <= p + 1e-6 ? <circle key={i} cx={sx(q[0])} cy={sy(q[1])} r={w + 2} fill={col} stroke={c.bg} strokeWidth={2} /> : null)) : null}
      {label && p > 0.95 ? <EndLabel x={sx(last[0])} y={sy(last[1])} dx={ldx} dy={ldy} color={col} size={size}>{label}</EndLabel> : null}
    </g>
  );
};

/**
 * Scatter points. Each point can carry its own colour (class), label and appear frame; `at` + `gap` staggers
 * them in order. `hl` = indices to ring.
 */
export const Scatter: React.FC<{ points: { x: number; y: number; color?: string; label?: React.ReactNode; at?: number }[]; r?: number; at?: number; gap?: number; hl?: number[]; o?: number; size?: number; shape?: "dot" | "x" }> = ({ points, r = 10, at = 0, gap = 1.5, hl = [], o = 1, size = 22, shape = "dot" }) => {
  const f = useCurrentFrame();
  const { sx, sy } = usePlot();
  const { c, font } = useTheme();
  return (
    <g opacity={o}>
      {points.map((q, i) => {
        const a = q.at ?? at + i * gap;
        const v = lin(f, a, a + 8);
        if (v <= 0.001) return null;
        const col = q.color ?? c.s1;
        const X = sx(q.x), Y = sy(q.y);
        return (
          <g key={i} opacity={v}>
            {hl.includes(i) ? <circle cx={X} cy={Y} r={r + 8} fill="none" stroke={c.accent} strokeWidth={3.5} /> : null}
            {shape === "x" ? <path d={`M${X - r} ${Y - r}L${X + r} ${Y + r}M${X + r} ${Y - r}L${X - r} ${Y + r}`} stroke={col} strokeWidth={4} strokeLinecap="round" /> : <circle cx={X} cy={Y} r={r * (0.6 + 0.4 * v)} fill={col} stroke={c.bg} strokeWidth={2} opacity={0.9} />}
            {q.label ? <text x={X + r + 6} y={Y - r - 2} fontSize={size} fill={col} fontWeight={700} fontFamily={font.sans} paintOrder="stroke" stroke={c.bg} strokeWidth={5}>{q.label}</text> : null}
          </g>
        );
      })}
    </g>
  );
};

/**
 * A straight curve from a to b in data coords (supply/demand, AD/AS, budget lines, decision boundaries).
 * `p` draws a → b. dx / dy shift it (animate them for "the curve shifts right"). `dash` for the old position.
 */
export const Seg: React.FC<{ a: Pt; b: Pt; color?: string; label?: React.ReactNode; labelAt?: "a" | "b"; p?: number; o?: number; dash?: boolean; w?: number; dx?: number; dy?: number; size?: number; lx?: number; ly?: number }> = ({ a, b, color, label, labelAt = "b", p = 1, o = 1, dash, w = 6, dx = 0, dy = 0, size = 28, lx = 0, ly = 0 }) => {
  const { sx, sy } = usePlot();
  const { c } = useTheme();
  const col = color ?? c.s1;
  if (p <= 0.001 || o <= 0.001) return null;
  const A: Pt = [a[0] + dx, a[1] + dy], B: Pt = [b[0] + dx, b[1] + dy];
  const E: Pt = [A[0] + (B[0] - A[0]) * p, A[1] + (B[1] - A[1]) * p];
  const L = labelAt === "b" ? B : A;
  const ang = Math.atan2(sy(B[1]) - sy(A[1]), sx(B[0]) - sx(A[0]));
  const s = labelAt === "b" ? 1 : -1;
  return (
    <g opacity={o}>
      <line x1={sx(A[0])} y1={sy(A[1])} x2={sx(E[0])} y2={sy(E[1])} stroke={col} strokeWidth={w} strokeLinecap="round" strokeDasharray={dash ? "12 10" : undefined} opacity={dash ? 0.5 : 1} />
      {label && p > 0.9 ? <EndLabel x={sx(L[0]) + s * 22 * Math.cos(ang) + lx} y={sy(L[1]) + s * 22 * Math.sin(ang) + ly} dx={0} color={col} size={size} anchor={Math.cos(ang) * s >= 0 ? "start" : "end"} o={dash ? 0.6 : 1}>{label}</EndLabel> : null}
    </g>
  );
};

/** A point with optional dashed guides to the axes and axis value labels (equilibria, optima, readings). */
export const Dot: React.FC<{ at: Pt; color?: string; xLabel?: React.ReactNode; yLabel?: React.ReactNode; label?: React.ReactNode; o?: number; guides?: boolean; r?: number; size?: number; lx?: number; ly?: number; ring?: boolean }> = ({ at, color, xLabel, yLabel, label, o = 1, guides = false, r = 11, size = 24, lx = 16, ly = -16, ring }) => {
  const { sx, sy, h } = usePlot();
  const { c, font } = useTheme();
  const col = color ?? c.ink;
  if (o <= 0.001) return null;
  const X = sx(at[0]), Y = sy(at[1]);
  return (
    <g opacity={o}>
      {guides ? (
        <>
          <line x1={X} y1={Y} x2={X} y2={h} stroke={col} strokeWidth={2.5} strokeDasharray="7 7" opacity={0.6} />
          <line x1={X} y1={Y} x2={0} y2={Y} stroke={col} strokeWidth={2.5} strokeDasharray="7 7" opacity={0.6} />
        </>
      ) : null}
      {ring ? <circle cx={X} cy={Y} r={r + 9} fill="none" stroke={c.accent} strokeWidth={4} /> : null}
      <circle cx={X} cy={Y} r={r} fill={col} stroke={c.bg} strokeWidth={3} />
      {label ? <text x={X + lx} y={Y + ly} fontSize={size} fontWeight={800} fill={col} fontFamily={font.sans} paintOrder="stroke" stroke={c.bg} strokeWidth={5}>{label}</text> : null}
      {xLabel ? <text x={X} y={h + 36} fontSize={size} fontWeight={700} fill={col} textAnchor="middle" fontFamily={font.mono}>{xLabel}</text> : null}
      {yLabel ? <text x={-14} y={Y + 8} fontSize={size} fontWeight={700} fill={col} textAnchor="end" fontFamily={font.mono}>{yLabel}</text> : null}
    </g>
  );
};

/** Arrow between two data points (a shift, a gradient step, a vector). */
export const PArrow: React.FC<{ from: Pt; to: Pt; color?: string; p?: number; o?: number; w?: number; label?: React.ReactNode; bend?: number }> = ({ from, to, color, p = 1, o = 1, w = 5, label, bend }) => {
  const { sx, sy } = usePlot();
  const { c } = useTheme();
  return <Arrow x1={sx(from[0])} y1={sy(from[1])} x2={sx(to[0])} y2={sy(to[1])} color={color ?? c.accent} p={p} o={o} w={w} label={label} bend={bend} />;
};

/** Shaded vertical band x1..x2 (or horizontal with `y`), e.g. an output gap, a confidence region, a regime. */
export const Band: React.FC<{ x1?: number; x2?: number; y1?: number; y2?: number; color?: string; o?: number; label?: React.ReactNode; size?: number }> = ({ x1, x2, y1, y2, color, o = 1, label, size = 22 }) => {
  const { sx, sy, w, h } = usePlot();
  const { c, font } = useTheme();
  const col = color ?? c.err;
  if (o <= 0.001) return null;
  const vert = x1 !== undefined && x2 !== undefined;
  const r = vert ? { x: Math.min(sx(x1!), sx(x2!)), y: 0, width: Math.abs(sx(x2!) - sx(x1!)), height: h } : { x: 0, y: Math.min(sy(y1 ?? 0), sy(y2 ?? 0)), width: w, height: Math.abs(sy(y2 ?? 0) - sy(y1 ?? 0)) };
  return (
    <g opacity={o}>
      <rect {...r} fill={col} opacity={0.12} />
      {label ? <text x={r.x + r.width / 2} y={r.y + 30} fontSize={size} fontWeight={800} fill={col} textAnchor="middle" fontFamily={font.sans}>{label}</text> : null}
    </g>
  );
};

/** Text at data coordinates. */
export const PText: React.FC<{ at: Pt; children: React.ReactNode; color?: string; size?: number; anchor?: "start" | "middle" | "end"; o?: number; weight?: number }> = ({ at, children, color, size = 24, anchor = "middle", o = 1, weight = 700 }) => {
  const { sx, sy } = usePlot();
  const { c, font } = useTheme();
  return o <= 0.001 ? null : <text x={sx(at[0])} y={sy(at[1])} fontSize={size} fill={color ?? c.text} textAnchor={anchor} fontWeight={weight} fontFamily={font.sans} opacity={o} paintOrder="stroke" stroke={c.bg} strokeWidth={5}>{children}</text>;
};

/** Tangent line to fn at x0 (slope from a small central difference): gradients, marginal cost, derivatives. */
export const Tangent: React.FC<{ fn: (x: number) => number; x0: number; len?: number; color?: string; o?: number; w?: number; label?: React.ReactNode }> = ({ fn, x0, len = 2, color, o = 1, w = 4, label }) => {
  const { sx, sy } = usePlot();
  const { c } = useTheme();
  const col = color ?? c.accent;
  if (o <= 0.001) return null;
  const e = 1e-3, m = (fn(x0 + e) - fn(x0 - e)) / (2 * e);
  // keep the drawn length constant in pixels-ish by stepping along x
  const a: Pt = [x0 - len / 2, fn(x0) - (m * len) / 2], b: Pt = [x0 + len / 2, fn(x0) + (m * len) / 2];
  return (
    <g opacity={o}>
      <line x1={sx(a[0])} y1={sy(a[1])} x2={sx(b[0])} y2={sy(b[1])} stroke={col} strokeWidth={w} strokeLinecap="round" />
      <circle cx={sx(x0)} cy={sy(fn(x0))} r={8} fill={col} stroke={c.bg} strokeWidth={3} />
      {label ? <EndLabel x={sx(b[0])} y={sy(b[1])} color={col} size={24}>{label}</EndLabel> : null}
    </g>
  );
};

/* ---------------------------------------------------------------- econ helpers */

/** Intersection of the infinite lines a1→a2 and b1→b2 (data coords). */
export const intersect = (a1: Pt, a2: Pt, b1: Pt, b2: Pt): Pt => {
  const d = (a1[0] - a2[0]) * (b1[1] - b2[1]) - (a1[1] - a2[1]) * (b1[0] - b2[0]);
  if (Math.abs(d) < 1e-9) return a1;
  const t = ((a1[0] - b1[0]) * (b1[1] - b2[1]) - (a1[1] - b1[1]) * (b1[0] - b2[0])) / d;
  return [a1[0] + t * (a2[0] - a1[0]), a1[1] + t * (a2[1] - a1[1])];
};
/** Shift a segment by (dx, dy) data units. */
export const shift = (seg: [Pt, Pt], dx: number, dy = 0): [Pt, Pt] => [[seg[0][0] + dx, seg[0][1] + dy], [seg[1][0] + dx, seg[1][1] + dy]];

/* ---------------------------------------------------------------- bar chart (HTML, self-contained) */

/**
 * Horizontal or vertical bars with values printed on them (direct labels, no y-axis needed). Bars grow from
 * `at`, staggered. `hl` = index to accent; others keep their colour (or `muted` greys them while hl is set).
 */
export const Bars: React.FC<{ data: { label: React.ReactNode; v: number; color?: string }[]; at?: number; max?: number; w?: number; h?: number; horizontal?: boolean; fmt?: (v: number) => string; hl?: number; muted?: boolean; size?: number; gap?: number; labelW?: number }> = ({
  data, at = 0, max, w = 900, h = 520, horizontal = true, fmt = (v) => String(v), hl, muted = true, size = 26, gap = 14, labelW = 260,
}) => {
  const f = useCurrentFrame();
  const { c, font } = useTheme();
  const series = seriesOf(c);
  const m = max ?? Math.max(...data.map((d) => d.v));
  const n = data.length;
  if (horizontal) {
    const bh = (h - gap * (n - 1)) / n;
    return (
      <div style={{ width: w, display: "flex", flexDirection: "column", gap }}>
        {data.map((d, i) => {
          const g = lin(f, at + i * 4, at + i * 4 + 20);
          const col = hl !== undefined && muted && hl !== i ? c.line : i === hl ? c.accent : d.color ?? series[0];
          return (
            <div key={i} style={{ display: "flex", alignItems: "center", height: bh, gap: 16 }}>
              <div style={{ width: labelW, textAlign: "right", fontSize: size, fontWeight: i === hl ? 750 : 500, color: c.text, flexShrink: 0 }}>{d.label}</div>
              <div style={{ flex: 1, height: Math.min(bh, 64), position: "relative" }}>
                <div style={{ width: `${(d.v / m) * 100 * g}%`, height: "100%", background: col, borderRadius: 6 }} />
                <div style={{ position: "absolute", left: `calc(${(d.v / m) * 100 * g}% + 12px)`, top: "50%", transform: "translateY(-50%)", fontFamily: font.sans, fontVariantNumeric: "tabular-nums", fontSize: size * 0.9, fontWeight: 700, color: c.text, opacity: g }}>{fmt(d.v)}</div>
              </div>
            </div>
          );
        })}
      </div>
    );
  }
  const bw = (w - gap * (n - 1)) / n;
  return (
    <div style={{ width: w, height: h, display: "flex", alignItems: "flex-end", gap }}>
      {data.map((d, i) => {
        const g = lin(f, at + i * 4, at + i * 4 + 20);
        const col = hl !== undefined && muted && hl !== i ? c.line : i === hl ? c.accent : d.color ?? series[0];
        return (
          <div key={i} style={{ width: bw, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: "100%" }}>
            <div style={{ fontFamily: font.sans, fontVariantNumeric: "tabular-nums", fontSize: size * 0.9, fontWeight: 700, marginBottom: 8, opacity: g }}>{fmt(d.v)}</div>
            <div style={{ width: "100%", height: `${(d.v / m) * (h - 90) * g}px`, background: col, borderRadius: "6px 6px 0 0" }} />
            <div style={{ fontSize: size * 0.85, marginTop: 10, textAlign: "center", color: c.text, fontWeight: i === hl ? 750 : 500, height: 40 }}>{d.label}</div>
          </div>
        );
      })}
    </div>
  );
};
