"use client";

import { useActionState, useEffect, useRef, useState, startTransition } from "react";
import { CameraIcon, CheckCircle2Icon, ImageIcon, Loader2Icon, PlusIcon, Trash2Icon } from "lucide-react";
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

/** Shrinks a phone photo to at most 1600px wide JPEG so it uploads quickly. */
async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.size < 400_000) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.82));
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
}: {
  token: string;
  offices: { id: number; name: string }[];
  officeId: number | null;
  instructions: string | null;
}) {
  const [state, action, pending] = useActionState(submitInventory, undefined);
  const nextKey = useRef(2);
  const [list, setList] = useState<Item[]>(() => [blank(1)]);
  const [office, setOffice] = useState(officeId ? String(officeId) : "");
  const [who, setWho] = useState("");
  const [email, setEmail] = useState("");
  const errRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (state?.error) errRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [state]);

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
    fd.set(
      "items",
      JSON.stringify(filled.map(({ name, type, serialNo, propertyNo, holderName, location, condition, notes }) => ({ name, type, serialNo, propertyNo, holderName, location, condition, notes }))),
    );
    filled.forEach((i, n) => i.photo && fd.set(`photo-${n}`, i.photo));
    startTransition(() => action(fd));
  };

  if (state?.ok) {
    return (
      <div role="status" className="flex flex-col items-center gap-3 rounded-2xl bg-card p-10 text-center shadow-[0_8px_30px_-12px_rgba(16,24,40,0.12)] ring-1 ring-black/[0.04]">
        <CheckCircle2Icon className="size-12 text-success" aria-hidden />
        <h2 className="text-xl font-bold">{state.ok}</h2>
        <p className="text-sm text-muted-foreground">The MIS office will check your list. You can close this page, or send more items.</p>
        <Button
          variant="outline"
          onClick={() => {
            setList([blank(nextKey.current++)]);
            window.location.reload();
          }}
        >
          Send more items
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={send} className="flex flex-col gap-6">
      <div ref={errRef}>
        <FormError state={state} />
      </div>
      {instructions && <p className="rounded-xl bg-brand-purple-soft px-4 py-3 text-sm whitespace-pre-wrap text-brand-purple">{instructions}</p>}

      <section className="grid gap-4 rounded-2xl bg-card p-5 shadow-[0_8px_30px_-12px_rgba(16,24,40,0.12)] ring-1 ring-black/[0.04] sm:grid-cols-3 sm:p-6">
        <Field label="Office" htmlFor="if-office">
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

      <div className="flex flex-col gap-4">
        {list.map((it, n) => (
          <fieldset
            key={it.key}
            className="grid gap-4 rounded-2xl bg-card p-5 shadow-[0_8px_30px_-12px_rgba(16,24,40,0.12)] ring-1 ring-black/[0.04] sm:grid-cols-[160px_1fr] sm:p-6"
          >
            <legend className="sr-only">Item {n + 1}</legend>
            <label
              className={cn(
                "relative flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border-2 border-dashed text-center text-xs text-muted-foreground transition-colors hover:border-brand-purple-300 hover:bg-muted/50",
                it.preview ? "border-transparent" : "border-border",
              )}
            >
              {it.preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={it.preview} alt={`Photo of item ${n + 1}`} className="absolute inset-0 size-full object-cover" />
              ) : (
                <>
                  <CameraIcon className="size-7 text-brand-purple" aria-hidden />
                  <span className="font-semibold text-foreground">Take a photo</span>
                  <span>optional</span>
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
              <Field label="Property no." htmlFor={`i-prop-${it.key}`} optional>
                <Input id={`i-prop-${it.key}`} value={it.propertyNo} onChange={(e) => update(it.key, { propertyNo: e.target.value })} maxLength={100} />
              </Field>
              <Field label="Serial no." htmlFor={`i-serial-${it.key}`} optional>
                <Input id={`i-serial-${it.key}`} value={it.serialNo} onChange={(e) => update(it.key, { serialNo: e.target.value })} maxLength={200} />
              </Field>
              <Field label="Who uses or holds it?" htmlFor={`i-holder-${it.key}`} optional>
                <Input id={`i-holder-${it.key}`} value={it.holderName} onChange={(e) => update(it.key, { holderName: e.target.value })} maxLength={200} />
              </Field>
              <Field label="Room / spot" htmlFor={`i-loc-${it.key}`} optional>
                <Input
                  id={`i-loc-${it.key}`}
                  value={it.location}
                  onChange={(e) => update(it.key, { location: e.target.value })}
                  maxLength={200}
                  placeholder="If not in the office itself"
                />
              </Field>
              <Field label="Notes" htmlFor={`i-notes-${it.key}`} optional className="sm:col-span-2">
                <Input id={`i-notes-${it.key}`} value={it.notes} onChange={(e) => update(it.key, { notes: e.target.value })} maxLength={1000} />
              </Field>
            </div>
          </fieldset>
        ))}
      </div>

      <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button type="button" variant="outline" onClick={add} className="h-12">
          <PlusIcon aria-hidden /> Add another item
        </Button>
        <Button type="submit" variant="gold" disabled={pending} className="h-12 px-8 text-base">
          {pending && <Loader2Icon className="animate-spin" aria-hidden />}
          {pending ? "Sending…" : `Send ${list.filter((i) => i.name.trim()).length || ""} item${list.filter((i) => i.name.trim()).length === 1 ? "" : "s"} to MIS`}
        </Button>
      </div>
    </form>
  );
}
