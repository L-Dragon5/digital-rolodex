import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

// One connection per process. Tests pass ":memory:" for isolation.
export function createDb(path: string): Database {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  migrate(db);
  return db;
}

function migrate(db: Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS contacts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,            -- legal name (required)
      public_name TEXT,             -- preferred / display name
      pronouns TEXT,
      is_trans INTEGER,             -- 0/1, null = unspecified
      photo TEXT,
      location TEXT,
      email TEXT,
      phone TEXT,
      socials TEXT NOT NULL DEFAULT '[]',
      birthday TEXT,
      important_dates TEXT NOT NULL DEFAULT '[]',
      interactions TEXT NOT NULL DEFAULT '[]',
      title TEXT,
      met_through TEXT,
      met_through_id INTEGER REFERENCES contacts(id) ON DELETE SET NULL,
      notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Groups are first-class records; contacts join through contact_groups.
    CREATE TABLE IF NOT EXISTS groups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE COLLATE NOCASE
    );
    CREATE TABLE IF NOT EXISTS contact_groups (
      contact_id INTEGER NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
      group_id INTEGER NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
      PRIMARY KEY (contact_id, group_id)
    );

    -- Directed relationship edges. "type" reads as: to_id is from_id's <type>.
    -- Each link stores two reciprocal edges sharing a pair_id so both profiles
    -- show it and edits/deletes stay in sync. status/since apply to partners.
    CREATE TABLE IF NOT EXISTS relationships (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      from_id INTEGER NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
      to_id INTEGER NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      status TEXT,
      since TEXT,
      pair_id TEXT NOT NULL,
      UNIQUE (from_id, to_id, type)
    );
    CREATE INDEX IF NOT EXISTS idx_rel_from ON relationships(from_id);
    CREATE INDEX IF NOT EXISTS idx_rel_pair ON relationships(pair_id);
  `);

  // Additive migration for older contact rows. Older versions may have extra
  // dead columns (significant_other, children, anniversary, groups-json); those
  // are simply left unused — nothing reads them, so no data is destroyed.
  const cols = new Set(
    (db.query(`PRAGMA table_info(contacts)`).all() as { name: string }[]).map((c) => c.name),
  );
  const add = (name: string, decl: string) => {
    if (!cols.has(name)) db.exec(`ALTER TABLE contacts ADD COLUMN ${decl}`);
  };
  add("public_name", "public_name TEXT");
  add("pronouns", "pronouns TEXT");
  add("is_trans", "is_trans INTEGER");
  add("important_dates", "important_dates TEXT NOT NULL DEFAULT '[]'");
  add("interactions", "interactions TEXT NOT NULL DEFAULT '[]'");
  // "Met through" can point at the contact who introduced them (nullable soft link).
  add("met_through_id", "met_through_id INTEGER REFERENCES contacts(id) ON DELETE SET NULL");

  // Reminders were replaced by derived recurring calendar events. Drop the old
  // to-do table if a previous version created it.
  db.exec(`DROP TABLE IF EXISTS reminders`);
}

// Default app connection.
export const DB_PATH = process.env.DB_PATH ?? "data/rolodex.db";
