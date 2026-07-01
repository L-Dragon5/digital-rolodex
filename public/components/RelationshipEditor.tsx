import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Stack,
  Group,
  Text,
  Avatar,
  Anchor,
  Button,
  Select,
  Autocomplete,
  TextInput,
  SegmentedControl,
  ActionIcon,
  Paper,
  Badge,
} from "@mantine/core";
import { IconTrash, IconPlus } from "@tabler/icons-react";
import { Link } from "react-router-dom";
import { notifications } from "@mantine/notifications";
import { api, displayName, type Contact, type RelationshipView } from "../api.ts";

const REL_TYPES = [
  "partner",
  "parent",
  "child",
  "sibling",
  "grandparent",
  "grandchild",
  "friend",
  "colleague",
];

const STATUSES = [
  { value: "dating", label: "Dating" },
  { value: "engaged", label: "Engaged" },
  { value: "married", label: "Married" },
];

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function relLabel(r: RelationshipView): string {
  if (r.type === "partner" && r.status) {
    return `${cap(r.type)} · ${cap(r.status)}${r.since ? ` (${r.since})` : ""}`;
  }
  return cap(r.type);
}

export function RelationshipEditor({
  contactId,
  relationships,
  allContacts,
}: {
  contactId: number;
  relationships: RelationshipView[];
  allContacts: Contact[];
}) {
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [mode, setMode] = useState<"existing" | "new">("existing");
  const [type, setType] = useState("friend");
  const [toId, setToId] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [newBirthday, setNewBirthday] = useState("");
  const [status, setStatus] = useState<string | null>("dating");
  const [since, setSince] = useState("");

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["contact", contactId] });
    qc.invalidateQueries({ queryKey: ["contacts"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const reset = () => {
    setAdding(false);
    setToId(null);
    setNewName("");
    setNewBirthday("");
    setType("friend");
    setStatus("dating");
    setSince("");
  };

  const relBody = () => ({
    type,
    status: type === "partner" ? status : null,
    since: type === "partner" ? since || null : null,
  });

  const add = useMutation({
    mutationFn: async () => {
      let targetId: number;
      if (mode === "new") {
        const created = await api.contacts.create({
          name: newName,
          birthday: newBirthday || null,
        });
        targetId = created.id;
      } else {
        if (!toId) throw new Error("Pick a contact to link");
        targetId = Number(toId);
      }
      return api.relationships.create(contactId, { to_id: targetId, ...relBody() });
    },
    onSuccess: () => {
      invalidate();
      reset();
    },
    onError: (e) => notifications.show({ color: "red", message: String(e) }),
  });

  const editPartner = useMutation({
    mutationFn: (r: RelationshipView) =>
      api.relationships.update(r.id, {
        to_id: r.contact.id,
        type: r.type,
        status: r.status,
        since: r.since,
      }),
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: (id: number) => api.relationships.remove(id),
    onSuccess: invalidate,
  });

  const pickerData = allContacts
    .filter((c) => c.id !== contactId)
    .map((c) => ({ value: String(c.id), label: displayName(c) }));

  const canSubmit = mode === "new" ? newName.trim().length > 0 : !!toId;

  return (
    <Stack gap="sm">
      {relationships.length === 0 && !adding && (
        <Text size="sm" c="dimmed">
          No relationships yet.
        </Text>
      )}

      {relationships.map((r) => (
        <Paper key={r.id} withBorder p="xs">
          <Group justify="space-between" wrap="nowrap">
            <Group gap="sm" wrap="nowrap">
              <Avatar size={32} radius="xl" src={r.contact.photo ? `/uploads/${r.contact.photo}` : undefined}>
                {displayName(r.contact)[0]?.toUpperCase()}
              </Avatar>
              <div>
                <Anchor component={Link} to={`/contacts/${r.contact.id}`} fw={500} size="sm">
                  {displayName(r.contact)}
                </Anchor>
                <Text size="xs" c="dimmed">
                  {relLabel(r)}
                </Text>
              </div>
            </Group>
            <ActionIcon color="red" variant="subtle" onClick={() => remove.mutate(r.id)} aria-label="Remove">
              <IconTrash size={16} />
            </ActionIcon>
          </Group>

          {r.type === "partner" && (
            <Group gap="xs" mt="xs" wrap="nowrap">
              <Select
                size="xs"
                w={130}
                data={STATUSES}
                value={r.status ?? "dating"}
                onChange={(v) => editPartner.mutate({ ...r, status: v })}
              />
              <TextInput
                size="xs"
                type="date"
                w={150}
                value={r.since ?? ""}
                onChange={(e) => editPartner.mutate({ ...r, since: e.currentTarget.value })}
              />
            </Group>
          )}
        </Paper>
      ))}

      {adding ? (
        <Paper withBorder p="sm">
          <Stack gap="xs">
            <SegmentedControl
              size="xs"
              value={mode}
              onChange={(v) => setMode(v as "existing" | "new")}
              data={[
                { value: "existing", label: "Link existing" },
                { value: "new", label: "New person" },
              ]}
            />
            {mode === "existing" ? (
              <Select
                searchable
                placeholder="Search contacts…"
                data={pickerData}
                value={toId}
                onChange={setToId}
                nothingFoundMessage="No match"
              />
            ) : (
              <Group grow>
                <TextInput placeholder="name" value={newName} onChange={(e) => setNewName(e.currentTarget.value)} />
                <TextInput type="date" value={newBirthday} onChange={(e) => setNewBirthday(e.currentTarget.value)} />
              </Group>
            )}

            <Group grow>
              <Autocomplete
                label="Relationship"
                description="how they relate to this person"
                data={REL_TYPES}
                value={type}
                onChange={setType}
              />
              {type === "partner" && (
                <Select label="Status" data={STATUSES} value={status} onChange={setStatus} />
              )}
            </Group>
            {type === "partner" && (
              <TextInput label="Since" type="date" value={since} onChange={(e) => setSince(e.currentTarget.value)} />
            )}

            <Group>
              <Button size="xs" loading={add.isPending} disabled={!canSubmit} onClick={() => add.mutate()}>
                Add
              </Button>
              <Button size="xs" variant="subtle" onClick={reset}>
                Cancel
              </Button>
            </Group>
          </Stack>
        </Paper>
      ) : (
        <Button variant="light" size="xs" leftSection={<IconPlus size={14} />} onClick={() => setAdding(true)}>
          Add relationship
        </Button>
      )}
    </Stack>
  );
}

// Small helper used by the detail page to show shared-group contacts.
export function GroupMates({ mates }: { mates: { id: number; name: string; public_name: string | null; photo: string | null; shared: string[] }[] }) {
  if (mates.length === 0) return <Text size="sm" c="dimmed">No one else in these groups yet.</Text>;
  return (
    <Stack gap="xs">
      {mates.map((m) => (
        <Group key={m.id} justify="space-between" wrap="nowrap">
          <Group gap="sm" wrap="nowrap">
            <Avatar size={28} radius="xl" src={m.photo ? `/uploads/${m.photo}` : undefined}>
              {displayName(m)[0]?.toUpperCase()}
            </Avatar>
            <Anchor component={Link} to={`/contacts/${m.id}`} size="sm">
              {displayName(m)}
            </Anchor>
          </Group>
          <Group gap={4}>
            {m.shared.map((g) => (
              <Badge key={g} size="xs" variant="light" radius="sm">
                {g}
              </Badge>
            ))}
          </Group>
        </Group>
      ))}
    </Stack>
  );
}
