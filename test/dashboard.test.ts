import { test, expect } from "bun:test";
import { createDb } from "../src/db.ts";
import { ContactService } from "../src/modules/contacts/service.ts";
import { RelationshipService } from "../src/modules/relationships/service.ts";
import { DashboardService, contactEvents } from "../src/modules/dashboard/service.ts";

test("a contact contributes a birthday and custom-date events, using public name", () => {
  const db = createDb(":memory:");
  const c = new ContactService(db).create({
    name: "Grace Hopper",
    public_name: "Amazing Grace",
    birthday: "1990-06-20",
    important_dates: [{ label: "Work start", date: "2012-01-15" }],
  });
  const events = contactEvents(c);
  expect(events.map((e) => e.kind).sort()).toEqual(["birthday", "custom"]);
  expect(events.find((e) => e.kind === "birthday")!.title).toContain("Amazing Grace");
});

test("dates without month/day are skipped", () => {
  const db = createDb(":memory:");
  const c = new ContactService(db).create({ name: "X", birthday: "" });
  expect(contactEvents(c)).toHaveLength(0);
});

test("anniversary events come from married/engaged partner links (one per couple)", () => {
  const db = createDb(":memory:");
  const contacts = new ContactService(db);
  const rels = new RelationshipService(db);
  const grace = contacts.create({ name: "Grace" });
  const sam = contacts.create({ name: "Sam" });
  rels.create(grace.id, { to_id: sam.id, type: "partner", status: "married", since: "2015-09-01" });

  const dash = new DashboardService(db).build("2026-08-25", 30);
  const anniv = dash.events.filter((e) => e.kind === "anniversary");
  expect(anniv).toHaveLength(1); // not doubled by the reciprocal edge
  expect(anniv[0].title).toContain("Grace & Sam");
  expect(anniv[0].date).toBe("2015-09-01");
  // It's within the window (Sep 1), so it shows in upcoming with 11 years.
  const up = dash.upcoming.find((e) => e.kind === "anniversary")!;
  expect(up.years).toBe(11);
});

test("dating partners produce no anniversary event", () => {
  const db = createDb(":memory:");
  const contacts = new ContactService(db);
  const rels = new RelationshipService(db);
  const a = contacts.create({ name: "A" });
  const b = contacts.create({ name: "B" });
  rels.create(a.id, { to_id: b.id, type: "partner", status: "dating", since: "2020-01-01" });
  expect(new DashboardService(db).build("2026-01-01", 30).events.filter((e) => e.kind === "anniversary")).toHaveLength(0);
});

test("upcoming is sorted soonest-first", () => {
  const db = createDb(":memory:");
  const contacts = new ContactService(db);
  contacts.create({ name: "Soon", birthday: "1990-07-05" });
  contacts.create({ name: "Sooner", birthday: "1990-07-02" });
  contacts.create({ name: "FarOff", birthday: "1990-12-01" });
  const dash = new DashboardService(db).build("2026-07-01", 30);
  expect(dash.upcoming).toHaveLength(2);
  expect(dash.upcoming[0].daysUntil).toBeLessThanOrEqual(dash.upcoming[1].daysUntil);
  expect(dash.upcoming[0].title).toContain("Sooner");
});
