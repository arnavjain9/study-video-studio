// Math typesetting with KaTeX. Colour terms with the theme's series so symbols match the diagram:
//   \sa{W} … \sf{x}   series colours s1..s6      \acc{x} accent      \ok{x} / \err{x}
//   \t{name}{…}        a named term: <Tex focus="grad"> dims everything but \t{grad}{…}; <Tex brace={…}> grows a
//                      labelled brace under (or over) it; <Tex ring={…}> draws an outline around it
import React, { useLayoutEffect, useMemo, useRef, useState } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import { continueRender, delayRender, useCurrentFrame } from "remotion";
import { useTheme, type Palette } from "./theme";
import { lin, smootherstep } from "./motion";

// Hold the render until KaTeX's fonts are in, or the first frames measure with fallback glyphs.
let fontsReady = false;
if (typeof document !== "undefined") {
  const h = delayRender("KaTeX fonts");
  Promise.all(["KaTeX_Main", "KaTeX_Math", "KaTeX_Size1", "KaTeX_Size2", "KaTeX_AMS"].map((f) => document.fonts.load(`40px ${f}`)))
    .catch(() => undefined)
    .then(() => { fontsReady = true; continueRender(h); });
}

// KaTeX reads "#" inside a macro as an argument slot, so pass hex colours without it (KaTeX accepts bare hex).
const h = (hex: string) => hex.replace(/^#/, "");
const macros = (c: Palette) => ({
  "\\sa": `\\textcolor{${h(c.s1)}}{#1}`, "\\sb": `\\textcolor{${h(c.s2)}}{#1}`, "\\sc": `\\textcolor{${h(c.s3)}}{#1}`,
  "\\sd": `\\textcolor{${h(c.s4)}}{#1}`, "\\se": `\\textcolor{${h(c.s5)}}{#1}`, "\\sf": `\\textcolor{${h(c.s6)}}{#1}`,
  "\\acc": `\\textcolor{${h(c.accent)}}{#1}`, "\\ok": `\\textcolor{${h(c.ok)}}{#1}`, "\\err": `\\textcolor{${h(c.err)}}{#1}`,
  "\\dimm": `\\textcolor{${h(c.dim)}}{#1}`,
  "\\t": "\\htmlClass{tt-#1}{#2}",
});

let scopeN = 0;

export type TexBrace = { term: string; at: number; label?: React.ReactNode; side?: "under" | "over"; color?: string; out?: number };
export type TexRing = { term: string; at: number; out?: number; color?: string };
type Box = { x: number; y: number; w: number; h: number };

/** Boxes of the \t{name}{} terms inside `root`, in its own (untransformed) pixels. */
const measureTerms = (root: HTMLElement, names: string[]) => {
  const rr = root.getBoundingClientRect();
  const k = rr.width / Math.max(1, root.offsetWidth) || 1;
  const out: Record<string, Box> = {};
  for (const n of names) {
    const els = Array.from(root.querySelectorAll(`.tt-${n}`));
    if (!els.length) continue;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const el of els) {
      // a term's own box can be shorter than its glyphs (KaTeX struts), so take the height from the union with its
      // children; the width from the term itself (a \sqrt's radical is a 400em-wide clipped svg)
      const own = el.getBoundingClientRect();
      x0 = Math.min(x0, own.left); x1 = Math.max(x1, own.right);
      for (const e of [el, ...Array.from(el.querySelectorAll("*"))]) {
        const r = e.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        y0 = Math.min(y0, r.top); y1 = Math.max(y1, r.bottom);
      }
    }
    if (x0 < Infinity) out[n] = { x: (x0 - rr.left) / k, y: (y0 - rr.top) / k, w: (x1 - x0) / k, h: (y1 - y0) / k };
  }
  return out;
};

/** A curly brace across [x0, x1] at height y, its tip `q` px toward `dir` (1 = down). Two halves drawn from the middle out. */
const bracePaths = (x0: number, x1: number, y: number, q: number, dir: 1 | -1) => {
  const mx = (x0 + x1) / 2, yb = y + (dir * q) / 2, yt = y + dir * q;
  const half = (end: number, s: 1 | -1) => `M${mx} ${yt} Q${mx} ${yb} ${mx + s * q} ${yb} L${end - s * q} ${yb} Q${end} ${yb} ${end} ${y}`;
  return [half(x1, 1), half(x0, -1)];
};

/**
 * Typeset TeX. `display` for block equations (default). `size` in px. `at` fades it in. `write` writes it on
 * instead, left to right with a soft edge, starting at that frame and taking `writeDur` frames (default: about 2.5
 * frames per character, 18–60): use it when the narrator builds the equation, `at` when it simply appears.
 * `focus` names a \t{}{} term to emphasise (others dim) from frame `focusAt` (default: immediately).
 * `brace` grows a curly brace under (side "over": above) a \t{name}{} term from frame `at`, with an optional label
 * (text or <M/>), the way 3Blue1Brown names a piece of an equation; `ring` draws a rounded outline around a term
 * (accent by default) to point at it. Both overhang the equation's box: leave room below / around it.
 */
export const Tex: React.FC<{ tex: string; size?: number; display?: boolean; color?: string; at?: number; write?: number; writeDur?: number; focus?: string | string[]; focusAt?: number; brace?: TexBrace | TexBrace[]; ring?: TexRing | TexRing[]; style?: React.CSSProperties }> = ({ tex, size = 48, display = true, color, at, write, writeDur, focus, focusAt = 0, brace, ring, style }) => {
  const { c } = useTheme();
  const f = useCurrentFrame();
  const html = useMemo(
    () => katex.renderToString(tex, { displayMode: display, throwOnError: true, trust: true, strict: "ignore", macros: macros(c), output: "html" }),
    [tex, display, c],
  );
  const scope = useMemo(() => `tex${scopeN++}`, []);
  const fo = focus === undefined ? 0 : lin(f, focusAt, focusAt + 10);
  const names = focus === undefined ? [] : Array.isArray(focus) ? focus : [focus];
  const o = at === undefined ? 1 : lin(f, at, at + 12);
  const y = at === undefined ? 0 : (1 - o) * 16;
  // write-on: a mask whose soft edge (12% wide) sweeps from before the left edge to past the right one
  const wd = writeDur ?? Math.max(18, Math.min(60, Math.round(tex.replace(/\\[a-z]+|[{}\s^_]/gi, "").length * 2.5)));
  const wp = write === undefined ? 1 : smootherstep(lin(f, write, write + wd));
  const edge = -12 + wp * 124;
  const mask = wp < 1 ? `linear-gradient(90deg, #000 ${edge - 12}%, transparent ${edge}%)` : undefined;
  void fontsReady;
  const braces = brace === undefined ? [] : Array.isArray(brace) ? brace : [brace];
  const rings = ring === undefined ? [] : Array.isArray(ring) ? ring : [ring];
  const root = useRef<HTMLDivElement>(null);
  const [boxes, setBoxes] = useState<Record<string, Box>>({});
  const termNames = [...braces, ...rings].map((b) => b.term);
  // measured every frame (cheap), re-rendering only when a box moved: fonts or a Morph can shift the layout
  useLayoutEffect(() => {
    if (!termNames.length || !root.current) return;
    const nb = measureTerms(root.current, termNames);
    const same = Object.keys(nb).length === Object.keys(boxes).length && Object.entries(nb).every(([k, b]) => boxes[k] && Math.abs(boxes[k].x - b.x) + Math.abs(boxes[k].y - b.y) + Math.abs(boxes[k].w - b.w) + Math.abs(boxes[k].h - b.h) < 0.5);
    if (!same) setBoxes(nb);
  });
  const q = Math.max(10, Math.min(26, size * 0.3));
  const marks = termNames.length ? (
    <>
      <svg style={{ position: "absolute", left: 0, top: 0, width: 1, height: 1, overflow: "visible", pointerEvents: "none" }}>
        {braces.map((b, i) => {
          const bx = boxes[b.term];
          if (!bx) return null;
          const p = smootherstep(lin(f, b.at, b.at + 18)) * (b.out === undefined ? 1 : 1 - lin(f, b.out, b.out + 12));
          if (p <= 0.001) return null;
          const dir = b.side === "over" ? -1 : 1;
          const yy = dir === 1 ? bx.y + bx.h + q * 0.35 : bx.y - q * 0.35;
          return bracePaths(bx.x, bx.x + bx.w, yy, q, dir).map((d, j) => (
            <path key={`${i}-${j}`} d={d} pathLength={1} fill="none" stroke={b.color ?? c.text} strokeWidth={Math.max(2.5, size * 0.05)} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 1" strokeDashoffset={1 - Math.min(1, p * 1.02)} opacity={b.out === undefined ? 1 : Math.max(p, 0)} />
          ));
        })}
        {rings.map((r, i) => {
          const bx = boxes[r.term];
          if (!bx) return null;
          const p = smootherstep(lin(f, r.at, r.at + 20));
          const fade = r.out === undefined ? 1 : 1 - lin(f, r.out, r.out + 12);
          if (p <= 0.001 || fade <= 0.001) return null;
          const pad = size * 0.14;
          return <rect key={`r${i}`} x={bx.x - pad} y={bx.y - pad * 0.7} width={bx.w + 2 * pad} height={bx.h + 1.4 * pad} rx={size * 0.22} pathLength={1} fill="none" stroke={r.color ?? c.accent} strokeWidth={Math.max(3, size * 0.055)} strokeDasharray="1 1" strokeDashoffset={1 - p} opacity={fade} />;
        })}
      </svg>
      {braces.map((b, i) => {
        const bx = boxes[b.term];
        if (!bx || !b.label) return null;
        const lo = lin(f, b.at + 10, b.at + 22) * (b.out === undefined ? 1 : 1 - lin(f, b.out, b.out + 12));
        const dir = b.side === "over" ? -1 : 1;
        const yTip = dir === 1 ? bx.y + bx.h + q * 1.35 : bx.y - q * 1.35;
        return (
          <div key={`l${i}`} style={{ position: "absolute", left: bx.x + bx.w / 2, top: yTip, transform: `translate(-50%, ${dir === 1 ? "6px" : "calc(-100% - 6px)"})`, whiteSpace: "nowrap", fontSize: Math.max(24, size * 0.42), fontWeight: 600, color: b.color ?? c.text, opacity: lo, lineHeight: 1.2 }}>{b.label}</div>
        );
      })}
    </>
  ) : null;
  return (
    <div ref={root} className={scope} style={{ position: "relative", fontSize: size, color: color ?? c.ink, opacity: o, transform: `translateY(${y}px)`, WebkitMaskImage: mask, maskImage: mask, ...style }}>
      {names.length && fo > 0 ? (
        <style>{
          // dim leaves (opacity doesn't nest back up), then restore the leaves inside focused terms
          // (no box behind the focused term: contrast alone carries it, and the term keeps its own concept colour)
          `.${scope} .katex-html span:not(:has(span)), .${scope} .katex-html svg { opacity: ${1 - 0.7 * fo}; }
           ${names.map((n) => `.${scope} .tt-${n} span:not(:has(span)), .${scope} .tt-${n} svg`).join(",")} { opacity: 1; }`
        }</style>
      ) : null}
      <div style={{ margin: 0 }} dangerouslySetInnerHTML={{ __html: html }} />
      {marks}
    </div>
  );
};

/**
 * A derivation: equations one per line, each appearing on its frame, the newest marked; optional short note
 * beside each. Lines align on the left.
 */
export const Derivation: React.FC<{ rows: { at: number; tex: string; note?: React.ReactNode }[]; size?: number; gap?: number }> = ({ rows, size = 42, gap = 14 }) => {
  const f = useCurrentFrame();
  const { c } = useTheme();
  const shown = rows.filter((r) => f >= r.at).length;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap }}>
      {rows.map((r, i) => {
        const v = lin(f, r.at, r.at + 10);
        if (v <= 0.001) return null;
        const cur = i === shown - 1;
        return (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 28, opacity: v * (cur || i === rows.length - 1 ? 1 : 0.6), transform: `translateX(${(1 - v) * -14}px)` }}>
            <div style={{ borderLeft: `5px solid ${cur ? c.accent : "transparent"}`, paddingLeft: 18 }}>
              <Tex tex={r.tex} size={size} display={false} />
            </div>
            {r.note ? <div style={{ fontSize: size * 0.6, color: c.dim }}>{r.note}</div> : null}
          </div>
        );
      })}
    </div>
  );
};

/** Inline TeX inside running text, e.g. <span>the gradient <M t="\nabla L" /> points uphill</span>. */
export const M: React.FC<{ t: string; color?: string }> = ({ t, color }) => {
  const { c } = useTheme();
  const html = useMemo(() => katex.renderToString(t, { displayMode: false, throwOnError: true, trust: true, strict: "ignore", macros: macros(c) }), [t, c]);
  return <span style={{ color, fontSize: "1.05em" }} dangerouslySetInnerHTML={{ __html: html }} />;
};
