import type { Database } from "bun:sqlite";
import type { RelationshipBody, RelationshipView } from "../contacts/model.ts";

// Known relationship types and their reciprocal. Anything not listed is treated
// as symmetric (the same label appears on both profiles).
const INVERSE: Record<string, string> = {
  partner: "partner",
  parent: "child",
  child: "parent",
  sibling: "sibling",
  grandparent: "grandchild",
  grandchild: "grandparent",
  friend: "friend",
  colleague: "colleague",
};

export function inverseType(type: string): string {
  return INVERSE[type] ?? type;
}

type Row = {
  id: number;
  type: string;
  status: string | null;
  since: string | null;
  cid: number;
  name: string;
  public_name: string | null;
  photo: string | null;
  birthday: string | null;
};

export class RelationshipService {
  constructor(private db: Database) {}

  // Relationships shown on `contactId`'s profile (its outgoing edges).
  forContact(contactId: number): RelationshipView[] {
    const rows = this.db
      .query(
        `SELECT r.id, r.type, r.status, r.since,
                c.id AS cid, c.name, c.public_name, c.photo, c.birthday
         FROM relationships r
         JOIN contacts c ON c.id = r.to_id
         WHERE r.from_id = ?
         ORDER BY r.type, c.name COLLATE NOCASE`,
      )
      .all(contactId) as Row[];
    return rows.map((r) => ({
      id: r.id,
      type: r.type,
      status: r.status,
      since: r.since,
      contact: {
        id: r.cid,
        name: r.name,
        public_name: r.public_name,
        photo: r.photo,
        birthday: r.birthday,
      },
    }));
  }

  // Create the edge from `fromId` plus its reciprocal on the other contact.
  create(fromId: number, body: RelationshipBody): RelationshipView | null {
    if (body.to_id === fromId) return null; // no self-links
    const pair = crypto.randomUUID();
    const status = body.status ?? null;
    const since = body.since ?? null;
    const insert = this.db.query(
      `INSERT OR IGNORE INTO relationships (from_id, to_id, type, status, since, pair_id)
       VALUES (?, ?, ?, ?, ?, ?) RETURNING id`,
    );
    const created = insert.get(fromId, body.to_id, body.type, status, since, pair) as
      | { id: number }
      | null;
    if (!created) return null; // duplicate edge
    insert.run(body.to_id, fromId, inverseType(body.type), status, since, pair);
    return this.get(created.id);
  }

  get(id: number): RelationshipView | null {
    const row = this.db
      .query(
        `SELECT r.id, r.type, r.status, r.since,
                c.id AS cid, c.name, c.public_name, c.photo, c.birthday
         FROM relationships r JOIN contacts c ON c.id = r.to_id
         WHERE r.id = ?`,
      )
      .get(id) as Row | null;
    if (!row) return null;
    return {
      id: row.id,
      type: row.type,
      status: row.status,
      since: row.since,
      contact: {
        id: row.cid,
        name: row.name,
        public_name: row.public_name,
        photo: row.photo,
        birthday: row.birthday,
      },
    };
  }

  // Set type/status/since on both edges of the pair (reciprocal type inverted,
  // status/since mirrored). The client sends the full desired state.
  update(id: number, body: RelationshipBody): RelationshipView | null {
    const edge = this.db.query(`SELECT pair_id FROM relationships WHERE id = ?`).get(id) as
      | { pair_id: string }
      | null;
    if (!edge) return null;
    const status = body.status ?? null;
    const since = body.since ?? null;
    const set = this.db.query(
      `UPDATE relationships SET type = $type, status = $status, since = $since WHERE id = $id`,
    );
    set.run({ $type: body.type, $status: status, $since: since, $id: id });
    const sibling = this.db
      .query(`SELECT id FROM relationships WHERE pair_id = ? AND id != ?`)
      .get(edge.pair_id, id) as { id: number } | null;
    if (sibling) {
      set.run({ $type: inverseType(body.type), $status: status, $since: since, $id: sibling.id });
    }
    return this.get(id);
  }

  // Delete both edges of the pair.
  remove(id: number): boolean {
    const edge = this.db.query(`SELECT pair_id FROM relationships WHERE id = ?`).get(id) as
      | { pair_id: string }
      | null;
    if (!edge) return false;
    return this.db.query(`DELETE FROM relationships WHERE pair_id = ?`).run(edge.pair_id).changes > 0;
  }
}
