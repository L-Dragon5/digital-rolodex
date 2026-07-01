import type { Database } from "bun:sqlite";
import { ContactService } from "../contacts/service.ts";
import type { Contact } from "../contacts/model.ts";
import { displayName } from "../contacts/display.ts";
import { upcomingOccurrence } from "../../dates.ts";

export type EventKind = "birthday" | "anniversary" | "custom";

// A yearly-recurring event derived from a contact. `date` is the source
// YYYY-MM-DD (year may be 0000 = unknown); the calendar anchors recurrence on it.
export type CalEvent = {
  id: string;
  title: string;
  date: string;
  kind: EventKind;
  color: string;
  contact_id: number;
};

// A CalEvent's next occurrence within the dashboard window.
export type UpcomingEvent = CalEvent & {
  daysUntil: number;
  nextDate: string;
  years: number | null;
};

const COLORS: Record<EventKind, string> = {
  birthday: "pink",
  anniversary: "red",
  custom: "blue",
};

// month/day present (ignores year, which may be unknown 0000).
function hasMonthDay(date?: string | null): date is string {
  if (!date) return false;
  const [, m, d] = date.split("-").map(Number);
  return !!m && !!d;
}

// A contact's own recurring dates: their birthday and any custom important
// dates. Children and partners are separate contacts / relationships now.
export function contactEvents(c: Contact): CalEvent[] {
  const events: CalEvent[] = [];
  const who = displayName(c);

  if (hasMonthDay(c.birthday)) {
    events.push({
      id: `bday-${c.id}`,
      title: `🎂 ${who}`,
      date: c.birthday,
      kind: "birthday",
      color: COLORS.birthday,
      contact_id: c.id,
    });
  }

  (c.important_dates ?? []).forEach((d, i) => {
    if (!hasMonthDay(d.date)) return;
    events.push({
      id: `imp-${c.id}-${i}`,
      title: `📌 ${d.label} (${who})`,
      date: d.date,
      kind: "custom",
      color: COLORS.custom,
      contact_id: c.id,
    });
  });

  return events;
}

type PairRow = {
  from_id: number;
  to_id: number;
  status: string;
  since: string;
  a_name: string;
  a_public: string | null;
  b_name: string;
  b_public: string | null;
};

export class DashboardService {
  private contacts: ContactService;
  constructor(private db: Database) {
    this.contacts = new ContactService(db);
  }

  // Anniversary events from engaged/married partner links (one per couple).
  private anniversaryEvents(): CalEvent[] {
    const rows = this.db
      .query(
        `SELECT r.from_id, r.to_id, r.status, r.since,
                a.name AS a_name, a.public_name AS a_public,
                b.name AS b_name, b.public_name AS b_public
         FROM relationships r
         JOIN contacts a ON a.id = r.from_id
         JOIN contacts b ON b.id = r.to_id
         WHERE r.type = 'partner' AND r.status IN ('engaged','married')
           AND r.since IS NOT NULL AND r.since != '' AND r.from_id < r.to_id`,
      )
      .all() as PairRow[];
    return rows
      .filter((r) => hasMonthDay(r.since))
      .map((r) => {
        const a = displayName({ name: r.a_name, public_name: r.a_public });
        const b = displayName({ name: r.b_name, public_name: r.b_public });
        const verb = r.status === "married" ? "wedding" : "engagement";
        return {
          id: `anniv-${r.from_id}-${r.to_id}`,
          title: `💍 ${a} & ${b} (${verb})`,
          date: r.since,
          kind: "anniversary" as const,
          color: COLORS.anniversary,
          contact_id: r.from_id,
        };
      });
  }

  // All recurring events for the calendar, plus the subset occurring within
  // `windowDays`, sorted soonest-first, for the upcoming list.
  build(today: string, windowDays = 30) {
    const events = [
      ...this.contacts.list().flatMap(contactEvents),
      ...this.anniversaryEvents(),
    ];

    const upcoming: UpcomingEvent[] = [];
    for (const e of events) {
      const occ = upcomingOccurrence(e.date, today, windowDays);
      if (occ) upcoming.push({ ...e, ...occ });
    }
    upcoming.sort((a, b) => a.daysUntil - b.daysUntil);

    return { events, upcoming };
  }
}
