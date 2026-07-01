import { test, expect, beforeEach } from "bun:test";
import type { Database } from "bun:sqlite";
import { createDb } from "../src/db.ts";
import { ContactService } from "../src/modules/contacts/service.ts";
import { RelationshipService, inverseType } from "../src/modules/relationships/service.ts";
import { GroupService } from "../src/modules/groups/service.ts";

let db: Database;
let contacts: ContactService;
let rels: RelationshipService;

beforeEach(() => {
  db = createDb(":memory:");
  contacts = new ContactService(db);
  rels = new RelationshipService(db);
});

test("creating a relationship adds the inverse on the other contact", () => {
  const grace = contacts.create({ name: "Grace" });
  const ada = contacts.create({ name: "Ada" });
  rels.create(grace.id, { to_id: ada.id, type: "parent" }); // Ada is Grace's... parent? use child

  expect(rels.forContact(grace.id)[0].type).toBe("parent");
  // Reciprocal: on Ada's side, Grace is her child.
  expect(rels.forContact(ada.id)[0].type).toBe("child");
  expect(rels.forContact(ada.id)[0].contact.id).toBe(grace.id);
});

test("symmetric types mirror; partner carries status/since both ways", () => {
  const a = contacts.create({ name: "A" });
  const b = contacts.create({ name: "B" });
  rels.create(a.id, { to_id: b.id, type: "partner", status: "married", since: "2015-09-01" });

  const onA = rels.forContact(a.id)[0];
  const onB = rels.forContact(b.id)[0];
  expect(onA.type).toBe("partner");
  expect(onB.type).toBe("partner");
  expect(onB.status).toBe("married");
  expect(onB.since).toBe("2015-09-01");
});

test("inverseType falls back to the same label for custom types", () => {
  expect(inverseType("child")).toBe("parent");
  expect(inverseType("sibling")).toBe("sibling");
  expect(inverseType("brother")).toBe("brother");
});

test("updating one edge updates its reciprocal", () => {
  const a = contacts.create({ name: "A" });
  const b = contacts.create({ name: "B" });
  const rel = rels.create(a.id, { to_id: b.id, type: "partner", status: "engaged", since: "2024-01-01" })!;
  rels.update(rel.id, { to_id: b.id, type: "partner", status: "married", since: "2025-06-15" });

  expect(rels.forContact(a.id)[0].status).toBe("married");
  expect(rels.forContact(b.id)[0].status).toBe("married");
  expect(rels.forContact(b.id)[0].since).toBe("2025-06-15");
});

test("removing a relationship removes both edges", () => {
  const a = contacts.create({ name: "A" });
  const b = contacts.create({ name: "B" });
  const rel = rels.create(a.id, { to_id: b.id, type: "sibling" })!;
  expect(rels.remove(rel.id)).toBe(true);
  expect(rels.forContact(a.id)).toHaveLength(0);
  expect(rels.forContact(b.id)).toHaveLength(0);
});

test("self-links and duplicates are rejected", () => {
  const a = contacts.create({ name: "A" });
  const b = contacts.create({ name: "B" });
  expect(rels.create(a.id, { to_id: a.id, type: "friend" })).toBeNull();
  expect(rels.create(a.id, { to_id: b.id, type: "friend" })).not.toBeNull();
  expect(rels.create(a.id, { to_id: b.id, type: "friend" })).toBeNull(); // duplicate
});

test("deleting a contact cascades its relationship edges", () => {
  const a = contacts.create({ name: "A" });
  const b = contacts.create({ name: "B" });
  rels.create(a.id, { to_id: b.id, type: "friend" });
  contacts.remove(b.id);
  expect(rels.forContact(a.id)).toHaveLength(0); // reciprocal edge gone too
});

test("group mates lists others sharing a group, with shared names", () => {
  const groups = new GroupService(db);
  const a = contacts.create({ name: "A", groups: ["Cars", "Anime"] });
  const b = contacts.create({ name: "B", groups: ["Cars"] });
  contacts.create({ name: "C", groups: ["Games"] });

  const mates = groups.mates(a.id);
  expect(mates).toHaveLength(1);
  expect(mates[0].id).toBe(b.id);
  expect(mates[0].shared).toEqual(["Cars"]);
});
