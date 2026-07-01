import type { Database } from "bun:sqlite";
import type { GroupMate } from "../contacts/model.ts";

// Groups are stored normalized (groups + contact_groups), but the API speaks in
// group *names* so the UI stays a simple tag input.
export class GroupService {
  constructor(private db: Database) {}

  // Distinct group names on a contact, sorted.
  namesFor(contactId: number): string[] {
    return (
      this.db
        .query(
          `SELECT g.name FROM groups g
           JOIN contact_groups cg ON cg.group_id = g.id
           WHERE cg.contact_id = ? ORDER BY g.name COLLATE NOCASE`,
        )
        .all(contactId) as { name: string }[]
    ).map((r) => r.name);
  }

  // Replace a contact's groups with exactly `names` (trimmed, de-duped).
  sync(contactId: number, names: string[]): void {
    const clean = [...new Set(names.map((n) => n.trim()).filter(Boolean))];
    this.db.query(`DELETE FROM contact_groups WHERE contact_id = ?`).run(contactId);
    const findGroup = this.db.query(`SELECT id FROM groups WHERE name = ? COLLATE NOCASE`);
    const insertGroup = this.db.query(`INSERT INTO groups (name) VALUES (?) RETURNING id`);
    const link = this.db.query(
      `INSERT OR IGNORE INTO contact_groups (contact_id, group_id) VALUES (?, ?)`,
    );
    for (const name of clean) {
      const existing = findGroup.get(name) as { id: number } | null;
      const id = existing ? existing.id : (insertGroup.get(name) as { id: number }).id;
      link.run(contactId, id);
    }
    // Drop groups that no longer have any members.
    this.db.exec(
      `DELETE FROM groups WHERE id NOT IN (SELECT DISTINCT group_id FROM contact_groups)`,
    );
  }

  // Other contacts that share at least one group with this contact, with the
  // list of shared group names.
  mates(contactId: number): GroupMate[] {
    const rows = this.db
      .query(
        `SELECT c.id, c.name, c.public_name, c.photo, c.birthday, g.name AS group_name
         FROM contact_groups mine
         JOIN contact_groups theirs ON theirs.group_id = mine.group_id
         JOIN groups g ON g.id = mine.group_id
         JOIN contacts c ON c.id = theirs.contact_id
         WHERE mine.contact_id = ? AND theirs.contact_id != ?
         ORDER BY c.name COLLATE NOCASE`,
      )
      .all(contactId, contactId) as {
      id: number;
      name: string;
      public_name: string | null;
      photo: string | null;
      birthday: string | null;
      group_name: string;
    }[];

    const byContact = new Map<number, GroupMate>();
    for (const r of rows) {
      const existing = byContact.get(r.id);
      if (existing) {
        existing.shared.push(r.group_name);
      } else {
        byContact.set(r.id, {
          id: r.id,
          name: r.name,
          public_name: r.public_name,
          photo: r.photo,
          birthday: r.birthday,
          shared: [r.group_name],
        });
      }
    }
    return [...byContact.values()];
  }
}
