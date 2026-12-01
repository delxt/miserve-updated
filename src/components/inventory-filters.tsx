"use client";

import { useRef } from "react";
import Link from "next/link";
import { SearchIcon, XIcon } from "lucide-react";
import { NativeSelect } from "@/components/form-dialog";
import { Input } from "@/components/ui/input";
import { EQUIPMENT_STATUS, EQUIPMENT_STATUS_LABELS } from "@/lib/mis-tools";

/** Search box + status/office filters. Choosing a filter applies it right away; Enter searches. */
export function InventoryFilters({
  q,
  type,
  status,
  office,
  offices,
}: {
  q: string;
  type: string;
  status: string;
  office: number;
  offices: { id: number; name: string }[];
}) {
  const form = useRef<HTMLFormElement>(null);
  const apply = () => form.current?.requestSubmit();
  return (
    <form ref={form} action="/equipment" className="flex flex-col gap-2 md:flex-row md:items-center">
      {type && <input type="hidden" name="type" value={type} />}
      <div className="relative min-w-0 flex-1">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input name="q" defaultValue={q} placeholder="Search name, serial, property no. or holder" className="pl-9" aria-label="Search the inventory" type="search" />
      </div>
      <div className="grid grid-cols-2 gap-2 md:flex">
        <NativeSelect name="status" defaultValue={status} aria-label="Status" className="md:w-36" onChange={apply}>
          <option value="">Any status</option>
          {EQUIPMENT_STATUS.map((s) => (
            <option key={s} value={s}>
              {EQUIPMENT_STATUS_LABELS[s]}
            </option>
          ))}
        </NativeSelect>
        <NativeSelect name="office" defaultValue={office || ""} aria-label="Office" className="md:w-56" onChange={apply}>
          <option value="">Any office</option>
          {offices.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </NativeSelect>
      </div>
      {!!(q || type || status || office) && (
        <Link href="/equipment" className="inline-flex items-center gap-1 self-start text-sm font-medium text-muted-foreground hover:text-foreground md:self-auto">
          <XIcon className="size-4" aria-hidden /> Clear
        </Link>
      )}
    </form>
  );
}
