import { createBundledHighlighter, guessEmbeddedLanguages, type ThemedToken } from "shiki/core";
import { createOnigurumaEngine } from "shiki/engine/oniguruma";
import type { LayerStyle } from "./model";

export type Highlight = { lines: ThemedToken[][]; bg: string; fg: string };
const grammars = {
  javascript: () => import("@shikijs/langs/javascript"), typescript: () => import("@shikijs/langs/typescript"),
  python: () => import("@shikijs/langs/python"), php: () => import("@shikijs/langs/php"), java: () => import("@shikijs/langs/java"),
  c: () => import("@shikijs/langs/c"), cpp: () => import("@shikijs/langs/cpp"), csharp: () => import("@shikijs/langs/csharp"),
  go: () => import("@shikijs/langs/go"), rust: () => import("@shikijs/langs/rust"), swift: () => import("@shikijs/langs/swift"),
  kotlin: () => import("@shikijs/langs/kotlin"), html: () => import("@shikijs/langs/html"), css: () => import("@shikijs/langs/css"),
  sql: () => import("@shikijs/langs/sql"), json: () => import("@shikijs/langs/json"), yaml: () => import("@shikijs/langs/yaml"),
  bash: () => import("@shikijs/langs/bash"), markdown: () => import("@shikijs/langs/markdown"),
};
const themes = {
  "github-dark": () => import("@shikijs/themes/github-dark"), "github-light": () => import("@shikijs/themes/github-light"),
  "dracula": () => import("@shikijs/themes/dracula"), "one-dark-pro": () => import("@shikijs/themes/one-dark-pro"),
  "vitesse-light": () => import("@shikijs/themes/vitesse-light"), "nord": () => import("@shikijs/themes/nord"),
};
const createHighlighter = createBundledHighlighter({
  langs: grammars, themes, engine: () => createOnigurumaEngine(import("shiki/wasm")),
});
let highlighter: ReturnType<typeof createHighlighter> | undefined;
const jobs = new Map<string, Promise<Highlight>>();

export function detectLanguage(text: string, filename: string): Exclude<LayerStyle["language"], "auto"> {
  const extension = filename.split(".").pop()?.toLowerCase() ?? "";
  const aliases: Record<string, Exclude<LayerStyle["language"], "auto">> = {
    js: "javascript", jsx: "javascript", mjs: "javascript", ts: "typescript", tsx: "typescript", py: "python", php: "php",
    java: "java", c: "c", h: "c", cpp: "cpp", hpp: "cpp", cs: "csharp", go: "go", rs: "rust", swift: "swift",
    kt: "kotlin", html: "html", css: "css", sql: "sql", json: "json", yml: "yaml", yaml: "yaml", sh: "bash", md: "markdown",
  };
  if (Object.hasOwn(aliases, extension)) return aliases[extension];
  if (/^\s*<(!doctype|html|div|main)\b/i.test(text)) return "html";
  if (/^\s*\{\s*"/.test(text)) return "json";
  if (/^\s*(def |from \w+ import )/m.test(text)) return "python";
  if (/^\s*(SELECT |CREATE TABLE )/im.test(text)) return "sql";
  if (/\b(const|let|function|import)\b/.test(text)) return "javascript";
  if (/^#{1,6} /m.test(text)) return "markdown";
  return "text";
}

export function highlight(style: LayerStyle): Promise<Highlight> {
  const language = style.language === "auto" ? detectLanguage(style.text, style.filename) : style.language;
  const key = JSON.stringify([language, style.theme, style.tab, style.text]);
  const cached = jobs.get(key);
  if (cached) return cached;
  const job = (async () => {
    highlighter ??= createHighlighter({ langs: [], themes: [] });
    const instance = await highlighter;
    const embedded = guessEmbeddedLanguages(style.text, language).filter((item): item is keyof typeof grammars => Object.hasOwn(grammars, item));
    await Promise.all([
      instance.loadTheme(style.theme),
      ...[...new Set(language === "text" ? embedded : [language, ...embedded])].map((item) => instance.loadLanguage(item)),
    ]);
    const theme = instance.getTheme(style.theme);
    const tokens = instance.codeToTokens(style.text.replace(/\t/g, " ".repeat(style.tab)), { lang: language, theme: style.theme });
    return { lines: tokens.tokens, bg: theme.bg, fg: theme.fg };
  })();
  jobs.set(key, job);
  if (jobs.size > 36) jobs.delete(jobs.keys().next().value!);
  void job.catch(() => { jobs.delete(key); });
  return job;
}
