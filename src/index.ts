import { Elysia } from "elysia";
import { staticPlugin } from "@elysiajs/static";
import { createDb, DB_PATH } from "./db.ts";
import { contactsRoutes } from "./modules/contacts/index.ts";
import { relationshipsRoutes } from "./modules/relationships/index.ts";
import { graphRoutes } from "./modules/graph/index.ts";
import { dashboardRoutes } from "./modules/dashboard/index.ts";

const UPLOADS_DIR = process.env.UPLOADS_DIR ?? "uploads";
const PORT = Number(process.env.PORT ?? 3000);

const db = createDb(DB_PATH);

const app = new Elysia()
  // SPA fallback: unmatched non-API/uploads route -> index.html so client routes
  // (e.g. /contacts/5) survive a hard reload.
  .onError(({ code, path, set, status }) => {
    if (code === "NOT_FOUND" && !path.startsWith("/api") && !path.startsWith("/uploads")) {
      set.status = 200;
      return Bun.file("dist/index.html");
    }
    return status(404, "Not found");
  })
  .use(contactsRoutes(db, UPLOADS_DIR))
  .use(relationshipsRoutes(db))
  .use(graphRoutes(db))
  .use(dashboardRoutes(db))
  .use(await staticPlugin({ assets: UPLOADS_DIR, prefix: "/uploads" }))
  // Built React app (bun build public/index.html -> dist).
  .use(await staticPlugin({ assets: "dist", prefix: "/" }))
  .listen(PORT);

console.log(`Digital Rolodex running at http://localhost:${PORT}`);

export type App = typeof app;
