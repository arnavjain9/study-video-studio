// Core lesson components: the Shell (frame chrome), layout, text, learning devices (predict, quiz, takeaway,
// chapter map, key terms) and attention tools (highlighter, callout, spotlight, camera).
//
// Visual grammar (DESIGN.md "Look"): figures sit directly on the canvas; type carries hierarchy by weight and
// size; containers only where grouping needs them (a soft fill, a hairline, never a coloured side stripe);
// one highlighter colour says "look here"; finished things recede.
import React from "react";
import { Check, X, Pause, Lightbulb, Warning, ArrowRight, Question, Flag, Circle, Brain, Cpu, BookOpen, ChartLine, Code as Code_, Lock, Eye, User, Robot, Target, Scales, Lightning } from "@phosphor-icons/react/dist/ssr";
import type { Icon as PhIcon, IconWeight } from "@phosphor-icons/react";
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { fitText } from "@remotion/layout-utils";
import { useCaption, useProgress, type ShellProps, type ShellLayers } from "../engine";
import { ThemeProvider, useTheme, alpha, glow, type Theme } from "./theme";
import { flash, lin, smootherstep, stepIndex } from "./motion";

/** Content area inside the Shell (scenes with a title). Scenes without a title get 1720 × 960. */
export const AREA = { w: 1720, h: 760 };

/* ================================================================ chrome */

/**
 * Builds the video's Shell: a hairline progress bar, the section name, an assertion title, the content area,
 * and captions. Pass to defineExplainer. `prettify` maps spoken forms to written ones in captions.
 * It carries `layers`, so the engine keeps the background and an unchanged header still across scenes and
 * transitions only the content.
 */
export const makeShell = (theme: Theme, opts: { prettify?: (s: string) => string; captions?: boolean } = {}) => {
  const prettify = opts.prettify ?? ((s: string) => s);
  const Captions: React.FC = () => {
    const { c } = theme;
    const caption = useCaption(prettify);
    if (!caption) return null;
    return (
      <div style={{ position: "absolute", bottom: 34, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
        <div style={{ fontSize: 34, lineHeight: 1.3, fontWeight: 500, color: c.text, maxWidth: 1400, textAlign: "center", textShadow: `0 1px 2px ${c.bg}, 0 0 14px ${c.bg}, 0 0 28px ${c.bg}` }}>{caption}</div>
      </div>
    );
  };
  const { c, font } = theme;
  const titleSize = (title: string) => {
    try {
      return Math.max(42, Math.min(58, fitText({ text: title, withinWidth: 1720, fontFamily: font.sans, fontWeight: 650 }).fontSize));
    } catch {
      return title.length > 46 ? 46 : 58;
    }
  };
  // Background: the canvas, plus progress through the whole video as a neutral hairline (accent is reserved for
  // "look here", so the bar never uses it).
  const Background: React.FC<{ progress: number }> = ({ progress }) => (
    <AbsoluteFill style={{ background: c.bg }}>
      <div style={{ position: "absolute", top: 0, left: 0, height: 2, width: `${Math.max(0, Math.min(1, progress)) * 100}%`, background: alpha(c.dim, 0.4) }} />
    </AbsoluteFill>
  );
  // Header: section label and assertion title share the content's left edge (x 100) and a fixed baseline grid.
  const Header: React.FC<{ section: string; title?: string }> = ({ section, title }) => {
    const size = title ? titleSize(title) : 58;
    return (
      <AbsoluteFill style={{ fontFamily: font.sans }}>
        <div style={{ position: "absolute", top: 44, left: 100, right: 100, fontSize: 24, fontWeight: 600, color: c.dim, letterSpacing: 0.1 }}>{section}</div>
        {title ? (
          <div style={{ position: "absolute", top: 84 + (58 - size) * 0.5, left: 100, right: 100, fontSize: size, fontWeight: 650, letterSpacing: -0.8, lineHeight: 1.1, color: c.ink, whiteSpace: "nowrap" }}>{title}</div>
        ) : null}
      </AbsoluteFill>
    );
  };
  // Content: the 1720×760 area (full frame without a title) and the captions; this is the only part that transitions.
  const Content: React.FC<{ title?: string; children: React.ReactNode }> = ({ title, children }) => (
    <ThemeProvider theme={theme}>
      <AbsoluteFill style={{ fontFamily: font.sans, color: c.text }}>
        <div style={{ position: "absolute", top: title ? 200 : 0, left: 100, right: 100, bottom: 120 }}>{children}</div>
        {opts.captions === false ? null : <Captions />}
      </AbsoluteFill>
    </ThemeProvider>
  );
  // The whole frame in one component, for callers that don't use layers (the engine prefers Shell.layers).
  const Shell: React.FC<ShellProps> & { layers: ShellLayers } = Object.assign(
    ({ section, title, index, count, children }: ShellProps) => (
      <AbsoluteFill>
        <Background progress={(index + 1) / count} />
        <Header section={section} title={title} />
        <Content title={title}>{children}</Content>
      </AbsoluteFill>
    ),
    { layers: { Background, Header, Content } },
  );
  return Shell;
};

/** Lays children out at 1720/s px wide, then scales by s (use when a layout fills only the top of the area). */
export const Fit: React.FC<{ s: number; top?: number; children: React.ReactNode }> = ({ s, top = 0, children }) => (
  <div style={{ position: "absolute", left: 0, top, width: 1720 / s, transform: `scale(${s})`, transformOrigin: "0 0" }}>{children}</div>
);

/** Fills the content area and centres its children both ways. */
export const Center: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", ...style }}>{children}</div>
);

/**
 * Columns filling the content area: `cols` are flex ratios ([3, 2] = 60/40). Each column is full height and
 * centres its content vertically (align="flex-start" to top-align). Diagrams (Plot, Flow, NeuralNet, Tree) take up
 * their w×h in layout, so they centre too.
 */
export const Split: React.FC<{ cols?: number[]; gap?: number; align?: "center" | "flex-start" | "flex-end"; children: React.ReactNode }> = ({ cols, gap = 64, align = "center", children }) => {
  const kids = React.Children.toArray(children);
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", gap }}>
      {kids.map((k, i) => (
        <div key={i} style={{ flex: cols?.[i] ?? 1, minWidth: 0, position: "relative", display: "flex", flexDirection: "column", justifyContent: align }}>{k}</div>
      ))}
    </div>
  );
};

/**
 * A camera over its children: zooms and pans to the part being discussed (signaling with framing, as a film
 * would). `shots` = [{at, x, y, s}]: at frame `at`, centre content point (x, y) at scale s. Moves use minimum-jerk
 * easing over `dur` frames. The camera is a w×h window at the area's top-left (default the whole 1720×760);
 * content coordinates are the window's own. Pass a smaller w to keep a side column (text, an equation) steady.
 */
export const Camera: React.FC<{ shots: { at: number; x: number; y: number; s: number }[]; w?: number; h?: number; dur?: number; feather?: number; children: React.ReactNode }> = ({ shots, w = 1720, h = 760, dur = 26, feather = 36, children }) => {
  const f = useCurrentFrame();
  const base = { at: 0, x: w / 2, y: h / 2, s: 1 };
  const i = stepIndex(f, shots.map((s) => s.at));
  const to = i < 0 ? base : shots[i];
  const from = i <= 0 ? base : shots[i - 1];
  const t = i < 0 ? 1 : smootherstep(lin(f, shots[i].at, shots[i].at + dur));
  const x = from.x + (to.x - from.x) * t, y = from.y + (to.y - from.y) * t, s = from.s + (to.s - from.s) * t;
  // the frame is a window: content outside it is clipped with feathered edges, so zooms never spill over titles
  const fe = `linear-gradient(to right, transparent, #000 ${feather}px, #000 calc(100% - ${feather}px), transparent), linear-gradient(to bottom, transparent, #000 ${feather}px, #000 calc(100% - ${feather}px), transparent)`;
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: w, height: h, overflow: "hidden", WebkitMaskImage: fe, maskImage: fe, WebkitMaskComposite: "source-in", maskComposite: "intersect" }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: w, height: h, transformOrigin: "0 0", transform: `translate(${w / 2 - x * s}px, ${h / 2 - y * s}px) scale(${s})` }}>{children}</div>
    </div>
  );
};

/* ================================================================ motion wrappers */

export const Reveal: React.FC<{ at: number; y?: number; x?: number; scale?: boolean; out?: number; style?: React.CSSProperties; children: React.ReactNode }> = ({ at, y = 20, x = 0, scale, out, style, children }) => {
  const p = useProgress(at);
  const f = useCurrentFrame();
  const o = out === undefined ? 1 : 1 - lin(f, out, out + 12);
  return <div style={{ opacity: p * o, transform: `translate(${(1 - p) * x}px, ${(1 - p) * y}px) scale(${scale ? 0.92 + 0.08 * p : 1})`, ...style }}>{children}</div>;
};

/* ================================================================ text */

/**
 * Highlighter: sweeps a marker stroke behind words at frame `at`, the way a student marks a textbook. The
 * primary signaling tool inside running text. Colour defaults to the accent. `kind="ring"` instead draws a rounded
 * outline around the thing (3Blue1Brown's way of pointing at a term, a number or a box) without tinting it; with
 * `out` set, either kind fades away again.
 */
export const Mark: React.FC<{ at: number; color?: string; children: React.ReactNode; out?: number; kind?: "band" | "ring" }> = ({ at, color, children, out, kind = "band" }) => {
  const f = useCurrentFrame();
  const { c } = useTheme();
  const col = color ?? c.accent;
  const fade = out === undefined ? 1 : 1 - lin(f, out, out + 12);
  if (kind === "ring") {
    const p = smootherstep(lin(f, at, at + 20));
    return (
      <span style={{ position: "relative", display: "inline-block", verticalAlign: "middle" }}>
        {children}
        {p > 0.001 && fade > 0.001 ? (
          <svg style={{ position: "absolute", left: "-0.22em", top: "-0.12em", width: "calc(100% + 0.44em)", height: "calc(100% + 0.24em)", overflow: "visible", pointerEvents: "none" }}>
            <rect x={0} y={0} width="100%" height="100%" rx="0.3em" pathLength={1} fill="none" stroke={col} strokeWidth={3.5} strokeDasharray="1 1" strokeDashoffset={1 - p} opacity={fade} />
          </svg>
        ) : null}
      </span>
    );
  }
  const p = smootherstep(lin(f, at, at + 14)) * fade;
  // The band covers the whole thing, centred on it: full line height for words, the full box for equations and
  // other elements (inline-block, so a tall fraction is covered top to bottom rather than just its baseline strip).
  const text = React.Children.toArray(children).every((k) => typeof k === "string" || typeof k === "number");
  return (
    <span style={{
      backgroundImage: `linear-gradient(${alpha(col, 0.3)}, ${alpha(col, 0.3)})`, backgroundRepeat: "no-repeat",
      backgroundSize: `${p * 100}% 100%`, backgroundPosition: "0 50%", borderRadius: "0.2em",
      boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone",
      ...(text
        ? { padding: "0.04em 0.16em", margin: "0 -0.1em", whiteSpace: "nowrap" } // one continuous sweep; keep marked phrases short
        : { display: "inline-block", verticalAlign: "middle", padding: "0.12em 0.22em", margin: "0 -0.06em" }),
      color: p > 0.5 && text ? c.ink : undefined,
    }}>
      {children}
    </span>
  );
};

/** A small token: a concept name in its ink on a tinted pill (sentence case, no caps). */
export const Tag: React.FC<{ children: React.ReactNode; color?: string; style?: React.CSSProperties; size?: number }> = ({ children, color, style, size = 24 }) => {
  const { c } = useTheme();
  const col = color ?? c.accent;
  return (
    <span style={{ fontSize: size, fontWeight: 650, color: col, background: alpha(col, 0.13), borderRadius: 999, padding: `${size * 0.22}px ${size * 0.62}px`, whiteSpace: "nowrap", display: "inline-block", lineHeight: 1.2, ...style }}>
      {children}
    </span>
  );
};

/** A quiet heading for a group (sentence case, dim). */
export const Label: React.FC<{ children: React.ReactNode; color?: string; style?: React.CSSProperties; size?: number }> = ({ children, color, style, size = 24 }) => {
  const { c } = useTheme();
  return <div style={{ fontSize: size, fontWeight: 600, color: color ?? c.dim, ...style }}>{children}</div>;
};

/**
 * A grouped region: a soft fill and a hairline, nothing more. Use only when grouping needs a boundary (most text
 * should sit on the canvas). `state`: "active" (highlighter ring + light), "dim" (covered already).
 */
export const Card: React.FC<{ children?: React.ReactNode; color?: string; style?: React.CSSProperties; title?: React.ReactNode; state?: "active" | "dim" | "normal"; at?: number }> = ({ children, color, style, title, state = "normal", at }) => {
  const { c } = useTheme();
  const f = useCurrentFrame();
  const active = state === "active";
  // reveal: fade + small rise; active: lighter surface + accent border (no glow: light stays with the thing that moves)
  const p = at === undefined ? 1 : smootherstep(lin(f, at, at + 14));
  return (
    <div style={{ background: active ? c.panel2 : c.panel, border: `1.5px solid ${active ? c.accent : alpha(color ?? c.line, color ? 0.55 : 1)}`, borderRadius: 18, padding: "24px 30px", boxSizing: "border-box", opacity: p * (state === "dim" ? 0.4 : 1), transform: p < 1 ? `translateY(${(1 - p) * 14}px)` : undefined, ...style }}>
      {title ? <div style={{ fontSize: 26, fontWeight: 700, color: active ? c.accent : color ?? c.dim, marginBottom: children ? 12 : 0 }}>{title}</div> : null}
      {children}
    </div>
  );
};

/** Inline code / symbol in running text. */
export const K: React.FC<{ children: React.ReactNode; color?: string }> = ({ children, color }) => {
  const { c, font } = useTheme();
  return <span style={{ fontFamily: font.mono, fontSize: "0.9em", color: color ?? c.ink, background: c.panel2, borderRadius: 7, padding: "0.04em 0.32em" }}>{children}</span>;
};

/** A concept word in its ink. Use the concept's R colour so words match the diagram. */
export const Em: React.FC<{ children: React.ReactNode; color?: string }> = ({ children, color }) => {
  const { c } = useTheme();
  return <span style={{ color: color ?? c.accent, fontWeight: 700 }}>{children}</span>;
};

export const Big: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => <div style={{ fontSize: 40, lineHeight: 1.4, fontWeight: 450, ...style }}>{children}</div>;

/**
 * List where each item appears on its keyword. The newest item is marked; earlier ones recede (dim=false keeps
 * them full). `undimAt` brings all back for a summary moment. `numbered` uses 1, 2, 3 instead of dots.
 */
export const Bullets: React.FC<{ items: { at: number; text: React.ReactNode; color?: string }[]; size?: number; gap?: number; dim?: boolean; undimAt?: number; numbered?: boolean }> = ({ items, size = 36, gap = 22, dim = true, undimAt, numbered }) => {
  const f = useCurrentFrame();
  const { c, font } = useTheme();
  const cur = stepIndex(f, items.map((i) => i.at));
  const all = undimAt !== undefined && f >= undimAt;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap }}>
      {items.map((it, i) => {
        const past = dim && !all && i < cur;
        const now = i === cur && !all;
        return (
          <Reveal key={i} at={it.at} x={-18} y={0}>
            <div style={{ display: "flex", gap: 20, alignItems: "baseline", fontSize: size, lineHeight: 1.32, opacity: past ? 0.42 : 1 }}>
              {numbered ? (
                <div style={{ fontFamily: font.mono, fontSize: size * 0.72, fontWeight: 700, color: now ? c.accent : c.dim, width: size * 0.9, flexShrink: 0 }}>{i + 1}</div>
              ) : (
                <div style={{ width: 11, height: 11, borderRadius: 6, background: it.color ?? (now ? c.accent : c.dim), flexShrink: 0, transform: "translateY(-4px)", boxShadow: now ? glow(c.accent, 0.8) : undefined }} />
              )}
              <div>{it.text}</div>
            </div>
          </Reveal>
        );
      })}
    </div>
  );
};

/* ================================================================ icons (SVG: emoji don't render in headless Chrome) */

// Icons are Phosphor (phosphoricons.com, 9,000+ glyphs in six weights): pass a short name below, or any Phosphor
// component as `ph` (import it from "@phosphor-icons/react/dist/ssr"). Use icons for verdicts and real objects,
// never as decoration on every block. `fill` sets the glyph on a solid disc (verdict badges).
const ICONS = { check: Check, cross: X, pause: Pause, bulb: Lightbulb, warn: Warning, arrow: ArrowRight, question: Question, flag: Flag, dot: Circle, brain: Brain, cpu: Cpu, book: BookOpen, chart: ChartLine, code: Code_, lock: Lock, eye: Eye, user: User, robot: Robot, target: Target, scales: Scales, lightning: Lightning };
export type IconName = keyof typeof ICONS;
export const Icon: React.FC<{ name?: IconName; ph?: PhIcon; size?: number; color?: string; fill?: boolean; weight?: IconWeight }> = ({ name = "dot", ph, size = 32, color, fill = false, weight }) => {
  const { c } = useTheme();
  const col = color ?? c.accent;
  const G = ph ?? ICONS[name];
  if (!fill) return <G size={size} color={col} weight={weight ?? "duotone"} style={{ flexShrink: 0, display: "block" }} />;
  return (
    <div style={{ width: size, height: size, borderRadius: size, background: col, display: "grid", placeItems: "center", flexShrink: 0 }}>
      <G size={size * 0.62} color={c.bg} weight={weight ?? "bold"} />
    </div>
  );
};

/** Outcome chip: a coloured verdict plus an optional value, e.g. <Chip color={c.err} label="Runtime error">NPE</Chip>. */
export const Chip: React.FC<{ label: React.ReactNode; color?: string; at?: number; size?: number; children?: React.ReactNode }> = ({ label, color, at = 0, size = 30, children }) => {
  const { c, font } = useTheme();
  const col = color ?? c.accent;
  const p = useProgress(at, 14);
  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: 14, opacity: p, transform: `scale(${0.94 + 0.06 * p})`, transformOrigin: "left center", background: alpha(col, 0.12), borderRadius: 14, padding: "10px 20px" }}>
      <span style={{ fontSize: size * 0.8, fontWeight: 700, color: col }}>{label}</span>
      {children ? <span style={{ fontFamily: font.mono, fontSize: size, color: c.ink }}>{children}</span> : null}
    </div>
  );
};

/* ================================================================ learning devices */

/** A ring that fills from `from` to `to`: the visible pause before an answer. */
const PauseRing: React.FC<{ from: number; to: number; size?: number }> = ({ from, to, size = 46 }) => {
  const f = useCurrentFrame();
  const { c } = useTheme();
  const t = lin(f, from, to);
  const done = f >= to;
  const r = size / 2 - 3, L = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} style={{ flexShrink: 0 }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={c.line} strokeWidth={4} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={done ? c.ok : c.accent} strokeWidth={4} strokeLinecap="round" strokeDasharray={`${L * t} ${L}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      {done ? <path d={`M${size * 0.3} ${size * 0.52}l${size * 0.13} ${size * 0.13} ${size * 0.25}-${size * 0.28}`} fill="none" stroke={c.ok} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" /> : <><rect x={size * 0.36} y={size * 0.32} width={size * 0.09} height={size * 0.36} rx={1.5} fill={c.accent} /><rect x={size * 0.55} y={size * 0.32} width={size * 0.09} height={size * 0.36} rx={1.5} fill={c.accent} /></>}
    </svg>
  );
};

/**
 * Pause and predict (retrieval practice). The question appears at `from`; a ring fills until `answerAt` (the
 * pause, visible), then the answer arrives below a hairline. Leave real silence or a "pause and try it" in the
 * narration before answerAt.
 */
export const Predict: React.FC<{ from?: number; answerAt: number; q: React.ReactNode; a: React.ReactNode; style?: React.CSSProperties; width?: number | string; size?: number }> = ({ from = 0, answerAt, q, a, style, width, size = 38 }) => {
  const f = useCurrentFrame();
  const { c } = useTheme();
  const p = useProgress(from);
  const ap = useProgress(answerAt);
  const waiting = f < answerAt;
  return (
    <div style={{ opacity: p, width, ...style }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 18 }}>
        <PauseRing from={from} to={answerAt} />
        <span style={{ fontSize: 26, fontWeight: 700, color: waiting ? c.accent : c.ok }}>{waiting ? "Pause and predict" : "Answer"}</span>
      </div>
      <div style={{ fontSize: size, lineHeight: 1.35, fontWeight: 550, color: c.ink }}>{q}</div>
      {ap > 0.01 ? <div style={{ opacity: ap, transform: `translateY(${(1 - ap) * 10}px)`, marginTop: 22, paddingTop: 20, borderTop: `1.5px solid ${c.line}`, fontSize: size * 0.9, lineHeight: 1.4 }}>{a}</div> : null}
    </div>
  );
};

/**
 * Multiple-choice check. Options appear at `from`, staggered; a ring fills until `answerAt`, then the right one
 * lights green and the others recede, with `why` (one line) beneath.
 */
export const Quiz: React.FC<{ q: React.ReactNode; options: React.ReactNode[]; answer: number; from?: number; answerAt: number; why?: React.ReactNode; size?: number; width?: number | string; cols?: 1 | 2 }> = ({ q, options, answer, from = 0, answerAt, why, size = 32, width = "100%", cols = 1 }) => {
  const f = useCurrentFrame();
  const { c, font } = useTheme();
  const shown = f >= answerAt;
  const ap = lin(f, answerAt, answerAt + 12);
  const letters = "ABCDEF";
  return (
    <div style={{ width }}>
      <Reveal at={from}>
        <div style={{ display: "flex", gap: 16, alignItems: "center", marginBottom: 18 }}>
          <PauseRing from={from + 10} to={answerAt} />
          <span style={{ fontSize: 26, fontWeight: 700, color: shown ? c.ok : c.accent }}>{shown ? "Answer" : "Quick check"}</span>
        </div>
        <div style={{ fontSize: size + 6, fontWeight: 600, lineHeight: 1.3, marginBottom: 26, color: c.ink }}>{q}</div>
      </Reveal>
      <div style={{ display: "grid", gridTemplateColumns: cols === 2 ? "1fr 1fr" : "1fr", gap: 12 }}>
        {options.map((o, i) => {
          const right = i === answer;
          return (
            <Reveal key={i} at={from + 10 + i * 5} x={-14} y={0}>
              <div style={{ display: "flex", alignItems: "center", gap: 20, background: shown && right ? alpha(c.ok, 0.14 * ap) : c.panel, borderRadius: 14, padding: "14px 20px", opacity: shown && !right ? 1 - 0.6 * ap : 1, fontSize: size, boxShadow: shown && right ? `inset 0 0 0 1.5px ${alpha(c.ok, ap)}` : undefined }}>
                <span style={{ fontFamily: font.mono, fontWeight: 700, color: shown && right ? c.ok : c.dim, width: 26 }}>{letters[i]}</span>
                <span style={{ flex: 1 }}>{o}</span>
                {shown && right ? <div style={{ opacity: ap }}><Icon name="check" size={32} color={c.ok} fill /></div> : null}
              </div>
            </Reveal>
          );
        })}
      </div>
      {why && shown ? <div style={{ opacity: ap, marginTop: 20, fontSize: size - 2, color: c.dim, lineHeight: 1.4 }}>{why}</div> : null}
    </div>
  );
};

/**
 * The one sentence to remember. Set large on the canvas, with the key phrase highlighted (wrap it in <Mark>).
 * The narrator says it in nearly these words.
 */
export const Takeaway: React.FC<{ at?: number; children: React.ReactNode; label?: React.ReactNode; size?: number; style?: React.CSSProperties }> = ({ at = 0, children, label = "Remember", size = 56, style }) => {
  const { c } = useTheme();
  return (
    <Reveal at={at} style={style}>
      <div style={{ fontSize: 26, fontWeight: 700, color: c.accent, marginBottom: 16 }}>{label}</div>
      <div style={{ fontSize: size, fontWeight: 650, lineHeight: 1.2, letterSpacing: -0.6, color: c.ink, maxWidth: 1500 }}>{children}</div>
    </Reveal>
  );
};

/**
 * Side-by-side comparison. Each side's rows reveal on their own frames; `hl` marks the row pair being discussed.
 */
export const Compare: React.FC<{
  left: { title: React.ReactNode; color?: string; rows: { at: number; text: React.ReactNode }[] };
  right: { title: React.ReactNode; color?: string; rows: { at: number; text: React.ReactNode }[] };
  from?: number; vs?: boolean; size?: number; hl?: number;
}> = ({ left, right, from = 0, vs = true, size = 34, hl }) => {
  const { c } = useTheme();
  const side = (s: typeof left, col: string) => (
    <div style={{ flex: 1, minWidth: 0 }}>
      <Reveal at={from}>
        <div style={{ fontWeight: 700, fontSize: 44, color: col, paddingBottom: 14, marginBottom: 20, borderBottom: `2px solid ${alpha(col, 0.5)}` }}>{s.title}</div>
      </Reveal>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {s.rows.map((r, i) => (
          <Reveal key={i} at={r.at} y={12}>
            <div style={{ fontSize: size, lineHeight: 1.32, background: hl === i ? alpha(c.accent, 0.12) : "transparent", borderRadius: 12, padding: "8px 14px", marginLeft: -14, opacity: hl !== undefined && hl !== i ? 0.5 : 1 }}>{r.text}</div>
          </Reveal>
        ))}
      </div>
    </div>
  );
  return (
    <div style={{ display: "flex", gap: 56, alignItems: "stretch", width: "100%" }}>
      {side(left, left.color ?? c.s1)}
      {vs ? <Reveal at={from + 6} style={{ width: 1.5, background: c.line }}><span /></Reveal> : null}
      {side(right, right.color ?? c.s2)}
    </div>
  );
};

/**
 * Chapter map (segmenting): every chapter, the current one lit, finished ones ticked. Put it at the start of each
 * section so the viewer always knows where they are.
 */
export const Chapters: React.FC<{ items: React.ReactNode[]; current: number; from?: number; size?: number }> = ({ items, current, from = 0, size = 48 }) => {
  const { c, font } = useTheme();
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {items.map((it, i) => {
        const done = i < current, now = i === current;
        return (
          <Reveal key={i} at={from + 4 + i * 4} x={-16} y={0}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 28, padding: "14px 0", opacity: done ? 0.45 : now ? 1 : 0.6 }}>
              <div style={{ fontFamily: font.mono, fontSize: size * 0.6, fontWeight: 700, color: now ? c.accent : c.dim, width: size * 1.1 }}>{String(i + 1).padStart(2, "0")}</div>
              <div style={{ fontSize: size, fontWeight: now ? 700 : 450, color: now ? c.ink : c.text, letterSpacing: -0.4 }}>{it}</div>
              {done ? <div style={{ transform: "translateY(4px)" }}><Icon name="check" size={30} color={c.ok} fill /></div> : null}
            </div>
          </Reveal>
        );
      })}
    </div>
  );
};

/**
 * Key terms up front (pre-training): each new term in the ink it keeps all video, with a one-line meaning,
 * before the mechanism that uses them. The newest is lit; the rest recede a little.
 */
export const Terms: React.FC<{ items: { at: number; term: React.ReactNode; def: React.ReactNode; color?: string }[]; size?: number; termW?: number }> = ({ items, size = 38, termW = 420 }) => {
  const { c } = useTheme();
  const f = useCurrentFrame();
  const cur = stepIndex(f, items.map((i) => i.at));
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      {items.map((it, i) => (
        <Reveal key={i} at={it.at} y={12}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 32, padding: "22px 0", borderTop: i ? `1.5px solid ${c.line}` : undefined, opacity: i < cur ? 0.55 : 1 }}>
            <div style={{ width: termW, flexShrink: 0, fontWeight: 750, fontSize: size * 1.05, color: it.color ?? c.ink, letterSpacing: -0.3 }}>{it.term}</div>
            <div style={{ fontSize: size, lineHeight: 1.3, color: c.text }}>{it.def}</div>
          </div>
        </Reveal>
      ))}
    </div>
  );
};

/**
 * Worked steps, one line at a time (derivations, arithmetic, traces). The newest line is highlighted; `box`
 * marks the result. Follow with a faded example (same steps, the last ones left to the viewer).
 */
export const Steps: React.FC<{ rows: { at: number; t: React.ReactNode; note?: React.ReactNode; box?: boolean; color?: string }[]; size?: number; title?: React.ReactNode; width?: number | string; hlLast?: boolean; mono?: boolean }> = ({ rows, size = 38, title, width, hlLast = true, mono = true }) => {
  const f = useCurrentFrame();
  const { c, font } = useTheme();
  const shown = rows.filter((r) => f >= r.at).length;
  return (
    <div style={{ width }}>
      {title ? <Label style={{ marginBottom: 16 }}>{title}</Label> : null}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {rows.map((r, i) => {
          const v = lin(f, r.at, r.at + 10);
          if (v <= 0.001) return null;
          const cur = hlLast && i === shown - 1 && !r.box;
          const old = !cur && !r.box && i < shown - 1;
          return (
            <div key={i} style={{ opacity: v * (old ? 0.6 : 1), transform: `translateX(${(1 - v) * -12}px)`, display: "flex", alignItems: "center", gap: 22 }}>
              <div style={{ fontFamily: mono ? font.mono : font.sans, fontSize: size, fontWeight: r.box ? 700 : 500, color: r.color ?? (r.box ? c.ok : c.ink), background: r.box ? alpha(c.ok, 0.12) : cur ? alpha(c.accent, 0.12) : "transparent", boxShadow: r.box ? `inset 0 0 0 1.5px ${alpha(c.ok, 0.7)}` : undefined, borderRadius: 12, padding: "4px 14px", whiteSpace: "nowrap" }}>{r.t}</div>
              {r.note ? <div style={{ fontSize: size * 0.7, color: c.dim }}>{r.note}</div> : null}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** A number that counts from `from` to `to` between frames a and b. */
export const Count: React.FC<{ a: number; b: number; from?: number; to: number; prefix?: string; suffix?: string; decimals?: number; style?: React.CSSProperties }> = ({ a, b, from = 0, to, prefix = "", suffix = "", decimals = 0, style }) => {
  const f = useCurrentFrame();
  const { font } = useTheme();
  const v = from + (to - from) * smootherstep(lin(f, a, b));
  return <span style={{ fontFamily: font.mono, fontVariantNumeric: "tabular-nums", ...style }}>{prefix}{v.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}{suffix}</span>;
};

/* ================================================================ attention: callouts and spotlight */

/**
 * A note joined to a point by a leader line (spatial contiguity: words next to what they name). No box: text
 * with a halo. Coordinates are in the parent's pixels. The line draws from the point to the note.
 */
export const Callout: React.FC<{ x: number; y: number; lx: number; ly: number; at: number; children: React.ReactNode; color?: string; out?: number; width?: number; size?: number }> = ({ x, y, lx, ly, at, children, color, out, width = 340, size = 28 }) => {
  const f = useCurrentFrame();
  const { c } = useTheme();
  const col = color ?? c.accent;
  const p = smootherstep(lin(f, at, at + 14));
  const o = out === undefined ? 1 : 1 - lin(f, out, out + 10);
  const t = lin(f, at + 8, at + 18);
  if (p * o <= 0.001) return null;
  const left = lx < x;
  return (
    <>
      <svg style={{ position: "absolute", left: 0, top: 0, overflow: "visible", opacity: o, pointerEvents: "none" }} width={1} height={1}>
        <circle cx={x} cy={y} r={6 * p} fill={col} />
        <circle cx={x} cy={y} r={6 + 16 * flash(f, at, 24)} fill="none" stroke={col} strokeWidth={2} opacity={flash(f, at, 24)} />
        <line x1={x} y1={y} x2={x + (lx - x) * p} y2={y + (ly - y) * p} stroke={col} strokeWidth={2} />
      </svg>
      <div style={{ position: "absolute", left: left ? lx - width - 10 : lx + 10, top: ly, transform: "translateY(-50%)", width, textAlign: left ? "right" : "left", opacity: t * o, fontSize: size, lineHeight: 1.25, fontWeight: 600, color: c.ink, textShadow: `0 0 10px ${c.bg}, 0 0 4px ${c.bg}` }}>{children}</div>
    </>
  );
};

/**
 * Dims everything in the parent except a rectangle (the part the narrator is on). Put it last inside a
 * positioned container. Pass several rects keyed by frame to move it.
 */
export const Spotlight: React.FC<{ rects: { at: number; x: number; y: number; w: number; h: number }[]; until?: number; dim?: number; radius?: number }> = ({ rects, until, dim = 0.7, radius = 18 }) => {
  const f = useCurrentFrame();
  const { c } = useTheme();
  const i = stepIndex(f, rects.map((r) => r.at));
  if (i < 0) return null;
  const r = rects[i];
  const prev = rects[Math.max(0, i - 1)];
  const k = i > 0 ? smootherstep(lin(f, r.at, r.at + 16)) : 1;
  const m = (a: number, b: number) => a + (b - a) * k;
  const o = lin(f, rects[0].at, rects[0].at + 12) * (until === undefined ? 1 : 1 - lin(f, until, until + 12));
  if (o <= 0.001) return null;
  return <div style={{ position: "absolute", left: m(prev.x, r.x), top: m(prev.y, r.y), width: m(prev.w, r.w), height: m(prev.h, r.h), borderRadius: radius, boxShadow: `0 0 0 4000px ${alpha(c.bg, dim * o)}`, pointerEvents: "none" }} />;
};

/* ================================================================ figures */

/**
 * An image from public/ (a paper figure, a screenshot) with a caption and source credit. Always credit borrowed
 * figures. White-background figures glare on the dark canvas at night: `night="dim"` softens them, and
 * `night="invert"` turns line art and plots into light-on-dark (hue kept). `zoom` = {at, s, x, y} pushes into
 * a region (x/y as 0..1 of the image).
 */
export const Figure: React.FC<{ src: string; w: number; h: number; caption?: React.ReactNode; credit?: React.ReactNode; at?: number; zoom?: { at: number; s: number; x: number; y: number }; fit?: "contain" | "cover"; night?: "dim" | "invert" | "none" }> = ({ src, w, h, caption, credit, at = 0, zoom, fit = "contain", night = "dim" }) => {
  const f = useCurrentFrame();
  const { c } = useTheme();
  const z = zoom ? smootherstep(lin(f, zoom.at, zoom.at + 30)) : 0;
  const s = 1 + ((zoom?.s ?? 1) - 1) * z;
  const filter = night === "invert" ? "invert(0.9) hue-rotate(180deg) brightness(1.05)" : night === "dim" ? "brightness(0.86) contrast(1.02)" : undefined;
  return (
    <Reveal at={at}>
      <div style={{ width: w }}>
        <div style={{ width: w, height: h, overflow: "hidden", borderRadius: 14 }}>
          <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: fit, transform: `scale(${s})`, transformOrigin: `${(zoom?.x ?? 0.5) * 100}% ${(zoom?.y ?? 0.5) * 100}%`, filter }} />
        </div>
        {caption || credit ? (
          <div style={{ display: "flex", gap: 16, marginTop: 12, fontSize: 24, color: c.dim, alignItems: "baseline" }}>
            {caption ? <div style={{ flex: 1, color: c.text }}>{caption}</div> : <div style={{ flex: 1 }} />}
            {credit ? <div style={{ fontSize: 20 }}>{credit}</div> : null}
          </div>
        ) : null}
      </div>
    </Reveal>
  );
};
