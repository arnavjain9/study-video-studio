// One still per scene + a contact sheet, for reviewing layout without a full render.
//   npm run stills <video> [scene ids...] [--at 0.8]   (at = fraction through each scene's narration)
//   --at 0.2,0.6,0.95 takes several stills per scene (one sheet row per scene): useful for scenes whose
//   picture changes a lot as they play (reveals, morphs, camera moves).
// Writes projects/<slug>/stills/<id>.png (or <id>@<at>.png) and stills/sheet.png.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import { resolveVideo, parseArgs } from "./_video.mjs";
import { auditStill } from "./_layout.mjs";

const { pos, flags } = parseArgs();
const v = resolveVideo(pos[0]);
const only = pos.slice(1);
const ats = String(flags.at ?? 0.8).split(",").map(Number);
const outDir = path.join(v.dir, "stills");
fs.mkdirSync(outDir, { recursive: true });

const serveUrl = await bundle({ entryPoint: v.entry, publicDir: v.publicDir });
const composition = await selectComposition({ serveUrl, id: "Main", inputProps: { only: [] } });
// where each narration beat starts and how long it runs, as the engine laid them out (continuous takes included)
const beats = composition.props.beats ?? [];
const made = [];
for (const { id, from, frames } of beats) {
  if (only.length && !only.includes(id)) continue;
  for (const at of ats) {
    const output = path.join(outDir, ats.length > 1 ? `${id}@${at}.png` : `${id}.png`);
    await renderStill({ serveUrl, composition, frame: Math.min(composition.durationInFrames - 1, from + Math.round(frames * at)), output, imageFormat: "png", scale: 0.5, inputProps: { only: [] }, chromiumOptions: { gl: flags.gl ?? "angle" } });
    made.push(output);
    process.stdout.write(".");
  }
}
// contact sheet, 3 per row (or one row per scene with several --at values)
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sheet-"));
made.forEach((f, i) => fs.copyFileSync(f, path.join(tmp, `${String(i).padStart(3, "0")}.png`)));
const cols = ats.length > 1 ? ats.length : 3;
const rows = Math.ceil(made.length / cols);
// -reinit_filter 0: PNG stills can differ in pixel format, and a filter-graph rebuild would reset the tile
execFileSync("ffmpeg", ["-v", "error", "-y", "-reinit_filter", "0", "-i", path.join(tmp, "%03d.png"), "-vf", `format=rgb24,scale=640:-1,tile=${cols}x${rows}:padding=6:color=gray`, "-frames:v", "1", "-update", "1", path.join(outDir, "sheet.png")]);
fs.rmSync(tmp, { recursive: true });
console.log(`\n✓ ${made.length} stills → ${path.join(outDir, "sheet.png")}`);

// Layout audit on each scene's latest still (when the frame is fullest). Warnings, not errors: a title card
// or a deliberate single focal element can be fine. Skip with --no-audit.
if (!flags["no-audit"]) {
  const last = Math.max(...ats);
  const flagged = [];
  for (const f of made) {
    const m = path.basename(f, ".png").match(/^(.*?)(?:@([\d.]+))?$/);
    if (ats.length > 1 && Number(m[2]) !== last) continue;
    const { issues } = auditStill(f);
    if (issues.length) flagged.push([m[1], issues]);
  }
  if (flagged.length) {
    console.log(`\nlayout audit (at ${last}; see DESIGN.md "Layout"):`);
    for (const [id, issues] of flagged) for (const i of issues) console.log(`  ⚠ ${id}: ${i}`);
  } else console.log("layout audit: no issues");
}
