import { Elysia } from "elysia";
import type { Database } from "bun:sqlite";
import { DashboardService } from "./service.ts";
import { todayStr } from "../../dates.ts";

export function dashboardRoutes(db: Database) {
  const service = new DashboardService(db);
  return new Elysia({ prefix: "/api/dashboard" }).get("/", () =>
    service.build(todayStr(new Date())),
  );
}
