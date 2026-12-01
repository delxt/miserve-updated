"use client";

import { useActionState, useEffect, useRef, useState, startTransition } from "react";
import { CameraIcon, CheckCircle2Icon, ClockIcon, ImageIcon, Loader2Icon, PlusIcon, Trash2Icon } from "lucide-react";
import { submitInventory } from "@/app/actions/inventory-forms";
import { FormError } from "@/components/form-bits";
import { Field, NativeSelect } from "@/components/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EQUIPMENT_TYPES } from "@/lib/mis-tools";
import { cn } from "@/lib/utils";

type Item = {
  key: number;
  name: string;
  type: string;
  serialNo: string;
  propertyNo: string;
  holderName: string;
  location: string;
  condition: "serviceable" | "needs_repair" | "unserviceable";
  notes: string;
  photo: File | null;
  preview: string | null;
};

type Sent = { key: string; at: string; count: number };

const CONDITIONS = [
  { value: "serviceable", label: "Working" },
  { value: "needs_repair", label: "Needs repair" },
  { value: "unserviceable", label: "Not working" },
] as const;

// Keys come from a counter inside the form, so the server and the browser start the same.
const blank = (key: number, type = "Desktop"): Item => ({
  key,
  name: "",
  type,
  serialNo: "",
  propertyNo: "",
  holderName: "",
  location: "",
  condition: "serviceable",
  notes: "",
  photo: null,
  preview: null,
});

/** Shrinks every phone photo to at most 1280px JPEG (about 100–250 KB) so it uploads quickly. */
async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.7));
    // Keep the original if it was already smaller than the re-encoded photo.
    if (blob && blob.size >= file.size && file.size < 400_000) return file;
    return blob ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

export function InventoryPublicForm({
  token,
  offices,
  officeId,
  instructions,
  intro,
}: {
  token: string;
  offices: { id: number; name: string }[];
  officeId: number | null;
  instructions: string | null;
  intro?: React.ReactNode;
}) {
  const [state, action, pending] = useActionState(submitInventory, undefined);
  const nextKey = useRef(2);
  const [list, setList] = useState<Item[]>(() => [blank(1)]);
  const [office, setOffice] = useState(officeId ? String(officeId) : "");
  const [who, setWho] = useState("");
  const [email, setEmail] = useState("");
  const errRef = useRef<HTMLDivElement>(null);

  const [sent, setSent] = useState<string[]>([]);
  const [missing, setMissing] = useState<number[]>([]);
  const [localError, setLocalError] = useState<string | null>(null);
  const filledCount = list.filter((i) => i.name.trim()).length;
  const photoCount = list.filter((i) => i.name.trim() && i.photo).length;
  const [history, setHistory] = useState<Sent[]>([]);
  const storeKey = `miserve-inventory-${token}`;

  useEffect(() => {
    if (state?.error) errRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    if (state?.ok && state.key) {
      try {
        const old = JSON.parse(localStorage.getItem(storeKey) ?? "[]") as Sent[];
        const next = [{ key: state.key, at: new Date().toISOString(), count: sent.length }, ...old.filter((s) => s.key !== state.key)].slice(0, 20);
        localStorage.setItem(storeKey, JSON.stringify(next));
      } catch {}
    }
  }, [state, sent.length, storeKey]);

  // Lists sent earlier from this phone/computer (read after the first paint to match the server).
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        setHistory(JSON.parse(localStorage.getItem(storeKey) ?? "[]") as Sent[]);
      } catch {}
    }, 0);
    return () => clearTimeout(t);
  }, [storeKey]);

  const update = (key: number, patch: Partial<Item>) => setList((l) => l.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  const remove = (key: number) => setList((l) => (l.length > 1 ? l.filter((i) => i.key !== key) : l));
  const add = () => setList((l) => [...l, blank(nextKey.current++, l[l.length - 1]?.type)]);

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const fd = new FormData();
    fd.set("token", token);
    fd.set("departmentId", office);
    fd.set("submitterName", who);
    fd.set("submitterEmail", email);
    const filled = list.filter((i) => i.name.trim());
    const noPhoto = list.filter((i) => (i.name.trim() || list.length === 1) && !i.photo);
    if (noPhoto.length) {
      setMissing(noPhoto.map((i) => i.key));
      const nums = noPhoto.map((i) => list.indexOf(i) + 1);
      setLocalError(`Take a photo of item ${nums.join(", ")} before sending — every item needs one.`);
      document.getElementById(`item-${noPhoto[0].key}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    setMissing([]);
    setLocalError(null);
    fd.set(
      "items",
      JSON.stringify(filled.map(({ name, type, serialNo, propertyNo, holderName, location, condition, notes }) => ({ name, type, serialNo, propertyNo, holderName, location, condition, notes }))),
    );
    filled.forEach((i, n) => i.photo && fd.set(`photo-${n}`, i.photo));
    setSent(filled.map((i) => i.name.trim()));
    startTransition(() => action(fd));
  };

  if (state?.ok) {
    const statusUrl = state.key ? `/inventory-form/${token}/status/${state.key}` : null;
    return (
      <div role="status" className="flex flex-col items-center gap-4 rounded-2xl bg-card p-6 text-center shadow-[0_8px_30px_-12px_rgba(16,24,40,0.12)] ring-1 ring-black/[0.04] sm:p-10">
        <CheckCircle2Icon className="size-12 text-success" aria-hidden />
        <h2 className="text-xl font-bold">{state.ok}</h2>
        <p className="max-w-md text-sm text-muted-foreground">
          Your items are <strong className="text-foreground">waiting for MIS approval</strong>. The MIS office will check each one and give it a property
          number (e.g. MIS-001) once approved.
        </p>
        {sent.length > 0 && (
          <ul className="w-full max-w-md divide-y divide-border rounded-lg border border-border text-left text-sm">
            {sent.map((name, i) => (
              <li key={i} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <span className="min-w-0 truncate font-medium">{name}</span>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
                  <ClockIcon className="size-3" aria-hidden /> Waiting for MIS approval
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-col gap-2 sm:flex-row">
          {statusUrl && (
            <Button asChild>
              <a href={statusUrl}>Check approval status</a>
            </Button>
          )}
          <Button variant="outline" onClick={() => window.location.reload()}>
            Send more items
          </Button>
        </div>
        {statusUrl && <p className="text-xs text-muted-foreground">Save that link — you can open it any time to see what MIS approved.</p>}
      </div>
    );
  }

  return (
    <form onSubmit={send} className="grid gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:items-start lg:gap-8">
      <aside className="flex flex-col gap-5 lg:sticky lg:top-6">
        {intro}
        {instructions && <p className="rounded-xl bg-brand-purple-soft px-4 py-3 text-sm whitespace-pre-wrap text-brand-purple">{instructions}</p>}

        <section className="grid gap-4 rounded-2xl bg-card p-5 shadow-[0_8px_30px_-12px_rgba(16,24,40,0.12)] ring-1 ring-black/[0.04] sm:grid-cols-2 lg:grid-cols-1">
          <h2 className="text-sm font-bold sm:col-span-2 lg:col-span-1">Who is sending</h2>
          <Field label="Office" htmlFor="if-office" className="sm:col-span-2 lg:col-span-1">
            <NativeSelect id="if-office" value={office} onChange={(e) => setOffice(e.target.value)} required disabled={!!officeId}>
              <option value="" disabled>
                Choose your office
              </option>
              {offices.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Your name" htmlFor="if-name">
            <Input id="if-name" value={who} onChange={(e) => setWho(e.target.value)} required maxLength={120} autoComplete="name" />
          </Field>
          <Field label="Email" htmlFor="if-email" optional>
            <Input id="if-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={200} autoComplete="email" />
          </Field>
        </section>

        <section className="hidden rounded-2xl bg-card p-5 shadow-[0_8px_30px_-12px_rgba(16,24,40,0.12)] ring-1 ring-black/[0.04] lg:block" aria-label="Progress">
          <p className="text-sm font-bold">Your list</p>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-center">
            <div className="rounded-lg bg-muted/60 p-3">
              <dt className="text-xs text-muted-foreground">Items</dt>
              <dd className="text-2xl font-bold">{filledCount}</dd>
            </div>
            <div className={cn("rounded-lg p-3", !filledCount ? "bg-muted/60" : photoCount < filledCount ? "bg-amber-50" : "bg-emerald-50")}>
              <dt className="text-xs text-muted-foreground">With photo</dt>
              <dd className={cn("text-2xl font-bold", !filledCount ? "" : photoCount < filledCount ? "text-amber-700" : "text-emerald-700")}>{photoCount}</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-muted-foreground">Every item needs a photo. MIS gives the property no. (e.g. MIS-001) when it approves the item.</p>
        </section>

        {history.length > 0 && (
          <section className="rounded-2xl bg-card p-5 shadow-[0_8px_30px_-12px_rgba(16,24,40,0.12)] ring-1 ring-black/[0.04]">
            <h2 className="text-sm font-bold">Lists you sent from this device</h2>
            <ul className="mt-3 divide-y divide-border rounded-lg border border-border text-sm">
              {history.map((h) => (
                <li key={h.key} className="flex items-center justify-between gap-3 px-3 py-2.5">
                  <span className="text-muted-foreground">
                    {new Date(h.at).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" })} · {h.count} item{h.count === 1 ? "" : "s"}
                  </span>
                  <a href={`/inventory-form/${token}/status/${h.key}`} className="shrink-0 font-semibold text-primary hover:underline">
                    See status
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </aside>

      <div className="flex min-w-0 flex-col gap-4">
        <div ref={errRef}>
          <FormError state={localError ? { error: localError } : state} />
        </div>
        <h2 className="text-lg font-bold">Items your office holds</h2>

        <div className="flex flex-col gap-4">
          {list.map((it, n) => (
            <fieldset
              key={it.key}
              id={`item-${it.key}`}
              className="grid scroll-mt-6 gap-4 rounded-2xl bg-card p-5 shadow-[0_8px_30px_-12px_rgba(16,24,40,0.12)] ring-1 ring-black/[0.04] sm:grid-cols-[160px_1fr] sm:p-6"
            >
              <legend className="sr-only">Item {n + 1}</legend>
              <label
                className={cn(
                  "relative flex aspect-video cursor-pointer sm:aspect-square flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border-2 border-dashed text-center text-xs text-muted-foreground transition-colors hover:border-brand-purple-300 hover:bg-muted/50",
                  it.preview ? "border-transparent" : missing.includes(it.key) ? "border-destructive bg-red-50" : "border-border",
                )}
              >
                {it.preview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={it.preview} alt={`Photo of item ${n + 1}`} className="absolute inset-0 size-full object-cover" />
                ) : (
                  <>
                    <CameraIcon className="size-7 text-brand-purple" aria-hidden />
                    <span className="font-semibold text-foreground">Take a photo</span>
                    <span className={missing.includes(it.key) ? "font-semibold text-destructive" : undefined}>
                      {missing.includes(it.key) ? "Photo needed" : "required"}
                    </span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  aria-label={`Photo of item ${n + 1}`}
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const small = await shrink(f);
                    if (it.preview) URL.revokeObjectURL(it.preview);
                    update(it.key, { photo: small, preview: URL.createObjectURL(small) });
                    setMissing((m) => m.filter((k) => k !== it.key));
                  }}
                />
                {it.preview && (
                  <span className="absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white">
                    <ImageIcon className="size-3" aria-hidden /> Change
                  </span>
                )}
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex items-center justify-between sm:col-span-2">
                  <p className="text-sm font-bold text-brand-purple">Item {n + 1}</p>
                  {list.length > 1 && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => remove(it.key)} className="text-destructive">
                      <Trash2Icon aria-hidden /> Remove
                    </Button>
                  )}
                </div>
                <Field label="What is it?" htmlFor={`i-name-${it.key}`} className="sm:col-span-2">
                  <Input
                    id={`i-name-${it.key}`}
                    value={it.name}
                    onChange={(e) => update(it.key, { name: e.target.value })}
                    required={n === 0}
                    maxLength={200}
                    placeholder="e.g. Acer desktop, Epson L3110 printer"
                  />
                </Field>
                <Field label="Type" htmlFor={`i-type-${it.key}`}>
                  <NativeSelect id={`i-type-${it.key}`} value={it.type} onChange={(e) => update(it.key, { type: e.target.value })}>
                    {EQUIPMENT_TYPES.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field label="Condition" htmlFor={`i-cond-${it.key}`}>
                  <NativeSelect
                    id={`i-cond-${it.key}`}
                    value={it.condition}
                    onChange={(e) => update(it.key, { condition: e.target.value as Item["condition"] })}
                  >
                    {CONDITIONS.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </NativeSelect>
                </Field>
                <p className="rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground sm:col-span-2">
                  No need for a property no. — MIS gives one when the item is approved (e.g. MIS-001).
                </p>
                <Field label="Serial no." htmlFor={`i-serial-${it.key}`} optional>
                  <Input id={`i-serial-${it.key}`} value={it.serialNo} onChange={(e) => update(it.key, { serialNo: e.target.value })} maxLength={200} />
                </Field>
                <Field label="Who uses or holds it?" htmlFor={`i-holder-${it.key}`} optional>
                  <Input id={`i-holder-${it.key}`} value={it.holderName} onChange={(e) => update(it.key, { holderName: e.target.value })} maxLength={200} />
                </Field>
                <Field label="Where is it?" htmlFor={`i-loc-${it.key}`} optional>
                  <NativeSelect id={`i-loc-${it.key}`} value={it.location} onChange={(e) => update(it.key, { location: e.target.value })}>
                    <option value="">In our office</option>
                    {offices
                      .filter((o) => String(o.id) !== office)
                      .map((o) => (
                        <option key={o.id} value={String(o.id)}>
                          {o.name}
                        </option>
                      ))}
                  </NativeSelect>
                </Field>
                <Field label="Notes" htmlFor={`i-notes-${it.key}`} optional className="sm:col-span-2">
                  <Input id={`i-notes-${it.key}`} value={it.notes} onChange={(e) => update(it.key, { notes: e.target.value })} maxLength={1000} />
                </Field>
              </div>
            </fieldset>
          ))}
        </div>


        <div className="sticky bottom-0 z-10 -mx-4 flex flex-col gap-2 border-t border-border bg-background/95 px-4 py-3 backdrop-blur sm:flex-row sm:items-center sm:justify-between lg:mx-0 lg:rounded-2xl lg:border lg:bg-card/95 lg:px-4">
          <Button type="button" variant="outline" onClick={add} className="h-12">
            <PlusIcon aria-hidden /> Add another item
          </Button>
          <Button type="submit" variant="gold" disabled={pending} className="h-12 px-8 text-base">
            {pending && <Loader2Icon className="animate-spin" aria-hidden />}
            {pending ? "Sending…" : `Send ${filledCount || ""} item${filledCount === 1 ? "" : "s"} to MIS`}
          </Button>
        </div>
      </div>
    </form>
  );
}
