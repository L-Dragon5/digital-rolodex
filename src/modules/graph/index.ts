import { Elysia } from "elysia";
import type { Database } from "bun:sqlite";
import { GraphService } from "./service.ts";

export function graphRoutes(db: Database) {
  const service = new GraphService(db);
  return new Elysia().get("/api/graph", () => service.build());
}
