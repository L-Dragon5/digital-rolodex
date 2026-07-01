import { test, expect } from "bun:test";
import { rmSync, existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createDb } from "../src/db.ts";
import { ContactService } from "../src/modules/contacts/service.ts";
import { contactsRoutes } from "../src/modules/contacts/index.ts";

test("photo upload writes a file and stores its filename", async () => {
  const uploads = join(tmpdir(), `rolodex-test-${process.pid}`);
  const db = createDb(":memory:");
  const contact = new ContactService(db).create({ name: "Photo Person" });
  const app = contactsRoutes(db, uploads);

  // A real 1x1 PNG so Elysia's image content-sniffing passes.
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
    "base64",
  );
  const fd = new FormData();
  fd.append("file", new File([png], "pic.png", { type: "image/png" }));

  const res = await app.handle(
    new Request(`http://localhost/api/contacts/${contact.id}/photo`, { method: "POST", body: fd }),
  );
  expect(res.status).toBe(200);
  const body = (await res.json()) as { photo: string };
  expect(body.photo).toMatch(/^\d+-\d+\.png$/);
  expect(existsSync(join(uploads, body.photo))).toBe(true);

  rmSync(uploads, { recursive: true, force: true });
});
