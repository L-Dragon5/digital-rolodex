import { test, expect } from "bun:test";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createDb } from "../src/db.ts";
import { ContactService } from "../src/modules/contacts/service.ts";
import { contactsRoutes } from "../src/modules/contacts/index.ts";
import { csvToContacts, TEMPLATE_CSV } from "../src/modules/contacts/csv.ts";

test("csvToContacts maps a Google CSV export", () => {
  const csv = [
    "First Name,Last Name,E-mail 1 - Value,Phone 1 - Value,Birthday,Labels,Notes",
    'Ada,Lovelace,ada@x.com,555-1,--12-10,* myContacts ::: Friends,"Math, poetry"',
    'Grace,Hopper,grace@navy.mil,,1906-12-09,Work,',
    ",,,,,,",
  ].join("\n");
  const out = csvToContacts(csv);
  expect(out.length).toBe(2); // nameless row skipped
  expect(out[0]).toMatchObject({
    name: "Ada Lovelace",
    email: "ada@x.com",
    birthday: "0000-12-10", // year-less birthday normalized
    groups: ["Friends"], // "* myContacts" stripped
    notes: "Math, poetry", // quoted comma survived
  });
  expect(out[1]).toMatchObject({ name: "Grace Hopper", birthday: "1906-12-09" });
});

test("the manual template round-trips through the mapper", () => {
  const out = csvToContacts(TEMPLATE_CSV);
  expect(out.map((c) => c.name)).toEqual(["Ada Lovelace", "Grace Hopper"]);
  expect(out[0]).toMatchObject({
    email: "ada@example.com",
    title: "Mathematician",
    birthday: "0000-12-10",
    groups: ["Friends", "Work"], // ";"-separated
    notes: "Met at a conference, loves poetry", // quoted comma
  });
});

test("POST /api/contacts/import creates rows and returns the count", async () => {
  const db = createDb(":memory:");
  const app = contactsRoutes(db, join(tmpdir(), `rolodex-import-${process.pid}`));
  const csv = "Name,Email\nJohn Doe,john@x.com\nJane Roe,jane@x.com\n";

  const fd = new FormData();
  fd.append("file", new File([csv], "contacts.csv", { type: "text/csv" }));
  const res = await app.handle(
    new Request("http://localhost/api/contacts/import", { method: "POST", body: fd }),
  );
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ imported: 2, skipped: 0 });

  expect(new ContactService(db).list().map((c) => c.name).sort()).toEqual(["Jane Roe", "John Doe"]);
});

test("import skips duplicates — existing contacts, and repeats within one file", async () => {
  const db = createDb(":memory:");
  const app = contactsRoutes(db, join(tmpdir(), `rolodex-dedup-${process.pid}`));
  new ContactService(db).create({ name: "John Doe", email: "john@x.com" });

  // john@x.com already exists; JOHN@X.COM is the same (case-insensitive);
  // Jane appears twice (dedup within the file); Bob has no email, new name.
  const csv = [
    "Name,Email",
    "John Doe,JOHN@X.COM",
    "Jane Roe,jane@x.com",
    "Jane Roe,jane@x.com",
    "Bob Stone,",
  ].join("\n");
  const fd = new FormData();
  fd.append("file", new File([csv], "c.csv", { type: "text/csv" }));
  const res = await app.handle(
    new Request("http://localhost/api/contacts/import", { method: "POST", body: fd }),
  );

  expect(await res.json()).toEqual({ imported: 2, skipped: 2 }); // Jane + Bob in; John + dup Jane skipped
  expect(new ContactService(db).list().map((c) => c.name).sort()).toEqual([
    "Bob Stone",
    "Jane Roe",
    "John Doe",
  ]);
});
