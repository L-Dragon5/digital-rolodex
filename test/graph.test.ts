import { test, expect } from "bun:test";
import { createDb } from "../src/db.ts";
import { ContactService } from "../src/modules/contacts/service.ts";
import { RelationshipService } from "../src/modules/relationships/service.ts";
import { GraphService } from "../src/modules/graph/service.ts";

test("graph returns every contact as a node with its display name and groups", () => {
  const db = createDb(":memory:");
  const contacts = new ContactService(db);
  contacts.create({ name: "Grace Hopper", public_name: "Amazing Grace", groups: ["Cars"] });
  contacts.create({ name: "Sam" });

  const { nodes } = new GraphService(db).build();
  expect(nodes).toHaveLength(2);
  const grace = nodes.find((n) => n.name === "Amazing Grace")!;
  expect(grace.groups).toEqual(["Cars"]);
});

test("each relationship becomes exactly one edge (not doubled by the reciprocal)", () => {
  const db = createDb(":memory:");
  const contacts = new ContactService(db);
  const rels = new RelationshipService(db);
  const a = contacts.create({ name: "A" });
  const b = contacts.create({ name: "B" });
  const c = contacts.create({ name: "C" });
  rels.create(a.id, { to_id: b.id, type: "partner", status: "married", since: "2015-09-01" });
  rels.create(a.id, { to_id: c.id, type: "sibling" });

  const { edges } = new GraphService(db).build();
  expect(edges).toHaveLength(2);
  const pair = edges.map((e) => [e.source, e.target].sort((x, y) => x - y).join("-")).sort();
  expect(pair).toEqual([`${a.id}-${b.id}`, `${a.id}-${c.id}`]);
  expect(edges.find((e) => e.type === "partner")!.status).toBe("married");
});

test("a contact with no relationships is still a node with no edges", () => {
  const db = createDb(":memory:");
  new ContactService(db).create({ name: "Lonely" });
  const g = new GraphService(db).build();
  expect(g.nodes).toHaveLength(1);
  expect(g.edges).toHaveLength(0);
});
