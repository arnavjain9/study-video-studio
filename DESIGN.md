# Designing learning slides

How to make lesson videos that people actually learn from. Each rule names the component in
`lib/lesson` that implements it. Read this before building scenes; check the list at the end before rendering.

Sources: Richard Mayer's multimedia-learning principles (*Multimedia Learning*, Cambridge UP) — the research on
learning from narrated visuals, which is exactly this format; Michael Alley's assertion–evidence slides
(*The Craft of Scientific Presentations*); Rougier, Droettboom & Bourne, "Ten Simple Rules for Better Figures"
(PLoS Comput Biol 2014, github.com/rougier/ten-rules); the Harvard Catalyst slide design checklist; Okabe & Ito's
colour-blind-safe palette; and retrieval-practice and worked-example research (Roediger & Karpicke; Sweller).

## The core idea

The narrator carries the words; the screen carries the **picture of the idea** and shows **where to look**.
Viewers have one channel for words (ears) and one for pictures (eyes). Use both, and don't put the same words on
both.

## Learning rules

1. **One idea per scene, stated as an assertion title.** The title is the claim this scene proves, as a short
   sentence: "Step against the slope to go downhill", not "Gradient descent". The body is the visual evidence
   for that claim. If you can't write the assertion, the scene isn't about one thing yet. Titles are one line
   (the Shell shrinks long ones to 40 px; aim for ≤ 50 characters).
2. **Signal where to look (signaling).** At every moment, one thing on screen is "the thing the narrator is on",
   marked with the **accent** colour, and finished things recede. Built in: `Bullets` (newest marked, older
   dimmed), `Card state="active"|"dim"`, `Code steps`, `Tex focus` (`\t{name}{…}` terms), `Flow activeAt`,
   `Matrix hl/hlRow`, `NeuralNet hl`, `Dot ring`, `Spotlight`, `Callout`.
3. **Reveal on the word (temporal contiguity).** Every element appears when the narrator says it: `at("keyword")`.
   Nothing appears early and waits; nothing important arrives silently.
4. **Put words on the thing (spatial contiguity).** Label curves at their ends (`Fn`/`Series`/`Seg` `label`), points
   with `Dot label`, regions with `Band label`, parts of a diagram with `Callout`. **No legends**, no "see the
   key", and no explanation box far from what it explains.
5. **Cut what doesn't teach (coherence).** No decorative backgrounds, stock icons, clip art, gratuitous 3D, or
   motion without meaning. Every element should help explain the idea; if removing it loses nothing, remove it.
6. **Don't print the narration (redundancy).** On-screen text is keywords, labels, equations and short phrases
   (≤ ~6 words per element, ≤ ~25 words per frame), not the sentence being spoken. A card that repeats the voice
   competes with it. The exception is captions, which stay on by default for muted and phone viewing;
   `"captions": false` in video.json turns them off for a purer learning setup.
7. **Chunk it (segmenting).** Scenes of 15–25 s; sections of 3–6 scenes; a `Chapters` map at each section start so
   the viewer always knows where they are. Long derivations become several scenes.
8. **Name things first (pre-training).** Before a mechanism, introduce its parts with `Terms` (term + one-line
   meaning, in the colour the term keeps all video). Then the mechanism scene has room for the mechanism.
9. **Concrete before abstract.** Show a worked case (numbers, a real sentence, a real code line) before the general
   rule, then link them: the same colours for the same quantity in the example, the equation and the plot.
10. **Worked examples, then fade.** `Steps` / `Derivation` walk through one solved example line by line; the next
    example leaves the last steps for the viewer (`Predict` with the answer after a pause).
11. **Make them retrieve (testing effect).** Every 3–5 minutes: a `Predict` (open question, pause, answer) or `Quiz`
    (multiple choice with a one-line `why`). End each section with a recap that asks before it tells.
12. **Talk to the viewer (personalization).** Narration in "you" and "we", conversational, one claim per sentence.

## Look

One look for every lesson, so the library reads as one body of work (`lib/lesson/theme.tsx` explains each
choice). It's built for the real viewing situation: a student at night, lamp-lit room, screen dimmed, tired eyes.

- **Canvas, not slides.** Figures, equations and words sit directly on a deep slate-blue canvas. Hierarchy comes
  from type size and weight (one family, Atkinson Hyperlegible Next, 300–800) and from space, not from boxes.
  Use a container (`Card`, with `at` to reveal and `state="active"` to mark it) only when a boundary is part of the
  meaning; never nest them. Tabular facts go in a `Table` (no box), command-line steps in a `Terminal`, real UI in a `Window`.
- **One highlighter.** The accent yellow means "look here now": a `Mark` sweep behind words, the active node's
  ring and light, the current code line, the step being taken. Everything else is in concept inks (`R`) or neutral.
  Never colour plain data with it: a chart's bars, points or cells take a concept ink, and only the one being
  discussed turns accent (`Bars hl`, `Matrix hl`). A chart that's all yellow has no place to look.
- **One left edge.** The section label and title sit at x 100, the content area's left edge. Text blocks in the
  content start on that edge (or on a `Split` column's edge); a figure may centre in its column, but a lone text
  column floating at an arbitrary x reads as unplanned. Centre a whole composition only when it has no text column
  (a title card, a single equation, a `Takeaway`).
- **Stable frame.** The Shell's background, progress hairline and header don't transition: consecutive scenes with
  the same `section` + `title` keep one header that never re-animates, and only the content dips out and in. Reuse
  a title across scenes when they prove the same claim in steps, instead of inventing a near-synonym.
- **Change in place.** When an idea develops, transform what's on screen instead of cutting to a new picture:
  `TexMorph` for algebra, `CodeMorph` for code that grows or changes, `Morph` for any layout (sorting cells,
  reordering lists), `Fn morph` / `Seg dx` for curves, `Camera` to push in on the detail being discussed. The
  viewer's eye stays on one continuous object (object constancy).
- **Continuous takes.** When a mechanism builds over more than one beat of narration, keep one picture and let it
  develop instead of cutting to a new scene: split the narration into beats and mark each later beat `cont: true` in
  index.tsx (no `C`; the first beat's component draws the whole take, and `at()` finds keywords in any beat). A take
  of 2–4 beats (40–90 s) suits a derivation, a walk down a loss curve, a matrix bending space. Cut only when the idea
  changes. The 0.8 s gap between beats (`timing.gap`) is a breath, not a transition: the picture keeps moving.
- **Canvas mode.** Leave out `title` when the picture *is* the point (geometry, a transformation, a 3D space): the
  section label stays and the visual gets the full frame. Keep assertion titles for most scenes; technical videos
  need the claim stated. A take reads well as canvas once its claim was titled in the scene before.
- **One value drives every view.** When a quantity changes, animate it once with `track()` and feed that number to
  every place it appears: the dot on the curve, the number in the equation, the bar, the matrix entry. They then
  move together by construction (the template's `Descent` and `Layer`).
- **Point the way 3Blue1Brown does.** Name a piece of an equation with a brace that grows under it
  (`<Tex brace={{ term, at, label }}>` on a `\t{name}{…}` term) and point at a term with an outline that draws around
  it (`<Tex ring={…}>`; `<Mark kind="ring">` for anything else) instead of tinting it. Shapes become other shapes
  (`ShapeMorph`: a histogram smoothing into a density, a circle unrolling into a line) instead of a cut, and the
  first shape draws its outline before it fills.
- **Let it breathe.** After the motion that carries the idea (a grid shearing, a dot settling, a curve shifting),
  give it a second or two without words: "Watch the grid. `<pause 1>`". Reading the motion is the learning; talking
  over it splits attention.
- **Use real libraries for real visuals.** Spatial ideas (embeddings, loss surfaces, vector geometry in 3D) go in
  `Space` (three.js via @remotion/three); 2D math geometry (vectors, fields, parametric curves) in `MathPlane`
  (Mafs); code through Shiki (VS Code's own grammars and themes); icons from Phosphor. Reach for these before
  hand-drawing an approximation in SVG.
- **Carry objects across scenes.** Reuse the same space, camera pose, numbers and colours from scene to scene (a 3D
  embedding space set up early returns when the mechanism uses it) so the video reads as one explanation, not a deck.
- **Light is local.** Glow only comes from the active thing (`glow()`), never as ambient decoration. No halos on
  every point: fade what isn't being discussed instead.
- **Borrowed figures** are softened for the dark canvas (`Figure night="dim"`, or `"invert"` for line art).
- **Banned** (each reads as template or AI-made): coloured side-stripe borders on cards, uppercase letter-spaced
  kicker labels above every block, gradient text, glass blur, icon-in-a-rounded-square headers, rows of identical
  cards, the big-number-with-small-label hero stat, emoji. Pick a structure that fits the idea instead.

## Visual rules

**Text size** (1080p): body ≥ 30 px, labels and axis text ≥ 22 px, nothing below 20 px. If it doesn't fit, cut
words or split the scene; never shrink below these.

**Layout.**
- Fill the 1720×760 content area and balance it. Centre the group (`Center`, `Split` columns centre
  vertically) rather than stacking from the top and leaving the bottom third empty. `npm run stills` audits
  every scene and flags empty bands, overflow past the margins, and busy frames.
- At most about 3 visual groups per frame and 6 items per list. Use `Split` for the usual "visual left (60%),
  short text right (40%)" layout.
- Keep the visual (the picture of the idea) as the largest thing on screen, with text supporting it.

**Colour = meaning.**
- In each video's `ui.tsx`, map every recurring concept to one series colour in `R` (e.g. `R.loss = C.s2`), and
  use those names everywhere: equation (`\sb{L}`), plot, code notes, `Terms`.
- `accent` means only "look here now"; `ok` and `err` mean only right/wrong (or gain/loss). Don't spend them on
  decoration.
- ≤ 4–5 colours in one frame. Never rely on colour alone: label the thing too (some inks are close for
  colour-blind viewers).

**Charts** (Ten Simple Rules).
- Know the one message the chart makes, and say it in the title.
- Label axes with words and units. Keep ticks sparse, or drop them for schematic graphs (`ticks={false}` econ style).
- Bars start at zero. Don't mislead with truncated axes or dual axes.
- Draw the curve in when it's mentioned (`p`). Show change by moving or morphing the same curve (`Seg dx`,
  `Fn morph`) with a dashed ghost of the old position, not by cutting to a new chart.
- Don't trust defaults: check each still and adjust label positions (`ldx`/`ldy`/`lx`/`ly`) where they collide.

**Pacing** (dense material needs time to digest; 1.1x with tight gaps is too fast). Aim for 130–160 words per minute:
narration at speed 1.0 with 0.5 s between sentences, about 1 s between the beats of a continuous take (`timing.gap`),
and about 1.3 s held after a scene's last word (`timing.tail` 40) before the crossfade. The voice pauses only between
sentences, so pace through the writing: sentences under ~20 words, one claim each; a comma-chained list of four steps
reads in one breath, four short sentences give each step its own pause. Give a new visual a beat before the next
idea: at most one new element per sentence, reveals finished before the next sentence starts, and a short sentence
("Watch where it lands.") in front of any motion the viewer must follow. Prefer one more scene over cramming a second
idea into this one. `npm run check` names scenes that break these limits.

**Highlights** (`Mark`) cover the whole thing, centred: the full line height on words, the full box on equations
(`<Mark at={…}><Tex …/></Mark>`). Never an underline-strip that only catches the baseline. In code, the band spans the
whole line (`Code steps`/`hl`); don't hand-position bands over code with pixel offsets.

**Numbers** use the sans with tabular figures (`fontVariantNumeric: "tabular-nums"`), as `Bars` does; mono is for code.

**Motion.** One focal action at a time; everything else holds still. A reveal comes from a cause (an arrow pulse,
a highlight); stagger groups about 4 frames (`stagger`); fade what's done rather than leaving it at full
strength. `interpolate` ranges must increase: build keyword frames with `spread()`.

## Recipes by topic

- **Economics:** `Plot` + `Axes ticks={false} arrows`; curves as `Seg`; shifts animate `dx` with a dashed ghost
  (`dash`); equilibria `Dot guides xLabel yLabel` at `intersect(...)`; gaps as `Band`; arithmetic as `Steps`;
  multiplier rounds as `Bars`.
- **Neural networks / ML:** `NeuralNet` (`forward`, `backward` waves, `weights`, `acts`); loss surfaces as
  `Surface3` with a descent path (`Line3` + `Point3`) or, in 1D, `Fn` with `Tangent` and a `Dot` stepping down;
  embeddings and attention as `Space` with `Point3`/`Arrow3`/`Cloud3`; dot products and projections in `MathPlane`; training curves as `Series`; attention, confusion and weight matrices as
  `Matrix heat`; tokens as `Cells wide`; equations as `Tex` with focus; PyTorch as `Code lang="python" steps`.
- **Neuro-AI / papers:** the paper's own figures through `Figure` (with `credit`, and `zoom` into the panel being
  discussed); results re-plotted as `Series` / `Scatter` / `Bars` when the original figure is too dense to read in
  video; brain-to-model mappings as `Flow` or `Compare`.
- **Alignment / AI systems:** pipelines (pretraining → SFT → RLHF, reward models, evals) as `Flow` with `activeAt`
  walking the stages and `back` edges for feedback loops; trade-offs as `Compare`; misconceptions as `Quiz`;
  concrete prompts and outputs as `Code lang="markdown"` or real screenshots, never paraphrased.
- **CS / programming:** `Code steps` and `notes`; memory as `Obj` / `Var` / `Region` + `Arrow`; arrays as `Cells`
  with a `cursor`; recursion and search as `Tree path`; complexity as `Fn` curves.
- **Linear algebra / layers:** `PlaneMap` with a `track()`ed matrix (stretch, shear, rotate, collapse to show a
  zero determinant with `square`), then `fn={act.tanh}` / `act.relu` with a tracked `t` to show the activation
  bending the plane; the matrix beside it as `Tex` whose entries read the same tracked numbers, each column a
  `\t{}{}` term in î / ĵ's colour so `ring` can point at it.
- **Probability / statistics:** a histogram (`shape.bars`) that `ShapeMorph`s into its density curve; a brace under
  the term of a formula being explained.
- **Math:** `Derivation` (one line per step, a note beside each); `Tex write` when the narrator builds an equation; key terms `\t{}{}` + `focus` when explaining what
  each symbol does; a plot beside the equation showing the same coloured quantity.

## Before you render

- [ ] Every title is an assertion; every scene has one idea.
- [ ] Every frame has one obvious place to look, and it matches the words.
- [ ] No sentence on screen that the narrator is also saying (captions aside).
- [ ] Text sizes ≥ 30 / 22 px; ≤ 6 items in a list; nothing overflows.
- [ ] Colours mean the same thing all video (the `R` map); labels sit on what they name.
- [ ] A `Predict` or `Quiz` every 3–5 minutes, with real think-time in the narration (`<pause 4>` before the answer); a `Chapters` map at each section start; key terms before mechanisms.
- [ ] `npm run stills` layout audit is clean, or each remaining warning is a deliberate choice (title cards).
- [ ] Borrowed figures carry a credit.
- [ ] Every box, card or node has all four corners rounded alike: one `borderRadius` number, never per-corner
      values or `"16px 16px 0 0"`. A box rounded on top and square on the bottom looks like a glitch. Only plot bars
      meet their baseline square, and the kit draws those. `npm run check` warns about mixed corners.

## Component index (`lib/lesson`)

| Purpose | Components |
|---|---|
| Frame, layout | `makeTheme()`, `makeShell`, `useTheme`, `Center`, `Split`, `Fit`, `Camera` |
| Text | `Mark` (highlighter; `kind="ring"` draws an outline instead), `Em`, `K`, `Big`, `Label`, `Tag`, `Bullets`, `Card` (sparingly), `Icon` (Phosphor: `name` or `ph={AnyIcon}`), `Chip`, `Count` |
| Blocks | `Table` (row reveals, moving `hl` band, numbers right-aligned), `Window` (frame for a terminal, browser or app screenshot), `Terminal` (commands type out, output follows) |
| Learning devices | `Chapters`, `Terms`, `Predict`, `Quiz`, `Takeaway`, `Compare`, `Steps` |
| Attention | `Callout`, `Spotlight`, focus props on most components |
| Math, code | `Tex` (`\sa`…`\sf`, `\acc`, `\ok`, `\err`, `\t{name}{}`; `write` writes it on; `brace` / `ring` on named terms), `Derivation`, `M` (inline), `Code` (Shiki; `theme="vesper"` default or `"kanagawa-wave"`) |
| Change in place | `Morph` (any JSX), `TexMorph` (equations rearranging), `CodeMorph` (code evolving), `Camera`, `Fn morph`, `Seg dx` |
| 3D (three.js) | `Space` (cam, labels), `orbit`, `lerpCam`, `Point3`, `Arrow3`, `Cloud3`, `Line3`, `Surface3`, `Floor`, `Axes3`, `v3` |
| 2D math (Mafs) | `MathPlane`, `Coordinates`, `MVector`, `MPoint`, `MLine`, `MPlot` (`OfX`, `Parametric`, `VectorField`), `MPolyline`, `MPolygon`, `MCircle`, `MText`, `MLaTeX`, `vec` |
| Plots | `Plot`, `Axes`, `Fn`, `Series`, `Scatter`, `Seg`, `Dot`, `PArrow`, `Band`, `PText`, `Tangent`, `Bars`, `intersect`, `shift` |
| Plane maps | `PlaneMap` (grid under a 2×2 matrix and then any `fn`, î/ĵ, `vectors`, `square` = determinant; `LinearMap` is the same), `act` (relu, tanh, sigmoid), `apply2` |
| Shapes | `ShapeMorph` (any SVG path into the next, outline-then-fill entrance), `shape` (circle, rect, polygon, curve, bars) |
| Diagrams | `Svg`, `T`, `Arrow` (`pulse`), `Flow` (auto layout), `NeuralNet`, `Matrix`, `Tree`, `Cells`, `Obj`/`Var`/`Region`, `Figure` |
| Timing | `useAt`, `track` (one keyframed value or array for linked views), `lin`, `ease`, `vis`, `step`, `stepIndex`, `spread`, `stagger`, `flash`, `smootherstep` |

`templates/lesson` (what `npm run new <slug>` copies) is a short working lesson that uses most of
these; copy patterns from it.
