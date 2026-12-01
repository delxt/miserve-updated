/**
 * Runs once when the server starts. Starts the "still waiting to be taken" reminder
 * timer (Node server only; checks every minute, sends per REMINDER_MINUTES).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const g = globalThis as typeof globalThis & { __miserveReminders?: ReturnType<typeof setInterval> };
  if (g.__miserveReminders) return;
  const { sendReminders } = await import("@/lib/notifications");
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const n = await sendReminders();
      if (n) console.log(`[reminders] reminded MIS staff about ${n} waiting request(s)`);
    } catch (e) {
      console.error("[reminders] failed:", (e as Error).message);
    } finally {
      running = false;
    }
  };
  g.__miserveReminders = setInterval(tick, 60_000);
}
