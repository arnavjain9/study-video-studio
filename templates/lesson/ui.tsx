// This video's look. The components come from the shared lesson kit (lib/lesson); this file only picks a
// theme, names this video's colour roles, and fixes caption spellings. Read DESIGN.md before building scenes.
import { makeShell, makeTheme } from "../../lib/lesson";
import cfg from "./video.json";

export * from "../../lib/lesson";

// One look for every lesson (lib/lesson/theme.tsx explains it). Don't restyle per video; meaning comes from R below.
export const theme = makeTheme();
export const C = theme.c;

/*
 * Colour = meaning, all video long. Give each recurring concept one ink here and use only these names in scenes,
 * so "loss" is the same colour in the words, the equation, the plot and the code. Accent (highlighter) is not a
 * concept colour: it means "look here now".
 */
export const R = {
  input: C.s3,
  weight: C.s1,
  loss: C.s2,
  grad: C.err,
  model: C.s4,
};

// Spoken forms → written forms for captions ("C I" → "CI").
export const prettify = (s: string) => s;

export const Shell = makeShell(theme, { prettify, captions: cfg.captions !== false });
