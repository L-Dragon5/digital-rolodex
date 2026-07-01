import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Card,
  Group,
  Stack,
  Text,
  Title,
  Badge,
  Anchor,
  Loader,
  Center,
  Box,
} from "@mantine/core";
import { Schedule } from "@mantine/schedule";
import dayjs from "dayjs";
import { Link } from "react-router-dom";
import { api, type CalEvent, type UpcomingEvent } from "../api.ts";

const KINDS: { key: CalEvent["kind"]; color: string; label: string }[] = [
  { key: "birthday", color: "pink", label: "Birthday" },
  { key: "anniversary", color: "red", label: "Anniversary" },
  { key: "custom", color: "blue", label: "Custom" },
];

// Turn a stored recurring date (year may be 0000) into a Mantine Schedule
// all-day event that repeats every year on its month/day.
function toScheduleEvent(e: CalEvent) {
  const [y, m, d] = e.date.split("-");
  const year = y === "0000" ? "2000" : y; // anchor unknown-year dates on a fixed leap-capable year
  const start = `${year}-${m}-${d}`;
  const end = dayjs(start).add(1, "day").format("YYYY-MM-DD");
  return {
    id: e.id,
    title: e.title,
    start: `${start} 00:00:00`,
    end: `${end} 00:00:00`,
    color: e.color,
    // ponytail: FREQ=YEARLY; a Feb-29 date only lands on leap years in the grid,
    // which the upcoming list (rolls to Mar 1) covers. Fine for a personal tool.
    recurrence: { rrule: "FREQ=YEARLY" },
  };
}

function dueLabel(days: number) {
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  return `in ${days} days`;
}

function yearsLabel(e: UpcomingEvent): string | null {
  if (e.years == null) return null;
  if (e.kind === "birthday") return `turns ${e.years}`;
  return `${e.years} yr`;
}

function UpcomingRow({ e }: { e: UpcomingEvent }) {
  const years = yearsLabel(e);
  return (
    <Group justify="space-between" wrap="nowrap">
      <Anchor component={Link} to={`/contacts/${e.contact_id}`} size="sm" lineClamp={1}>
        {e.title}
        {years ? (
          <Text span c="dimmed">
            {" "}
            ({years})
          </Text>
        ) : null}
      </Anchor>
      <Text size="sm" c="dimmed" style={{ whiteSpace: "nowrap" }}>
        {dueLabel(e.daysUntil)}
      </Text>
    </Group>
  );
}

export function Dashboard() {
  const { data, isLoading } = useQuery({ queryKey: ["dashboard"], queryFn: api.dashboard });

  const events = useMemo(() => (data?.events ?? []).map(toScheduleEvent), [data]);

  if (isLoading || !data)
    return (
      <Center h={200}>
        <Loader />
      </Center>
    );

  return (
    <Stack>
      <Title order={2}>Dashboard</Title>

      <Group align="flex-start" wrap="wrap" gap="lg">
        <Card withBorder style={{ flex: "2 1 520px", minWidth: 320 }}>
          <Group gap="md" mb="sm" justify="flex-end">
            {KINDS.map((k) => (
              <Group key={k.key} gap={4} wrap="nowrap">
                <Box w={10} h={10} style={{ borderRadius: "50%", background: `var(--mantine-color-${k.color}-6)` }} />
                <Text size="xs" c="dimmed">
                  {k.label}
                </Text>
              </Group>
            ))}
          </Group>
          <Schedule events={events} defaultView="month" />
        </Card>

        <Card withBorder style={{ flex: "1 1 280px", minWidth: 260 }}>
          <Group justify="space-between" mb="sm">
            <Title order={4}>Next 30 days</Title>
            <Badge>{data.upcoming.length}</Badge>
          </Group>
          <Stack gap="xs">
            {data.upcoming.length === 0 && (
              <Text c="dimmed" size="sm">
                Nothing coming up.
              </Text>
            )}
            {data.upcoming.map((e) => (
              <UpcomingRow key={e.id} e={e} />
            ))}
          </Stack>
        </Card>
      </Group>
    </Stack>
  );
}
