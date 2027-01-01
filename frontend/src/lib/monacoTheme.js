// Builds the code editor's colour theme from the CSS variables in
// styles/theme.css — so changing the palette there recolours the editor too.

const css = (name, fallback) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;

// Monaco wants #rrggbb (optionally with alpha). Append alpha only to 6-digit hex.
const alpha = (hex, a) => (/^#[0-9a-f]{6}$/i.test(hex) ? hex + a : hex);
const bare = (hex) => hex.replace("#", "");

export function defineFlaudeTheme(monaco) {
  const bg0 = css("--bg-0", "#0c0d0d"), bg2 = css("--bg-2", "#151616"), bg4 = css("--bg-4", "#262827");
  const text = css("--text-code", "#cfd0ca"), muted = css("--text-muted", "#6d706c");
  const accent = css("--accent", "#ff9f1c"), green = css("--green", "#8ec07c");
  const yellow = css("--yellow", "#e6b450"), blue = css("--blue", "#7fb0d0"), sec = css("--text-secondary", "#a3a5a0");

  monaco.editor.defineTheme("flaude", {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "keyword", foreground: bare(accent) },
      { token: "string", foreground: bare(green) },
      { token: "number", foreground: bare(yellow) },
      { token: "comment", foreground: bare(muted), fontStyle: "italic" },
      { token: "identifier", foreground: bare(text) },
      { token: "type", foreground: bare(blue) },
      { token: "delimiter", foreground: bare(sec) },
    ],
    colors: {
      "editor.background": bg0,
      "editor.foreground": text,
      "editor.lineHighlightBackground": css("--bg-1", bg2),
      "editor.selectionBackground": alpha(accent, "33"),
      "editorLineNumber.foreground": muted,
      "editorLineNumber.activeForeground": accent,
      "editorCursor.foreground": accent,
      "editorIndentGuide.background1": alpha(text, "12"),
      "editorIndentGuide.activeBackground1": alpha(accent, "40"),
      "editorWidget.background": bg2,
      "scrollbarSlider.background": alpha(bg4, "aa"),
      "scrollbarSlider.hoverBackground": bg4,
    },
  });
  return "flaude";
}
