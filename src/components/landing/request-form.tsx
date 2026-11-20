"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FileUpIcon, ShieldCheckIcon, XIcon } from "lucide-react";
import { submitRequest } from "@/app/actions/tickets";
import { FormError, SubmitButton, keepValuesOnSubmit } from "@/components/form-bits";
import { FormSelect } from "@/components/native-select";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { fmtBytes } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PRIORITIES, PRIORITY_LABELS } from "@/lib/workflow";

type Opt = { id: number; name: string; description?: string | null };

const TYPES = [
  { value: "student", label: "Student" },
  { value: "faculty", label: "Faculty" },
  { value: "staff", label: "Staff" },
];

function Step({ n, title, hint, children }: { n: number; title: string; hint: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-5 md:grid-cols-[220px_1fr] md:gap-8">
      <legend className="sr-only">{title}</legend>
      <div className="flex items-start gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-700 text-sm font-bold text-white">
          {n}
        </span>
        <div>
          <p className="font-semibold text-ink">{title}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{hint}</p>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

function Field({
  label,
  htmlFor,
  optional,
  className,
  children,
}: {
  label: string;
  htmlFor: string;
  optional?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("grid content-start gap-2", className)}>
      <Label htmlFor={htmlFor}>
        {label}
        {optional && <span className="font-normal text-muted-foreground">(optional)</span>}
      </Label>
      {children}
    </div>
  );
}

export function RequestForm({
  categories,
  departments,
  maxFiles,
  maxMb,
  onBehalf,
}: {
  categories: Opt[];
  departments: Opt[];
  maxFiles: number;
  maxMb: number;
  /** Signed-in MIS staff filing for a walk-in or caller. */
  onBehalf?: boolean;
}) {
  const [state, action, pending] = useActionState(submitRequest, undefined);
  const [categoryId, setCategoryId] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const hint = categories.find((c) => String(c.id) === categoryId)?.description;

  useEffect(() => {
    if (state?.error) errorRef.current?.scrollIntoView({ block: "center" });
  }, [state]);

  function syncFiles(list: FileList | null) {
    setFiles(list ? Array.from(list) : []);
  }
  function removeFile(i: number) {
    const dt = new DataTransfer();
    files.forEach((f, j) => j !== i && dt.items.add(f));
    if (fileInput.current) fileInput.current.files = dt.files;
    syncFiles(dt.files);
  }

  return (
    <form onSubmit={keepValuesOnSubmit(action)} className="flex flex-col gap-10" noValidate={false}>
      <div ref={errorRef}>
        <FormError state={state} />
      </div>

      {/* Honeypot: hidden from people and screen readers, bots fill it in. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="website">Website</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      <Step
        n={1}
        title={onBehalf ? "Requester details" : "Your details"}
        hint={onBehalf ? "Who is asking for help." : "So we know who to help and how to reach you."}
      >
        <Field label="Full name" htmlFor="fullName" className="sm:col-span-2">
          <Input id="fullName" name="fullName" autoComplete={onBehalf ? "off" : "name"} required maxLength={120} />
        </Field>
        <Field label="Email" htmlFor="email">
          <Input id="email" name="email" type="email" autoComplete={onBehalf ? "off" : "email"} required />
        </Field>
        <Field label="Contact number" htmlFor="phone" optional>
          <Input id="phone" name="phone" type="tel" autoComplete={onBehalf ? "off" : "tel"} maxLength={30} placeholder="09XX XXX XXXX" />
        </Field>
        <div className="grid gap-2 sm:col-span-2">
          <Label id="requesterType-label">{onBehalf ? "They are a" : "I am a"}</Label>
          <RadioGroup
            name="requesterType"
            required
            aria-labelledby="requesterType-label"
            className="grid grid-cols-3 gap-2"
          >
            {TYPES.map((t) => (
              <Label
                key={t.value}
                htmlFor={`type-${t.value}`}
                className="flex cursor-pointer items-center gap-2 rounded-lg border bg-background px-3 py-2.5 text-sm font-medium transition-colors hover:border-brand-500 has-[[data-state=checked]]:border-brand-600 has-[[data-state=checked]]:bg-brand-50"
              >
                <RadioGroupItem id={`type-${t.value}`} value={t.value} />
                {t.label}
              </Label>
            ))}
          </RadioGroup>
        </div>
        <Field label="ID number" htmlFor="idNumber" optional>
          <Input id="idNumber" name="idNumber" maxLength={40} />
        </Field>
        <Field label="Office / department" htmlFor="departmentId">
          <FormSelect
            id="departmentId"
            name="departmentId"
            required
            options={departments.map((d) => ({ value: String(d.id), label: d.name }))}
          />
        </Field>
      </Step>

      <Step n={2} title="Your concern" hint="Tell us what is wrong. The more detail, the faster we can fix it.">
        <Field label="Type of problem" htmlFor="categoryId">
          <FormSelect
            id="categoryId"
            name="categoryId"
            required
            onValueChange={setCategoryId}
            options={categories.map((c) => ({ value: String(c.id), label: c.name }))}
          />
          {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        </Field>
        <Field label="How urgent is it?" htmlFor="priority">
          <FormSelect
            id="priority"
            name="priority"
            defaultValue="normal"
            options={PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABELS[p] }))}
          />
        </Field>
        <Field label="Subject" htmlFor="subject" className="sm:col-span-2">
          <Input id="subject" name="subject" required maxLength={150} placeholder="e.g. No internet in Faculty Room 2" />
        </Field>
        <Field label="Describe the problem" htmlFor="description" className="sm:col-span-2">
          <Textarea
            id="description"
            name="description"
            rows={5}
            required
            maxLength={5000}
            placeholder="What happened, since when, and what you have already tried. Include any error message."
          />
        </Field>
        <Field label="Location (building / room)" htmlFor="location" optional className="sm:col-span-2">
          <Input id="location" name="location" maxLength={150} placeholder="e.g. Admin Bldg, Registrar's Office" />
        </Field>
      </Step>

      <Step n={3} title="Attachments & consent" hint="Screenshots help a lot. Then agree to the privacy notice.">
        <div className="grid gap-2 sm:col-span-2">
          <Label htmlFor="attachments">
            Photos or documents <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <label
            htmlFor="attachments"
            className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-brand-300 bg-brand-50/50 px-4 py-6 text-center transition-colors hover:border-brand-500 hover:bg-brand-50"
          >
            <FileUpIcon className="size-6 text-brand-600" />
            <span className="text-sm font-medium text-ink">Click to choose files</span>
            <span className="text-xs text-muted-foreground">
              Images, PDF, Word or Excel · up to {maxFiles} files, {maxMb} MB each
            </span>
          </label>
          <input
            ref={fileInput}
            id="attachments"
            name="attachments"
            type="file"
            multiple
            accept="image/*,.pdf,.txt,.doc,.docx,.xls,.xlsx"
            className="sr-only"
            onChange={(e) => syncFiles(e.target.files)}
          />
          {files.length > 0 && (
            <ul className="flex flex-col gap-1.5">
              {files.map((f, i) => (
                <li
                  key={`${f.name}-${i}`}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm",
                    (f.size > maxMb * 1024 * 1024 || i >= maxFiles) && "border-destructive text-destructive",
                  )}
                >
                  <span className="truncate">{f.name}</span>
                  <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                    {fmtBytes(f.size)}
                    <button
                      type="button"
                      onClick={() => removeFile(i)}
                      className="rounded p-0.5 hover:bg-muted"
                      aria-label={`Remove ${f.name}`}
                    >
                      <XIcon className="size-4" />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <label className="flex items-start gap-3 rounded-lg border bg-brand-50/40 p-4 text-sm sm:col-span-2">
          <Checkbox name="consent" required className="mt-0.5" />
          <span>
            <span className="flex items-center gap-1.5 font-medium text-ink">
              <ShieldCheckIcon className="size-4 text-brand-600" /> Data privacy consent
            </span>
            <span className="mt-1 block text-muted-foreground">
              {onBehalf ? "The requester agrees" : "I agree"} that MIServe may use these details only to handle this
              support request, in line with the Data Privacy Act of 2012 (RA 10173).{" "}
              <Link href="/privacy" target="_blank" className="text-brand-600 underline">
                Read the notice
              </Link>
            </span>
          </span>
        </label>
      </Step>

      <div className="flex flex-col-reverse items-stretch gap-3 border-t pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground">
          You&apos;ll get a ticket number and a private tracking link right away.
        </p>
        <SubmitButton
          pending={pending}
          pendingText="Submitting…"
          size="lg"
          className="bg-brand-700 px-8 hover:bg-brand-800"
        >
          Submit request
        </SubmitButton>
      </div>
    </form>
  );
}
