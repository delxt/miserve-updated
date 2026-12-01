"use client";

import { useActionState } from "react";
import { HandIcon } from "lucide-react";
import { takeTicket } from "@/app/actions/tickets";
import { SubmitButton, withToast } from "@/components/form-bits";

/** Small "Take" button for unassigned requests in lists. */
export function TakeButton({ code }: { code: string }) {
  const [, take] = useActionState(withToast(takeTicket), undefined);
  return (
    <form action={take}>
      <input type="hidden" name="code" value={code} />
      <SubmitButton size="sm" variant="gold" pendingText="Taking…" aria-label={`Take request ${code}`}>
        <HandIcon aria-hidden /> Take
      </SubmitButton>
    </form>
  );
}
