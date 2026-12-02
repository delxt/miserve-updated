/**
 * Runs once when the server starts. Starts the reminder timer (Node server only; checks
 * every minute): requests still waiting to be taken (REMINDER_MINUTES), requester
 * messages with no MIS reply (MESSAGE_REMINDER_MINUTES) and requests needed today or
 * tomorrow.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const g = globalThis as typeof globalThis & { __miserveReminders?: ReturnType<typeof setInterval> };
  if (g.__miserveReminders) return;
  const { sendReminders, sendMessageReminders, sendNeededReminders } = await import("@/lib/notifications");
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const n = await sendReminders();
      if (n) console.log(`[reminders] reminded MIS staff about ${n} waiting request(s)`);
      const m = await sendMessageReminders();
      if (m) console.log(`[reminders] ${m} requester message(s) still without a reply`);
      const d = await sendNeededReminders();
      if (d) console.log(`[reminders] ${d} request(s) needed today or tomorrow`);
    } catch (e) {
      console.error("[reminders] failed:", (e as Error).message);
    } finally {
      running = false;
    }
  };
  g.__miserveReminders = setInterval(tick, 60_000);
}
