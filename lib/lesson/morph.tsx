// Morph: show a thing changing instead of cutting to a new picture (object constancy). Give a list of states
// and the frames they arrive; pieces that exist in both states glide from their old place to their new one,
// pieces that disappear fade out first, and new pieces fade in after the move. Matching is by text content of
// the smallest elements, in order (the same diff Code Hike uses for code token transitions), so it works for:
//   - code that changes (refactors, filling in a function, a bug fix):   <CodeMorph>
//   - equations that rearrange (3Blue1Brown-style algebra):               <TexMorph>
//   - any JSX: arrays being sorted (Cells), lists reordering, labels moving to a new layout
// Frame-exact: positions are measured from layout every frame (offsets ignore transforms), so renders are
// deterministic and parallel-safe.
import React, { useLayoutEffect, useRef, useState } from "react";
import { continueRender, delayRender, useCurrentFrame } from "remotion";
import { diffList } from "codehike/utils/token-transitions";
import { lin, smootherstep, stepIndex } from "./motion";
import { Tex } from "./math";
import { Code } from "./code";
import { useTheme } from "./theme";

type Leaf = { el: HTMLElement | SVGElement; key: string; x: number; y: number };

// the smallest visual pieces of a subtree: elements with no element children, and whole SVGs
const leavesOf = (root: HTMLElement): Leaf[] => {
  const out: Leaf[] = [];
  const walk = (el: Element) => {
    if (el instanceof SVGElement) {
      out.push({ el, key: "svg:" + (el.getAttribute("viewBox") ?? el.getAttribute("d") ?? ""), x: 0, y: 0 });
      return;
    }
    if (el.children.length === 0) {
      const key = el.textContent ?? "";
      out.push({ el: el as HTMLElement, key, x: 0, y: 0 });
      return;
    }
    for (const k of Array.from(el.children)) walk(k);
  };
  for (const k of Array.from(root.children)) walk(k);
  return out;
};

// position relative to `root`, ignoring CSS transforms (so our own transforms don't feed back)
const offsetIn = (el: Element, root: HTMLElement) => {
  if (el instanceof SVGElement) {
    // SVG elements have no offsetLeft: measure via the bounding box, undoing our transform
    const r = el.getBoundingClientRect(), rr = root.getBoundingClientRect();
    const k = rr.width / Math.max(1, root.offsetWidth);
    const tr = (el as SVGElement & { __mx?: number; __my?: number });
    return { x: (r.left - rr.left) / k - (tr.__mx ?? 0), y: (r.top - rr.top) / k - (tr.__my ?? 0) };
  }
  let x = 0, y = 0;
  let p: HTMLElement | null = el as HTMLElement;
  while (p && p !== root) {
    x += p.offsetLeft;
    y += p.offsetTop;
    const op = p.offsetParent as HTMLElement | null;
    if (op && !root.contains(op) && op !== root) break;
    p = op;
  }
  return { x, y };
};

const setT = (el: HTMLElement | SVGElement, dx: number, dy: number, o: number) => {
  (el as SVGElement & { __mx?: number; __my?: number }).__mx = dx;
  (el as SVGElement & { __mx?: number; __my?: number }).__my = dy;
  el.style.transform = dx || dy ? `translate(${dx}px, ${dy}px)` : "";
  el.style.opacity = o >= 0.999 ? "" : String(o);
  if (el instanceof HTMLElement && (dx || dy) && getComputedStyle(el).display === "inline") el.style.display = "inline-block";
};

/**
 * states: the versions, in order. at: frame each state arrives (at[0] is ignored: state 0 shows from the start).
 * dur: frames per transition. All states are laid out in one grid cell, so the box keeps the size of the largest.
 */
export const Morph: React.FC<{ states: React.ReactNode[]; at: number[]; dur?: number; style?: React.CSSProperties; align?: "start" | "center" }> = ({ states, at, dur = 26, style, align = "start" }) => {
  const f = useCurrentFrame();
  const root = useRef<HTMLDivElement>(null);
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  const [, bump] = useState(0);
  const frames = at.map((v, i) => (i === 0 ? -1e9 : v));
  const k = Math.max(0, stepIndex(f, frames));
  const t = k > 0 ? lin(f, frames[k], frames[k] + dur) : 1;
  const moving = k > 0 && t < 1;

  useLayoutEffect(() => {
    if (typeof document !== "undefined" && document.fonts && document.fonts.status !== "loaded") {
      const h = delayRender("Morph waits for fonts");
      document.fonts.ready.then(() => { bump((n) => n + 1); continueRender(h); });
    }
    const R = root.current;
    const b = refs.current[k];
    if (!R || !b) return;
    const lb = leavesOf(b);
    lb.forEach((l) => setT(l.el, 0, 0, 1));
    if (!moving) return;
    const a = refs.current[k - 1];
    if (!a) return;
    const la = leavesOf(a);
    la.forEach((l) => setT(l.el, 0, 0, 1));
    for (const l of [...la, ...lb]) Object.assign(l, offsetIn(l.el, R));
    const pairs = diffList(la.map((l) => l.key), lb.map((l) => l.key));
    const matchB = new Map<number, number>(pairs.map(([i, j]) => [j, i]));
    const matchedA = new Set(pairs.map(([i]) => i));
    // phases: removed pieces fade out (0 → 0.3), matched pieces glide (0.15 → 0.85), new pieces fade in (0.65 → 1)
    const out = 1 - lin(t, 0, 0.3);
    const mv = smootherstep(lin(t, 0.15, 0.85));
    const inn = lin(t, 0.65, 1);
    la.forEach((l, i) => setT(l.el, 0, 0, matchedA.has(i) ? 0 : out));
    lb.forEach((l, j) => {
      const i = matchB.get(j);
      if (i === undefined) setT(l.el, 0, (1 - inn) * 10, inn);
      else setT(l.el, (la[i].x - l.x) * (1 - mv), (la[i].y - l.y) * (1 - mv), 1);
    });
  });

  return (
    <div ref={root} style={{ display: "grid", position: "relative", justifyItems: align, ...style }}>
      {states.map((s, i) => {
        const show = i === k || (moving && i === k - 1);
        return (
          <div key={i} ref={(el) => { refs.current[i] = el; }} style={{ gridArea: "1 / 1", visibility: show ? "visible" : "hidden" }}>
            {s}
          </div>
        );
      })}
    </div>
  );
};

/**
 * An equation that rearranges: each TeX string is a step; shared symbols glide to their new places. Keep the
 * symbols the same between steps where you want them to travel (same spelling, same order where possible).
 */
export const TexMorph: React.FC<{ steps: string[]; at: number[]; size?: number; dur?: number; align?: "start" | "center" }> = ({ steps, at, size = 64, dur, align = "center" }) => (
  <Morph at={at} dur={dur} align={align} states={steps.map((s, i) => <Tex key={i} tex={s} size={size} display={false} />)} />
);

/**
 * Code that changes: each string is a version; unchanged tokens slide to their new lines, removed ones fade,
 * new ones appear. One panel around all versions. Pass Code props through `code` (lang, size, notes…).
 */
export const CodeMorph: React.FC<{ versions: string[]; at: number[]; lang?: string; size?: number; dur?: number; width?: number | string; title?: React.ReactNode }> = ({ versions, at, lang = "python", size = 30, dur, width, title }) => {
  const { c, font } = useTheme();
  return (
    <div style={{ background: c.code, borderRadius: 18, boxShadow: `inset 0 0 0 1.5px ${c.line}`, width: width ?? "fit-content", minWidth: 640, padding: "18px 0", boxSizing: "border-box" }}>
      {title ? <div style={{ fontFamily: font.mono, fontSize: 20, color: c.dim, padding: "0 26px 14px" }}>{title}</div> : null}
      <Morph at={at} dur={dur} states={versions.map((v, i) => <Code key={i} code={v} lang={lang} size={size} bare />)} />
    </div>
  );
};
