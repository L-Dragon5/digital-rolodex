import { test, expect, beforeEach } from "bun:test";
import { createDb } from "../src/db.ts";
import { ContactService } from "../src/modules/contacts/service.ts";

let service: ContactService;

beforeEach(() => {
  service = new ContactService(createDb(":memory:"));
});

test("create round-trips all fields including legal/public name and trans", () => {
  const c = service.create({
    name: "Ada Lovelace",
    public_name: "Ada",
    pronouns: "she/her",
    is_trans: false,
    location: "London",
    email: "ada@example.com",
    phone: "555",
    socials: [{ platform: "x", url: "https://x.com/ada" }],
    birthday: "1815-12-10",
    important_dates: [{ label: "First program", date: "1843-01-01" }],
    title: "Mathematician",
    met_through: "A party",
    notes: "First programmer",
  });
  expect(c.id).toBeGreaterThan(0);
  const got = service.get(c.id)!;
  expect(got.name).toBe("Ada Lovelace");
  expect(got.public_name).toBe("Ada");
  expect(got.pronouns).toBe("she/her");
  expect(got.is_trans).toBe(false);
  expect(got.socials).toEqual([{ platform: "x", url: "https://x.com/ada" }]);
  expect(got.important_dates).toEqual([{ label: "First program", date: "1843-01-01" }]);
  expect(got.notes).toBe("First programmer");
});

test("create with only a name defaults collections and leaves is_trans null", () => {
  const c = service.create({ name: "Bob" });
  const got = service.get(c.id)!;
  expect(got.socials).toEqual([]);
  expect(got.groups).toEqual([]);
  expect(got.important_dates).toEqual([]);
  expect(got.is_trans).toBeNull();
  expect(got.public_name).toBeNull();
  expect(got.email).toBeNull();
});

test("is_trans true persists", () => {
  const c = service.create({ name: "Ky", is_trans: true });
  expect(service.get(c.id)!.is_trans).toBe(true);
});

test("groups sync through the join table (sorted, de-duped) and interactions round-trip", () => {
  const bare = service.get(service.create({ name: "Bare" }).id)!;
  expect(bare.groups).toEqual([]);
  expect(bare.interactions).toEqual([]);

  const c = service.create({
    name: "Grouped",
    groups: ["Cars", "Anime", "cars", " Cars "],
    interactions: [{ date: "2026-06-20", place: "Cafe", note: "coffee" }],
  });
  const got = service.get(c.id)!;
  expect(got.groups).toEqual(["Anime", "Cars"]); // sorted, case-insensitive dedupe
  expect(got.interactions).toEqual([{ date: "2026-06-20", place: "Cafe", note: "coffee" }]);

  // Update replaces the group set.
  service.update(c.id, { name: "Grouped", groups: ["Anime", "Games"] });
  expect(service.get(c.id)!.groups).toEqual(["Anime", "Games"]);
});

test("update replaces fields", () => {
  const c = service.create({ name: "Carol" });
  const updated = service.update(c.id, { name: "Carol Danvers", location: "NYC" })!;
  expect(updated.name).toBe("Carol Danvers");
  expect(updated.location).toBe("NYC");
});

test("search matches name, location, and notes", () => {
  service.create({ name: "Diana", location: "Themyscira" });
  service.create({ name: "Bruce", notes: "met at the gala" });
  service.create({ name: "Clark", location: "Metropolis" });
  expect(service.list("themy").map((c) => c.name)).toEqual(["Diana"]);
  expect(service.list("gala").map((c) => c.name)).toEqual(["Bruce"]);
  expect(service.list("Metro").map((c) => c.name)).toEqual(["Clark"]);
});

test("list is sorted case-insensitively by name", () => {
  service.create({ name: "zoe" });
  service.create({ name: "Alice" });
  expect(service.list().map((c) => c.name)).toEqual(["Alice", "zoe"]);
});

test("get/update/remove on missing id behave", () => {
  expect(service.get(999)).toBeNull();
  expect(service.update(999, { name: "x" })).toBeNull();
  expect(service.remove(999)).toBe(false);
});

test("remove deletes the contact", () => {
  const c = service.create({ name: "Temp" });
  expect(service.remove(c.id)).toBe(true);
  expect(service.get(c.id)).toBeNull();
});

test("met_through_id links to an introducer and reverse-lists via introduced()", () => {
  const dave = service.create({ name: "Dave" });
  const alice = service.create({ name: "Alice", met_through: "a party", met_through_id: dave.id });

  // Forward link round-trips alongside the free-text context.
  const got = service.get(alice.id)!;
  expect(got.met_through).toBe("a party");
  expect(got.met_through_id).toBe(dave.id);

  // Reverse: Dave introduced Alice.
  expect(service.introduced(dave.id).map((c) => c.name)).toEqual(["Alice"]);
  expect(service.introduced(alice.id)).toEqual([]);

  // summary() returns a slim card for display.
  expect(service.summary(dave.id)!.name).toBe("Dave");
  expect(service.summary(999)).toBeNull();
});

test("deleting the introducer nulls met_through_id (ON DELETE SET NULL)", () => {
  const dave = service.create({ name: "Dave" });
  const alice = service.create({ name: "Alice", met_through_id: dave.id });
  expect(service.remove(dave.id)).toBe(true);
  expect(service.get(alice.id)!.met_through_id).toBeNull();
});

test("update ignores a self-referential met_through_id", () => {
  const c = service.create({ name: "Solo" });
  const updated = service.update(c.id, { name: "Solo", met_through_id: c.id })!;
  expect(updated.met_through_id).toBeNull();
});

test("setPhoto stores filename", () => {
  const c = service.create({ name: "Pic" });
  const updated = service.setPhoto(c.id, "1-123.jpg")!;
  expect(updated.photo).toBe("1-123.jpg");
});
