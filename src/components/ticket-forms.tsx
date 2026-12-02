"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { HandIcon, StarIcon } from "lucide-react";
import { addComment, assignTicket, changeStatus, rateTicket, setNeededOn, setPriority, takeTicket, updateAction } from "@/app/actions/tickets";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ACTIONS } from "@/lib/request-types";
import { SubmitButton, useActionToast, withToast } from "@/components/form-bits";
import { FormSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PRIORITIES, PRIORITY_LABELS, STATUS_LABELS, type Priority, type Status } from "@/lib/workflow";
import { cn } from "@/lib/utils";
import { focusReply } from "@/lib/open-reply";

export function CommentForm({ code, staff, trackKey }: { code: string; staff: boolean; trackKey?: string }) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState(addComment, undefined);
  useActionToast(state, ref);
  // Opened from "Take" (…#reply): go to the reply box.
  useEffect(() => {
    if (window.location.hash === "#reply") setTimeout(focusReply, 200);
  }, []);
  return (
    <form id="reply" ref={ref} action={action} className="flex scroll-mt-24 flex-col gap-3">
      <input type="hidden" name="code" value={code} />
      {trackKey && <input type="hidden" name="key" value={trackKey} />}
      <Label htmlFor="body">Add a reply</Label>
      <Textarea
        id="body"
        name="body"
        rows={3}
        maxLength={5000}
        placeholder={staff ? "Reply to the requester, or write an internal note" : "Add more details or answer the MIS staff"}
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
          <Input name="attachments" type="file" multiple accept="image/*,.pdf,.txt,.doc,.docx,.xls,.xlsx" className="max-w-64" />
          {staff && (
            <label className="flex items-center gap-2 text-sm">
              <Checkbox name="internal" /> Internal note (MIS only)
            </label>
          )}
        </div>
        <SubmitButton pendingText="Posting…">Post reply</SubmitButton>
      </div>
    </form>
  );
}

const MOVE_LABEL: Partial<Record<Status, string>> = {
  in_progress: "Start work",
  on_hold: "Put on hold",
  resolved: "Mark as resolved",
  closed: "Close request",
  cancelled: "Cancel request",
};

const REQUESTER_LABEL: Partial<Record<Status, string>> = {
  closed: "Yes, it's fixed — close it",
  in_progress: "Not fixed — reopen",
  cancelled: "Cancel my request",
};

export function StatusActions({
  code,
  moves,
  current,
  isRequester,
  trackKey,
}: {
  code: string;
  moves: Status[];
  current: Status;
  isRequester: boolean;
  trackKey?: string;
}) {
  const [target, setTarget] = useState<Status | null>(null);
  const [, action] = useActionState(
    withToast(changeStatus, () => setTarget(null)),
    undefined,
  );

  const label = (s: Status) =>
    (isRequester ? REQUESTER_LABEL[s] : undefined) ??
    (current === "resolved" && s === "in_progress" ? "Reopen" : MOVE_LABEL[s]) ??
    STATUS_LABELS[s];
  const needsReason = (s: Status) => !isRequester && (s === "on_hold" || s === "cancelled");

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium">Status</p>
      {moves.map((s) => (
        <Button
          key={s}
          variant={s === "cancelled" ? "outline" : s === "resolved" || s === "closed" ? "default" : "secondary"}
          className={cn("w-full justify-start", s === "cancelled" && "text-destructive")}
          onClick={() => setTarget(s)}
        >
          {label(s)}
        </Button>
      ))}
      <Dialog open={target !== null} onOpenChange={(o) => !o && setTarget(null)}>
        <DialogContent>
          {target && (
            <form action={action} className="flex flex-col gap-4">
              <DialogHeader>
                <DialogTitle>{label(target)}</DialogTitle>
                <DialogDescription>
                  {STATUS_LABELS[current]} → {STATUS_LABELS[target]}
                </DialogDescription>
              </DialogHeader>
              <input type="hidden" name="code" value={code} />
              {trackKey && <input type="hidden" name="key" value={trackKey} />}
              <input type="hidden" name="status" value={target} />
              <div className="grid gap-2">
                <Label htmlFor="note">{needsReason(target) ? "Reason" : "Note (optional)"}</Label>
                <Textarea
                  id="note"
                  name="note"
                  rows={3}
                  maxLength={2000}
                  required={needsReason(target)}
                  placeholder={
                    target === "resolved" ? "What was done to fix it?" : needsReason(target) ? "Why?" : ""
                  }
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setTarget(null)}>
                  Back
                </Button>
                <SubmitButton pendingText="Saving…">Confirm</SubmitButton>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function AssignForm({
  code,
  current,
  me,
  isAdmin,
  staff,
}: {
  code: string;
  current: string | null;
  me: string;
  isAdmin: boolean;
  staff: { id: string; fullName: string; role: string; open?: number }[];
}) {
  const [, action] = useActionState(withToast(assignTicket), undefined);
  const [, take] = useActionState(
    withToast(takeTicket, () => setTimeout(focusReply, 300)),
    undefined,
  );

  const takeButton = !current && (
    <form action={take}>
      <input type="hidden" name="code" value={code} />
      <SubmitButton variant="gold" className="w-full" pendingText="Taking…">
        <HandIcon aria-hidden /> Take this request
      </SubmitButton>
    </form>
  );

  if (!isAdmin) {
    if (current === me) return <p className="text-sm text-muted-foreground">This request is assigned to you.</p>;
    return takeButton;
  }

  return (
    <div className="flex flex-col gap-3">
      {takeButton}
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="code" value={code} />
      <Label htmlFor="assigneeId">Technician</Label>
      <FormSelect
        id="assigneeId"
        name="assigneeId"
        defaultValue={current ?? "none"}
        options={[
          { value: "none", label: "Unassigned" },
          ...staff.map((s) => ({
            value: s.id,
            label: `${s.id === me ? `${s.fullName} (me)` : s.fullName}${s.open !== undefined ? ` — ${s.open} open` : ""}`,
          })),
        ]}
      />
      <SubmitButton variant="secondary" pendingText="Saving…">
        Save assignment
      </SubmitButton>
    </form>
    </div>
  );
}

export function PriorityForm({ code, current }: { code: string; current: Priority }) {
  const [state, action] = useActionState(setPriority, undefined);
  useActionToast(state);
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="code" value={code} />
      <Label htmlFor="priority">Priority</Label>
      <FormSelect
        id="priority"
        name="priority"
        defaultValue={current}
        options={PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABELS[p] }))}
      />
      <SubmitButton variant="secondary" pendingText="Saving…">
        Save priority
      </SubmitButton>
    </form>
  );
}

/** The day the requester needs it — read from what they wrote; staff can correct or clear it. */
export function NeededOnForm({ code, current }: { code: string; current: string | null }) {
  const [state, action] = useActionState(setNeededOn, undefined);
  useActionToast(state);
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="code" value={code} />
      <Label htmlFor="needed-on">Needed on</Label>
      <Input id="needed-on" name="neededOn" type="date" defaultValue={current ?? ""} />
      <p className="text-xs text-muted-foreground">
        {current ? "Read from the request. MIS is reminded the day before and on the day." : "No date found in the request. Set one to get reminders."}
      </p>
      <SubmitButton variant="secondary" pendingText="Saving…">
        Save date
      </SubmitButton>
    </form>
  );
}

export function RatingForm({ code, trackKey }: { code: string; trackKey?: string }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [, action] = useActionState(withToast(rateTicket), undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="code" value={code} />
      {trackKey && <input type="hidden" name="key" value={trackKey} />}
      <input type="hidden" name="rating" value={rating} />
      <div className="flex gap-1" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-label={`${n} star${n > 1 ? "s" : ""}`}
            onClick={() => setRating(n)}
            onMouseEnter={() => setHover(n)}
          >
            <StarIcon
              className={cn(
                "size-7 transition-colors",
                n <= (hover || rating) ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40",
              )}
            />
          </button>
        ))}
      </div>
      <Textarea name="feedback" rows={3} maxLength={2000} placeholder="Comments about the service (optional)" />
      <SubmitButton disabled={rating === 0} pendingText="Sending…">
        Send feedback
      </SubmitButton>
    </form>
  );
}

/** The MIS part of the paper form: action taken, further actions needed and remarks. */
export function ActionForm({
  code,
  actionTaken,
  furtherActions,
  remarks,
}: {
  code: string;
  actionTaken: string | null;
  furtherActions: string | null;
  remarks: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [, action] = useActionState(
    withToast(updateAction, () => setOpen(false)),
    undefined,
  );
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium">Action taken</p>
      <p className="text-sm text-muted-foreground">{actionTaken ?? "Not set yet"}</p>
      <Button variant="secondary" className="w-full justify-start" onClick={() => setOpen(true)}>
        Update action taken
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <form action={action} className="flex flex-col gap-4">
            <DialogHeader>
              <DialogTitle>Action taken</DialogTitle>
              <DialogDescription>This fills the MIS part of the printed request form.</DialogDescription>
            </DialogHeader>
            <input type="hidden" name="code" value={code} />
            <RadioGroup name="actionTaken" defaultValue={actionTaken ?? undefined} aria-label="Action taken" className="grid gap-2">
              {ACTIONS.map((a) => (
                <Label
                  key={a}
                  htmlFor={`act-${a}`}
                  className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-border px-3 text-sm font-medium transition-colors hover:bg-muted has-[[data-state=checked]]:border-brand-purple has-[[data-state=checked]]:bg-brand-purple-soft has-[[data-state=checked]]:text-brand-purple"
                >
                  <RadioGroupItem id={`act-${a}`} value={a} />
                  {a}
                </Label>
              ))}
            </RadioGroup>
            <div className="grid gap-2">
              <Label htmlFor="furtherActions">Further actions needed</Label>
              <Textarea id="furtherActions" name="furtherActions" rows={3} maxLength={3000} defaultValue={furtherActions ?? ""} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="remarks">Remarks</Label>
              <Textarea id="remarks" name="remarks" rows={2} maxLength={3000} defaultValue={remarks ?? ""} />
            </div>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <SubmitButton pendingText="Saving…">Save action</SubmitButton>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
