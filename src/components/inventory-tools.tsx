"use client";

import { useActionState, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDownIcon, ClipboardPasteIcon, DownloadIcon, PlusIcon, ZapIcon } from "lucide-react";
import { toast } from "sonner";
import { importEquipment, quickAddEquipment, type ImportRow } from "@/app/actions/equipment";
import { SubmitButton, keepValuesOnSubmit } from "@/components/form-bits";
import { NativeSelect } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { EQUIPMENT_TYPES } from "@/lib/mis-tools";
import { cn } from "@/lib/utils";

type Office = { id: number; name: string; code?: string | null };
const MEMORY = "miserve.quickadd";

/**
 * One-line add: type a name, press Enter, and the item is in. Type, office and
 * location stay for the next item; quantity adds several with numbered property numbers.
 */
export function QuickAdd({ offices }: { offices: Office[] }) {
  const router = useRouter();
  const nameRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [type, setType] = useState("Desktop");
  const [office, setOffice] = useState("");
  const [location, setLocation] = useState("");
  const [qty, setQty] = useState("1");
  const [prop, setProp] = useState("");
  const [more, setMore] = useState(false);
  const [state, action, pending] = useActionState(quickAddEquipment, undefined);
  const last = useRef(state);

  // Remember type/office/location between visits.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(MEMORY) ?? "{}");
      queueMicrotask(() => {
        if (saved.type) setType(saved.type);
        if (saved.office) setOffice(saved.office);
        if (saved.location) setLocation(saved.location);
      });
    } catch {
      /* private mode */
    }
  }, []);

  useEffect(() => {
    if (!state || state === last.current) return;
    last.current = state;
    if (state.error) toast.error(state.error);
    else if (state.ok) {
      toast.success(state.ok);
      try {
        localStorage.setItem(MEMORY, JSON.stringify({ type, office, location }));
      } catch {
        /* ignore */
      }
      if (nameRef.current) nameRef.current.value = "";
      queueMicrotask(() => {
        setQty("1");
        setProp("");
      });
      nameRef.current?.focus();
      router.refresh();
    }
  }, [state, type, office, location, router]);

  const n = Math.max(1, Math.min(100, Number(qty) || 1));
  const series = useMemo(() => {
    if (!prop || n < 2) return null;
    const m = prop.match(/^(.*?)(\d+)$/);
    const last = m ? `${m[1]}${String(Number(m[2]) + n - 1).padStart(m[2].length, "0")}` : `${prop}-${String(n).padStart(2, "0")}`;
    return `${prop} … ${last}`;
  }, [prop, n]);

  const officeName = offices.find((o) => String(o.id) === office)?.name;
  const summary = [type, officeName ?? "no office", location || null, prop ? (series ?? prop) : officeName ? "property no. auto" : null].filter(Boolean);

  return (
    <form ref={formRef} onSubmit={keepValuesOnSubmit(action)} className="flex flex-col gap-2">
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="departmentId" value={office} />
      <input type="hidden" name="propertyNo" value={prop} />
      <input type="hidden" name="location" value={location} />
      <div className="flex flex-wrap items-center gap-2">
        <span className="hidden size-11 shrink-0 items-center justify-center rounded-lg bg-brand-gold-soft text-brand-midnight sm:flex" aria-hidden>
          <ZapIcon className="size-5" />
        </span>
        <Label htmlFor="qa-name" className="sr-only">
          Item name
        </Label>
        <Input
          id="qa-name"
          ref={nameRef}
          name="name"
          required
          maxLength={200}
          placeholder="Quick add: type a name, press Enter"
          autoComplete="off"
          className="min-w-0 flex-1 basis-full sm:basis-0"
        />
        <Label htmlFor="qa-qty" className="sr-only">
          Quantity
        </Label>
        <Input
          id="qa-qty"
          name="quantity"
          type="number"
          min={1}
          max={100}
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          inputMode="numeric"
          className="w-20"
          title="How many"
        />
        <SubmitButton pending={pending} pendingText="Adding…" variant="gold" className="flex-1 sm:flex-none">
          <PlusIcon aria-hidden /> Add{n > 1 ? ` ${n}` : ""}
        </SubmitButton>
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground sm:pl-13">
        <span>Adds as</span>
        {summary.map((s, i) => (
          <span key={i} className={cn("rounded-full px-2 py-0.5", s === "no office" ? "bg-amber-50 text-amber-700" : "bg-muted text-foreground")}>
            {s}
          </span>
        ))}
        <button
          type="button"
          onClick={() => setMore((m) => !m)}
          aria-expanded={more}
          className="inline-flex items-center gap-0.5 font-semibold text-primary hover:underline"
        >
          {more ? "Done" : "Change"} <ChevronDownIcon className={cn("size-3.5 transition-transform", more && "rotate-180")} aria-hidden />
        </button>
      </div>
      {more && (
        <div className="grid gap-2 rounded-lg bg-muted/50 p-3 sm:ml-13 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-1">
            <Label htmlFor="qa-type" className="text-xs text-muted-foreground">
              Type
            </Label>
            <NativeSelect id="qa-type" value={type} onChange={(e) => setType(e.target.value)}>
              {EQUIPMENT_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="qa-office" className="text-xs text-muted-foreground">
              Office
            </Label>
            <NativeSelect id="qa-office" value={office} onChange={(e) => setOffice(e.target.value)}>
              <option value="">— No office —</option>
              {offices.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="qa-loc" className="text-xs text-muted-foreground">
              Room / spot
            </Label>
            <Input id="qa-loc" value={location} onChange={(e) => setLocation(e.target.value)} maxLength={200} placeholder="e.g. Comp Lab 1" />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="qa-prop" className="text-xs text-muted-foreground">
              Property no.
            </Label>
            <Input id="qa-prop" maxLength={100} value={prop} onChange={(e) => setProp(e.target.value)} placeholder="Auto, e.g. MIS-001" autoComplete="off" />
          </div>
        </div>
      )}
    </form>
  );
}

// ---- Paste from Excel / Google Sheets ---------------------------------------

const HEADERS: Record<string, keyof ImportRow> = {
  name: "name",
  item: "name",
  "item name": "name",
  "equipment name": "name",
  article: "name",
  description: "name",
  type: "type",
  classification: "type",
  category: "type",
  serial: "serialNo",
  "serial no": "serialNo",
  "serial no.": "serialNo",
  "serial number": "serialNo",
  model: "model",
  property: "propertyNo",
  "property no": "propertyNo",
  "property no.": "propertyNo",
  "property number": "propertyNo",
  "asset tag": "propertyNo",
  office: "office",
  department: "office",
  "office owner": "office",
  location: "location",
  holder: "holder",
  "current holder": "holder",
  "m.r. to": "holder",
  "mr to": "holder",
  "purchase date": "purchaseDate",
  "date acquired": "purchaseDate",
  cost: "purchaseCost",
  amount: "purchaseCost",
  "purchase cost": "purchaseCost",
  "fund cluster": "fundCluster",
  status: "status",
  condition: "status",
  notes: "notes",
  remarks: "notes",
};
const DEFAULT_ORDER: (keyof ImportRow)[] = ["name", "type", "serialNo", "propertyNo", "office", "location"];
const TEMPLATE = "Name\tType\tSerial No\tProperty No\tOffice\tLocation\tHolder\tPurchase Date\tCost\tFund Cluster\tStatus\tNotes";

function parse(text: string): { rows: ImportRow[]; columns: (keyof ImportRow | null)[]; hasHeader: boolean } {
  const lines = text.replace(/\r/g, "").split("\n").filter((l) => l.trim());
  if (!lines.length) return { rows: [], columns: [], hasHeader: false };
  const sep = lines[0].includes("\t") ? "\t" : ",";
  const cells = lines.map((l) => l.split(sep).map((c) => c.trim().replace(/^"|"$/g, "")));
  const head = cells[0].map((h) => HEADERS[h.toLowerCase().replace(/:$/, "")] ?? null);
  const hasHeader = head.filter(Boolean).length >= 2 || head[0] === "name";
  const columns = hasHeader ? head : DEFAULT_ORDER.slice(0, cells[0].length).concat(Array(Math.max(0, cells[0].length - DEFAULT_ORDER.length)).fill(null));
  const body = hasHeader ? cells.slice(1) : cells;
  const rows = body.map((r) => {
    const row: ImportRow = { name: "", type: "" };
    columns.forEach((c, i) => {
      if (c && r[i]) (row as Record<string, string>)[c] = r[i];
    });
    return row;
  });
  return { rows, columns, hasHeader };
}

export function PasteImport({ offices }: { offices: Office[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, start] = useTransition();
  const { rows, hasHeader } = useMemo(() => parse(text), [text]);
  const known = useMemo(
    () => new Set(offices.flatMap((o) => [o.name.toLowerCase(), (o.code ?? "").toLowerCase()]).filter(Boolean)),
    [offices],
  );
  const good = rows.filter((r) => r.name);
  const unknownOffice = rows.filter((r) => r.office && !known.has(r.office.toLowerCase())).length;

  const run = () =>
    start(async () => {
      const res = await importEquipment(good);
      if (res?.error) return void toast.error(res.error);
      toast.success(res.ok ?? "Imported.");
      if (res.skipped?.length) toast.warning(`${res.skipped.length} row(s) skipped`);
      setText("");
      setOpen(false);
      router.refresh();
    });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <ClipboardPasteIcon aria-hidden /> Paste from Excel
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Add many items at once</DialogTitle>
          <DialogDescription>
            Copy rows from Excel or Google Sheets (with the header row) and paste them here. Check the preview, then
            import.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>Columns it understands: Name, Type, Serial No, Property No, Office, Location, Holder, Purchase Date, Cost, Fund Cluster, Status, Notes.</span>
          <a
            href={`data:text/tab-separated-values;charset=utf-8,${encodeURIComponent(TEMPLATE + "\n")}`}
            download="miserve-inventory-template.tsv"
            className="inline-flex items-center gap-1 font-semibold text-brand-purple hover:underline"
          >
            <DownloadIcon className="size-3.5" aria-hidden /> Template
          </a>
        </div>
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={7}
          placeholder={"Name\tType\tSerial No\tProperty No\tOffice\nAcer Veriton\tDesktop\tDTVR123\tPC-001\tCollege of Sciences"}
          className="font-[inherit] text-sm"
          aria-label="Pasted rows"
        />
        {rows.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-sm">
              <span className="font-semibold">{good.length}</span> item{good.length === 1 ? "" : "s"} ready
              {rows.length - good.length > 0 && <span className="text-destructive"> · {rows.length - good.length} without a name (skipped)</span>}
              {unknownOffice > 0 && <span className="text-warning"> · {unknownOffice} with an office not in the list (saved without office)</span>}
              {!hasHeader && <span className="text-muted-foreground"> · no header found, read as Name, Type, Serial, Property no., Office, Location</span>}
            </p>
            <div className="max-h-64 overflow-auto rounded-lg border border-border">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-muted">
                  <tr>
                    {(["name", "type", "serialNo", "propertyNo", "office", "location"] as const).map((c) => (
                      <th key={c} className="px-2 py-1.5 text-left font-semibold capitalize">
                        {c.replace("No", " no.")}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.slice(0, 50).map((r, i) => (
                    <tr key={i} className={cn(!r.name && "bg-red-50 text-red-700")}>
                      <td className="px-2 py-1">{r.name || "(no name)"}</td>
                      <td className="px-2 py-1">{r.type || "Other"}</td>
                      <td className="px-2 py-1">{r.serialNo}</td>
                      <td className="px-2 py-1">{r.propertyNo}</td>
                      <td className={cn("px-2 py-1", r.office && !known.has(r.office.toLowerCase()) && "text-amber-700")}>{r.office}</td>
                      <td className="px-2 py-1">{r.location}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length > 50 && <p className="text-xs text-muted-foreground">Showing the first 50 of {rows.length}.</p>}
          </div>
        )}
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button onClick={run} disabled={!good.length || busy}>
            {busy ? "Importing…" : `Import ${good.length || ""} item${good.length === 1 ? "" : "s"}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
