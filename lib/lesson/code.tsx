// Code panels highlighted by Shiki: the TextMate grammars and themes VS Code itself uses, so code looks exactly
// like it does in a real editor. Synchronous (JavaScript regex engine, grammars bundled at build time), so every
// frame renders deterministically. Show focused snippets, never walls: ≤ ~14 lines, highlight what's said.
import React from "react";
import { useCurrentFrame } from "remotion";
import { createHighlighterCoreSync, type ThemedToken } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import python from "@shikijs/langs/python";
import typescript from "@shikijs/langs/typescript";
import tsx from "@shikijs/langs/tsx";
import javascript from "@shikijs/langs/javascript";
import java from "@shikijs/langs/java";
import ocaml from "@shikijs/langs/ocaml";
import shellscript from "@shikijs/langs/shellscript";
import json from "@shikijs/langs/json";
import yaml from "@shikijs/langs/yaml";
import markdown from "@shikijs/langs/markdown";
import sql from "@shikijs/langs/sql";
import c_ from "@shikijs/langs/c";
import cpp from "@shikijs/langs/cpp";
import rust from "@shikijs/langs/rust";
import go from "@shikijs/langs/go";
import vesper from "@shikijs/themes/vesper";
import kanagawa from "@shikijs/themes/kanagawa-wave";
import { useTheme, alpha } from "./theme";
import { lin } from "./motion";

// Vesper (warm, restrained: few colours, so the highlight band stays the loudest thing) is the default; pass
// theme="kanagawa-wave" for a more colourful editor look. Add languages by importing them from @shikijs/langs.
const shiki = createHighlighterCoreSync({
  themes: [vesper, kanagawa],
  langs: [python, typescript, tsx, javascript, java, ocaml, shellscript, json, yaml, markdown, sql, c_, cpp, rust, go],
  engine: createJavaScriptRegexEngine({ forgiving: true }),
});
const ALIAS: Record<string, string> = { bash: "shellscript", sh: "shellscript", shell: "shellscript", py: "python", ts: "typescript", js: "javascript", jsx: "tsx", md: "markdown", "c++": "cpp" };
const cache = new Map<string, ThemedToken[][]>();
export const tokenize = (code: string, lang: string, theme = "vesper") => {
  const key = theme + "\0" + lang + "\0" + code;
  let t = cache.get(key);
  if (!t) {
    const l = ALIAS[lang] ?? lang;
    t = shiki.getLoadedLanguages().includes(l)
      ? shiki.codeToTokensBase(code, { lang: l, theme })
      : code.split("\n").map((content) => [{ content, offset: 0 }]);
    cache.set(key, t);
  }
  return t;
};

/**
 * Code panel. Lines are 1-based.
 *   hl / err / ok   lines to band (highlighter / red / green)   dimOthers  recede non-highlighted lines
 *   steps           [[frame, [lines]], …]: the highlight follows the narration (overrides hl)
 *   reveal          {from, per}: lines appear one by one        notes  {line: text} margin notes
 *   bare            no panel (used inside CodeMorph)
 */
export const Code: React.FC<{
  code: string; lang?: string; size?: number; hl?: number[]; err?: number[]; ok?: number[];
  steps?: [number, number[]][]; reveal?: { from: number; per?: number }; dimOthers?: boolean;
  notes?: Record<number, React.ReactNode>; title?: React.ReactNode; width?: number | string; numbers?: boolean; style?: React.CSSProperties; bare?: boolean; theme?: string;
}> = ({ code, lang = "python", size = 30, hl = [], err = [], ok = [], steps, reveal, dimOthers = true, notes = {}, title, width, numbers = true, style, bare, theme = "vesper" }) => {
  const f = useCurrentFrame();
  const { c, font } = useTheme();
  const src = code.replace(/^\n/, "").replace(/\s+$/, "");
  const lh = Math.round(size * 1.55);
  let H = hl;
  if (steps) for (const [at, lines] of steps) if (f >= at) H = lines;
  const tokens = tokenize(src, lang, theme);
  const body = (
        <div>
          {tokens.map((line, i) => {
            const n = i + 1;
            const v = reveal ? lin(f, reveal.from + i * (reveal.per ?? 6), reveal.from + i * (reveal.per ?? 6) + 8) : 1;
            const isHl = H.includes(n), isErr = err.includes(n), isOk = ok.includes(n);
            const col = isErr ? c.err : isOk ? c.ok : isHl ? c.accent : "";
            const dim = dimOthers && (H.length || err.length || ok.length) && !col ? 0.38 : 1;
            return (
              <div key={i} style={{ display: "flex", alignItems: "center", minHeight: lh, background: col ? alpha(col, 0.13) : "transparent", opacity: v * dim, transform: v < 1 ? `translateX(${(1 - v) * -12}px)` : undefined }}>
                {numbers ? <div style={{ width: size * 2.1, textAlign: "right", paddingRight: 22, fontFamily: font.mono, fontSize: size * 0.7, color: col || alpha(c.dim, 0.6), flexShrink: 0 }}>{n}</div> : <div style={{ width: 26 }} />}
                <div style={{ fontFamily: font.mono, fontSize: size, whiteSpace: "pre", flex: 1, paddingRight: 24 }}>
                  {line.map((tk, j) => (
                    <span key={j} style={{ color: tk.color ?? c.text, fontStyle: tk.fontStyle === 1 ? "italic" : undefined }}>{tk.content}</span>
                  ))}
                </div>
                {notes[n] ? <div style={{ fontFamily: font.sans, fontSize: size * 0.82, color: col || c.dim, paddingRight: 26, whiteSpace: "nowrap", fontWeight: 600 }}>{notes[n]}</div> : null}
              </div>
            );
          })}
        </div>
  );
  if (bare) return body;
  return (
    <div style={{ position: "relative", background: c.code, borderRadius: 18, padding: `${title ? 0 : 18}px 0 18px`, width, boxSizing: "border-box", overflow: "hidden", ...style }}>
      {title ? <div style={{ fontFamily: font.mono, fontSize: 20, color: c.dim, padding: "16px 26px 12px" }}>{title}</div> : null}
      {body}
      {/* the outline sits above the content: drawn below it, anything flush with an edge would square off a corner */}
      <div style={{ position: "absolute", inset: 0, borderRadius: 18, boxShadow: `inset 0 0 0 1.5px ${c.line}`, pointerEvents: "none" }} />
    </div>
  );
};
