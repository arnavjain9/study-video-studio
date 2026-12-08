// Diagram kit: arrows, auto-laid-out flow charts (dagre), neural networks, matrices / heatmaps, trees, and
// memory diagrams (stack / heap objects) for CS courses. All coordinates are content-area pixels unless noted.
import React, { useMemo } from "react";
import dagre from "@dagrejs/dagre";
import { evolvePath, getLength, getPointAtLength } from "@remotion/paths";
import { useCurrentFrame } from "remotion";
import { useTheme, alpha, mix, seriesOf, glow } from "./theme";
import { flash, lin, smootherstep } from "./motion";

/** SVG canvas over the content area (default 1720×760). Put SVG primitives inside. */
export const Svg: React.FC<{ w?: number; h?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ w = 1720, h = 760, children, style }) => {
  const { font } = useTheme();
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", fontFamily: font.sans, ...style }}>
      {children}
    </svg>
  );
};

/** SVG text. */
export const T: React.FC<{ x: number; y: number; children: React.ReactNode; size?: number; color?: string; anchor?: "start" | "middle" | "end"; weight?: number; o?: number; mono?: boolean }> = ({ x, y, children, size = 24, color, anchor = "start", weight = 600, o = 1, mono }) => {
  const { c, font } = useTheme();
  return o <= 0.001 ? null : <text x={x} y={y} fontSize={size} fill={color ?? c.text} textAnchor={anchor} fontWeight={weight} opacity={o} fontFamily={mono ? font.mono : font.sans}>{children}</text>;
};

/**
 * Arrow from (x1,y1) to (x2,y2). `bend` curves it (px sideways). `p` draws it in (0..1). `pulse` (0..1) sends a
 * glowing dot along it: energy has a source and a path. `label` sits at the middle.
 */
export const Arrow: React.FC<{ x1: number; y1: number; x2: number; y2: number; color?: string; p?: number; w?: number; dash?: boolean; bend?: number; head?: number; o?: number; pulse?: number; label?: React.ReactNode; labelSize?: number; dot?: boolean }> = ({
  x1, y1, x2, y2, color, p = 1, w = 4, dash, bend = 0, head = 16, o = 1, pulse, label, labelSize = 20, dot = false,
}) => {
  const { c, font } = useTheme();
  const col = color ?? c.dim;
  if (p <= 0.001 || o <= 0.001) return null;
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const cx = mx + (-(y2 - y1) / len) * bend, cy = my + ((x2 - x1) / len) * bend;
  const d = `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`;
  const L = getLength(d);
  const shorten = head * 0.6;
  const ev = evolvePath(Math.min(1, p) * Math.max(0.01, (L - shorten) / L), d);
  const tip = getPointAtLength(d, L * p) ?? { x: x2, y: y2 };
  const back = getPointAtLength(d, Math.max(0, L * p - 4)) ?? { x: x1, y: y1 };
  const a = Math.atan2(tip.y - back.y, tip.x - back.x);
  const hx = (k: number) => tip.x - head * Math.cos(a + k), hy = (k: number) => tip.y - head * Math.sin(a + k);
  const pu = pulse !== undefined && pulse > 0 && pulse < 1 ? getPointAtLength(d, L * smootherstep(pulse)) : null;
  const mid = getPointAtLength(d, L / 2) ?? { x: mx, y: my };
  return (
    <g opacity={o}>
      {dot ? <circle cx={x1} cy={y1} r={w * 1.4} fill={col} /> : null}
      <path d={d} fill="none" stroke={col} strokeWidth={w} strokeLinecap="round" strokeDasharray={dash ? "10 9" : ev.strokeDasharray} strokeDashoffset={dash ? 0 : ev.strokeDashoffset} opacity={dash ? Math.min(1, p * 2) : 1} />
      <polygon points={`${tip.x},${tip.y} ${hx(0.42)},${hy(0.42)} ${hx(-0.42)},${hy(-0.42)}`} fill={col} />
      {pu ? (
        <>
          <circle cx={pu.x} cy={pu.y} r={w * 4} fill={c.accent} opacity={0.25} />
          <circle cx={pu.x} cy={pu.y} r={w * 1.8} fill={c.accent} />
        </>
      ) : null}
      {label && p > 0.9 ? (
        <text x={mid.x} y={mid.y - 12} fontSize={labelSize} textAnchor="middle" fill={col} fontWeight={700} fontFamily={font.sans} paintOrder="stroke" stroke={c.bg} strokeWidth={6}>{label}</text>
      ) : null}
    </g>
  );
};

/* ================================================================ flow chart (auto layout) */

export type FlowNode = { id: string; label: React.ReactNode; sub?: React.ReactNode; at?: number; color?: string; w?: number; h?: number; shape?: "box" | "pill" | "db" };
/** `back: true` marks a feedback edge (a loop back to an earlier node): it is left out of the layout and drawn as an
 *  arc under (LR) or beside (TB) the row, so cycles don't knock the main flow out of line. */
export type FlowEdge = { from: string; to: string; label?: string; at?: number; dash?: boolean; color?: string; pulseAt?: number; back?: boolean };

/**
 * A flow / pipeline / architecture diagram laid out automatically (dagre): give nodes and edges, not coordinates.
 * `dir` LR (default) or TB. `active` = node id(s) being discussed now (accent ring); `activeAt` = [[frame, id], …]
 * moves the highlight along with the narration. Edges draw in at their `at`; `pulseAt` sends a dot along one.
 * The diagram scales to fit w×h (down as needed, up to `maxScale`).
 */
export const Flow: React.FC<{ nodes: FlowNode[]; edges: FlowEdge[]; dir?: "LR" | "TB"; w?: number; h?: number; active?: string | string[]; activeAt?: [number, string | string[]][]; size?: number; nodeW?: number; nodeH?: number; gapX?: number; gapY?: number; x?: number; y?: number; maxScale?: number }> = ({
  nodes, edges, dir = "LR", w = 1720, h = 760, active, activeAt, size = 28, nodeW = 260, nodeH = 110, gapX = 90, gapY = 50, x = 0, y = 0, maxScale = 1.25,
}) => {
  const f = useCurrentFrame();
  const { c, font } = useTheme();
  const lay = useMemo(() => {
    const g = new dagre.graphlib.Graph();
    g.setGraph({ rankdir: dir, nodesep: dir === "LR" ? gapY : gapX, ranksep: dir === "LR" ? gapX : gapY, marginx: 10, marginy: 10 });
    g.setDefaultEdgeLabel(() => ({}));
    nodes.forEach((n) => g.setNode(n.id, { width: n.w ?? nodeW, height: n.h ?? nodeH }));
    edges.filter((e) => !e.back).forEach((e) => g.setEdge(e.from, e.to));
    dagre.layout(g);
    // leave room for feedback arcs
    const extra = edges.some((e) => e.back) ? 170 : 0;
    const gw = (g.graph().width ?? w) + (dir === "TB" ? extra : 0), gh = (g.graph().height ?? h) + (dir === "LR" ? extra : 0);
    const s = Math.min(maxScale, w / gw, h / gh);
    return { g, s, ox: (w - gw * s) / 2, oy: (h - gh * s) / 2 };
  }, [nodes, edges, dir, w, h, nodeW, nodeH, gapX, gapY, maxScale]);
  let act = active === undefined ? [] : Array.isArray(active) ? active : [active];
  if (activeAt) for (const [k, id] of activeAt) if (f >= k) act = Array.isArray(id) ? id : [id];
  const { g, s, ox, oy } = lay;
  const P = (px: number, py: number) => [ox + px * s, oy + py * s] as const;
  const series = seriesOf(c);
  return (
    <div style={{ position: "relative", left: x, top: y, width: w, height: h, flexShrink: 0 }}>
      <svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        {edges.map((e, i) => {
          if (e.back) {
            const A = g.node(e.from), B = g.node(e.to);
            if (!A || !B) return null;
            const lr = dir === "LR";
            const a = lr ? P(A.x, A.y + A.height / 2) : P(A.x + A.width / 2, A.y);
            const b = lr ? P(B.x, B.y + B.height / 2) : P(B.x + B.width / 2, B.y);
            const at = e.at ?? 0;
            const span = Math.hypot(b[0] - a[0], b[1] - a[1]);
            // bend sign: arc below the row (LR) or to the right of the column (TB)
            const sign = lr ? (b[0] < a[0] ? -1 : 1) : (b[1] < a[1] ? 1 : -1);
            const pulse = e.pulseAt === undefined ? undefined : (f - e.pulseAt) / 30;
            return <Arrow key={i} x1={a[0]} y1={a[1] + (lr ? 6 : 0)} x2={b[0]} y2={b[1] + (lr ? 6 : 0)} bend={sign * Math.min(300, 90 + span * 0.12) * s} p={lin(f, at, at + 18)} color={e.color ?? (act.includes(e.from) && act.includes(e.to) ? c.accent : c.dim)} w={3.5} head={14} dash={e.dash} label={e.label} pulse={pulse} />;
          }
          const pts = g.edge(e.from, e.to)?.points ?? [];
          if (pts.length < 2) return null;
          const a = P(pts[0].x, pts[0].y), b = P(pts[pts.length - 1].x, pts[pts.length - 1].y);
          const at = e.at ?? 0;
          const p = lin(f, at, at + 14);
          const hot = act.includes(e.from) && act.includes(e.to);
          const pulse = e.pulseAt === undefined ? undefined : (f - e.pulseAt) / 24;
          return <Arrow key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} p={p} color={e.color ?? (hot ? c.accent : c.dim)} w={3.5} head={14} dash={e.dash} label={e.label} pulse={pulse} />;
        })}
      </svg>
      {nodes.map((n) => {
        const nd = g.node(n.id);
        if (!nd) return null;
        const [cx, cy] = P(nd.x, nd.y);
        const nw = (n.w ?? nodeW) * s, nh = (n.h ?? nodeH) * s;
        const at = n.at ?? 0;
        const v = lin(f, at, at + 12);
        if (v <= 0.001) return null;
        const on = act.includes(n.id);
        const col = n.color ?? series[0];
        const dimmed = act.length > 0 && !on;
        return (
          <div key={n.id} style={{ position: "absolute", left: cx - nw / 2, top: cy - nh / 2, width: nw, height: nh, boxSizing: "border-box", opacity: v * (dimmed ? 0.5 : 1), transform: `scale(${0.94 + 0.06 * v})`, background: on ? mix(c.panel, col, 0.16) : c.panel, border: `${on ? 2.5 : 1.5}px solid ${on ? c.accent : alpha(col, 0.65)}`, borderRadius: n.shape === "pill" ? nh / 2 : 16, borderBottomLeftRadius: n.shape === "db" ? "50% 18%" : undefined, borderBottomRightRadius: n.shape === "db" ? "50% 18%" : undefined, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", padding: 10, boxShadow: on ? glow(c.accent) : undefined }}>
            <div style={{ fontSize: size * s, fontWeight: 650, color: on ? c.ink : col, lineHeight: 1.15 }}>{n.label}</div>
            {n.sub ? <div style={{ fontSize: size * 0.68 * s, color: c.dim, marginTop: 6, lineHeight: 1.2, fontFamily: font.sans }}>{n.sub}</div> : null}
          </div>
        );
      })}
    </div>
  );
};

/* ================================================================ neural network */

/**
 * A feed-forward network. `layers` = node counts per layer (e.g. [3, 5, 5, 2]). `labels` names each layer under it.
 *   at        frame the network draws in (layer by layer)
 *   forward   [from, to] frames: an activation wave sweeps input → output (lights nodes and edges as it passes)
 *   backward  [from, to] frames: a gradient wave sweeps output → input in the error colour
 *   acts      optional per-layer activations 0..1 (node fill strength); weights: optional per-gap matrices
 *             (rows = from-nodes) in [-1, 1] → edge colour (s1 positive / s2 negative) and width
 *   hl        {layer, node} to ring (the neuron being discussed)
 */
export const NeuralNet: React.FC<{
  layers: number[]; w?: number; h?: number; x?: number; y?: number; labels?: React.ReactNode[]; at?: number;
  forward?: [number, number]; backward?: [number, number]; acts?: number[][]; weights?: number[][][];
  hl?: { layer: number; node: number }[]; r?: number; nodeLabels?: (React.ReactNode | undefined)[][];
}> = ({ layers, w = 1100, h = 600, x = 0, y = 0, labels, at = 0, forward, backward, acts, weights, hl = [], r, nodeLabels }) => {
  const f = useCurrentFrame();
  const { c, font } = useTheme();
  const L = layers.length;
  const maxN = Math.max(...layers);
  const R = r ?? Math.min(34, (h - 60) / maxN / 2.6);
  const lx = (l: number) => R + 10 + (l * (w - 2 * R - 20)) / Math.max(1, L - 1);
  const ny = (l: number, i: number) => {
    const n = layers[l];
    const gap = Math.min((h - 70) / maxN, 3.2 * R);
    return (h - 50) / 2 + (i - (n - 1) / 2) * gap;
  };
  // wave position in "layer units": 0 = input layer … L-1 = output
  const fw = forward ? (L - 1 + 0.6) * lin(f, forward[0], forward[1]) - 0.3 : -9;
  const bw = backward ? L - 1 - (L - 1 + 0.6) * lin(f, backward[0], backward[1]) + 0.3 : 99;
  const lit = (pos: number) => (forward && f >= forward[0] ? Math.max(0, 1 - Math.abs(fw - pos) / 0.55) : 0);
  const grad = (pos: number) => (backward && f >= backward[0] && f <= backward[1] + 20 ? Math.max(0, 1 - Math.abs(bw - pos) / 0.55) : 0);
  const done = (pos: number) => (forward && f >= forward[0] && fw >= pos ? 1 : 0);
  const appear = (l: number) => lin(f, at + l * 6, at + l * 6 + 14);
  return (
    <div style={{ position: "relative", left: x, top: y, width: w, height: h, flexShrink: 0 }}>
      <svg width={w} height={h} style={{ overflow: "visible" }}>
        {layers.slice(0, -1).map((n, l) =>
          Array.from({ length: n }, (_, i) =>
            Array.from({ length: layers[l + 1] }, (_, j) => {
              const wt = weights?.[l]?.[i]?.[j];
              const base = wt === undefined ? c.line : wt >= 0 ? c.s1 : c.s2;
              const glow = lit(l + 0.5), gd = grad(l + 0.5);
              const col = gd > 0.05 ? mix(base, c.err, gd) : glow > 0.05 ? mix(base, c.accent, glow) : base;
              const sw = wt === undefined ? 1.6 + 2 * Math.max(glow, gd) : 1 + 4 * Math.abs(wt);
              const o = appear(l + 1) * (wt === undefined ? 0.9 : 0.35 + 0.65 * Math.abs(wt));
              return <line key={`${l}-${i}-${j}`} x1={lx(l)} y1={ny(l, i)} x2={lx(l + 1)} y2={ny(l + 1, j)} stroke={col} strokeWidth={sw} opacity={o} />;
            }),
          ),
        )}
        {layers.map((n, l) =>
          Array.from({ length: n }, (_, i) => {
            const a = acts?.[l]?.[i];
            const on = done(l);
            const fill = a !== undefined && on ? mix(c.panel, c.accent, a) : lit(l) > 0.05 ? mix(c.panel, c.accent, lit(l)) : c.panel;
            const ring = hl.some((q) => q.layer === l && q.node === i);
            const gd = grad(l);
            return (
              <g key={`${l}-${i}`} opacity={appear(l)}>
                {ring ? <circle cx={lx(l)} cy={ny(l, i)} r={R + 9} fill="none" stroke={c.accent} strokeWidth={4} /> : null}
                <circle cx={lx(l)} cy={ny(l, i)} r={R} fill={fill} strokeOpacity={0.9} stroke={gd > 0.05 ? mix(c.s1, c.err, gd) : l === 0 ? c.s3 : l === L - 1 ? c.s4 : c.s1} strokeWidth={3} />
                {nodeLabels?.[l]?.[i] !== undefined ? <text x={lx(l)} y={ny(l, i) + R * 0.32} fontSize={R * 0.85} textAnchor="middle" fontWeight={700} fill={c.text} fontFamily={font.mono}>{nodeLabels[l][i]}</text> : null}
              </g>
            );
          }),
        )}
        {labels?.map((lb, l) => (
          <text key={l} x={lx(l)} y={h - 8} fontSize={22} textAnchor="middle" fill={c.dim} fontWeight={700} fontFamily={font.sans} opacity={appear(l)}>{lb}</text>
        ))}
      </svg>
    </div>
  );
};

/* ================================================================ matrix / heatmap */

/**
 * A grid of numbers or a heatmap (attention maps, weight matrices, confusion matrices, payoff tables).
 *   values     rows × cols numbers (or strings)       heat  colour cells by value (min..max → panel..color)
 *   rowLabels / colLabels                            hl    cells [[r, c], …] to ring; hlRow / hlCol bands
 *   at         reveal; `sweep` reveals cell by cell row-major from `at` (frames per cell)
 *   flashAt    {[ "r,c" ]: frame} flash a cell when it changes
 */
export const Matrix: React.FC<{
  values: (number | string)[][]; cell?: number; heat?: boolean; color?: string; min?: number; max?: number; decimals?: number;
  rowLabels?: React.ReactNode[]; colLabels?: React.ReactNode[]; hl?: [number, number][]; hlRow?: number; hlCol?: number;
  at?: number; sweep?: number; showValues?: boolean; size?: number; flashAt?: Record<string, number>; title?: React.ReactNode; labelW?: number;
}> = ({ values, cell = 72, heat = false, color, min, max, decimals = 2, rowLabels, colLabels, hl = [], hlRow, hlCol, at = 0, sweep, showValues = true, size, flashAt = {}, title, labelW = 110 }) => {
  const f = useCurrentFrame();
  const { c, font } = useTheme();
  const col = color ?? c.s1;
  const nums = values.flat().filter((v): v is number => typeof v === "number");
  const lo = min ?? Math.min(...nums, 0), hi = max ?? Math.max(...nums, 1);
  const fs = size ?? cell * 0.3;
  const cols = values[0]?.length ?? 0;
  return (
    <div style={{ display: "inline-block", opacity: lin(f, at, at + 10) }}>
      {title ? <div style={{ fontSize: 24, color: c.dim, fontWeight: 600, marginBottom: 12, marginLeft: rowLabels ? labelW : 0 }}>{title}</div> : null}
      {colLabels ? (
        <div style={{ display: "flex", marginLeft: rowLabels ? labelW : 0 }}>
          {colLabels.map((l, j) => <div key={j} style={{ width: cell, textAlign: "center", fontFamily: font.mono, fontSize: Math.min(22, cell * 0.3), color: hlCol === j ? c.accent : c.dim, fontWeight: 700, paddingBottom: 6 }}>{l}</div>)}
        </div>
      ) : null}
      {values.map((row, i) => (
        <div key={i} style={{ display: "flex", alignItems: "center" }}>
          {rowLabels ? <div style={{ width: labelW, textAlign: "right", paddingRight: 12, boxSizing: "border-box", fontFamily: font.mono, fontSize: Math.min(22, cell * 0.3), color: hlRow === i ? c.accent : c.dim, fontWeight: 700 }}>{rowLabels[i]}</div> : null}
          {row.map((v, j) => {
            const k = i * cols + j;
            const cv = sweep ? lin(f, at + k * sweep, at + k * sweep + 6) : 1;
            const t = typeof v === "number" ? (v - lo) / Math.max(1e-9, hi - lo) : 0;
            const bg = heat && typeof v === "number" ? mix(c.panel, col, Math.max(0, Math.min(1, t))) : c.panel;
            const ring = hl.some(([a, b]) => a === i && b === j);
            const band = hlRow === i || hlCol === j;
            const fl = flash(f, flashAt[`${i},${j}`], 24);
            const txt = heat && t > 0.55 ? c.bg : c.text;
            return (
              <div key={j} style={{ width: cell, height: cell, boxSizing: "border-box", border: `2px solid ${c.bg}`, background: fl > 0 ? mix(bg, c.accent, fl) : bg, outline: ring ? `4px solid ${c.accent}` : band ? `2px solid ${alpha(c.accent, 0.7)}` : undefined, outlineOffset: -3, position: "relative", zIndex: ring ? 2 : band ? 1 : 0, opacity: cv, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: font.mono, fontSize: fs, fontWeight: 600, color: txt }}>
                {showValues ? (typeof v === "number" ? v.toFixed(decimals) : v) : null}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
};

/* ================================================================ trees (auto layout) */

export type TreeData = { label: React.ReactNode; id?: string; children?: (TreeData | null)[]; color?: string; at?: number };

/**
 * A tree laid out automatically (BSTs, decision trees, game trees, recursion). `null` children draw a small
 * empty leaf. `path` = ids to highlight (search path, best move); `pathAt` frame it lights; `active` one id.
 */
export const Tree: React.FC<{ data: TreeData; w?: number; h?: number; x?: number; y?: number; r?: number; path?: string[]; pathAt?: number; active?: string; size?: number; at?: number }> = ({ data, w = 1000, h = 600, x = 0, y = 0, r = 36, path = [], pathAt = 0, active, size, at = 0 }) => {
  const f = useCurrentFrame();
  const { c, font } = useTheme();
  type N = { d: TreeData | null; depth: number; x: number; kids: N[] };
  const { root, depth, leaves } = useMemo(() => {
    let leaf = 0, maxD = 0;
    const build = (d: TreeData | null, depth: number): N => {
      maxD = Math.max(maxD, depth);
      const kids = d?.children?.length ? d.children.map((k) => build(k, depth + 1)) : [];
      const xx = kids.length ? (kids[0].x + kids[kids.length - 1].x) / 2 : leaf++;
      return { d, depth, x: xx, kids };
    };
    const root = build(data, 0);
    return { root, depth: maxD, leaves: leaf };
  }, [data]);
  const px = (v: number) => r + 10 + (v / Math.max(1, leaves - 1)) * (w - 2 * r - 20);
  const py = (d: number) => r + 10 + (d / Math.max(1, depth)) * (h - 2 * r - 20);
  const on = lin(f, pathAt, pathAt + 12);
  const out: React.ReactNode[] = [];
  const walk = (n: N, key: string) => {
    n.kids.forEach((k, i) => {
      const hot = n.d?.id && k.d?.id && path.includes(n.d.id) && path.includes(k.d.id);
      const a = Math.atan2(py(k.depth) - py(n.depth), px(k.x) - px(n.x));
      const rr = k.d ? r : 14;
      const kv = lin(f, k.d?.at ?? at, (k.d?.at ?? at) + 12);
      out.push(<line key={`e${key}-${i}`} x1={px(n.x) + r * Math.cos(a)} y1={py(n.depth) + r * Math.sin(a)} x2={px(k.x) - rr * Math.cos(a)} y2={py(k.depth) - rr * Math.sin(a)} stroke={hot ? mix(c.line, c.accent, on) : c.line} strokeWidth={hot ? 3 + 3 * on : 3} opacity={kv} />);
      walk(k, `${key}-${i}`);
    });
    const v = lin(f, n.d?.at ?? at, (n.d?.at ?? at) + 12);
    if (!n.d) {
      out.push(<rect key={`n${key}`} x={px(n.x) - 18} y={py(n.depth) - 12} width={36} height={24} rx={6} fill={c.panel2} stroke={c.line} strokeWidth={2} opacity={v} />);
      return;
    }
    const isP = n.d.id !== undefined && path.includes(n.d.id);
    const isA = active !== undefined && n.d.id === active;
    out.push(
      <g key={`n${key}`} opacity={v}>
        {isA ? <circle cx={px(n.x)} cy={py(n.depth)} r={r + 9} fill="none" stroke={c.accent} strokeWidth={4} /> : null}
        <circle cx={px(n.x)} cy={py(n.depth)} r={r} fill={isP ? mix(c.panel, c.accent, 0.25 * on) : c.panel} stroke={isP ? mix(n.d.color ?? c.s3, c.accent, on) : n.d.color ?? c.s3} strokeWidth={3} />
        <text x={px(n.x)} y={py(n.depth) + (size ?? r * 0.75) * 0.35} fontSize={size ?? r * 0.75} textAnchor="middle" fontWeight={700} fill={c.text} fontFamily={font.mono}>{n.d.label}</text>
      </g>,
    );
  };
  walk(root, "0");
  return (
    <div style={{ position: "relative", left: x, top: y, width: w, height: h, flexShrink: 0 }}>
      <svg width={w} height={h} style={{ overflow: "visible" }}>{out}</svg>
    </div>
  );
};

/* ================================================================ memory diagrams (CS) */

/** A heap object: title strip + [name, value] field rows. Value "•" draws a pointer dot (arrows start at fieldY). */
export const Obj: React.FC<{ x: number; y: number; w?: number; title: string; fields?: [string, React.ReactNode][]; color?: string; o?: number; hi?: number; size?: number; rowH?: number; ghost?: boolean }> = ({ x, y, w = 240, title, fields = [], color, o = 1, hi, size = 24, rowH = 46, ghost }) => {
  const { c, font } = useTheme();
  const col = color ?? c.s3;
  if (o <= 0.001) return null;
  const th = 40, h = th + fields.length * rowH;
  const clip = `obj-${Math.round(x)}-${Math.round(y)}-${title.replace(/[^\w-]/g, "")}`;
  return (
    <g opacity={o} fontFamily={font.mono}>
      <defs><clipPath id={clip}><rect x={x} y={y} width={w} height={h} rx={10} /></clipPath></defs>
      <rect x={x} y={y} width={w} height={h} rx={10} fill={ghost ? c.panel2 : c.panel} />
      {/* header strip and highlight are clipped to the rounded box, so every corner stays round (a title-only box too) */}
      <g clipPath={`url(#${clip})`}>
        <rect x={x} y={y} width={w} height={th} fill={col} />
        {hi !== undefined && hi < fields.length ? <rect x={x} y={y + th + hi * rowH} width={w} height={rowH} fill={alpha(c.accent, 0.33)} /> : null}
      </g>
      <rect x={x} y={y} width={w} height={h} rx={10} fill="none" stroke={col} strokeWidth={3} strokeDasharray={ghost ? "8 6" : undefined} />
      <text x={x + 14} y={y + 28} fontSize={20} fill={c.bg} fontWeight={700}>{title}</text>
      {fields.map(([k, v], i) => (
        <g key={i}>
          {i ? <line x1={x} x2={x + w} y1={y + th + i * rowH} y2={y + th + i * rowH} stroke={c.line} strokeWidth={2} /> : null}
          <text x={x + 14} y={y + th + i * rowH + rowH * 0.64} fontSize={size * 0.82} fill={c.dim}>{k}</text>
          {v === "•" ? <circle cx={x + w - 30} cy={y + th + i * rowH + rowH / 2} r={7} fill={col} /> : <text x={x + w - 16} y={y + th + i * rowH + rowH * 0.66} fontSize={size} fill={c.text} fontWeight={700} textAnchor="end">{v}</text>}
        </g>
      ))}
    </g>
  );
};
/** y-centre of field row i of an Obj placed at y. */
export const fieldY = (y: number, i: number, rowH = 46) => y + 40 + i * rowH + rowH / 2;

/** A named variable slot (stack). value "•" = pointer dot at the right edge (x + w - 24). */
export const Var: React.FC<{ x: number; y: number; name: string; value?: React.ReactNode; w?: number; o?: number; hi?: boolean; color?: string }> = ({ x, y, name, value = "•", w = 200, o = 1, hi, color }) => {
  const { c, font } = useTheme();
  const col = color ?? c.s1;
  if (o <= 0.001) return null;
  return (
    <g opacity={o} fontFamily={font.mono}>
      <text x={x - 14} y={y + 31} fontSize={26} fill={col} fontWeight={700} textAnchor="end">{name}</text>
      <rect x={x} y={y} width={w} height={46} rx={8} fill={hi ? alpha(c.accent, 0.33) : c.panel} stroke={col} strokeWidth={3} />
      {value === "•" ? <circle cx={x + w - 24} cy={y + 23} r={7} fill={c.s3} /> : <text x={x + w / 2} y={y + 32} fontSize={24} textAnchor="middle" fill={c.text} fontWeight={700}>{value}</text>}
    </g>
  );
};

/** Dashed region with a label (Stack, Heap, Environment, Agent / Environment…). */
export const Region: React.FC<{ x: number; y: number; w: number; h: number; label: string; color?: string; o?: number }> = ({ x, y, w, h, label, color, o = 1 }) => {
  const { c, font } = useTheme();
  const col = color ?? c.dim;
  return o <= 0.001 ? null : (
    <g opacity={o}>
      <rect x={x} y={y} width={w} height={h} rx={14} fill="none" stroke={col} strokeWidth={2} strokeDasharray="6 6" />
      <text x={x + 18} y={y + 32} fontSize={24} fill={col} fontWeight={650} fontFamily={font.sans}>{label}</text>
    </g>
  );
};

/**
 * A row of cells (arrays, sequences, tokens). `cursor` draws a caret under that index (fractional glides);
 * `hi` tints indices; `crossed` greys them; `okIdx` greens them; `empty` dashes them.
 */
export const Cells: React.FC<{ values: React.ReactNode[]; cell?: number; cursor?: number | null; cursorLabel?: React.ReactNode; hi?: number[]; hiColor?: string; crossed?: number[]; okIdx?: number[]; indices?: boolean; color?: string; size?: number; empty?: number[]; wide?: boolean }> = ({ values, cell = 90, cursor = null, cursorLabel, hi = [], hiColor, crossed = [], okIdx = [], indices = true, color, size, empty = [], wide }) => {
  const { c, font } = useTheme();
  const col = color ?? c.s3;
  const hic = hiColor ?? c.accent;
  const fs = size ?? cell * 0.36;
  const cw = wide ? undefined : cell;
  return (
    <div style={{ position: "relative", display: "inline-block", paddingBottom: cursor !== null ? 74 : 0 }}>
      <div style={{ display: "flex" }}>
        {values.map((v, i) => {
          const h = hi.includes(i), x = crossed.includes(i), o = okIdx.includes(i), e = empty.includes(i);
          return (
            <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <div style={{ minWidth: cw, width: cw, height: cell, padding: wide ? "0 16px" : 0, boxSizing: "border-box", border: `3px ${e ? "dashed" : "solid"} ${o ? c.ok : h ? hic : col}`, marginLeft: i ? -3 : 0, background: o ? c.okT : h ? alpha(hic, 0.15) : x ? c.panel2 : c.panel, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: font.mono, fontSize: fs, fontWeight: 600, color: x ? c.dim : c.text, textDecoration: x ? "line-through" : undefined, position: "relative", zIndex: h || o ? 1 : 0, whiteSpace: "nowrap" }}>{v}</div>
              {indices ? <div style={{ fontFamily: font.mono, fontSize: 18, color: c.dim, marginTop: 6 }}>{i}</div> : null}
            </div>
          );
        })}
      </div>
      {cursor !== null && !wide ? (
        <div style={{ position: "absolute", left: cursor * (cell - 3) + cell / 2 - 60, top: cell + (indices ? 30 : 6), width: 120, display: "flex", flexDirection: "column", alignItems: "center" }}>
          <svg width={30} height={22} viewBox="0 0 30 22"><polygon points="15,0 30,22 0,22" fill={c.accent} /></svg>
          {cursorLabel ? <div style={{ fontFamily: font.mono, fontSize: 20, fontWeight: 700, color: c.accent, whiteSpace: "nowrap" }}>{cursorLabel}</div> : null}
        </div>
      ) : null}
    </div>
  );
};
