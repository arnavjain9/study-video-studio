// The lesson look: one theme for every video, so a library of lessons reads as one body of work. Don't restyle per
// video; give concepts meaning through the R map in each video's ui.tsx instead.
//
// Built for night viewing: a dim room, screen brightness down, tired eyes, 20+ minutes at a time.
//   bg       deep slate blue (oklch 0.18 0.027 255): calm, low chroma. Never #000 (encoders crush near-black and pure
//            black maximises halation) and don't lighten it.
//   text/ink warm paper-white, not pure white (white halates on dark; the warmth is gentler at night).
//   inks     s1..s6 are one family (oklch L 0.80–0.84, C 0.07–0.11): equally bright, none shouts. Saturated
//            colours vibrate on a dark background, so keep new inks in that band.
//   accent   the one highlighter yellow. It means "look here now" and nothing else, so no ink shares its hue.
//   ok/err   right/wrong, gain/loss. Keep concept inks visibly apart from them (s2 is apricot, not red-orange).
// Contrast (APCA, the dark-mode-aware measure): text and titles about Lc -89 to -91 (past about -90 text starts to
// halate, so don't push it toward white); inks about Lc -64 to -77; dim labels about -65, enough for 22–24 px. To
// make a colour stand out, raise the ink; darkening the background barely adds contrast.
//
// Type: Atkinson Hyperlegible Next + Mono, drawn by the Braille Institute for low-vision readers: letterforms that
// stay distinct at a glance (I l 1, O 0, rn m), which is exactly the job of a label in a moving frame. One family
// carries the whole hierarchy through weight (300–800) and size.
//
// Colour roles (meaning-stable for a whole video; DESIGN.md "Colour"):
//   text / dim / ink / bg / panel / panel2 / line   neutrals
//   accent (+accentT)   highlighter: THE thing to look at right now
//   ok / err (+ tints)  correct / wrong, gain / loss
//   s1..s6              inks for concepts: give each recurring concept one, in the video's R map
import React, { createContext, useContext } from "react";
import { loadFont as loadNext } from "@remotion/google-fonts/AtkinsonHyperlegibleNext";
import { loadFont as loadMono } from "@remotion/google-fonts/AtkinsonHyperlegibleMono";

export type Palette = {
  bg: string; panel: string; panel2: string; line: string; text: string; dim: string; ink: string;
  accent: string; accentT: string; ok: string; okT: string; err: string; errT: string;
  s1: string; s2: string; s3: string; s4: string; s5: string; s6: string;
  s1T: string; s2T: string; s3T: string; s4T: string; s5T: string;
  code: string;
};
export type Fonts = { sans: string; mono: string };
export type Theme = { c: Palette; font: Fonts };

export const PALETTE: Palette = {
  bg: "#09121F", panel: "#0F1A28", panel2: "#162232", line: "#2E3A4A",
  text: "#E7E2DA", dim: "#B5BDC7", ink: "#E8E4DD",
  accent: "#F9D75C", accentT: "#363728",
  ok: "#89E29D", okT: "#1D3233", err: "#FE8A88", errT: "#2F252F",
  s1: "#86CDFF", s2: "#F5B675", s3: "#82DED2", s4: "#C2B1F8", s5: "#F5A6C4", s6: "#BAD1A0",
  s1T: "#1C2F42", s2T: "#2E2C2C", s3T: "#1C323B", s4T: "#262B41", s5T: "#2E2939",
  code: "#040A14",
};

let fonts: Fonts | null = null;
const loadFonts = (): Fonts => {
  if (!fonts) {
    const w = ["300", "400", "500", "600", "700", "800"] as ("300" | "400" | "500" | "600" | "700" | "800")[];
    fonts = {
      sans: loadNext("normal", { weights: w, subsets: ["latin", "latin-ext"] }).fontFamily,
      mono: loadMono("normal", { weights: ["400", "500", "700"], subsets: ["latin", "latin-ext"] }).fontFamily,
    };
  }
  return fonts;
};

/** The theme. Overrides exist for the rare case a source needs a specific colour; prefer the defaults. */
export const makeTheme = (over: { c?: Partial<Palette> } = {}): Theme => ({ c: { ...PALETTE, ...over.c }, font: loadFonts() });

export const ThemeCtx = createContext<Theme | null>(null);
/** The current theme (set by the Shell from makeShell). */
export const useTheme = (): Theme => {
  const t = useContext(ThemeCtx);
  if (!t) throw new Error("useTheme: no theme. Render lesson components inside the Shell from makeShell().");
  return t;
};
export const ThemeProvider: React.FC<{ theme: Theme; children: React.ReactNode }> = ({ theme, children }) => <ThemeCtx.Provider value={theme}>{children}</ThemeCtx.Provider>;

/** The concept inks as an array (s1..s6), for mapping index → colour. */
export const seriesOf = (c: Palette) => [c.s1, c.s2, c.s3, c.s4, c.s5, c.s6];

/** Mix a hex colour toward another (t=0 → a, t=1 → b). */
export const mix = (a: string, b: string, t: number) => {
  const h = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  const [x, y] = [h(a), h(b)];
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * Math.max(0, Math.min(1, t))).toString(16).padStart(2, "0")).join("");
};
/** Hex colour with alpha (0..1). */
export const alpha = (hex: string, a: number) => hex + Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, "0");
/** A soft light around something active (light is local: it comes from the thing, not the whole frame). */
export const glow = (hex: string, strength = 1) => `0 0 ${Math.round(28 * strength)}px ${alpha(hex, 0.28 * strength)}`;
