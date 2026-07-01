// Pure date helpers. All inputs are date-only "YYYY-MM-DD" strings.
// today is always passed in (never read the clock here) so this stays testable.

export function todayStr(now: Date): string {
  return now.toISOString().slice(0, 10);
}

// Most recent date among logged interactions (ISO strings sort lexically), or
// null if there are none with a date.
export function lastInteractionDate(interactions: { date?: string | null }[]): string | null {
  let latest: string | null = null;
  for (const i of interactions) {
    if (i.date && (latest === null || i.date > latest)) latest = i.date;
  }
  return latest;
}

// Parse "YYYY-MM-DD" (year may be 0000 = unknown) into parts.
function parts(d: string): { year: number; month: number; day: number } {
  const [y, m, day] = d.split("-").map(Number);
  return { year: y, month: m, day };
}

// UTC-noon avoids any DST/tz edge; date-only comparisons only care about the day.
function utc(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day, 12));
}

const DAY_MS = 86_400_000;

export type Occurrence = {
  daysUntil: number; // 0 = today
  nextDate: string; // YYYY-MM-DD of the next occurrence
  years: number | null; // whole years elapsed on nextDate (age / years married), null if year unknown
};

// Next yearly occurrence of `date` (a birthday, anniversary, etc.) on/after
// `today`, if within `windowDays`. `date` year may be 0000 = unknown.
export function upcomingOccurrence(
  date: string,
  today: string,
  windowDays: number,
): Occurrence | null {
  if (!date) return null;
  const b = parts(date);
  if (!b.month || !b.day) return null;

  const t = parts(today);
  // Feb 29 in a non-leap year rolls to Mar 1.
  let month = b.month;
  let day = b.day;

  let occ = utc(t.year, month, day);
  if (occ.getUTCMonth() + 1 !== month) {
    // date rolled (e.g. Feb 29 -> Mar) — normalize to Mar 1
    occ = utc(t.year, 3, 1);
    month = 3;
    day = 1;
  }
  const todayD = utc(t.year, t.month, t.day);
  if (occ < todayD) occ = utc(t.year + 1, month, day);

  const daysUntil = Math.round((occ.getTime() - todayD.getTime()) / DAY_MS);
  if (daysUntil > windowDays) return null;

  const years = b.year && b.year > 0 ? occ.getUTCFullYear() - b.year : null;
  return { daysUntil, nextDate: occ.toISOString().slice(0, 10), years };
}
