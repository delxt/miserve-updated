import type { CSSProperties } from "react";
import { isDarkColor, isHexColor } from "@/lib/sidebar-theme";

/** Ready-made colors for the public site's top bar. "" = the default white bar. */
export const NAV_PRESETS: { name: string; color: string }[] = [
  { name: "White", color: "" },
  { name: "Royal purple", color: "#211470" },
  { name: "Midnight", color: "#15112e" },
  { name: "Violet", color: "#5a46c7" },
  { name: "Lavender", color: "#ece9fa" },
  { name: "Forest", color: "#14532d" },
  { name: "Teal", color: "#0f766e" },
  { name: "Ocean", color: "#1e40af" },
  { name: "Maroon", color: "#7f1d1d" },
  { name: "Slate", color: "#334155" },
];

/** Ready-made colors for the main buttons ("Send a request"…). "" = the default gold. */
export const BUTTON_PRESETS: { name: string; color: string }[] = [
  { name: "Gold", color: "" },
  { name: "Royal purple", color: "#211470" },
  { name: "Violet", color: "#5a46c7" },
  { name: "Midnight", color: "#15112e" },
  { name: "Orange", color: "#ea580c" },
  { name: "Forest", color: "#15803d" },
  { name: "Teal", color: "#0f766e" },
  { name: "Ocean", color: "#1d4ed8" },
  { name: "Maroon", color: "#9f1239" },
];

/**
 * CSS variables for the public pages (read by .lp-* classes in globals.css).
 * Text on a custom color is white or midnight, whichever reads better.
 */
export function landingVars(s: { navColor?: string; buttonColor?: string }): CSSProperties {
  const v: Record<string, string> = {};
  if (isHexColor(s.navColor)) {
    const dark = isDarkColor(s.navColor);
    v["--lp-nav-bg"] = s.navColor;
    v["--lp-nav-fg"] = dark ? "#ffffff" : "#15112e";
    v["--lp-nav-muted"] = dark ? "rgba(255,255,255,0.75)" : "rgba(21,17,46,0.68)";
    v["--lp-nav-brand"] = dark ? "#ffffff" : "#211470";
    v["--lp-nav-border"] = dark ? "rgba(255,255,255,0.12)" : "rgba(21,17,46,0.08)";
  }
  if (isHexColor(s.buttonColor)) {
    v["--lp-btn-bg"] = s.buttonColor;
    v["--lp-btn-fg"] = isDarkColor(s.buttonColor) ? "#ffffff" : "#15112e";
  }
  return v as CSSProperties;
}
