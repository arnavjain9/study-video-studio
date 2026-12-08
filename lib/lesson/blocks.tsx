// Basic building blocks: tables, and frames for terminals, browsers and app screenshots. Same rules as the rest of
// the kit: no outer boxes unless the boundary means something, hairlines over borders, the accent only for "now".
import React from "react";
import { useCurrentFrame } from "remotion";
import { useTheme, alpha } from "./theme";
import { lin, smootherstep, stepIndex } from "./motion";

/**
 * A table without a box: header in dim text, hairlines between rows, numbers right-aligned in
 * tabular figures. Rows can arrive on cue and a highlighted row/column can follow the narration.
 *   cols      header labels                       rows   cells (any JSX)
 *   align     per column: "left" | "right" | "center" (default: right for numbers, left otherwise)
 *   at        frame each row arrives (array) or {from, per} for a stagger; omit to show all
 *   hl        [[frame, row]] steps: the band moves to that row (row -1 = none)   hlCol  column index to tint
 *   colW      column widths in px (default: auto)
 */
export const Table: React.FC<{
  cols: React.ReactNode[]; rows: React.ReactNode[][]; align?: ("left" | "right" | "center")[]; size?: number;
  at?: number[] | { from: number; per?: number }; hl?: [number, number][]; hlCol?: number; colW?: number[]; width?: number | string;
  colColors?: (string | undefined)[];
}> = ({ cols, rows, align, size = 32, at, hl, hlCol, colW, width, colColors }) => {
  const f = useCurrentFrame();
  const { c } = useTheme();
  const isNum = (v: React.ReactNode) => typeof v === "number" || (typeof v === "string" && /^[\s$€£−+-]*[\d.,]+\s*%?$/.test(v));
  const al = cols.map((_, j) => align?.[j] ?? (rows.every((r) => isNum(r[j])) ? "right" : "left"));
  const arrive = (i: number) => (at === undefined ? -1e9 : Array.isArray(at) ? at[i] ?? at[at.length - 1] : at.from + i * (at.per ?? 6));
  const hlRow = hl ? (() => { const k = stepIndex(f, hl.map(([t]) => t)); return k < 0 ? -1 : hl[k][1]; })() : -1;
  const tmpl = cols.map((_, j) => (colW?.[j] ? `${colW[j]}px` : "auto")).join(" ");
  const pad = `${Math.round(size * 0.42)}px ${Math.round(size * 0.7)}px`;
  return (
    <div style={{ display: "grid", gridTemplateColumns: tmpl, width, fontVariantNumeric: "tabular-nums", position: "relative" }}>
      {cols.map((h, j) => (
        <div key={j} style={{ padding: pad, fontSize: Math.max(22, size * 0.72), fontWeight: 650, color: c.dim, textAlign: al[j], borderBottom: `2px solid ${c.line}` }}>{h}</div>
      ))}
      {rows.map((r, i) => {
        const p = smootherstep(lin(f, arrive(i), arrive(i) + 12));
        const on = i === hlRow;
        return r.map((cell, j) => (
          <div key={`${i}-${j}`} style={{
            padding: pad, fontSize: size, textAlign: al[j], opacity: p * (hlRow >= 0 && !on ? 0.55 : 1),
            transform: p < 1 ? `translateY(${(1 - p) * 8}px)` : undefined,
            color: on ? c.ink : colColors?.[j] ?? c.text, fontWeight: on ? 650 : j === 0 ? 550 : 450,
            background: on ? alpha(c.accent, 0.14) : hlCol === j ? alpha(c.accent, 0.07) : "transparent",
            borderRadius: on ? (j === 0 ? "10px 0 0 10px" : j === r.length - 1 ? "0 10px 10px 0" : 0) : 0,
            borderBottom: i < rows.length - 1 && !on ? `1px solid ${alpha(c.line, 0.7)}` : "1px solid transparent",
          }}>{cell}</div>
        ));
      })}
    </div>
  );
};

/**
 * A frame for something that lives in a window: a terminal, a browser page, an app screenshot. A slim title bar
 * (the path, URL or app name in mono) and the content; no fake traffic-light buttons.
 */
export const Window: React.FC<{ title?: React.ReactNode; width?: number | string; height?: number | string; children: React.ReactNode; style?: React.CSSProperties; bodyStyle?: React.CSSProperties }> = ({ title, width, height, children, style, bodyStyle }) => {
  const { c, font } = useTheme();
  return (
    <div style={{ position: "relative", background: c.code, borderRadius: 16, width, height, overflow: "hidden", display: "flex", flexDirection: "column", ...style }}>
      {title ? (
        <div style={{ height: 50, flexShrink: 0, display: "flex", alignItems: "center", padding: "0 24px", fontFamily: font.mono, fontSize: 21, color: c.dim, borderBottom: `1px solid ${c.line}`, background: alpha(c.panel, 0.6) }}>{title}</div>
      ) : null}
      <div style={{ flex: 1, position: "relative", overflow: "hidden", borderRadius: title ? "0 0 16px 16px" : 16, ...bodyStyle }}>{children}</div>
      {/* the outline sits above the content: drawn below it, a plot axis or screenshot flush with an edge would square off a corner */}
      <div style={{ position: "absolute", inset: 0, borderRadius: 16, boxShadow: `inset 0 0 0 1.5px ${c.line}`, pointerEvents: "none" }} />
    </div>
  );
};

/**
 * A terminal session: each line is a command (typed out from `at`) or its output (appears when typing ends).
 * lines: [{cmd: "npm run tts demo", at}, {out: "✓ 10 scenes"}, …]. `hl` marks lines (0-based) in the accent.
 */
export const Terminal: React.FC<{ lines: { cmd?: string; out?: string; at?: number; color?: string }[]; title?: React.ReactNode; size?: number; width?: number | string; hl?: number[]; cps?: number }> = ({ lines, title = "zsh", size = 28, width, hl = [], cps = 40 }) => {
  const f = useCurrentFrame();
  const { c, font } = useTheme();
  // timing: a command types at `cps` chars/second from its `at`; output lines follow the command above them
  let t = -1e9;
  const timed = lines.map((l) => {
    const start = l.at ?? t;
    const end = l.cmd ? start + Math.ceil((l.cmd.length / cps) * 30) : start;
    t = end + (l.cmd ? 6 : 2);
    return { ...l, start, end };
  });
  return (
    <Window title={title} width={width} bodyStyle={{ padding: "20px 26px", fontFamily: font.mono, fontSize: size, lineHeight: 1.55 }}>
      {timed.map((l, i) => {
        if (f < l.start) return null;
        const on = hl.includes(i);
        if (l.cmd !== undefined) {
          const n = Math.floor(lin(f, l.start, l.end) * l.cmd.length);
          const typing = f < l.end;
          return (
            <div key={i} style={{ whiteSpace: "pre", color: c.ink }}>
              <span style={{ color: c.accent }}>$ </span>{l.cmd.slice(0, n)}
              {typing || i === timed.length - 1 ? <span style={{ display: "inline-block", width: "0.55em", height: "1.05em", verticalAlign: "-0.15em", background: alpha(c.ink, Math.floor(f / 15) % 2 || typing ? 0.8 : 0) }} /> : null}
            </div>
          );
        }
        return <div key={i} style={{ whiteSpace: "pre", color: l.color ?? (on ? c.accent : c.dim), fontWeight: on ? 650 : 400, opacity: lin(f, l.start, l.start + 6) }}>{l.out}</div>;
      })}
    </Window>
  );
};
