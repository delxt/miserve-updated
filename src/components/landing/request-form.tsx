"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import type { TypeCategory } from "@/lib/request-types";
import Link from "next/link";
import { FileUpIcon, GaugeIcon, ShieldCheckIcon, XIcon } from "lucide-react";
import { CHARTER_LABELS, charterTime, urgencyFor } from "@/lib/urgency";
import { submitRequest } from "@/app/actions/tickets";
import { FormError, SubmitButton, keepValuesOnSubmit } from "@/components/form-bits";
import { FormSelect } from "@/components/native-select";
import { RequestTypePicker } from "@/components/request-type-picker";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { fmtBytes } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PRIORITIES, PRIORITY_LABELS, type Priority } from "@/lib/workflow";

type Opt = { id: number; name: string };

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
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-brand-purple text-xs font-bold text-white">
          {n}
        </span>
        <div>
          <p className="text-base font-semibold text-foreground">{title}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{hint}</p>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

const TONE: Record<Priority, string> = {
  urgent: "border-red-200 bg-red-50 text-red-700",
  high: "border-amber-200 bg-amber-50 text-amber-800",
  normal: "border-brand-purple-300/40 bg-brand-purple-soft text-brand-purple",
  low: "border-emerald-200 bg-emerald-50 text-emerald-700",
};

/** Live urgency and Citizen's Charter time for the ticked request types. */
function UrgencyNote({ urgency }: { urgency: ReturnType<typeof urgencyFor> }) {
  return (
    <div aria-live="polite" className="sm:col-span-2">
      {urgency ? (
        <div
          key={`${urgency.priority}-${urgency.charterClass}`}
          className={cn("urgency-pop flex items-center gap-3 rounded-lg border px-4 py-3", TONE[urgency.priority])}
        >
          <GaugeIcon className="size-5 shrink-0" aria-hidden />
          <div className="min-w-0">
            <p className="text-sm font-bold">Urgency: {PRIORITY_LABELS[urgency.priority]}</p>
            <p className="text-xs opacity-90">
              {urgency.charterClass
                ? `Citizen's Charter: ${CHARTER_LABELS[urgency.charterClass]} transaction — done ${charterTime(urgency.charterClass)}.`
                : "MIS will check this request and tell you how long it takes."}
            </p>
          </div>
        </div>
      ) : (
        <p className="flex items-center gap-2 rounded-lg border border-dashed border-border px-4 py-3 text-xs text-muted-foreground">
          <GaugeIcon className="size-4 shrink-0" aria-hidden />
          Tick a type of request above to see how urgent it is and how long it takes under the Citizen&apos;s Charter.
        </p>
      )}
    </div>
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
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={htmlFor} className="text-sm font-medium">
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
  me,
}: {
  categories: TypeCategory[];
  departments: Opt[];
  maxFiles: number;
  maxMb: number;
  /** Signed-in MIS staff filing for a walk-in or caller. */
  onBehalf?: boolean;
  /** A requester signed in with Google: their details are filled in and the email is fixed. */
  me?: {
    fullName: string;
    email: string;
    phone: string | null;
    idNumber: string | null;
    departmentId: number | null;
    requesterType: "student" | "faculty" | "staff" | null;
  } | null;
}) {
  const [state, action, pending] = useActionState(submitRequest, undefined);
  const [types, setTypes] = useState<string[]>([]);
  const urgency = useMemo(
    () => urgencyFor(types, categories.map((c) => ({ name: c.name, priority: c.priority ?? "normal", charterClass: c.charterClass ?? null }))),
    [types, categories],
  );
  const [files, setFiles] = useState<File[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);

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

      {me && me.requesterType && me.departmentId ? (
        <Step n={1} title="Your details" hint="Taken from your profile, so you don't have to type them.">
          <div className="flex flex-col gap-4 rounded-lg border border-border bg-muted/40 p-4 sm:col-span-2 sm:flex-row sm:items-center">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-purple-soft text-base font-bold text-brand-purple">
              {me.fullName
                .split(/\s+/)
                .slice(0, 2)
                .map((w) => w[0])
                .join("")
                .toUpperCase()}
            </span>
            <dl className="grid min-w-0 flex-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
              <div className="sm:col-span-2">
                <dt className="sr-only">Name</dt>
                <dd className="text-base font-semibold text-foreground">{me.fullName}</dd>
              </div>
              <div className="min-w-0">
                <dt className="sr-only">Email</dt>
                <dd className="truncate text-muted-foreground">{me.email}</dd>
              </div>
              <div className="min-w-0">
                <dt className="sr-only">Role and office</dt>
                <dd className="truncate text-muted-foreground">
                  <span className="capitalize">{me.requesterType}</span> ·{" "}
                  {departments.find((d) => d.id === me.departmentId)?.name ?? "—"}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="sr-only">Mobile</dt>
                <dd className="truncate text-muted-foreground">{me.phone || "No mobile number"}</dd>
              </div>
              {me.idNumber && (
                <div className="min-w-0">
                  <dt className="sr-only">ID number</dt>
                  <dd className="truncate text-muted-foreground">ID {me.idNumber}</dd>
                </div>
              )}
            </dl>
            <Link
              href="/profile"
              className="shrink-0 text-sm font-semibold text-brand-purple underline-offset-4 hover:underline"
            >
              Edit my details
            </Link>
          </div>
        </Step>
      ) : (
      <Step
        n={1}
        title={onBehalf ? "Requester details" : "Your details"}
        hint={onBehalf ? "Who is asking for help." : "So we know who to help and how to reach you."}
      >
        <Field label="Full name" htmlFor="fullName" className="sm:col-span-2">
          <Input id="fullName" name="fullName" autoComplete={onBehalf ? "off" : "name"} required maxLength={120} defaultValue={me?.fullName} />
        </Field>
        <Field label="Email" htmlFor="email">
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete={onBehalf ? "off" : "email"}
            required
            defaultValue={me?.email}
            readOnly={!!me}
            aria-describedby={me ? "email-note" : undefined}
            className={me ? "bg-muted text-muted-foreground" : undefined}
          />
          {me && (
            <span id="email-note" className="text-xs text-muted-foreground">
              Your BISU account. Replies go here.
            </span>
          )}
        </Field>
        <Field label="Contact number" htmlFor="phone" optional>
          <Input id="phone" name="phone" type="tel" autoComplete={onBehalf ? "off" : "tel"} maxLength={30} placeholder="09XX XXX XXXX" defaultValue={me?.phone ?? undefined} />
        </Field>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label id="requesterType-label" className="text-sm font-medium">{onBehalf ? "They are a" : "I am a"}</Label>
          <RadioGroup
            name="requesterType"
            required
            defaultValue={me?.requesterType ?? undefined}
            aria-labelledby="requesterType-label"
            className="grid grid-cols-3 gap-2"
          >
            {TYPES.map((t) => (
              <Label
                key={t.value}
                htmlFor={`type-${t.value}`}
                className="flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium transition-colors hover:border-brand-purple-300 hover:bg-muted has-[[data-state=checked]]:border-brand-purple has-[[data-state=checked]]:bg-brand-purple-soft has-[[data-state=checked]]:text-brand-purple"
              >
                <RadioGroupItem id={`type-${t.value}`} value={t.value} />
                {t.label}
              </Label>
            ))}
          </RadioGroup>
        </div>
        <Field label="ID number" htmlFor="idNumber" optional>
          <Input id="idNumber" name="idNumber" maxLength={40} defaultValue={me?.idNumber ?? undefined} />
        </Field>
        <Field label="Office / department" htmlFor="departmentId">
          <FormSelect
            id="departmentId"
            name="departmentId"
            required
            defaultValue={me?.departmentId ? String(me.departmentId) : undefined}
            options={departments.map((d) => ({ value: String(d.id), label: d.name }))}
          />
        </Field>
      </Step>
      )}

      <Step n={2} title="Your concern" hint="Tick the type of request — we'll show how urgent it is right away.">
        <RequestTypePicker categories={categories} onChange={setTypes} />
        <UrgencyNote urgency={urgency} />
        {onBehalf && (
          <Field label="Urgency" htmlFor="priority" className="sm:col-span-2">
            <FormSelect
              id="priority"
              name="priority"
              defaultValue=""
              options={[
                { value: "", label: `Automatic${urgency ? ` (${PRIORITY_LABELS[urgency.priority]})` : ""}` },
                ...PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABELS[p] })),
              ]}
            />
          </Field>
        )}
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
            placeholder="What happened, since when, and what you have already tried. Include any error message — and the room, if it isn't in your office."
          />
        </Field>
      </Step>

      <Step n={3} title="Attachments & consent" hint="Screenshots help a lot. Then agree to the privacy notice.">
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <Label htmlFor="attachments" className="text-sm font-medium">
            Photos or documents <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <label
            htmlFor="attachments"
            className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-brand-purple-300 bg-brand-purple-soft/40 px-4 py-6 text-center transition-colors hover:border-brand-purple hover:bg-brand-purple-soft focus-within:ring-3 focus-within:ring-ring/50"
          >
            <span className="flex size-10 items-center justify-center rounded-full bg-brand-purple/10 text-brand-purple"><FileUpIcon className="size-5" aria-hidden /></span>
            <span className="text-sm font-semibold text-foreground">Choose photos or files</span>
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
            <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
              {files.map((f, i) => (
                <li
                  key={`${f.name}-${i}`}
                  className={cn(
                    "flex items-center justify-between gap-2 px-3 py-2 text-sm",
                    (f.size > maxMb * 1024 * 1024 || i >= maxFiles) && "bg-red-50 text-red-700",
                  )}
                >
                  <span className="truncate">{f.name}</span>
                  <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                    {fmtBytes(f.size)}
                    <button
                      type="button"
                      onClick={() => removeFile(i)}
                      className="flex size-8 items-center justify-center rounded-lg hover:bg-muted"
                      aria-label={`Remove ${f.name}`}
                    >
                      <XIcon className="size-4" aria-hidden />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-muted/40 px-3 py-3 text-sm sm:col-span-2">
          <Checkbox name="consent" required className="mt-0.5" />
          <span>
            <span className="flex items-center gap-1.5 font-medium text-foreground">
              <ShieldCheckIcon className="size-4 text-brand-purple" aria-hidden /> Data privacy consent
            </span>
            <span className="mt-1 block text-muted-foreground">
              {onBehalf ? "The requester agrees" : "I agree"} that MIServe may use these details only to handle this
              support request, in line with the Data Privacy Act of 2012 (RA 10173).{" "}
              <Link href="/privacy" target="_blank" className="font-medium text-brand-purple underline">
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
          variant="gold"
          className="px-8"
        >
          Send my request
        </SubmitButton>
      </div>
    </form>
  );
}
