import type {
  Contact,
  ContactBody,
  ContactDetail,
  RelationshipBody,
  RelationshipView,
  GroupMate,
} from "../src/modules/contacts/model.ts";
import type { CalEvent, UpcomingEvent } from "../src/modules/dashboard/service.ts";
import type { Graph } from "../src/modules/graph/service.ts";

export { displayName } from "../src/modules/contacts/display.ts";
export type {
  Contact,
  ContactBody,
  ContactDetail,
  RelationshipBody,
  RelationshipView,
  GroupMate,
  CalEvent,
  UpcomingEvent,
  Graph,
};
export type Dashboard = { events: CalEvent[]; upcoming: UpcomingEvent[] };

async function req<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`${res.status} ${(await res.text()) || res.statusText}`);
  return res.status === 204 ? (undefined as T) : res.json();
}

// Distinct group names across contacts, sorted, for filters and suggestions.
export function distinctGroups(contacts: Contact[]): string[] {
  return [...new Set(contacts.flatMap((c) => c.groups ?? []))].sort((a, b) => a.localeCompare(b));
}

const jsonInit = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

export const api = {
  contacts: {
    list: (q?: string) => req<Contact[]>(`/api/contacts${q ? `?q=${encodeURIComponent(q)}` : ""}`),
    get: (id: number) => req<ContactDetail>(`/api/contacts/${id}`),
    create: (body: ContactBody) => req<Contact>("/api/contacts", jsonInit("POST", body)),
    update: (id: number, body: ContactBody) =>
      req<Contact>(`/api/contacts/${id}`, jsonInit("PUT", body)),
    remove: (id: number) => req<{ ok: true }>(`/api/contacts/${id}`, { method: "DELETE" }),
    importCsv: (file: File) => {
      const fd = new FormData();
      fd.append("file", file);
      return req<{ imported: number; skipped: number }>("/api/contacts/import", {
        method: "POST",
        body: fd,
      });
    },
    uploadPhoto: (id: number, file: File) => {
      const fd = new FormData();
      fd.append("file", file);
      return req<Contact>(`/api/contacts/${id}/photo`, { method: "POST", body: fd });
    },
  },
  relationships: {
    create: (contactId: number, body: RelationshipBody) =>
      req<RelationshipView>(`/api/contacts/${contactId}/relationships`, jsonInit("POST", body)),
    update: (id: number, body: RelationshipBody) =>
      req<RelationshipView>(`/api/relationships/${id}`, jsonInit("PUT", body)),
    remove: (id: number) => req<{ ok: true }>(`/api/relationships/${id}`, { method: "DELETE" }),
  },
  dashboard: () => req<Dashboard>("/api/dashboard"),
  graph: () => req<Graph>("/api/graph"),
};
