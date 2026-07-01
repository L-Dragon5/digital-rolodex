import { t } from "elysia";

export const Social = t.Object({
  platform: t.String(),
  url: t.String(),
});

// A custom yearly-recurring date, e.g. work anniversary, memorial day.
export const ImportantDate = t.Object({
  label: t.String(),
  date: t.String(), // YYYY-MM-DD, year optional (0000 = unknown)
});

// One logged interaction with a contact.
export const Interaction = t.Object({
  date: t.String(), // YYYY-MM-DD
  place: t.Optional(t.Nullable(t.String())),
  note: t.Optional(t.Nullable(t.String())),
});

// Fields the client sends. Everything but the legal name is optional.
export const ContactBody = t.Object({
  name: t.String({ minLength: 1 }), // legal name
  public_name: t.Optional(t.Nullable(t.String())),
  pronouns: t.Optional(t.Nullable(t.String())),
  is_trans: t.Optional(t.Nullable(t.Boolean())),
  location: t.Optional(t.Nullable(t.String())),
  email: t.Optional(t.Nullable(t.String())),
  phone: t.Optional(t.Nullable(t.String())),
  socials: t.Optional(t.Array(Social)),
  birthday: t.Optional(t.Nullable(t.String())),
  important_dates: t.Optional(t.Array(ImportantDate)),
  groups: t.Optional(t.Array(t.String())),
  interactions: t.Optional(t.Array(Interaction)),
  title: t.Optional(t.Nullable(t.String())),
  met_through: t.Optional(t.Nullable(t.String())),
  met_through_id: t.Optional(t.Nullable(t.Number())), // contact who introduced them
  notes: t.Optional(t.Nullable(t.String())),
});

// A full contact row as returned by the API.
export const Contact = t.Composite([
  ContactBody,
  t.Object({
    id: t.Number(),
    photo: t.Nullable(t.String()),
    socials: t.Array(Social),
    important_dates: t.Array(ImportantDate),
    groups: t.Array(t.String()),
    interactions: t.Array(Interaction),
    created_at: t.String(),
    updated_at: t.String(),
  }),
]);

// Body for creating/editing a relationship edge (from the viewed contact's side).
export const RelationshipBody = t.Object({
  to_id: t.Number(),
  type: t.String({ minLength: 1 }), // "to_id is this contact's <type>"
  status: t.Optional(t.Nullable(t.String())), // partners: dating|engaged|married
  since: t.Optional(t.Nullable(t.String())), // YYYY-MM-DD
});

export { displayName } from "./display.ts";

export type ContactBody = typeof ContactBody.static;
export type Contact = typeof Contact.static;
export type Social = typeof Social.static;
export type ImportantDate = typeof ImportantDate.static;
export type Interaction = typeof Interaction.static;
export type RelationshipBody = typeof RelationshipBody.static;

// A related contact, as shown on a profile.
export type ContactSummary = {
  id: number;
  name: string;
  public_name: string | null;
  photo: string | null;
  birthday: string | null;
};

export type RelationshipView = {
  id: number;
  type: string;
  status: string | null;
  since: string | null;
  contact: ContactSummary;
};

export type GroupMate = ContactSummary & { shared: string[] };

// Single-contact response: the contact plus its connections.
export type ContactDetail = Contact & {
  relationships: RelationshipView[];
  group_mates: GroupMate[];
  met_through_contact: ContactSummary | null; // resolved met_through_id, for display
  introduced: ContactSummary[]; // reverse: people this contact introduced you to
};
