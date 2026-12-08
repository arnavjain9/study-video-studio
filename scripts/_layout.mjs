// Pixel-level layout audit for review stills (half-scale 960×540 PNGs from `npm run stills`).
// Finds "ink" (pixels that differ from the background) inside the content area and flags:
//   - big empty bands (content crammed into the top or one side, the rest of the frame blank)
//   - content past the side margins (overflow)
//   - very busy frames (lots of text / outlines: likely too much on screen at once)
// It can't judge meaning; it catches the layout slips that are easy to miss on a contact sheet.
import { execFileSync } from "node:child_process";

const W = 960, H = 540;
// content area at half scale: x 50..910, y 100..480 (full: 100..1820 × 200..960)
const Z = { x0: 50, x1: 910, y0: 100, y1: 480 };

const readRGB = (file) => execFileSync("ffmpeg", ["-v", "error", "-i", file, "-vf", `scale=${W}:${H}`, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], { maxBuffer: W * H * 3 + 1024 });

export function auditStill(file) {
  const px = readRGB(file);
  const at = (x, y) => (y * W + x) * 3;
  // background = most common colour along the left margin (x = 12)
  const counts = new Map();
  for (let y = 100; y < 470; y += 3) {
    const i = at(12, y);
    const k = `${px[i] >> 3},${px[i + 1] >> 3},${px[i + 2] >> 3}`;
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const [bgKey] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  const bg = bgKey.split(",").map((v) => (+v << 3) + 4);
  const ink = (x, y) => {
    const i = at(x, y);
    return Math.max(Math.abs(px[i] - bg[0]), Math.abs(px[i + 1] - bg[1]), Math.abs(px[i + 2] - bg[2])) > 28;
  };
  const rowInk = [], colInk = new Array(W).fill(0);
  let total = 0;
  for (let y = Z.y0; y < Z.y1; y++) {
    let n = 0;
    for (let x = Z.x0; x < Z.x1; x++) if (ink(x, y)) { n++; colInk[x]++; }
    rowInk.push(n);
    total += n;
  }
  const zw = Z.x1 - Z.x0, zh = Z.y1 - Z.y0;
  const rows = rowInk.map((n, i) => (n > zw * 0.004 ? i : -1)).filter((i) => i >= 0);
  const cols = colInk.map((n, x) => (x >= Z.x0 && x < Z.x1 && n > zh * 0.004 ? x : -1)).filter((x) => x >= 0);
  const issues = [];
  if (!rows.length) return { issues: ["content area looks empty"], fill: 0 };
  const top = rows[0] / zh, bottom = 1 - (rows[rows.length - 1] + 1) / zh;
  const left = (cols[0] - Z.x0) / zw, right = 1 - (cols[cols.length - 1] + 1 - Z.x0) / zw;
  if (bottom > 0.3 && bottom - top > 0.2) issues.push(`bottom ${Math.round(bottom * 100)}% of the content area is empty: centre the layout vertically or enlarge it`);
  if (top > 0.45 && top - bottom > 0.25) issues.push(`top ${Math.round(top * 100)}% is empty: content sits low`);
  if (right > 0.45 && right - left > 0.3) issues.push(`right ${Math.round(right * 100)}% is empty: content is crammed left (use Split or a visual on the right)`);
  // overflow past the side margins (between frame edge and content area)
  let over = 0;
  for (let y = Z.y0; y < Z.y1; y++) for (const x of [Z.x1 + 8, Z.x1 + 20, Z.x0 - 20]) if (x > 0 && x < W && ink(x, y)) over++;
  if (over > 6) issues.push("something extends past the side margin (overflow?)");
  // busyness = sharp light/dark transitions per pixel (text and outlines; solid panels don't count).
  // Calibrated on past videos: ~1–4% is typical, above ~5.5% the frame had 5+ separate panels or blocks of prose.
  let edges = 0;
  for (let y = Z.y0; y < Z.y1; y++) for (let x = Z.x0 + 1; x < Z.x1; x++) {
    const i = at(x, y), j = at(x - 1, y);
    const l = (k) => 0.3 * px[k] + 0.59 * px[k + 1] + 0.11 * px[k + 2];
    if (Math.abs(l(i) - l(j)) > 40) edges++;
  }
  const busy = edges / (zw * zh);
  if (busy > 0.055) issues.push(`very busy (${(busy * 100).toFixed(1)}% edges): too much at once? split the scene or reveal in steps and fade what's done`);
  return { issues, fill: total / (zw * zh), busy };
}
