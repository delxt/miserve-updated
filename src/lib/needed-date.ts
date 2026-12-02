/**
 * Finds the date a request is needed by, from what the requester wrote ("Sound system for
 * graduation practice, June 15, 2026", "zoom link pra ugma", "April 27-29"). Used to
 * remind MIS staff before the day. Pure, no database; unit tested in needed-date.test.ts.
 *
 * Rules:
 * - English and Cebuano/Filipino month names, short or long ("Dec.", "Disyembre").
 * - "Month day[, day…][, year]", "day Month [year]", "2026-12-10", "12/10/2026", "12/10"
 *   (month first, as written in the Philippines). A range ("April 27-29") counts from its
 *   first day.
 * - "ugma" / "tomorrow" = the day after it was filed; "karon" / "today" = the same day.
 * - Dates before the filing day are left out ("disabled since March 5"). Without a year, a
 *   date more than 2 months before the filing day means next year (filed in December,
 *   "January 10"). Dates more than a year ahead are ignored.
 * - The earliest remaining date wins.
 */

const MONTHS: [RegExp, number][] = [
  [/^(jan|enero)/, 1],
  [/^(feb|pebrero)/, 2],
  [/^(mar|marso)/, 3],
  [/^(apr|abril)/, 4],
  [/^(may|mayo)/, 5],
  [/^(jun|hunyo)/, 6],
  [/^(jul|hulyo)/, 7],
  [/^(aug|agosto)/, 8],
  [/^(sep|setyembre|septyembre)/, 9],
  [/^(oct|okt|oktubre)/, 10],
  [/^(nov|nobyembre)/, 11],
  [/^(dec|dis|disyembre)/, 12],
];
const MONTH_WORD =
  "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|enero|pebrero|marso|abril|mayo|hunyo|hulyo|agosto|se(?:p|t)tyembre|septyembre|o(?:c|k)tubre|nobyembre|disyembre)";
const monthOf = (w: string) => MONTHS.find(([re]) => re.test(w.toLowerCase()))?.[1] ?? null;

const DAY = 86_400_000;
const MANILA = 8 * 3_600_000;
/** "2026-12-03" for the Manila day of `d`. */
export const manilaDay = (d: Date) => new Date(d.getTime() + MANILA).toISOString().slice(0, 10);
const iso = (y: number, m: number, d: number) => {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? dt.toISOString().slice(0, 10) : null;
};
const addDays = (day: string, n: number) => new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10);

export function findNeededDate(text: string, filedAt: Date): string | null {
  const filed = manilaDay(filedAt);
  const fy = Number(filed.slice(0, 4));
  const latest = addDays(filed, 366);
  const found: string[] = [];
  const add = (y: number | null, m: number | null, d: number) => {
    if (!m) return;
    let day = iso(y ?? fy, m, d);
    if (!day) return;
    if (y == null && day < filed) {
      // Well before the filing day → next year; just before → a past date, skip.
      if (day < addDays(filed, -60)) day = iso(fy + 1, m, d);
      else return;
    }
    if (day && day >= filed && day <= latest) found.push(day);
  };
  const s = text.replace(/\s+/g, " ");

  // Month day[, day, and day][-day][, year]
  for (const x of s.matchAll(
    new RegExp(`\\b(${MONTH_WORD})\\.? (\\d{1,2})(?:st|nd|rd|th)?\\b((?:(?: ?[-–,&]| and| to| ug) ?\\d{1,2}(?:st|nd|rd|th)?\\b)*)(?:,? (\\d{4})\\b)?`, "gi"),
  ))
    add(x[4] ? Number(x[4]) : null, monthOf(x[1]), Number(x[2]));
  // day Month [year]
  for (const x of s.matchAll(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)? (?:of |sa )?(${MONTH_WORD})\\b\\.?(?:,? (\\d{4})\\b)?`, "gi")))
    add(x[3] ? Number(x[3]) : null, monthOf(x[2]), Number(x[1]));
  // 2026-12-10
  for (const x of s.matchAll(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/g)) add(Number(x[1]), Number(x[2]), Number(x[3]));
  // 12/10/2026 or 12/10 (month first)
  for (const x of s.matchAll(/(?<![\d/])(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?(?![\d/])/g)) {
    const y = x[3] ? (x[3].length === 2 ? 2000 + Number(x[3]) : Number(x[3])) : null;
    const m = Number(x[1]);
    if (m >= 1 && m <= 12) add(y, m, Number(x[2]));
  }
  if (/\b(ugma|tomorrow|bukas)\b/i.test(s)) found.push(addDays(filed, 1));
  if (/\b(karon|today|karong adlawa)\b/i.test(s)) found.push(filed);

  return found.length ? found.sort()[0] : null;
}
