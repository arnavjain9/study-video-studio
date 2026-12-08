# study-video-studio

Turn a paper, course outline, article or topic into a narrated, captioned lesson video, the kind you'd watch to
actually learn something. An AI coding agent (Claude Code, or any agent that reads `AGENTS.md`) writes the script
and builds the scenes; the voice runs locally and free.

https://github.com/user-attachments/assets/1a9082af-42a3-44c6-b381-3974e77959dc

## What it can show

- **Math that moves**: planes that bend under a matrix and an activation, vectors, functions, tangents, gradient steps
- **Equations that write themselves**, with braces and rings that point at the term the narrator is talking about
- **Shapes that turn into other shapes**: a histogram smoothing into a bell curve, one region becoming another
- **3D scenes** (three.js): embeddings, surfaces, point clouds, with a slow camera drift
- **Code** that builds up line by line, diagrams and flow charts, neural nets, matrices, figures from the source
- **Check-yourself questions** that pause so you can answer before the reveal
- Every reveal is **timed to the spoken word**, with captions, in one dark theme built for watching at night

## Requirements

- Node 20+, and `ffmpeg` / `ffprobe` on PATH (`brew install ffmpeg` on macOS)
- Optional: an [OpenRouter](https://openrouter.ai) key in `.env` (see `.env.example`) for the more natural Gemini
  voice. Without it, narration uses [Kokoro](https://github.com/hexgrad/kokoro) locally, free.

## Quick start

The easy way: open this folder in Claude Code and ask

> make a video of &lt;a paper, an outline, a URL, a topic&gt;

It proposes a direction (length, sections, voice), then builds, checks and renders the video.

By hand:

```bash
npm install
npm run new my-lesson        # scaffold projects/my-lesson from the lesson template
npm run tts my-lesson        # narration → audio (downloads the Kokoro model on first run)
npm run check my-lesson      # cues, audio, types, pacing
npm run stills my-lesson     # one still per scene + a layout audit
npm run render my-lesson     # → projects/my-lesson/out/my-lesson.mp4
npm run studio my-lesson     # optional: live preview in Remotion Studio
```

The template is a short working lesson: edit `narration.json` (what's said) and `scenes.tsx` (what's shown).

## What's where

| | |
|---|---|
| `CLAUDE.md` (also `AGENTS.md`) | commands, workflow, conventions and gotchas |
| `DESIGN.md` | the learning and visual rules (Mayer's multimedia principles, colour = meaning, pacing) and which component implements each |
| `lib/lesson/` | the lesson kit: math, plots, plane maps, shape morphs, 3D, code, diagrams, quizzes |
| `lib/engine.tsx` | timing, word-level sync, captions, continuous takes, transitions |
| `templates/` | `lesson`: the starter `npm run new` copies; `parallel`: long videos built in parts |
| `.claude/skills/video/` | how an agent plans and builds a video |

Your videos stay local: `projects/` is gitignored, and `npm run finish` delivers the MP4 (to `../videos/` by default)
and deletes the working folder.

## Credits and licence

Built on [create-explainer-videos](https://github.com/triptu/create-explainer-videos) (MIT) and reshaped for learning
videos. MIT licensed (see `LICENSE`). Rendering uses [Remotion](https://www.remotion.dev), which is free for
individuals and small teams but needs a company licence for larger organisations; check its terms before using this
commercially.
