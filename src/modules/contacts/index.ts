import { Elysia, t, status } from "elysia";
import type { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { join, extname } from "node:path";
import { ContactService } from "./service.ts";
import { GroupService } from "../groups/service.ts";
import { RelationshipService } from "../relationships/service.ts";
import { ContactBody } from "./model.ts";
import { csvToContacts, dedupKey, TEMPLATE_CSV } from "./csv.ts";

export function contactsRoutes(db: Database, uploadsDir: string) {
  const service = new ContactService(db);
  const groups = new GroupService(db);
  const rels = new RelationshipService(db);
  mkdirSync(uploadsDir, { recursive: true });

  return new Elysia({ prefix: "/api/contacts" })
    .get("/", ({ query }) => service.list(query.q), {
      query: t.Object({ q: t.Optional(t.String()) }),
    })
    .get(
      "/:id",
      ({ params: { id } }) => {
        const contact = service.get(id);
        if (!contact) return status(404, "Not found");
        return {
          ...contact,
          relationships: rels.forContact(id),
          group_mates: groups.mates(id),
          met_through_contact: contact.met_through_id ? service.summary(contact.met_through_id) : null,
          introduced: service.introduced(id),
        };
      },
      { params: t.Object({ id: t.Number() }) },
    )
    .post("/", ({ body }) => service.create(body), { body: ContactBody })
    // Bulk import from a Google/Outlook/generic CSV export. Each parsed row
    // becomes a new contact; nameless rows are skipped, not errored.
    .post(
      "/import",
      async ({ body }) => {
        const rows = csvToContacts(await body.file.text());
        const seen = service.dedupKeys(); // existing contacts; grows as we import
        let imported = 0;
        let skipped = 0;
        for (const row of rows) {
          const key = dedupKey(row);
          if (seen.has(key)) {
            skipped++; // duplicate of an existing contact or an earlier row
            continue;
          }
          seen.add(key);
          service.create(row);
          imported++;
        }
        return { imported, skipped };
      },
      { body: t.Object({ file: t.File({ maxSize: "10m" }) }) },
    )
    // Blank fill-in template for manual imports.
    .get(
      "/template.csv",
      () =>
        new Response(TEMPLATE_CSV, {
          headers: {
            "content-type": "text/csv; charset=utf-8",
            "content-disposition": 'attachment; filename="contacts-template.csv"',
          },
        }),
    )
    .put(
      "/:id",
      ({ params: { id }, body }) => service.update(id, body) ?? status(404, "Not found"),
      { params: t.Object({ id: t.Number() }), body: ContactBody },
    )
    .delete(
      "/:id",
      ({ params: { id } }) => (service.remove(id) ? { ok: true } : status(404, "Not found")),
      { params: t.Object({ id: t.Number() }) },
    )
    .post(
      "/:id/photo",
      async ({ params: { id }, body }) => {
        const ext = extname(body.file.name) || ".jpg";
        const filename = `${id}-${Date.now()}${ext}`;
        await Bun.write(join(uploadsDir, filename), body.file);
        return service.setPhoto(id, filename) ?? status(404, "Not found");
      },
      {
        params: t.Object({ id: t.Number() }),
        body: t.Object({ file: t.File({ type: "image", maxSize: "5m" }) }),
      },
    );
}
