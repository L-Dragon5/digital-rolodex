import { useState } from "react";
import { useForm } from "@mantine/form";
import {
  TextInput,
  Textarea,
  Autocomplete,
  Checkbox,
  Button,
  Group,
  Stack,
  Grid,
  Fieldset,
  Select,
  TagsInput,
  ActionIcon,
  Text,
} from "@mantine/core";
import { IconExternalLink, IconPlus } from "@tabler/icons-react";
import { api, displayName, type Contact, type ContactBody } from "../api.ts";
import { lastInteractionDate } from "../../src/dates.ts";
import { SOCIAL_SELECT_DATA, PlatformIcon } from "../socials.tsx";

const PRONOUN_SUGGESTIONS = ["she/her", "he/him", "they/them", "she/they", "he/they", "ze/zir"];

// null-safe defaults so the controlled inputs never get null.
function toValues(c?: Contact): ContactBody {
  return {
    name: c?.name ?? "",
    public_name: c?.public_name ?? "",
    pronouns: c?.pronouns ?? "",
    is_trans: c?.is_trans ?? false,
    title: c?.title ?? "",
    met_through_id: c?.met_through_id ?? null,
    location: c?.location ?? "",
    email: c?.email ?? "",
    phone: c?.phone ?? "",
    birthday: c?.birthday ?? "",
    met_through: c?.met_through ?? "",
    notes: c?.notes ?? "",
    socials: c?.socials ?? [],
    important_dates: c?.important_dates ?? [],
    groups: c?.groups ?? [],
    interactions: c?.interactions ?? [],
  };
}

const today = () => new Date().toISOString().slice(0, 10);

export function ContactForm({
  contact,
  onSubmit,
  saving,
  groupSuggestions = [],
  contacts = [],
}: {
  contact?: Contact;
  onSubmit: (body: ContactBody) => void;
  saving: boolean;
  groupSuggestions?: string[];
  contacts?: Contact[];
}) {
  const form = useForm<ContactBody>({
    initialValues: toValues(contact),
    validate: { name: (v) => (v.trim() ? null : "Legal name is required") },
  });

  const lastSeen = lastInteractionDate(form.values.interactions ?? []);

  // "Met through" contact picker: existing contacts plus any created inline this session.
  const [extraContacts, setExtraContacts] = useState<Contact[]>([]);
  const [showNewIntroducer, setShowNewIntroducer] = useState(false);
  const [newIntroducer, setNewIntroducer] = useState("");
  const [creatingIntroducer, setCreatingIntroducer] = useState(false);

  const metThroughData = [...contacts, ...extraContacts]
    .filter((c) => c.id !== contact?.id) // can't be met through yourself
    .map((c) => ({ value: String(c.id), label: displayName(c) }));

  const createAndLinkIntroducer = async () => {
    const name = newIntroducer.trim();
    if (!name) return;
    setCreatingIntroducer(true);
    try {
      const created = await api.contacts.create({ name });
      setExtraContacts((e) => [...e, created]);
      form.setFieldValue("met_through_id", created.id);
      setNewIntroducer("");
      setShowNewIntroducer(false);
    } finally {
      setCreatingIntroducer(false);
    }
  };

  return (
    <form onSubmit={form.onSubmit(onSubmit)}>
      <Grid gutter="lg">
        {/* Left: the contact's details. */}
        <Grid.Col span={{ base: 12, md: 7 }}>
          <Stack>
            <Group grow>
              <TextInput label="Legal name" withAsterisk {...form.getInputProps("name")} />
              <TextInput label="Public name" placeholder="what you call them" {...form.getInputProps("public_name")} />
            </Group>
            <Group grow>
              <TextInput label="Title" {...form.getInputProps("title")} />
              <Autocomplete
                label="Pronouns"
                data={PRONOUN_SUGGESTIONS}
                placeholder="she/her"
                {...form.getInputProps("pronouns")}
              />
            </Group>
            <Group grow>
              <TextInput label="Location" {...form.getInputProps("location")} />
              <TextInput label="Birthday" type="date" {...form.getInputProps("birthday")} />
            </Group>
            <Group grow>
              <TextInput label="Email" type="email" {...form.getInputProps("email")} />
              <TextInput label="Phone" {...form.getInputProps("phone")} />
            </Group>
            <Checkbox label="Transgender" {...form.getInputProps("is_trans", { type: "checkbox" })} />

            <Fieldset legend="Met through">
              <Stack gap="xs">
                <TextInput
                  placeholder="a place or context, e.g. college, a party"
                  {...form.getInputProps("met_through")}
                />
                <Select
                  label="…or a contact who introduced them"
                  placeholder="Search contacts…"
                  searchable
                  clearable
                  data={metThroughData}
                  value={form.values.met_through_id ? String(form.values.met_through_id) : null}
                  onChange={(v) => form.setFieldValue("met_through_id", v ? Number(v) : null)}
                  nothingFoundMessage="No match"
                />
                {showNewIntroducer ? (
                  <Group align="flex-end" gap="xs">
                    <TextInput
                      label="New person's name"
                      style={{ flex: 1 }}
                      value={newIntroducer}
                      onChange={(e) => setNewIntroducer(e.currentTarget.value)}
                    />
                    <Button
                      loading={creatingIntroducer}
                      disabled={!newIntroducer.trim()}
                      onClick={createAndLinkIntroducer}
                    >
                      Create & link
                    </Button>
                    <Button variant="subtle" onClick={() => setShowNewIntroducer(false)}>
                      Cancel
                    </Button>
                  </Group>
                ) : (
                  <Button
                    variant="light"
                    size="xs"
                    leftSection={<IconPlus size={14} />}
                    onClick={() => setShowNewIntroducer(true)}
                    style={{ alignSelf: "flex-start" }}
                  >
                    New person
                  </Button>
                )}
              </Stack>
            </Fieldset>

            <TagsInput
              label="Groups"
              placeholder="Cars, Cosplay, Anime…"
              data={groupSuggestions}
              {...form.getInputProps("groups")}
            />

            <Fieldset legend="Social links">
              <Stack gap="xs">
                {form.values.socials!.map((s, i) => (
                  <Group key={i} wrap="nowrap" gap="xs">
                    <Select
                      w={150}
                      searchable
                      allowDeselect={false}
                      data={SOCIAL_SELECT_DATA}
                      leftSection={<PlatformIcon platform={s.platform} />}
                      renderOption={({ option }) => (
                        <Group gap="xs" wrap="nowrap">
                          <PlatformIcon platform={option.value} />
                          {option.label}
                        </Group>
                      )}
                      {...form.getInputProps(`socials.${i}.platform`)}
                    />
                    <TextInput placeholder="url" style={{ flex: 1 }} {...form.getInputProps(`socials.${i}.url`)} />
                    <ActionIcon
                      variant="subtle"
                      disabled={!s.url}
                      component="a"
                      href={s.url || undefined}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <IconExternalLink size={16} />
                    </ActionIcon>
                    <ActionIcon color="red" variant="subtle" onClick={() => form.removeListItem("socials", i)}>
                      ✕
                    </ActionIcon>
                  </Group>
                ))}
                <Button
                  variant="light"
                  size="xs"
                  onClick={() => form.insertListItem("socials", { platform: "instagram", url: "" })}
                >
                  Add social
                </Button>
              </Stack>
            </Fieldset>

            <Fieldset legend="Important dates">
              <Stack gap="xs">
                {form.values.important_dates!.map((_, i) => (
                  <Group key={i} wrap="nowrap">
                    <TextInput
                      placeholder="label (e.g. work anniversary)"
                      style={{ flex: 1 }}
                      {...form.getInputProps(`important_dates.${i}.label`)}
                    />
                    <TextInput type="date" w={160} {...form.getInputProps(`important_dates.${i}.date`)} />
                    <ActionIcon color="red" variant="subtle" onClick={() => form.removeListItem("important_dates", i)}>
                      ✕
                    </ActionIcon>
                  </Group>
                ))}
                <Button
                  variant="light"
                  size="xs"
                  onClick={() => form.insertListItem("important_dates", { label: "", date: "" })}
                >
                  Add date
                </Button>
              </Stack>
            </Fieldset>
          </Stack>
        </Grid.Col>

        {/* Right: notes up top, then the running interaction log. */}
        <Grid.Col span={{ base: 12, md: 5 }}>
          <Stack>
            <Textarea label="Notes" autosize minRows={6} {...form.getInputProps("notes")} />

            <Fieldset
              legend={
                <Group gap="xs">
                  <Text fw={500} size="sm">
                    Interaction log
                  </Text>
                  {lastSeen ? (
                    <Text size="xs" c="dimmed">
                      last: {lastSeen}
                    </Text>
                  ) : null}
                </Group>
              }
            >
              <Stack gap="sm">
                <Button
                  variant="light"
                  size="xs"
                  leftSection={<IconPlus size={14} />}
                  onClick={() =>
                    form.insertListItem("interactions", { date: today(), place: "", note: "" }, 0)
                  }
                >
                  Log interaction
                </Button>
                {form.values.interactions!.length === 0 && (
                  <Text size="sm" c="dimmed">
                    No interactions logged yet.
                  </Text>
                )}
                {form.values.interactions!.map((_, i) => (
                  <Stack
                    key={i}
                    gap={4}
                    p="xs"
                    style={{ border: "1px solid var(--mantine-color-default-border)", borderRadius: 6 }}
                  >
                    <Group wrap="nowrap" gap="xs">
                      <TextInput type="date" w={150} {...form.getInputProps(`interactions.${i}.date`)} />
                      <TextInput placeholder="place" style={{ flex: 1 }} {...form.getInputProps(`interactions.${i}.place`)} />
                      <ActionIcon color="red" variant="subtle" onClick={() => form.removeListItem("interactions", i)}>
                        ✕
                      </ActionIcon>
                    </Group>
                    <Textarea
                      placeholder="what happened?"
                      autosize
                      minRows={1}
                      {...form.getInputProps(`interactions.${i}.note`)}
                    />
                  </Stack>
                ))}
              </Stack>
            </Fieldset>
          </Stack>
        </Grid.Col>
      </Grid>

      <Group mt="lg">
        <Button type="submit" loading={saving}>
          Save
        </Button>
        {!form.isValid() && form.isTouched() ? (
          <Text c="red" size="sm">
            Fix errors above
          </Text>
        ) : null}
      </Group>
    </form>
  );
}
