# Digital Rolodex

A self-hostable personal contact + reminder tracker. A simpler getdex.com for
keeping up with friends, family, and acquaintances — no LinkedIn or social
integrations. Track who someone is, how you met, their birthday, significant
other, kids, and set reminders to reach out.

Built with **Bun + ElysiaJS + React + Mantine v9**. Storage is a single SQLite
file. Photos are stored on disk. No external services.

## Features

- CRUD contacts: legal name + public/preferred name, pronouns, trans flag, title,
  location, email, phone, social links (Instagram / Facebook / X / LinkedIn presets
  with logos, plus custom), birthday, custom "important dates", how/where/who you
  met them through, notes, photo.
- Relationships between contacts: link an existing contact or create a new one, as
  partner / parent / child / sibling / friend / custom. The reverse link is added
  automatically on the other person (parent↔child, partner↔partner, …). Partners
  carry a status (dating / engaged / married) and a date.
- Groups: first-class records (groups + contact_groups join). Tag a contact into
  any number of groups (Cars, Cosplay, Anime, Games…), filter the list by them, and
  see other people who share a contact's groups on their profile.
- Interaction log: record date / place / note per interaction; the list shows
  "last seen" per contact.
- Relationship web: an interactive React Flow graph of every contact and how
  they connect (force-directed layout). Pan, zoom, drag nodes, click one to open
  it.
- Recurring calendar: birthdays, wedding/engagement anniversaries (from partner
  relationships), and any custom yearly dates are derived automatically from your
  contacts and shown on a Mantine Schedule calendar (month/year views). No manual
  to-do reminders.
- Dashboard: the calendar plus a "next 30 days" list showing what's coming up
  and the age / years each occasion marks.
- Full-text-ish search across name, location, and notes.
- CSV import: bulk-add contacts from a Google Contacts / Outlook / generic CSV
  export, or from the built-in fill-in template (see below).

## Importing contacts

On the Contacts page, **Import CSV** bulk-adds contacts from a `.csv` file, and
**Template** downloads a blank one to fill in yourself.

**From Google Contacts:** contacts.google.com → *Export* → **Google CSV** →
Import CSV. Outlook CSV works too. Columns are matched by header *name* (not
position), so any file with a name column imports.

**Manual template:** grab `contacts-template.csv` in the repo root (or the
**Template** link / `GET /api/contacts/template.csv`) and fill it in:

```csv
Name,Email,Phone,Title,Birthday,Groups,Notes
Ada Lovelace,ada@example.com,555-0101,Mathematician,--12-10,Friends;Work,"Met at a conference, loves poetry"
```

- **Name** is the only required column; rows without one are skipped.
- **Birthday**: `YYYY-MM-DD`, or `--MM-DD` when the year is unknown (stored as
  `0000-MM-DD`).
- **Groups**: separate several with `;` (e.g. `Friends;Work`). Google's synthetic
  `* myContacts` label is dropped.
- Wrap any field containing a comma in `"double quotes"`.

Import **skips duplicates**: a row matching an existing contact by email
(case-insensitive), or by name when it has no email, is not re-added — so
importing the same file twice is safe. It never *updates* existing contacts,
though. Address/location and multiple emails per contact are not mapped.

## Run it

### Plain Bun

```bash
bun install
bun run start        # builds the frontend, then serves on http://localhost:3000
```

Dev mode with hot reload (backend hot-reload + frontend rebuild-on-change):

```bash
bun run dev
```

Data lives in `./data/rolodex.db`; photos in `./uploads/`. Both are created on
first run. Override with `DB_PATH` and `UPLOADS_DIR` env vars, and `PORT` for
the port.

### Docker Compose

```bash
docker compose up --build
```

Serves on http://localhost:3000. The `./data` directory is mounted as a volume,
so your database and photos survive `docker compose down` / rebuilds.

## Security

**There is no authentication.** This is intentional for a personal, single-user
tool. Do not expose it directly to the internet. Run it behind a VPN
(Tailscale, WireGuard) or a reverse proxy with auth (Caddy/nginx + basic auth,
Authelia, etc.).

## Development

```bash
bun test             # gate tests: services + date logic (fast, deterministic)
bun run build        # bundle the React app into dist/
```

There is no eval suite: the app has no LLM component, so there is nothing in
latent space to measure. The gate tests cover the deterministic logic.

## Layout

```
src/
  index.ts                 Elysia server: API + static + SPA fallback
  db.ts                    bun:sqlite connection + schema migration
  dates.ts                 pure recurring-date math (heavily tested)
  modules/
    contacts/              routes + service + TypeBox model + display + CSV import
    groups/                groups + contact_groups join; shared-group lookup
    relationships/         contact-to-contact edges with auto-reciprocal
    graph/                 nodes + deduped edges for the relationship web
    dashboard/             derives recurring calendar events + upcoming list
public/                    React app (bundled to dist/ by `bun build`)
test/                      bun:test gate tests
```
