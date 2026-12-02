"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { HandIcon } from "lucide-react";
import { takeTicket } from "@/app/actions/tickets";
import { SubmitButton, withToast } from "@/components/form-bits";
import { replyUrl } from "@/lib/open-reply";

/** Small "Take" button for unassigned requests in lists. Opens the request's messages once taken. */
export function TakeButton({ code }: { code: string }) {
  const router = useRouter();
  const [, take] = useActionState(
    withToast(takeTicket, () => router.push(replyUrl(code))),
    undefined,
  );
  return (
    <form action={take}>
      <input type="hidden" name="code" value={code} />
      <SubmitButton size="sm" variant="gold" pendingText="Taking…" aria-label={`Take request ${code}`}>
        <HandIcon aria-hidden /> Take
      </SubmitButton>
    </form>
  );
}
