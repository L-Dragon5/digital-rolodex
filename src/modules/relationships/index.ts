import { Elysia, t, status } from "elysia";
import type { Database } from "bun:sqlite";
import { RelationshipService } from "./service.ts";
import { RelationshipBody } from "../contacts/model.ts";

export function relationshipsRoutes(db: Database) {
  const service = new RelationshipService(db);

  return new Elysia()
    .post(
      "/api/contacts/:id/relationships",
      ({ params: { id }, body }) =>
        service.create(id, body) ?? status(400, "Invalid or duplicate relationship"),
      { params: t.Object({ id: t.Number() }), body: RelationshipBody },
    )
    .put(
      "/api/relationships/:id",
      ({ params: { id }, body }) => service.update(id, body) ?? status(404, "Not found"),
      { params: t.Object({ id: t.Number() }), body: RelationshipBody },
    )
    .delete(
      "/api/relationships/:id",
      ({ params: { id } }) => (service.remove(id) ? { ok: true } : status(404, "Not found")),
      { params: t.Object({ id: t.Number() }) },
    );
}
