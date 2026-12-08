---
name: video
description: Make a narrated, captioned learning video (a lesson built on the lesson kit, optional two-voice dialogue) from anything — a video brief, a course outline, a paper, an article URL, notes, or code — or revise an existing one. Triggers on "make a video of…", "/video <link|PRs|repo>", "explain this as a video", "video walkthrough of these PRs", or changes to a previous video (fix a scene, shorten, change voice, re-render).
---

# Video

Turn whatever the user hands you into a video someone would actually choose to watch instead of
reading the source: clear story, real visuals, every scene moving, and accurate claims.

All videos live in this studio (this repo's `projects/` folder). **Read `CLAUDE.md` first**: it has the
commands, workflow, scene conventions and gotchas. This skill is about judgment; CLAUDE.md is about
mechanics. Never scaffold a new project. Use `npm run new`, or edit an existing video in `projects/` in place.

## How to work

**Confirm the direction, then run end to end.** Videos differ in goal, audience and style, and a wrong
direction wastes the whole build. So after you've read the source (step 1), and before writing narration,
propose a direction with a concrete default and ask the user to confirm or adjust it, in one AskUserQuestion
call (see "0. Propose a direction"). After that, don't stop again: make reasonable assumptions, build the
video, and report what you assumed. Skip the check-in only when the user already settled the direction (they
named the audience, length or voice, said "just make it", or it's a revision of an existing video), or when no
one can answer (a scheduled or unattended run). Then state the direction you picked at the top of your report.

**Be resourceful.** Aim for the best possible video, not the minimum that works from what you were
handed. Use any tool that helps: web search, the source's references and linked pages, related
posts or docs, the author's earlier work, `gh`, cloning and running code, the live product, and
other skills. Fill in missing context, check claims, find better visuals, and figure out what a
term or system is rather than guessing. A narrow source doesn't limit you to what's in it.
If an approach fails, try another before you settle for less.

**Audience defaults:**
- Articles, posts and papers: a smart viewer who hasn't read the source.
- Course outlines, lecture notes, exam reviews and technical papers: **a learner.** The goal is that they can
  explain and use the idea afterwards, not just recognise it. Build it as a lesson (see "3a").
- PRs, branches, repos and code: **internal.** The viewer is the user, who wants to understand what
  was done, often because they're about to review it. Optimize for "I could now review or discuss
  this confidently." Make it a public or launch-style video only when the user says so.

**Length follows content.** A single small PR might be 1–2 minutes; a dense post, 5–8. Don't pad,
and don't cram. One idea per scene.

## 0. Propose a direction

Read the source first, so the proposal is specific. Then ask, with your recommendation first and marked
"(Recommended)", at most four questions, only the ones that matter for this source:

- **Audience and goal**: who watches and what they should walk away with (e.g. "leadership: what changed
  and why it matters, 2–3 min" vs "engineers about to review: how it works, where the risk is").
- **Voice**: one narrator (default), or dialogue for dense, technical material where a skeptical voice helps: a
  **host** who asks what the viewer is thinking and a **guide** who explains, both off screen (see "3c").

Fold length and tone into the audience option text rather than asking separately.

## 1. Understand it better than a skim

Go to the primary material and read all of it before writing a word.

- **Links and papers:** fetch the page itself (raw HTML first, a browser if it's client-rendered), or render a
  PDF's pages to images so you can read and reuse its figures (see CLAUDE.md). Never work from a summary.
  Get the full text and every figure. If it's behind a login, say so.
- **PRs and diffs:** description, full diff, commits, review threads, linked issues, CI results.
  Read the surrounding code too, not just the changed lines: callers, data flow, tests. Work out
  *why* it was done, what the alternatives were, and where the risk is. If seeing behavior helps,
  run it and capture before/after.
- **Repos:** entry points, architecture, the main data or control flow, and what's unusual.
- **Notes or a topic:** research enough to be correct, and cite where claims came from.

## 2. Find the story

Decide the one-sentence takeaway first, then the arc that earns it. Usually that's the problem,
the key insight, how it works, the evidence, and what it means. For review-oriented PR videos, also
cover: the shape of the change, the important decisions, what's risky or subtle, how it's tested,
and where a reviewer should look.

Write narration for the ear, in your own words. Keep exact numbers, names and quotes from the
source, and never invent metrics. If you simplify, stay truthful.

Voice: Kokoro by default. If the user wants a more natural voice, or `.env` has `OPENROUTER_API_KEY`, use
Gemini TTS (CLAUDE.md, "Voices"). Direct the voice like casting a person, not
painting a mood: a natural persona ("a warm, clear, conversational explainer talking to a smart friend") gives
lively, believable delivery; theatrical words ("hushed", "dramatic") make it overact. Keep inline pauses and breaths
rare. For dialogue, see "3c. Write the dialogue".

## 3. Make it visual

Videos use the lesson kit (`lib/lesson`). **Read `DESIGN.md` first**: it turns the learning research
into concrete rules, defines the look, and says which component does what. The essentials: an assertion title
per scene, one obvious place to look at every moment (the highlighter), words on the things they name, no
narration printed on screen, colours that mean one concept all video, and figures on the canvas rather than
text in boxes.

- **Real artifacts first:** the source's own figures, actual UI screenshots, and real code shown as focused snippets with highlighted
  lines, never walls of code.
- **Custom animated diagrams for everything else:** flows, before/after, architecture, numbers
  that count up, comparisons. Every scene should have something moving that explains the idea, in
  sync with the words.
- **One look for every lesson** (DESIGN.md "Look"). Don't restyle per source; spend the effort on the diagrams.
  Prefer change in place over new pictures: `Morph` (code, equations, any layout), `Camera` push-ins, moving
  highlights.
- **Check the layout audit** that `npm run stills` prints, and fix real problems (empty bottom thirds, crowded
  frames) rather than explaining them away.

## 3a. Teach it (learning videos)

When the goal is learning (courses, exam prep, papers, technical concepts):
- **Plan the lesson before the slides.** List what the viewer should be able to do afterwards, the terms they
  need first (a `Terms` scene), and the misconceptions worth confronting.
- **Structure:** a `Chapters` map at each section start; each section goes concrete example → general rule →
  check (`Predict` or `Quiz`) → one-line `Takeaway`. Weight time toward what's hardest or weakest for this viewer.
- **Link representations.** The same quantity keeps its colour across the equation, the plot, the code and the
  words (`R` in ui.tsx), so the viewer can map one onto the other.
- **Retrieval every 3–5 minutes**, with a real pause before the answer ("pause and try it" in the narration).
- **Worked example, then a faded one** for anything procedural (derivations, calculations, algorithm traces).


## 3c. Write the dialogue (two voices)

Cast: a **host** (a bright, natural voice) who is the viewer's stand-in, and a **guide** who explains. Both are off
screen; the visuals stay the lesson's.

- The host asks what *this* audience would actually be wondering right then, in their words. For engineers, real
  objections, not "tell me more". If a line doesn't resolve a doubt, cut it.
- Host lines are short; the guide answers briefly and stops. Now and then the host says the takeaway back, which
  doubles as the viewer's "aha". A little skepticism goes a long way; no banter, filler or praise.
- The outro is the host's recap in their own words.

An example beat, for tone (an engineering explainer of a chat-memory design):
```
host:  Why the last message, not the first?
guide: Take the doc's example. T is ten, and the view is zero plus four, four plus four, eight plus one,
       nine plus one. From the last message, eight and nine are most due, which is what push merges.
       From the first, zero to seven wins instead, rewriting an old line.
```

## 4. Verify, then deliver

Follow the check → stills → preview → full render loop in CLAUDE.md. Look at the stills and fix
what you see, including overlaps, empty stretches, unreadable text, and timing that doesn't match
the words. Then report:
the output path, length, what the video covers, what you verified, and any assumptions or gaps. You can't
hear the audio, but `npm run listen` can (with the OpenRouter key): use it to check the narration transcript.
Say plainly that you haven't watched it end to end.

Then deliver and clean up with `npm run finish <slug> "<Readable Title>" -- --yes`: it copies the MP4 to the delivery
folder, checks the copy and deletes the project folder (and any parallel-build parts). Only the final video is kept.

## Leave the studio better

Keep CLAUDE.md and this skill about taste, judgement and constraints that aren't obvious from the code, plus enough
orientation to move fast. Don't log one-off incidents or details a capable model would work out on its own: they
crowd out the guidance that matters and box future models in. If you hit a gotcha that will recur and isn't
discoverable, add it to CLAUDE.md briefly. If you built something other videos will want
(a code-diff scene, a PR timeline, a chart primitive), move it to `lib/lesson` (and list it in DESIGN.md's component index) or `templates/lesson`.
Generated assets in `projects/*/public/` are gitignored, so anything a fresh clone can't regenerate
(downloaded media, hand-made images) should be fetched by a script, not just dropped in.
Feel free to improve this skill or create new ones, especially if there was a long session with the user and there are learnings for future.
