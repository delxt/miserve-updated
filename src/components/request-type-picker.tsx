"use client";

import { useMemo, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { OTHERS, typeColumns, type TypeCategory } from "@/lib/request-types";
import { cn } from "@/lib/utils";

/**
 * "Type of Request" laid out like the paper form F-ADF-MIS-001: tick every box that
 * applies. Ticking a sub-type (Network › Setup) ticks its main type too.
 */
export function RequestTypePicker({
  categories,
  onChange,
}: {
  categories: TypeCategory[];
  /** Called with the ticked type names whenever they change. */
  onChange?: (picked: string[]) => void;
}) {
  const columns = useMemo(() => typeColumns(categories), [categories]);
  const parentOf = useMemo(() => {
    const byId = new Map(categories.map((c) => [c.id, c]));
    return new Map(
      categories.filter((c) => c.parentId != null).map((c) => [c.name, byId.get(c.parentId!)?.name ?? null]),
    );
  }, [categories]);
  const [picked, setPicked] = useState<Set<string>>(new Set());

  function toggle(name: string, on: boolean) {
    const next = new Set(picked);
    if (on) {
      next.add(name);
      const parent = parentOf.get(name);
      if (parent) next.add(parent);
    } else {
      next.delete(name);
      // Unticking a main type clears its sub-types.
      for (const [child, parent] of parentOf) if (parent === name) next.delete(child);
    }
    setPicked(next);
    onChange?.([...next]);
  }

  const box = (name: string, label: string, child: boolean) => {
    const id = `rt-${name.replace(/\W+/g, "-")}`;
    return (
      <label
        key={name}
        htmlFor={id}
        className={cn(
          "flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg px-2 text-sm transition-colors hover:bg-muted",
          child ? "ml-5 text-foreground" : "font-semibold text-foreground",
        )}
      >
        <Checkbox
          id={id}
          name="requestTypes"
          value={name}
          checked={picked.has(name)}
          onCheckedChange={(v) => toggle(name, v === true)}
        />
        {label}
      </label>
    );
  };

  const others = picked.has(OTHERS);

  return (
    <fieldset className="flex flex-col gap-2 sm:col-span-2">
      <legend className="text-sm font-medium">
        Type of request <span className="font-normal text-muted-foreground">— tick all that apply</span>
      </legend>
      <div className="mt-1.5 grid grid-cols-1 gap-2 rounded-lg border border-border p-2 min-[420px]:grid-cols-2 lg:grid-cols-5">
        {columns.map((col) => (
          <div key={col[0].name} className="flex flex-col">
            {col.map((i) => box(i.name, i.label, i.child))}
          </div>
        ))}
        <div className="flex flex-col gap-1">
          {box(OTHERS, OTHERS, false)}
          {others && (
            <Input
              name="requestTypeSpecify"
              aria-label="Please specify the other request type"
              placeholder="Please specify"
              required
              maxLength={200}
              autoFocus
              className="ml-1"
            />
          )}
        </div>
      </div>
    </fieldset>
  );
}
