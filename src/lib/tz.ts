/** Minutes that `tz` is ahead of UTC at instant `d`. */
function offsetMinutes(d: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(d);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUtc - d.getTime()) / 60000);
}

/** A wall-clock time in a time zone (e.g. 08:30 New York) → real instant. */
export function zonedToDate(date: string, time: string, tz: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  let t = guess - offsetMinutes(new Date(guess), tz) * 60000;
  const second = offsetMinutes(new Date(t), tz);
  t = guess - second * 60000;
  return new Date(t);
}

/** Instant → { date: "YYYY-MM-DD", time: "HH:mm" } in UK time. */
export function toUk(d: Date): { date: string; time: string } {
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(d);
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
  return { date, time };
}

/** US Eastern wall-clock time → UK date/time (handles the weeks when clocks change on different dates). */
export function etToUk(date: string, time: string) {
  return toUk(zonedToDate(date, time, "America/New_York"));
}
