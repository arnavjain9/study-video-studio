// Shared engine for narrated explainer videos.
// A video = ordered scenes; each scene has one narration clip (public/vo/<id>.mp3) whose
// duration (vo.json) sets the scene length. Animations sync to words via useAt("keyword").
// Consecutive scenes marked `cont` form one continuous take: one component on screen for all their narration
// beats, no cut between them, and useAt() finds keywords in any beat of the take.
import React, { createContext, useContext } from "react";
import { AbsoluteFill, Audio, Composition, Easing, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { TransitionSeries, linearTiming, type TransitionPresentation, type TransitionPresentationComponentProps } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";

/**
 * One narration beat. `C` is the component that draws it. `cont: true` continues the previous scene instead: same
 * component (omit C), same header, no transition; the take's picture keeps developing across both beats.
 */
export type Scene = { id: string; section: string; title?: string; C?: React.FC; cont?: boolean };
/** One spoken line in a dialogue scene: who says it and when (seconds into the scene's audio). */
export type VoLine = { who: string; text: string; start: number; end: number };
/**
 * vo.json entry. `marks` are [charIndex, seconds] sync points (sentence starts, line starts) measured
 * from the audio by tts, over the plain text (style tags stripped). `lines` only for dialogue scenes.
 */
export type VoEntry = { id: string; dur: number; text: string; marks?: number[][]; lines?: VoLine[] };
export type ShellProps = { section: string; title?: string; index: number; count: number; children: React.ReactNode };
/**
 * Optional layered Shell (attach as `Shell.layers`). The engine then draws the background once under the whole
 * video, the header once per run of scenes that share section + title (so a repeated title never re-animates), and
 * only the scene content transitions, dipping through the background instead of double-exposing two frames.
 */
export type ShellLayers = {
  Background: React.FC<{ progress: number }>;
  Header: React.FC<{ section: string; title?: string }>;
  Content: React.FC<{ title?: string; children: React.ReactNode }>;
};
/** `gap`: frames of silence between the beats of one continuous take (the picture keeps moving through it). */
export type Timing = { fps: number; lead: number; tail: number; fade: number; gap: number; width: number; height: number };
/** Where each beat's narration starts (absolute frame) and how long it runs; filled in by calculateMetadata for scripts. */
export type BeatInfo = { id: string; from: number; frames: number };
export type Props = { only: string[]; beats?: BeatInfo[] };

const DEFAULT_TIMING: Timing = { fps: 30, lead: 10, tail: 40, fade: 14, gap: 30, width: 1920, height: 1080 };

/* ---------------------------------------------------------------- narration timing */

/** Narration minus direction: [style] tags, <vocal> tags and |backchannels| are never shown or timed. */
export const plain = (s: string) => s.replace(/\[[^\]]*\]\s*|<[^>]*>\s*|\|[^|]*\|\s*/g, "").replace(/\s+([.,!?;:])/g, "$1").trim();

/** Sync points (character index → frame) for one scene. Falls back to even pacing without marks. */
export type Timeline = { text: string; frames: number; points: [number, number][]; lines: (VoLine & { from: number; to: number; i: number })[] };

export const sceneTimeline = (v: VoEntry, fps: number): Timeline => {
  const text = plain(v.text);
  const frames = Math.ceil(v.dur * fps);
  const pts: [number, number][] = [[0, 0], ...(v.marks ?? []).map(([i, t]) => [i, t * fps] as [number, number]), [text.length, frames]];
  // keep strictly increasing in both axes so interpolation never runs backwards
  const points = pts.filter((p, k) => k === 0 || (p[0] > pts[k - 1][0] && p[1] >= pts[k - 1][1]));
  let i = 0;
  const lines = (v.lines ?? []).map((l) => {
    const t = plain(l.text);
    const line = { ...l, text: t, from: Math.round(l.start * fps), to: Math.round(l.end * fps), i };
    i += t.length + 1;
    return line;
  });
  return { text, frames, points, lines };
};

/** Frame (within the scene) at which the narrator reaches character `i`. */
export const frameAtChar = (tl: Timeline, i: number) => {
  const p = tl.points;
  let k = 1;
  while (k < p.length - 1 && p[k][0] <= i) k++;
  const [i0, f0] = p[k - 1], [i1, f1] = p[k];
  return f0 + ((i - i0) / Math.max(1, i1 - i0)) * (f1 - f0);
};

/** Frame (within the scene) at which the narrator reaches `kw`. */
export const frameOf = (tl: Timeline, kw: string, offset = 0) => {
  const i = tl.text.indexOf(kw);
  if (i < 0) throw new Error(`keyword not in narration: ${kw}`);
  return Math.max(0, Math.round(frameAtChar(tl, i)) + offset);
};

/* ---------------------------------------------------------------- per-scene narration context */

export const SceneCtx = createContext<Timeline>({ text: "", frames: 1, points: [[0, 0], [1, 1]], lines: [] });

/** Returns at(kw, offset) → frame (within the scene) at which the narrator reaches `kw`. */
export const useAt = () => {
  const tl = useContext(SceneCtx);
  return (kw: string, offset = 0) => frameOf(tl, kw, offset);
};
export const useSceneFrames = () => useContext(SceneCtx).frames;

/** Spring 0→1 starting at frame `at`. */
export const useProgress = (at: number, dur = 18) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: f - at, fps, config: { damping: 200 }, durationInFrames: dur });
};

/** Eased linear 0→1 between two frames. */
export const useRamp = (from: number, to: number, ease = Easing.inOut(Easing.cubic)) => {
  const f = useCurrentFrame();
  return interpolate(f, [from, Math.max(from + 1, to)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
};

/* ---------------------------------------------------------------- captions */

/** Splits narration into short caption chunks, each tagged with its character offset. */
export const chunkCaptions = (text: string, maxWords = 11) => {
  const out: { s: string; i: number }[] = [];
  // sentence = up to . ! ? : followed by whitespace (so "A.P.I." and "4.6" don't split)
  const re = /\S.*?(?:[.!?:](?=\s|$)|$)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) && m[0]) {
    const sentence = m[0];
    const words = sentence.trim().split(/\s+/);
    if (!words[0]) continue;
    const pieces = Math.ceil(words.length / maxWords);
    const per = Math.ceil(words.length / pieces);
    let offset = m.index + sentence.indexOf(words[0]);
    for (let p = 0; p < pieces; p++) {
      const piece = words.slice(p * per, (p + 1) * per).join(" ");
      out.push({ s: piece, i: offset });
      offset += piece.length + 1;
    }
  }
  return out;
};

/** The caption chunk being spoken at scene frame `f`, and who says it (dialogue scenes). */
export const captionAt = (tl: Timeline, f: number, prettify: (s: string) => string = (s) => s, maxWords = 11) => {
  // dialogue: caption within the current line only, so speakers never share a caption
  const line = tl.lines.length ? tl.lines[Math.max(0, tl.lines.findLastIndex((l) => l.from <= f))] : undefined;
  const raw = line ? line.text : tl.text;
  const base = line ? line.i : 0;
  const text = prettify(raw);
  // chunks are found in the prettified text; map their offsets back to the raw text proportionally
  const k = raw.length / Math.max(1, text.length);
  const chunks = chunkCaptions(text, maxWords);
  const idx = chunks.findLastIndex((c) => frameAtChar(tl, base + c.i * k) <= f);
  return { s: chunks[Math.max(0, idx)]?.s ?? "", who: line?.who };
};

/** The caption chunk being spoken right now. `prettify` maps spoken forms to written ones. */
export const useCaption = (prettify: (s: string) => string = (s) => s, maxWords = 11) =>
  captionAt(useContext(SceneCtx), useCurrentFrame(), prettify, maxWords).s;

/* ---------------------------------------------------------------- composition */

/** One timeline over several beats: texts joined with a space, each beat's sync points shifted to its audio start. */
const mergeTimelines = (tls: Timeline[], offs: number[]): Timeline => {
  if (tls.length === 1) return tls[0];
  let text = "";
  const pts: [number, number][] = [];
  const lines: Timeline["lines"] = [];
  tls.forEach((tl, k) => {
    const base = k ? text.length + 1 : 0;
    text = k ? `${text} ${tl.text}` : tl.text;
    tl.points.forEach(([i, f]) => pts.push([base + i, offs[k] + f]));
    tl.lines.forEach((l) => lines.push({ ...l, from: l.from + offs[k], to: l.to + offs[k], i: l.i + base }));
  });
  const points = pts.filter((p, k) => k === 0 || (p[0] > pts[k - 1][0] && p[1] >= pts[k - 1][1]));
  return { text, frames: offs[offs.length - 1] + tls[tls.length - 1].frames, points, lines };
};

type Take = { id: string; section: string; title?: string; C: React.FC; index: number; tl: Timeline; frames: number; beats: { id: string; off: number; frames: number }[] };

const makePlan = (scenes: Scene[], vo: VoEntry[], t: Timing, only: string[]) => {
  const byId = Object.fromEntries(vo.map((v) => [v.id, v]));
  const missing = scenes.filter((s) => !byId[s.id]).map((s) => s.id);
  if (missing.length) throw new Error(`no narration audio for: ${missing.join(", ")} — run npm run tts`);
  // group beats into takes: a `cont` scene joins the take before it
  const groups: Scene[][] = [];
  for (const s of scenes) {
    if (s.cont && groups.length) groups[groups.length - 1].push(s);
    else if (!s.C) throw new Error(`scene "${s.id}" has no component: give it C, or cont: true to continue the previous scene`);
    else groups.push([s]);
  }
  const takes: Take[] = groups.map((g, index) => {
    const tls = g.map((s) => sceneTimeline(byId[s.id], t.fps));
    const offs: number[] = [];
    tls.reduce((o, tl) => (offs.push(o), o + tl.frames + t.gap), 0);
    const tl = mergeTimelines(tls, offs);
    return { id: g[0].id, section: g[0].section, title: g[0].title, C: g[0].C!, index, tl, frames: t.lead + tl.frames + t.tail, beats: g.map((s, k) => ({ id: s.id, off: offs[k], frames: tls[k].frames })) };
  });
  // a partial render keeps whole takes (a beat can't play without the rest of its picture)
  const plan = takes.filter((p) => !only.length || p.beats.some((b) => only.includes(b.id)));
  const total = plan.reduce((a, p) => a + p.frames, 0) - t.fade * Math.max(0, plan.length - 1);
  // scene i starts where the previous one's fade begins
  const starts: number[] = [];
  plan.reduce((s, p) => (starts.push(s), s + p.frames - t.fade), 0);
  const beats: BeatInfo[] = plan.flatMap((p, i) => p.beats.map((b) => ({ id: b.id, from: starts[i] + t.lead + b.off, frames: b.frames })));
  return { plan, total, starts, beats, count: takes.length };
};

/** A take's audio (one clip per beat) and its picture, inside whatever wraps the content. */
const TakeBody: React.FC<{ p: Take; lead: number; wrap: (children: React.ReactNode) => React.ReactNode }> = ({ p, lead, wrap }) => (
  <>
    {p.beats.map((b) => (
      <Sequence key={b.id} from={lead + b.off} layout="none">
        <Audio src={staticFile(`vo/${b.id}.mp3`)} />
      </Sequence>
    ))}
    <SceneCtx.Provider value={p.tl}>
      <Sequence from={lead}>{wrap(<p.C />)}</Sequence>
    </SceneCtx.Provider>
  </>
);

/* ---------------------------------------------------------------- transitions (layered shells) */

const smoother = (x: number) => {
  const v = Math.max(0, Math.min(1, x));
  return v * v * v * (v * (v * 6 - 15) + 10);
};

/** Dip: the old content fades out over the first half, the new fades in over the second; never both at once. */
const DipPresentation: React.FC<TransitionPresentationComponentProps<Record<string, never>>> = ({ children, presentationDirection, presentationProgress: p }) => (
  <AbsoluteFill style={{ opacity: presentationDirection === "entering" ? smoother(p * 2 - 1) : 1 - smoother(p * 2) }}>{children}</AbsoluteFill>
);
const dip = (): TransitionPresentation<Record<string, never>> => ({ component: DipPresentation, props: {} });

/** The header's in/out, timed to the content dip so both change together. */
const HeaderFade: React.FC<{ dur: number; fade: number; fadeIn: boolean; fadeOut: boolean; children: React.ReactNode }> = ({ dur, fade: fd, fadeIn, fadeOut, children }) => {
  const f = useCurrentFrame();
  const h = fd / 2;
  const a = fadeIn ? smoother((f - h) / h) : 1;
  const b = fadeOut ? 1 - smoother((f - (dur - fd)) / h) : 1;
  return <AbsoluteFill style={{ opacity: Math.min(a, b), transform: `translateY(${(1 - a) * 10}px)` }}>{children}</AbsoluteFill>;
};

/**
 * Builds the Remotion root for one video. Composition id is always "Main".
 * Pass inputProps {only: ["sceneId", ...]} to render/preview a subset of scenes.
 */
export const defineExplainer = (cfg: {
  scenes: Scene[];
  vo: VoEntry[];
  Shell: React.FC<ShellProps>;
  timing?: Partial<Timing>;
}) => {
  const t = { ...DEFAULT_TIMING, ...cfg.timing };
  const { Shell } = cfg;
  const layers = (Shell as React.FC<ShellProps> & { layers?: ShellLayers }).layers;

  const Layered: React.FC<Props & { L: ShellLayers }> = ({ only, L }) => {
    const { plan, total, starts } = makePlan(cfg.scenes, cfg.vo, t, only);
    const f = useCurrentFrame();
    // runs of consecutive scenes with the same header
    const runs: { section: string; title?: string; from: number; to: number }[] = [];
    plan.forEach((p, i) => {
      const last = runs[runs.length - 1];
      const end = starts[i] + p.frames;
      if (last && last.section === p.section && last.title === p.title) last.to = end;
      else runs.push({ section: p.section, title: p.title, from: starts[i], to: end });
    });
    return (
      <AbsoluteFill>
        <L.Background progress={total > 1 ? f / (total - 1) : 1} />
        {runs.map((r, i) => (
          <Sequence key={`h${i}`} from={r.from} durationInFrames={r.to - r.from}>
            <HeaderFade dur={r.to - r.from} fade={t.fade} fadeIn={i > 0} fadeOut={i < runs.length - 1}>
              <L.Header section={r.section} title={r.title} />
            </HeaderFade>
          </Sequence>
        ))}
        <TransitionSeries>
          {plan.flatMap((p, i) => {
            const seq = (
              <TransitionSeries.Sequence key={p.id} durationInFrames={p.frames}>
                <TakeBody p={p} lead={t.lead} wrap={(ch) => <L.Content title={p.title}>{ch}</L.Content>} />
              </TransitionSeries.Sequence>
            );
            return i === 0
              ? [seq]
              : [<TransitionSeries.Transition key={`t-${p.id}`} presentation={dip()} timing={linearTiming({ durationInFrames: t.fade })} />, seq];
          })}
        </TransitionSeries>
      </AbsoluteFill>
    );
  };

  const Explainer: React.FC<Props> = ({ only }) => {
    if (layers) return <Layered only={only} L={layers} />;
    const { plan, count } = makePlan(cfg.scenes, cfg.vo, t, only);
    return (
      <TransitionSeries>
        {plan.flatMap((p, i) => {
          const seq = (
            <TransitionSeries.Sequence key={p.id} durationInFrames={p.frames}>
              <TakeBody p={p} lead={t.lead} wrap={(ch) => <Shell section={p.section} title={p.title} index={p.index} count={count}>{ch}</Shell>} />
            </TransitionSeries.Sequence>
          );
          return i === 0
            ? [seq]
            : [<TransitionSeries.Transition key={`t-${p.id}`} presentation={fade()} timing={linearTiming({ durationInFrames: t.fade })} />, seq];
        })}
      </TransitionSeries>
    );
  };

  const Root: React.FC = () => (
    <Composition
      id="Main"
      component={Explainer}
      fps={t.fps}
      width={t.width}
      height={t.height}
      durationInFrames={1}
      defaultProps={{ only: [] as string[] }}
      calculateMetadata={({ props }) => {
        const { total, beats } = makePlan(cfg.scenes, cfg.vo, t, props.only);
        // beats go back to the scripts (stills) through the resolved props, so they never re-derive the timing
        return { durationInFrames: Math.max(1, total), props: { ...props, beats } };
      }}
    />
  );
  return { Root };
};
