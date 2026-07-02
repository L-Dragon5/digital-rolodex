import type { ContactBody } from "./model.ts";

// A fill-in-yourself template: the friendly header names the mapper recognizes,
// plus two example rows showing the formats. Groups are ";"-separated; birthday
// is YYYY-MM-DD, or --MM-DD when you don't know the year. Only Name is required.
export const TEMPLATE_CSV =
  "Name,Email,Phone,Title,Birthday,Groups,Notes\n" +
  'Ada Lovelace,ada@example.com,555-0101,Mathematician,--12-10,Friends;Work,"Met at a conference, loves poetry"\n' +
  "Grace Hopper,grace@example.com,555-0102,Rear Admiral,1906-12-09,Work,\n";


// Minimal RFC-4180 CSV parser. Handles quoted fields, embedded commas/newlines,
// and "" escaped quotes. No dependency — the spec is small enough to hand-roll.
// ponytail: RFC-4180 only; add delimiter/encoding sniffing if a real export breaks it.
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  // Strip UTF-8 BOM (Google/Outlook exports include one).
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } // escaped quote
        else quoted = false;
      } else field += c;
    } else if (c === '"') {
      quoted = true;
    } else if (c === ",") {
      row.push(field); field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++; // CRLF
      row.push(field); field = "";
      rows.push(row); row = [];
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  // Drop trailing fully-empty rows.
  return rows.filter((r) => r.some((v) => v.trim() !== ""));
}

// Identity key for dedup: email when present (people share names, not emails),
// otherwise the name. Case-insensitive. Used for both existing contacts and
// incoming rows so a match on either side skips the import.
export function dedupKey(c: { name: string; email?: string | null }): string {
  const email = c.email?.trim().toLowerCase();
  return email ? `email:${email}` : `name:${c.name.trim().toLowerCase()}`;
}

const norm = (h: string) => h.trim().toLowerCase();

// First non-empty cell whose header matches the predicate.
function pick(row: Record<string, string>, match: (h: string) => boolean): string | null {
  for (const [h, v] of Object.entries(row)) {
    if (match(norm(h)) && v.trim()) return v.trim();
  }
  return null;
}

// Google birthday is often "--MM-DD" (no year); our schema stores YYYY-MM-DD
// with 0000 = unknown year. Normalize; pass through anything already dated.
function normalizeBirthday(raw: string | null): string | null {
  if (!raw) return null;
  const m = raw.match(/^-*(\d{4})?-?(\d{2})-(\d{2})/);
  if (!m) return null;
  return `${m[1] ?? "0000"}-${m[2]}-${m[3]}`;
}

// Google/Outlook "Labels" or "Group Membership": " ::: "-separated, and Google's
// synthetic "* myContacts" label is noise. Split, drop the star labels.
function parseGroups(raw: string | null): string[] {
  if (!raw) return [];
  return raw
    .split(/ ::: |;/)
    .map((g) => g.trim())
    .filter((g) => g && !g.startsWith("*"));
}

// Map one parsed CSV row (header->value) to a ContactBody, or null if it has no
// usable name. Works for Google CSV, Outlook CSV, and any file with a name/email
// column — matching is by header keyword, not fixed position.
export function rowToContact(row: Record<string, string>): ContactBody | null {
  const full = pick(row, (h) => h === "name" || h === "display name" || h === "full name");
  const first = pick(row, (h) => h === "first name" || h === "given name");
  const middle = pick(row, (h) => h === "middle name" || h === "additional name");
  const last = pick(row, (h) => h === "last name" || h === "family name");
  const name = full ?? [first, middle, last].filter(Boolean).join(" ").trim();
  if (!name) return null;

  const email = pick(row, (h) => h === "email" || /e-?mail.*value/.test(h) || h.startsWith("e-mail"));
  const phone = pick(row, (h) => h === "phone" || /phone.*value/.test(h) || h.startsWith("phone"));
  const title = pick(row, (h) => h === "title" || h === "job title" || h === "organization title");
  const notes = pick(row, (h) => h === "notes" || h === "note");
  const birthday = normalizeBirthday(pick(row, (h) => h === "birthday" || h === "birthdate"));
  const groups = parseGroups(
    pick(row, (h) => h === "labels" || h === "groups" || h === "group membership" || h === "categories"),
  );

  return {
    name,
    email,
    phone,
    title,
    notes,
    birthday,
    ...(groups.length ? { groups } : {}),
  };
}

// Parse a whole CSV file into ContactBody rows, skipping headerless/nameless rows.
export function csvToContacts(text: string): ContactBody[] {
  const rows = parseCsv(text);
  if (rows.length < 2) return [];
  const headers = rows[0];
  return rows
    .slice(1)
    .map((cells) => {
      const rec: Record<string, string> = {};
      headers.forEach((h, i) => { rec[h] = cells[i] ?? ""; });
      return rowToContact(rec);
    })
    .filter((c): c is ContactBody => c !== null);
}

// Runnable self-check: `bun src/modules/contacts/csv.ts`
if (import.meta.main) {
  const google = [
    "First Name,Last Name,E-mail 1 - Value,Phone 1 - Value,Birthday,Labels,Notes",
    'Ada,Lovelace,ada@x.com,555-1,--12-10,* myContacts ::: Friends,"Math, poetry"',
    'Grace,Hopper,grace@navy.mil,,1906-12-09,Work,',
    ",,,,,,", // nameless -> skipped
  ].join("\n");
  const out = csvToContacts(google);
  console.assert(out.length === 2, "expected 2 contacts, got " + out.length);
  console.assert(out[0].name === "Ada Lovelace", "name join failed: " + out[0].name);
  console.assert(out[0].email === "ada@x.com", "email pick failed");
  console.assert(out[0].birthday === "0000-12-10", "birthday normalize failed: " + out[0].birthday);
  console.assert(out[0].groups?.join() === "Friends", "group parse/star-strip failed: " + out[0].groups);
  console.assert(out[0].notes === "Math, poetry", "quoted comma field failed: " + out[0].notes);
  console.assert(out[1].birthday === "1906-12-09", "full-date birthday failed: " + out[1].birthday);
  console.log("csv.ts self-check passed:", JSON.stringify(out, null, 2));
}
