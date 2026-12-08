import { registerRoot } from "remotion";
import { defineExplainer, type Scene } from "../../lib/engine";
import vo from "./vo.json";
import cfg from "./video.json";
import { Shell } from "./ui";
import * as S from "./scenes";

// Order = video order. `id` must match narration.json; `section` is the small label; `title` is the heading.
// Titles are assertions: the claim this scene proves, in a short sentence (DESIGN.md "Titles").
// `cont: true` continues the previous scene's picture through another narration beat (no C, no cut).
const SCENES: Scene[] = [
  { id: "title", section: "Lesson · Neural networks", C: S.Title },
  { id: "map", section: "Roadmap", title: "Learning is a three-step loop", C: S.Map },
  { id: "terms", section: "Key terms", title: "Four words you'll need", C: S.Terms_ },
  { id: "net", section: "1 · Predict", title: "Every line is a number we can change", C: S.Net },
  // canvas mode: no title, so the picture gets the whole frame (DESIGN.md "Continuous takes and canvas mode")
  { id: "layer", section: "1 · Predict", C: S.Layer },
  { id: "loss", section: "2 · Measure", title: "The loss turns a miss into one number", C: S.Loss },
  // a continuous take: descent-2 keeps the same picture moving, no cut (cont: true, no C)
  { id: "descent", section: "3 · Update", title: "Step against the slope to go downhill", C: S.Descent },
  { id: "descent-2", section: "3 · Update", cont: true },
  { id: "code", section: "3 · Update", title: "Four lines do all of it", C: S.CodeScene },
  { id: "loop", section: "The loop", title: "Training is a cycle", C: S.Loop },
  { id: "attention", section: "Same idea, bigger model", title: "Attention weights are learned too", C: S.Attention },
  { id: "rates", section: "Tuning", title: "Step size decides crawl, bounce, or converge", C: S.Rates },
  { id: "quiz", section: "Check yourself", C: S.QuizScene },
  { id: "outro", section: "Recap", title: "Predict, measure, step, repeat", C: S.Outro },
];

registerRoot(defineExplainer({ scenes: SCENES, vo, Shell, timing: cfg.timing }).Root);
