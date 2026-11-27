"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { markTicketRead } from "@/app/actions/messages";

/** Marks the request as read once it is actually on screen (not on link prefetch). */
export function MarkRead({ code }: { code: string }) {
  const router = useRouter();
  useEffect(() => {
    markTicketRead(code).then((changed) => changed && router.refresh());
  }, [code, router]);
  return null;
}
