import type { Database } from "bun:sqlite";
import type { Contact, ContactBody, ContactSummary } from "./model.ts";
import { GroupService } from "../groups/service.ts";
import { dedupKey } from "./csv.ts";

// Raw DB row: JSON columns are stored as text, is_trans as 0/1.
type Row = {
  id: number;
  name: string;
  public_name: string | null;
  pronouns: string | null;
  is_trans: number | null;
  photo: string | null;
  location: string | null;
  email: string | null;
  phone: string | null;
  socials: string;
  birthday: string | null;
  important_dates: string;
  interactions: string;
  title: string | null;
  met_through: string | null;
  met_through_id: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

// Build explicitly (not by spread) so dead legacy columns can't leak through.
function toContact(row: Row, groups: string[]): Contact {
  return {
    id: row.id,
    name: row.name,
    public_name: row.public_name,
    pronouns: row.pronouns,
    is_trans: row.is_trans == null ? null : !!row.is_trans,
    photo: row.photo,
    location: row.location,
    email: row.email,
    phone: row.phone,
    socials: JSON.parse(row.socials),
    birthday: row.birthday,
    important_dates: JSON.parse(row.important_dates),
    groups,
    interactions: JSON.parse(row.interactions),
    title: row.title,
    met_through: row.met_through,
    met_through_id: row.met_through_id,
    notes: row.notes,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export class ContactService {
  private groups: GroupService;
  constructor(private db: Database) {
    this.groups = new GroupService(db);
  }

  // ponytail: group names fetched per row (N+1). Fine at personal scale;
  // batch into one join if the contact list ever gets huge.
  private hydrate(row: Row): Contact {
    return toContact(row, this.groups.namesFor(row.id));
  }

  list(q?: string): Contact[] {
    const rows = q
      ? (this.db
          .query(
            `SELECT * FROM contacts
             WHERE name LIKE $q OR public_name LIKE $q OR location LIKE $q OR notes LIKE $q
             ORDER BY name COLLATE NOCASE`,
          )
          .all({ $q: `%${q}%` }) as Row[])
      : (this.db.query(`SELECT * FROM contacts ORDER BY name COLLATE NOCASE`).all() as Row[]);
    return rows.map((r) => this.hydrate(r));
  }

  get(id: number): Contact | null {
    const row = this.db.query(`SELECT * FROM contacts WHERE id = ?`).get(id) as Row | null;
    return row ? this.hydrate(row) : null;
  }

  create(body: ContactBody): Contact {
    const row = this.db
      .query(
        `INSERT INTO contacts
           (name, public_name, pronouns, is_trans, location, email, phone,
            socials, birthday, important_dates, interactions, title, met_through, met_through_id, notes)
         VALUES
           ($name, $public_name, $pronouns, $is_trans, $location, $email, $phone,
            $socials, $birthday, $important_dates, $interactions, $title, $met_through, $met_through_id, $notes)
         RETURNING *`,
      )
      .get(this.params(body)) as Row;
    this.groups.sync(row.id, body.groups ?? []);
    return this.hydrate(row);
  }

  update(id: number, body: ContactBody): Contact | null {
    if (body.met_through_id === id) body = { ...body, met_through_id: null }; // no self-link
    const row = this.db
      .query(
        `UPDATE contacts SET
           name = $name, public_name = $public_name, pronouns = $pronouns, is_trans = $is_trans,
           location = $location, email = $email, phone = $phone,
           socials = $socials, birthday = $birthday, important_dates = $important_dates,
           interactions = $interactions, title = $title, met_through = $met_through,
           met_through_id = $met_through_id, notes = $notes,
           updated_at = datetime('now')
         WHERE id = $id
         RETURNING *`,
      )
      .get({ ...this.params(body), $id: id }) as Row | null;
    if (!row) return null;
    this.groups.sync(id, body.groups ?? []);
    return this.hydrate(row);
  }

  setPhoto(id: number, filename: string): Contact | null {
    const row = this.db
      .query(
        `UPDATE contacts SET photo = $photo, updated_at = datetime('now')
         WHERE id = $id RETURNING *`,
      )
      .get({ $photo: filename, $id: id }) as Row | null;
    return row ? this.hydrate(row) : null;
  }

  // Dedup keys for every existing contact, for skip-on-import. One cheap query,
  // no group hydration.
  dedupKeys(): Set<string> {
    const rows = this.db.query(`SELECT name, email FROM contacts`).all() as {
      name: string;
      email: string | null;
    }[];
    return new Set(rows.map(dedupKey));
  }

  remove(id: number): boolean {
    return this.db.query(`DELETE FROM contacts WHERE id = ?`).run(id).changes > 0;
  }

  private params(body: ContactBody) {
    return {
      $name: body.name,
      $public_name: body.public_name ?? null,
      $pronouns: body.pronouns ?? null,
      $is_trans: body.is_trans == null ? null : body.is_trans ? 1 : 0,
      $location: body.location ?? null,
      $email: body.email ?? null,
      $phone: body.phone ?? null,
      $socials: JSON.stringify(body.socials ?? []),
      $birthday: body.birthday ?? null,
      $important_dates: JSON.stringify(body.important_dates ?? []),
      $interactions: JSON.stringify(body.interactions ?? []),
      $title: body.title ?? null,
      $met_through: body.met_through ?? null,
      $met_through_id: body.met_through_id ?? null,
      $notes: body.notes ?? null,
    };
  }

  // A slim card for a related contact (introducer / introduced list).
  summary(id: number): ContactSummary | null {
    return this.db
      .query(`SELECT id, name, public_name, photo, birthday FROM contacts WHERE id = ?`)
      .get(id) as ContactSummary | null;
  }

  // Reverse of met_through_id: everyone this contact introduced you to.
  introduced(id: number): ContactSummary[] {
    return this.db
      .query(
        `SELECT id, name, public_name, photo, birthday FROM contacts
         WHERE met_through_id = ? ORDER BY name COLLATE NOCASE`,
      )
      .all(id) as ContactSummary[];
  }
}
