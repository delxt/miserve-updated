"use client";

import { useActionState, useState } from "react";
import { Trash2Icon, XIcon } from "lucide-react";
import {
  deleteAlbum,
  deleteFaq,
  deletePhoto,
  deleteTeamMember,
  saveAlbum,
  saveFaq,
  saveSettings,
  saveTeamMember,
} from "@/app/actions/site";
import { SubmitButton, keepValuesOnSubmit, withToast } from "@/components/form-bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { initials } from "@/lib/format";
import type { SiteSettings } from "@/lib/public-content";
import type { ActionState } from "@/lib/action-state";

const selectCls = "h-11 rounded-lg border border-input bg-card px-3 text-base md:text-sm focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 outline-none";

function ActiveSelect({ value }: { value: boolean }) {
  return (
    <select name="active" defaultValue={String(value)} className={selectCls} aria-label="Visibility">
      <option value="true">Shown</option>
      <option value="false">Hidden</option>
    </select>
  );
}

function DeleteButton({
  action,
  id,
  label,
}: {
  action: (prev: ActionState, form: FormData) => Promise<ActionState>;
  id: number;
  label: string;
}) {
  const [, run, pending] = useActionState(withToast(action), undefined);
  return (
    <form
      action={run}
      onSubmit={(e) => {
        if (!confirm(`Remove this ${label}?`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="ghost" size="icon" disabled={pending} aria-label={`Remove ${label}`}>
        <Trash2Icon className="text-destructive" aria-hidden />
      </Button>
    </form>
  );
}

export function SettingsForm({ settings }: { settings: SiteSettings }) {
  const [, action, pending] = useActionState(withToast(saveSettings), undefined);
  return (
    <form onSubmit={keepValuesOnSubmit(action)} className="grid gap-4 sm:grid-cols-2">
      <div className="grid gap-2">
        <Label htmlFor="contactEmail">Contact email</Label>
        <Input id="contactEmail" name="contactEmail" type="email" defaultValue={settings.contactEmail} required />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="facebookUrl">Facebook page link</Label>
        <Input id="facebookUrl" name="facebookUrl" defaultValue={settings.facebookUrl} placeholder="https://facebook.com/…" />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="officeName">Office name</Label>
        <Input id="officeName" name="officeName" defaultValue={settings.officeName} required />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="campusName">Campus</Label>
        <Input id="campusName" name="campusName" defaultValue={settings.campusName} required />
      </div>
      <SubmitButton pending={pending} pendingText="Saving…" className="w-fit">
        Save
      </SubmitButton>
    </form>
  );
}

type Member = { id: number; name: string; position: string; photoPath: string | null; sortOrder: number; active: boolean };

export function TeamForm({ member }: { member?: Member }) {
  // Remounting the form (new key) clears it after adding.
  const [formKey, setFormKey] = useState(0);
  const [, action, pending] = useActionState(
    withToast(saveTeamMember, () => {
      if (!member) setFormKey((k) => k + 1);
    }),
    undefined,
  );
  return (
    <div className="flex items-start gap-3 py-4 first:pt-0 last:pb-0">
      {member?.photoPath ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/media/${member.photoPath}`} alt="" className="size-12 shrink-0 rounded-full object-cover" />
      ) : (
        <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-purple-soft text-sm font-bold text-brand-purple">
          {member ? initials(member.name) : "+"}
        </span>
      )}
      <form
        key={formKey}
        onSubmit={keepValuesOnSubmit(action)}
        className="grid flex-1 gap-2 md:grid-cols-[1fr_1.3fr_70px_auto_auto_auto] md:items-center"
      >
        {member && <input type="hidden" name="id" value={member.id} />}
        <Input name="name" defaultValue={member?.name} placeholder="Full name" aria-label="Name" required />
        <Input name="position" defaultValue={member?.position} placeholder="Position" aria-label="Position" required />
        <Input
          name="sortOrder"
          type="number"
          min={0}
          defaultValue={member?.sortOrder ?? 0}
          aria-label="Order"
          title="Order"
        />
        {member ? <ActiveSelect value={member.active} /> : <span className="hidden md:block" />}
        <Input name="photo" type="file" accept="image/jpeg,image/png,image/webp" aria-label="Photo" className="max-w-52" />
        <SubmitButton pending={pending} variant={member ? "secondary" : "default"} size="sm" pendingText="Saving…">
          {member ? "Save" : "Add"}
        </SubmitButton>
      </form>
      {member && <DeleteButton action={deleteTeamMember} id={member.id} label="team member" />}
    </div>
  );
}

type FaqRow = { id: number; question: string; answer: string; sortOrder: number; active: boolean };

export function FaqForm({ faq }: { faq?: FaqRow }) {
  const [formKey, setFormKey] = useState(0);
  const [, action, pending] = useActionState(
    withToast(saveFaq, () => {
      if (!faq) setFormKey((k) => k + 1);
    }),
    undefined,
  );
  return (
    <div className="flex items-start gap-2 py-4 first:pt-0 last:pb-0">
      <form key={formKey} onSubmit={keepValuesOnSubmit(action)} className="grid flex-1 gap-2">
        {faq && <input type="hidden" name="id" value={faq.id} />}
        <div className="flex gap-2">
          <Input name="question" defaultValue={faq?.question} placeholder={faq ? "Question" : "New question"} aria-label="Question" required />
          <Input name="sortOrder" type="number" min={0} defaultValue={faq?.sortOrder ?? 0} aria-label="Order" className="w-20" />
          {faq && <ActiveSelect value={faq.active} />}
        </div>
        <Textarea name="answer" defaultValue={faq?.answer} placeholder="Answer" rows={2} aria-label="Answer" required />
        <SubmitButton pending={pending} variant={faq ? "secondary" : "default"} size="sm" className="w-fit" pendingText="Saving…">
          {faq ? "Save" : "Add FAQ"}
        </SubmitButton>
      </form>
      {faq && <DeleteButton action={deleteFaq} id={faq.id} label="FAQ" />}
    </div>
  );
}

type Album = { id: number; title: string; description: string | null; heldOn: string | null; active: boolean };

export function AlbumForm({ album }: { album?: Album }) {
  const [formKey, setFormKey] = useState(0);
  const [, action, pending] = useActionState(
    withToast(saveAlbum, () => setFormKey((k) => k + 1)),
    undefined,
  );
  return (
    <div className="flex items-start gap-2">
      <form key={formKey} onSubmit={keepValuesOnSubmit(action)} className="grid flex-1 gap-2 md:grid-cols-2">
        {album && <input type="hidden" name="id" value={album.id} />}
        <Input name="title" defaultValue={album?.title} placeholder="Album title" aria-label="Album title" required />
        <Input name="heldOn" defaultValue={album?.heldOn ?? ""} placeholder="When (e.g. March 2026)" aria-label="When" />
        <Input
          name="description"
          defaultValue={album?.description ?? ""}
          placeholder="Short description (optional)"
          aria-label="Description"
          className="md:col-span-2"
        />
        <div className="flex flex-wrap items-center gap-2 md:col-span-2">
          <Input name="photos" type="file" multiple accept="image/jpeg,image/png,image/webp" aria-label="Add photos" className="max-w-64" />
          {album && <ActiveSelect value={album.active} />}
          <SubmitButton pending={pending} size="sm" variant={album ? "secondary" : "default"} pendingText="Saving…">
            {album ? "Save / upload" : "Create album"}
          </SubmitButton>
        </div>
      </form>
      {album && <DeleteButton action={deleteAlbum} id={album.id} label="album and all its photos" />}
    </div>
  );
}

export function PhotoThumb({ id, path }: { id: number; path: string }) {
  const [, run, pending] = useActionState(withToast(deletePhoto), undefined);
  return (
    <div className="relative">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/media/${path}`} alt="" className="size-20 rounded-lg object-cover" />
      <form action={run} className="absolute -top-2 -right-2">
        <input type="hidden" name="id" value={id} />
        <button
          type="submit"
          disabled={pending}
          aria-label="Remove photo"
          className="rounded-full bg-destructive p-1 text-white shadow hover:opacity-90"
        >
          <XIcon className="size-3" aria-hidden />
        </button>
      </form>
    </div>
  );
}
