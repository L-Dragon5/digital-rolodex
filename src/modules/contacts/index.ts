import { Elysia, t, status } from "elysia";
import type { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { join, extname } from "node:path";
import { ContactService } from "./service.ts";
import { GroupService } from "../groups/service.ts";
import { RelationshipService } from "../relationships/service.ts";
import { ContactBody } from "./model.ts";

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
