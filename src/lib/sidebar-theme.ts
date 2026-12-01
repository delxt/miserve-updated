import type { CSSProperties } from "react";

/** Ready-made sidebar colors. null = the default white sidebar. */
export const SIDEBAR_PRESETS: { name: string; color: string | null }[] = [
  { name: "White", color: null },
  { name: "Royal purple", color: "#211470" },
  { name: "Midnight", color: "#15112e" },
  { name: "Violet", color: "#5a46c7" },
  { name: "Lavender", color: "#ece9fa" },
  { name: "Gold", color: "#fcb101" },
  { name: "Forest", color: "#14532d" },
  { name: "Teal", color: "#0f766e" },
  { name: "Ocean", color: "#1e40af" },
  { name: "Sky", color: "#e0f2fe" },
  { name: "Maroon", color: "#7f1d1d" },
  { name: "Slate", color: "#334155" },
];

export const isHexColor = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

/** Relative luminance (WCAG), 0 = black, 1 = white. */
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Dark backgrounds get white text; light ones get midnight text — whichever reads better. */
export function isDarkColor(hex: string) {
  const L = luminance(hex);
  const onWhite = 1.05 / (L + 0.05);
  const onMidnight = (L + 0.05) / (luminance("#15112e") + 0.05);
  return onWhite >= onMidnight;
}

/** CSS variables the sidebar and its nav read (see app-nav.tsx). */
export function sidebarVars(color: string | null | undefined): CSSProperties {
  if (!isHexColor(color)) return {};
  const dark = isDarkColor(color);
  const ink = dark ? "255,255,255" : "21,17,46";
  return {
    "--sb-bg": color,
    "--sb-fg": dark ? "#ffffff" : "#15112e",
    "--sb-muted": `rgba(${ink},${dark ? 0.72 : 0.68})`,
    "--sb-title": `rgba(${ink},${dark ? 0.55 : 0.55})`,
    "--sb-hover": `rgba(${ink},${dark ? 0.12 : 0.07})`,
    "--sb-active-bg": `rgba(${ink},${dark ? 0.18 : 0.1})`,
    "--sb-active-fg": dark ? "#ffffff" : "#15112e",
    "--sb-badge-bg": dark ? "#fcb101" : "#211470",
    "--sb-badge-fg": dark ? "#15112e" : "#ffffff",
  } as CSSProperties;
}

/** Text color that reads on this background. */
export function sidebarFg(color: string | null | undefined) {
  return isHexColor(color) && isDarkColor(color) ? "#ffffff" : "#211470";
}
