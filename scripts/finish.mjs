// Deliver a finished video and delete its working folders. The final MP4 is the only thing kept.
//   npm run finish <video> "<Readable Title>"          dry run: copies + verifies, lists what would be deleted
//   npm run finish <video> "<Readable Title>" -- --yes  also deletes projects/<video> and its parts
// Copies out/<slug>.mp4 to <studio>/../videos/<Readable Title>.mp4 (or --to <dir>); a title of the form
// "<Collection>/<NN> - <Title>" files it in that collection's folder, creating it if needed. It checks the copy
// (same size, same duration) before anything is deleted. If out/<slug>.mp4 is gone but the delivered file exists, it checks that
// file instead. Parts are the scratch folders a parallel build merged in: video.json "parts": ["intro-m1", …] or
// --parts a,b. --force overwrites an existing delivered file.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { ROOT, VIDEOS, resolveVideo, parseArgs, die } from "./_video.mjs";

const { pos, flags } = parseArgs();
const v = resolveVideo(pos[0]);
const title = pos[1];
if (!title) die(`usage: npm run finish ${v.slug} "<Readable Title>" [-- --yes]`);
const toDir = path.resolve(flags.to ?? path.join(ROOT, "..", "videos"));
if (!fs.existsSync(toDir)) die(`no delivery folder ${toDir} (pass --to <dir>)`);

const duration = (f) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString().trim());
const src = path.join(v.dir, "out", `${v.slug}.mp4`);
// The title may name a collection folder: "Brains and Models/09 - Title" → videos/Brains and Models/09 - Title.mp4
const dest = path.join(toDir, `${title}.mp4`);
if (title.split("/").length > 2 || title.split("/").some((p) => !p.trim() || p === "." || p === "..")) die(`title must be "<Title>" or "<Collection>/<Title>", got "${title}"`);
fs.mkdirSync(path.dirname(dest), { recursive: true });

if (fs.existsSync(src)) {
  if (fs.existsSync(dest) && !flags.force) die(`${dest} already exists (--force to overwrite)`);
  fs.copyFileSync(src, dest);
  const [a, b] = [duration(src), duration(dest)];
  if (fs.statSync(src).size !== fs.statSync(dest).size || Math.abs(a - b) > 0.05) die(`copy check failed: ${src} vs ${dest}; nothing deleted`);
  console.log(`✓ delivered ${path.relative(process.cwd(), dest)}  (${(b / 60).toFixed(1)} min)`);
} else if (fs.existsSync(dest)) {
  const d = duration(dest);
  if (!(d > 1)) die(`${dest} doesn't look like a playable video; nothing deleted`);
  console.log(`✓ already delivered ${path.relative(process.cwd(), dest)}  (${(d / 60).toFixed(1)} min)`);
} else die(`no render at ${src} and nothing at ${dest}: run npm run render ${v.slug} first`);

const parts = [...new Set([...(v.cfg.parts ?? []), ...(typeof flags.parts === "string" ? flags.parts.split(",") : [])])];
const targets = [v.dir];
for (const p of parts) {
  const d = path.join(VIDEOS, p);
  if (path.dirname(d) !== VIDEOS || !p) die(`bad part name "${p}"`);
  if (fs.existsSync(d)) targets.push(d);
  else console.log(`  (part ${p} already gone)`);
}
const size = (d) => Number(execFileSync("du", ["-sk", d]).toString().split("\t")[0]) / 1024;
const total = targets.reduce((s, d) => s + size(d), 0);
if (!flags.yes) {
  console.log(`would delete (${total.toFixed(0)} MB): ${targets.map((d) => path.basename(d)).join(", ")}\nrerun with -- --yes to delete (npm needs the --)`);
  process.exit(0);
}
for (const d of targets) fs.rmSync(d, { recursive: true, force: true });
console.log(`✓ deleted ${targets.map((d) => path.basename(d)).join(", ")}  (${total.toFixed(0)} MB freed)`);
