"use client";

import { useActionState, useState } from "react";
import { CheckIcon } from "lucide-react";
import { saveSettings } from "@/app/actions/site";
import { SubmitButton, useActionToast } from "@/components/form-bits";
import { BUTTON_PRESETS, NAV_PRESETS, landingVars } from "@/lib/landing-theme";
import { isDarkColor, isHexColor } from "@/lib/sidebar-theme";
import { cn } from "@/lib/utils";

function ColorPick({
  label,
  name,
  value,
  onChange,
  presets,
  fallback,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (v: string) => void;
  presets: { name: string; color: string }[];
  /** What "" looks like in the swatch. */
  fallback: string;
}) {
  const custom = value !== "" && !presets.some((p) => p.color.toLowerCase() === value.toLowerCase());
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <input type="hidden" name={name} value={value} />
      <div className="flex flex-wrap gap-2">
        {presets.map((p) => {
          const on = p.color.toLowerCase() === value.toLowerCase();
          const shown = p.color || fallback;
          return (
            <button
              key={p.name}
              type="button"
              onClick={() => onChange(p.color)}
              aria-pressed={on}
              title={p.name}
              className={cn(
                "relative flex size-9 items-center justify-center rounded-full ring-1 ring-black/10 transition-transform hover:scale-110 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                on && "ring-2 ring-brand-purple ring-offset-2",
              )}
              style={{ backgroundColor: shown }}
            >
              <span className="sr-only">{p.name}</span>
              {on && <CheckIcon className="size-4" style={{ color: isDarkColor(shown) ? "#fff" : "#15112e" }} aria-hidden />}
            </button>
          );
        })}
        <label
          title="Custom color"
          className={cn(
            "relative flex size-9 cursor-pointer items-center justify-center overflow-hidden rounded-full bg-[conic-gradient(red,yellow,lime,cyan,blue,magenta,red)] ring-1 ring-black/10 hover:scale-110",
            custom && "ring-2 ring-brand-purple ring-offset-2",
          )}
        >
          <span className="sr-only">Custom color</span>
          <input
            type="color"
            value={isHexColor(value) ? value : fallback}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>
      </div>
      <p className="text-xs text-muted-foreground">
        {value ? `${presets.find((p) => p.color.toLowerCase() === value.toLowerCase())?.name ?? "Custom"} (${value})` : `${presets[0].name} (default)`}
      </p>
    </fieldset>
  );
}

/** Top-bar and main-button colors for the public pages, with a live preview. */
export function LandingColorsForm({ navColor, buttonColor }: { navColor: string; buttonColor: string }) {
  const [state, action] = useActionState(saveSettings, undefined);
  useActionToast(state);
  const [nav, setNav] = useState(navColor);
  const [btn, setBtn] = useState(buttonColor);
  return (
    <form action={action} className="grid gap-6 lg:grid-cols-[1fr_1fr]">
      <div className="flex flex-col gap-5">
        <ColorPick label="Top navigation bar" name="navColor" value={nav} onChange={setNav} presets={NAV_PRESETS} fallback="#ffffff" />
        <ColorPick label="Main buttons" name="buttonColor" value={btn} onChange={setBtn} presets={BUTTON_PRESETS} fallback="#fcb101" />
        <SubmitButton pendingText="Saving…" className="w-fit">
          Save colors
        </SubmitButton>
      </div>
      <div className="lp-theme overflow-hidden rounded-xl ring-1 ring-black/10" style={landingVars({ navColor: nav, buttonColor: btn })} aria-label="Preview">
        <div className="lp-nav flex items-center justify-between gap-3 border-b px-4 py-3">
          <span className="lp-nav-brand text-sm font-extrabold">MIServe</span>
          <span className="flex items-center gap-3 text-xs">
            <span className="lp-nav-link hidden sm:inline">Services</span>
            <span className="lp-nav-link hidden sm:inline">Team</span>
            <span className="lp-nav-strong font-semibold">Sign in</span>
            <span className="lp-btn rounded-md px-2.5 py-1.5 font-semibold">Send a request</span>
          </span>
        </div>
        <div className="flex flex-col items-start gap-3 bg-background px-4 py-6">
          <p className="text-lg leading-tight font-extrabold">
            Something not working? <span className="text-brand-purple-400">Tell us.</span>
          </p>
          <span className="lp-btn rounded-lg px-4 py-2 text-sm font-semibold">Send a request →</span>
          <p className="text-xs text-muted-foreground">Preview — save to apply it to the public site.</p>
        </div>
      </div>
    </form>
  );
}
