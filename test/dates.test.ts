import { test, expect } from "bun:test";
import { upcomingOccurrence, lastInteractionDate } from "../src/dates.ts";

test("occurrence today is daysUntil 0, years = age", () => {
  const o = upcomingOccurrence("1990-07-01", "2026-07-01", 30)!;
  expect(o.daysUntil).toBe(0);
  expect(o.years).toBe(36);
});

test("upcoming within window", () => {
  const o = upcomingOccurrence("1990-07-15", "2026-07-01", 30)!;
  expect(o.daysUntil).toBe(14);
  expect(o.nextDate).toBe("2026-07-15");
});

test("outside window returns null", () => {
  expect(upcomingOccurrence("1990-09-01", "2026-07-01", 30)).toBeNull();
});

test("wraps across year end", () => {
  const o = upcomingOccurrence("1990-01-05", "2025-12-28", 30)!;
  expect(o.nextDate).toBe("2026-01-05");
  expect(o.daysUntil).toBe(8);
  expect(o.years).toBe(36);
});

test("already passed this year rolls to next year", () => {
  const o = upcomingOccurrence("1990-06-15", "2026-07-01", 400)!;
  expect(o.nextDate).toBe("2027-06-15");
});

test("anniversary years counts elapsed years", () => {
  // married 2010-08-20, next occurrence 2026 -> 16 years.
  const o = upcomingOccurrence("2010-08-20", "2026-08-01", 30)!;
  expect(o.years).toBe(16);
  expect(o.daysUntil).toBe(19);
});

test("year-unknown date (0000) has null years", () => {
  const o = upcomingOccurrence("0000-07-10", "2026-07-01", 30)!;
  expect(o.years).toBeNull();
  expect(o.daysUntil).toBe(9);
});

test("Feb 29 rolls to Mar 1 in a non-leap year", () => {
  const o = upcomingOccurrence("2000-02-29", "2026-02-20", 30)!;
  expect(o.nextDate).toBe("2026-03-01");
});

test("empty date returns null", () => {
  expect(upcomingOccurrence("", "2026-07-01", 30)).toBeNull();
});

test("lastInteractionDate returns the most recent date", () => {
  expect(
    lastInteractionDate([{ date: "2026-01-05" }, { date: "2026-06-20" }, { date: "2025-12-31" }]),
  ).toBe("2026-06-20");
});

test("lastInteractionDate ignores blank dates and empty lists", () => {
  expect(lastInteractionDate([])).toBeNull();
  expect(lastInteractionDate([{ date: "" }, { date: null }])).toBeNull();
});
