/** Where a staff member lands after taking a request: its messages, with the reply box ready. */
export const replyUrl = (code: string) => `/requests/${code}#reply`;

/** Scrolls to the reply box on the current request page and puts the cursor in it. */
export function focusReply() {
  const box = document.getElementById("body") as HTMLTextAreaElement | null;
  if (!box) return;
  document.getElementById("reply")?.scrollIntoView({ behavior: "smooth", block: "center" });
  box.focus({ preventScroll: true });
}
