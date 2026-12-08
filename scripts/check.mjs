// Fast pre-render sanity check for one video:
//  - every scene in index.tsx has narration + audio
//  - every useAt keyword (at("…")) exists in its scene's narration (otherwise the render throws)
//  - TypeScript compiles
//  - warns about scenes whose last reveal lands too close to the cut, and scenes paced too fast to digest
//   npm run check <video>
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { ROOT, resolveVideo, parseArgs } from "./_video.mjs";

const { pos } = parseArgs();
const v = resolveVideo(pos[0]);
// dialogue scenes ({lines}) are checked against their lines joined; style tags like [curious] don't count
const narr = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(v.dir, "narration.json"), "utf8")).map((n) => [n.id, n.text ?? n.lines.map((l) => l.text).join(" ")]));
const plain = (s) => s.replace(/\[[^\]]*\]\s*|<[^>]*>\s*|\|[^|]*\|\s*/g, "").replace(/\s+([.,!?;:])/g, "$1").trim();
const vo = fs.existsSync(path.join(v.dir, "vo.json")) ? JSON.parse(fs.readFileSync(path.join(v.dir, "vo.json"), "utf8")) : [];
const voIds = new Set(vo.filter((e) => narr[e.id] === e.text).map((e) => e.id));
const index = fs.readFileSync(v.entry, "utf8");
// scene entries in index.tsx: id, component, and `cont` (continues the previous scene's take: same component)
const scenes = [...index.matchAll(/\{\s*id:\s*"([\w-]+)"([^}]*)\}/g)].map((m) => ({ id: m[1], comp: m[2].match(/C:\s*S\.(\w+)/)?.[1], cont: /cont:\s*true/.test(m[2]) }));
// takes: consecutive beats drawn by one component; keywords may come from any beat of the take
const takes = [];
for (const s of scenes) {
  if (s.cont && takes.length) takes[takes.length - 1].ids.push(s.id);
  else takes.push({ comp: s.comp, ids: [s.id] });
}
let problems = 0;
const bad = (m) => { problems++; console.log("✕ " + m); };

for (const { id, comp, cont } of scenes) {
  if (!comp && !cont) bad(`scene "${id}" has no component: give it C, or cont: true to continue the previous scene`);
  if (!narr[id]) bad(`scene "${id}" has no entry in narration.json`);
  else if (!voIds.has(id)) bad(`scene "${id}" audio is missing or stale — run npm run tts ${v.slug}`);
}
// component bodies from every scenes*.tsx in the folder
const src = fs.readdirSync(v.dir).filter((f) => /^scenes.*\.tsx$/.test(f)).map((f) => fs.readFileSync(path.join(v.dir, f), "utf8")).join("\n");
const parts = src.split(/export const (\w+): React\.FC/).slice(1);
const bodies = {};
for (let i = 0; i < parts.length; i += 2) bodies[parts[i]] = parts[i + 1];
// seconds into a beat's audio when the narrator reaches character i (same interpolation as the engine)
const timeAt = (e, i) => {
  const p = [[0, 0], ...(e.marks ?? []), [plain(e.text).length, e.dur]];
  let k = 1;
  while (k < p.length - 1 && p[k][0] <= i) k++;
  const [i0, t0] = p[k - 1], [i1, t1] = p[k];
  return t0 + ((i - i0) / Math.max(1, i1 - i0)) * (t1 - t0);
};
const voById = Object.fromEntries(vo.map((e) => [e.id, e]));
// The scene holds `tail` frames (~1.3 s) after the last word. A reveal keyed in the last ~3 s often hasn't finished
// animating (or been seen) when the scene dips out. Only a warning: an instant highlight there is fine; a curve
// drawing in isn't.
const TAIL = (v.cfg.timing?.tail ?? 40) / 30, MIN_HOLD = 3;
const late = [];
for (const { comp, ids } of takes) {
  const body = bodies[comp];
  if (!body || ids.some((id) => !narr[id])) continue;
  const kws = [...body.matchAll(/\bat\("([^"]+)"/g)].map((m) => m[1]);
  const all = ids.map((id) => plain(narr[id])).join(" ");
  for (const kw of kws) if (!all.includes(kw)) bad(`${ids[0]}: keyword "${kw}" not in narration${ids.length > 1 ? ` (beats ${ids.join(", ")})` : ""}`);
  // late reveal: only the take's last beat ends in a cut; the engine finds a keyword at its first occurrence
  const lastId = ids[ids.length - 1], e = voById[lastId];
  if (!e || !voIds.has(lastId) || !kws.length) continue;
  const text = plain(e.text), before = all.length - text.length;
  const inLast = kws.filter((kw) => all.indexOf(kw) >= before);
  if (!inLast.length) continue;
  const last = inLast.sort((a, b) => all.indexOf(b) - all.indexOf(a))[0];
  const left = e.dur + TAIL - timeAt(e, all.indexOf(last) - before);
  if (left < MIN_HOLD) late.push(`${lastId} ${left.toFixed(1)}s`);
}
// Pacing: too fast to digest when the voice runs hot (long, comma-chained sentences read in one breath), a single
// sentence carries too much, or reveals come faster than the eye can follow. Text-only, like the late-reveal check.
const fast = [];
for (const { comp, ids } of takes) {
  const es = ids.map((id) => voById[id]);
  if (es.some((e) => !e || !voIds.has(e.id))) continue;
  const raw = ids.map((id) => narr[id]).join(" ");
  const text = plain(raw);
  const held = [...raw.matchAll(/<(short pause|long pause|pause\s+([\d.]+))>/g)].reduce((t, m) => t + (m[2] ? Number(m[2]) : m[1] === "long pause" ? 3 : 0.8), 0);
  const secs = es.reduce((t, e) => t + e.dur, 0) - held;
  const sentences = text.split(/(?<=[.!?:])\s+/).filter(Boolean);
  const words = text.split(/\s+/).length;
  const wpm = (60 * words) / Math.max(1, secs);
  const longest = Math.max(...sentences.map((x) => x.split(/\s+/).length));
  const kws = new Set([...(bodies[comp] ?? "").matchAll(/\bat\("([^"]+)"/g)].map((m) => m[1]));
  const why = [];
  if (wpm > 165) why.push(`${Math.round(wpm)} wpm`);
  if (longest > 22) why.push(`a ${longest}-word sentence`);
  if (kws.size / sentences.length > 2) why.push(`${kws.size} reveals in ${sentences.length} sentence${sentences.length > 1 ? "s" : ""}`);
  if (why.length) fast.push(`${ids[0]} (${why.join(", ")})`);
}
// Corners: a box rounded on some corners and square on others (e.g. "16px 16px 0 0") reads as a rendering glitch.
// Per-corner longhands also break silently: React writes an undefined one as "", which clears that corner of the
// borderRadius shorthand. Text-only, like the checks above.
const corners = [];
for (const [name, body] of Object.entries(bodies)) {
  const hits = [...body.matchAll(/border(?:Top|Bottom|Start|End)(?:Left|Right|Start|End)Radius|borderRadius:\s*["'`]([^"'`]+)["'`]/g)].filter((m) => {
    if (!m[1]) return true;
    const v = m[1].split("/")[0].trim().split(/\s+/);
    return v.length > 1 && v.some((x) => parseFloat(x) === 0) && v.some((x) => parseFloat(x) > 0);
  });
  if (hits.length) corners.push(`${name} (${hits.map((m) => m[0]).join(", ")})`);
}
if (corners.length) console.log(`⚠ mixed corners: ${corners.join("; ")}\n  Round all four corners of a box alike (one borderRadius number). Square edges only where a shape meets a baseline (plot bars, which the kit draws).\n`);
if (fast.length) console.log(`⚠ fast scenes: ${fast.join("; ")}\n  Aim for 130–160 wpm, sentences under ~20 words, one new thing per sentence: split long sentences, or give the idea another beat.\n`);
if (late.length) console.log(`⚠ late reveals (s from last at() to the cut): ${late.join(", ")}\n  Check these with \`stills <video> <ids> -- --at 0.98\`; if an animation is cut off, reveal earlier or add a closing sentence.\n`);
const tsc = spawnSync(path.join(ROOT, "node_modules/.bin/tsc"), ["--noEmit", "-p", ROOT], { encoding: "utf8" });
const tsErrors = (tsc.stdout || "").split("\n").filter((l) => l.includes(`projects/${v.slug}/`) || l.includes("lib/"));
tsErrors.forEach((l) => bad(l));
console.log(problems ? `\n${problems} problem(s)` : `✓ ${v.slug}: ${scenes.length} scenes, keywords, audio and types OK`);
process.exit(problems ? 1 : 0);
