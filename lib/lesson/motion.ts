// Small, pure timing helpers for lesson scenes. Everything is frame-based (30 fps); scenes get frames from
// useAt()("keyword") and pass them down as props.
import { Easing, interpolate } from "remotion";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** 0→1 linear between frames a and b (safe when b <= a). */
export const lin = (f: number, a: number, b: number) => interpolate(f, [a, Math.max(a + 1, b)], [0, 1], clamp);

/** 0→1 with a smooth ease between frames a and b. */
export const ease = (f: number, a: number, b: number) => interpolate(f, [a, Math.max(a + 1, b)], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) });

/** Minimum-jerk easing (smootherstep) for travel. */
export const smootherstep = (t: number) => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * x * (x * (x * 6 - 15) + 10);
};

/** Fade-in from `a` (over `d` frames) and, if `out` is set, fade-out from `out`. */
export const vis = (f: number, a: number, out?: number, d = 10) => lin(f, a, a + d) * (out === undefined ? 1 : 1 - lin(f, out, out + d));

/** Value of the last [frame, value] pair whose frame <= f (pairs in any order), else `init`. */
export function step<T>(f: number, pairs: [number, T][], init: T): T {
  let best = -Infinity;
  let v = init;
  for (const [k, val] of pairs) if (k <= f && k >= best) { best = k; v = val; }
  return v;
}

/** Index of the last frame in `frames` that is <= f, or -1. Use it for "which step are we on". */
export const stepIndex = (f: number, frames: number[]) => frames.reduce((acc, k, i) => (k <= f ? i : acc), -1);

/**
 * Make a list of frames strictly increasing (each at least `gap` after the previous), so interpolate ranges
 * built from them can never cross. Use on keyword frames that might land close together.
 */
export const spread = (frames: number[], gap = 6) => {
  const out: number[] = [];
  frames.forEach((v, i) => out.push(i ? Math.max(v, out[i - 1] + gap) : v));
  return out;
};

/** n frames starting at `from`, `gap` apart (≈ 4 frames = 120 ms stagger). */
export const stagger = (from: number, n: number, gap = 4) => Array.from({ length: n }, (_, i) => from + i * gap);

/**
 * One value that moves on cue, to drive every view of the same quantity at once (the dot on the curve, the number
 * in the equation, the bar, the matrix entry). Keys are [frame, value, dur?]: from `frame`, ease to `value` over
 * `dur` frames (default 24), then hold. The first key is the start value. Values may be numbers or equal-length
 * arrays (a matrix [a, b, c, d], a point [x, y]).
 *   const w = track(f, [[0, 2.6], [at("step"), 1.75], [at("again"), 1.15]]);
 *   <Dot at={[w, L(w)]} />  …  <Tex tex={`w = ${w.toFixed(2)}`} />
 */
export function track<T extends number | number[]>(f: number, keys: [number, T, number?][]): T {
  const ks = [...keys].sort((a, b) => a[0] - b[0]);
  let v: number[] = ([] as number[]).concat(ks[0][1]);
  for (const [k, val, dur = 24] of ks.slice(1)) {
    const p = smootherstep((f - k) / Math.max(1, dur));
    if (p <= 0) break;
    const to = ([] as number[]).concat(val);
    v = v.map((x, i) => x + (to[i] - x) * p);
  }
  return (Array.isArray(ks[0][1]) ? v : v[0]) as T;
}

/** Decaying flash 1→0 after frame `at` (attack instantly, decay over `d` frames). */
export const flash = (f: number, at: number | undefined, d = 30) => (at === undefined || f < at ? 0 : Math.max(0, 1 - (f - at) / d));
