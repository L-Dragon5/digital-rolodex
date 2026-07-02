import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { notifications } from "@mantine/notifications";
import {
  Group,
  Stack,
  Title,
  TextInput,
  Button,
  Table,
  Avatar,
  Anchor,
  Badge,
  Chip,
  Text,
  Center,
  Loader,
} from "@mantine/core";
import { Link } from "react-router-dom";
import { useDebouncedValue } from "@mantine/hooks";
import { api, distinctGroups, displayName } from "../api.ts";
import { lastInteractionDate } from "../../src/dates.ts";

export function ContactList() {
  const [search, setSearch] = useState("");
  const [q] = useDebouncedValue(search, 200);
  const [groups, setGroups] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["contacts", q],
    queryFn: () => api.contacts.list(q),
  });

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-importing the same file
    if (!file) return;
    setImporting(true);
    try {
      const { imported, skipped } = await api.contacts.importCsv(file);
      await queryClient.invalidateQueries({ queryKey: ["contacts"] });
      notifications.show({
        message:
          `Imported ${imported} contact${imported === 1 ? "" : "s"}` +
          (skipped ? `, skipped ${skipped} duplicate${skipped === 1 ? "" : "s"}.` : "."),
      });
    } catch (err) {
      notifications.show({ color: "red", message: `Import failed: ${(err as Error).message}` });
    } finally {
      setImporting(false);
    }
  }

  const allGroups = distinctGroups(data ?? []);
  const rows = (data ?? []).filter(
    (c) => groups.length === 0 || c.groups?.some((g) => groups.includes(g)),
  );

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>Contacts</Title>
        <Group gap="xs">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleImport}
            style={{ display: "none" }}
          />
          <Button
            variant="default"
            loading={importing}
            onClick={() => fileRef.current?.click()}
          >
            Import CSV
          </Button>
          <Anchor href="/api/contacts/template.csv" size="sm" c="dimmed">
            Template
          </Anchor>
          <Button component={Link} to="/contacts/new">
            Add contact
          </Button>
        </Group>
      </Group>
      <TextInput
        placeholder="Search name, location, or notes…"
        value={search}
        onChange={(e) => setSearch(e.currentTarget.value)}
      />

      {allGroups.length > 0 && (
        <Chip.Group multiple value={groups} onChange={setGroups}>
          <Group gap="xs">
            {allGroups.map((g) => (
              <Chip key={g} value={g} size="xs">
                {g}
              </Chip>
            ))}
          </Group>
        </Chip.Group>
      )}

      {isLoading ? (
        <Center h={160}>
          <Loader />
        </Center>
      ) : rows.length === 0 ? (
        <Text c="dimmed">No contacts{data && data.length ? " in this group" : " yet"}.</Text>
      ) : (
        <Table highlightOnHover verticalSpacing="sm">
          <Table.Tbody>
            {rows.map((c) => {
              const last = lastInteractionDate(c.interactions ?? []);
              return (
                <Table.Tr key={c.id}>
                  <Table.Td w={48}>
                    <Avatar src={c.photo ? `/uploads/${c.photo}` : undefined} radius="xl">
                      {displayName(c)[0]?.toUpperCase()}
                    </Avatar>
                  </Table.Td>
                  <Table.Td>
                    <Anchor component={Link} to={`/contacts/${c.id}`} fw={500}>
                      {displayName(c)}
                    </Anchor>
                    {c.title ? (
                      <Text size="sm" c="dimmed">
                        {c.title}
                      </Text>
                    ) : null}
                    {c.groups && c.groups.length > 0 ? (
                      <Group gap={4} mt={4}>
                        {c.groups.map((g) => (
                          <Badge key={g} size="xs" variant="light" radius="sm">
                            {g}
                          </Badge>
                        ))}
                      </Group>
                    ) : null}
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm" c="dimmed">
                      {c.location}
                    </Text>
                  </Table.Td>
                  <Table.Td ta="right">
                    <Text size="xs" c="dimmed">
                      {last ? `last seen ${last}` : ""}
                    </Text>
                  </Table.Td>
                </Table.Tr>
              );
            })}
          </Table.Tbody>
        </Table>
      )}
    </Stack>
  );
}
