# Parallel builds (videos over ~10 minutes)

A long video is split into groups that builder agents make at the same time, each in its own scratch folder, then
merged into the main folder with `merge.py`. The parts are throwaway: `npm run finish` deletes them with the main
folder once the final MP4 is delivered. Copy this file to `projects/<main>/BRIEF.md`, fill in the `<…>` parts and the
group table, and give each builder the brief plus its group.

## Main folder setup (you, before spawning builders)
1. `npm run new <main>`; write `ui.tsx` (the `R` colour map, `prettify`) and `video.json` (voice, `speech` map) once.
2. Add `"parts": ["<main>-m1", "<main>-m2", …]` to video.json, and copy `templates/parallel/merge.py` in.
3. Build the main folder's own scenes (title, roadmap, final drill, outro) in `scenes-m0.tsx`; put their narration in
   `base-narration.json` with `{"id": "_parts"}` where the parts go; in index.tsx put `  // parts` and
   `  // end parts` lines at that spot.

## Builder brief (copy and fill in)

One lesson, about <N> minutes, Kokoro `af_heart` at speed 1. The spec is `<brief or outline path>`: read your
sections IN FULL. The main video lives in `projects/<main>/`. You work only in your own folder and never edit the main one.

**Groups and budgets** (narration seconds, ±10%):
- `m1`: <sections>. ~<s> s, about <n> scenes. <priority notes>
- `m2`: …
The main folder already has the title, roadmap, final drill and outro. Don't duplicate them.

**Workflow** (group X, e.g. `m1`):
1. `npm run new <main>-X`, then `cp projects/<main>/ui.tsx projects/<main>/video.json projects/<main>-X/`. Never edit
   ui.tsx. Delete `"parts"` from your copy of video.json.
2. Write `narration.json` with ids prefixed by your group (`m1-curves`).
3. `npm run tts <main>-X`; write `scenes-X.tsx` (one exported `React.FC` per scene, names prefixed and globally unique,
   e.g. `M1Curves`; helpers as plain functions so `check` doesn't take them for scenes), `scenes.tsx` containing only
   `export * from "./scenes-X";`, and index.tsx SCENES lines like
   `{ id: "m1-curves", section: "1 · <Section>", title: "<assertion>", C: S.M1Curves },`.
4. `npm run check <main>-X` → `npm run stills <main>-X` → read the sheet and the layout audit and fix what they show.
5. Don't render. Don't touch `projects/<main>/`. When done, `touch projects/<main>-X/DONE` and report (a) your SCENES
   lines, (b) speech entries you added, (c) total narration time, (d) anything you're unsure of.

**Standard:** follow DESIGN.md (assertion titles, one idea per scene, reveal on the word, `Predict`/`Quiz` with a
real `<pause 4>`) and the spec's exact facts and examples. Teach why, then show it on a graph or in worked numbers.

## Merge and deliver (you)
`python3 projects/<main>/merge.py` → `npm run tts <main>` → `check` → `stills` → `render` →
`npm run finish <main> "<Readable Title>" -- --yes`.
