import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams, useNavigate } from "react-router-dom";
import {
  Stack,
  Group,
  Title,
  Button,
  Center,
  Loader,
  Text,
  Divider,
  SimpleGrid,
  Card,
  Badge,
  Anchor,
  Avatar,
} from "@mantine/core";
import { Link } from "react-router-dom";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import { api, distinctGroups, displayName, type ContactBody } from "../api.ts";
import { ContactForm } from "../components/ContactForm.tsx";
import { PhotoUpload } from "../components/PhotoUpload.tsx";
import { RelationshipEditor, GroupMates } from "../components/RelationshipEditor.tsx";

export function ContactDetail() {
  const { id } = useParams();
  const contactId = id ? Number(id) : undefined;
  const nav = useNavigate();
  const qc = useQueryClient();

  const { data: contact, isLoading } = useQuery({
    queryKey: ["contact", contactId],
    queryFn: () => api.contacts.get(contactId!),
    enabled: contactId != null,
  });

  // Suggest existing group names in the form's Groups field.
  const { data: allContacts } = useQuery({ queryKey: ["contacts", ""], queryFn: () => api.contacts.list() });
  const groupSuggestions = allContacts ? distinctGroups(allContacts) : [];

  const invalidateLists = () => qc.invalidateQueries({ queryKey: ["contacts"] });

  const create = useMutation({
    mutationFn: (body: ContactBody) => api.contacts.create(body),
    onSuccess: (c) => {
      invalidateLists();
      notifications.show({ message: "Contact created" });
      nav(`/contacts/${c.id}`);
    },
  });
  const update = useMutation({
    mutationFn: (body: ContactBody) => api.contacts.update(contactId!, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["contact", contactId] });
      invalidateLists();
      notifications.show({ message: "Saved" });
    },
  });
  const remove = useMutation({
    mutationFn: () => api.contacts.remove(contactId!),
    onSuccess: () => {
      invalidateLists();
      nav("/contacts");
    },
  });

  const confirmDelete = () =>
    modals.openConfirmModal({
      title: "Delete contact",
      children: (
        <Text size="sm">
          This permanently removes {contact ? displayName(contact) : "this contact"} and unlinks
          their relationships.
        </Text>
      ),
      labels: { confirm: "Delete", cancel: "Cancel" },
      confirmProps: { color: "red" },
      onConfirm: () => remove.mutate(),
    });

  if (contactId != null && isLoading)
    return (
      <Center h={200}>
        <Loader />
      </Center>
    );

  const isNew = contactId == null;

  return (
    <Stack maw={1100}>
      <Group justify="space-between">
        <Group gap="sm" align="baseline">
          <Title order={2}>{isNew ? "New contact" : contact ? displayName(contact) : ""}</Title>
          {!isNew && contact?.pronouns ? (
            <Text c="dimmed">{contact.pronouns}</Text>
          ) : null}
          {!isNew && contact?.is_trans ? (
            <Badge variant="light" color="grape">
              Trans
            </Badge>
          ) : null}
        </Group>
        {!isNew && (
          <Button color="red" variant="light" onClick={confirmDelete} loading={remove.isPending}>
            Delete
          </Button>
        )}
      </Group>

      {!isNew && contact && <PhotoUpload contact={contact} />}

      {!isNew && contact?.met_through_contact && (
        <Group gap="xs">
          <Text size="sm" c="dimmed">
            Met through
          </Text>
          <Anchor component={Link} to={`/contacts/${contact.met_through_contact.id}`} size="sm" fw={500}>
            {displayName(contact.met_through_contact)}
          </Anchor>
        </Group>
      )}

      <ContactForm
        contact={contact}
        groupSuggestions={groupSuggestions}
        contacts={allContacts ?? []}
        saving={create.isPending || update.isPending}
        onSubmit={(body) => (isNew ? create.mutate(body) : update.mutate(body))}
      />

      {!isNew && contact && (
        <>
          <Divider my="sm" />
          <SimpleGrid cols={{ base: 1, md: 2 }}>
            <Card withBorder>
              <Title order={4} mb="sm">
                Relationships
              </Title>
              <RelationshipEditor
                contactId={contact.id}
                relationships={contact.relationships}
                allContacts={allContacts ?? []}
              />
            </Card>
            <Card withBorder>
              <Title order={4} mb="sm">
                Also in your groups
              </Title>
              <GroupMates mates={contact.group_mates} />
            </Card>
            {contact.introduced.length > 0 && (
              <Card withBorder>
                <Title order={4} mb="sm">
                  Introduced you to
                </Title>
                <Stack gap="xs">
                  {contact.introduced.map((m) => (
                    <Group key={m.id} gap="sm" wrap="nowrap">
                      <Avatar size={28} radius="xl" src={m.photo ? `/uploads/${m.photo}` : undefined}>
                        {displayName(m)[0]?.toUpperCase()}
                      </Avatar>
                      <Anchor component={Link} to={`/contacts/${m.id}`} size="sm">
                        {displayName(m)}
                      </Anchor>
                    </Group>
                  ))}
                </Stack>
              </Card>
            )}
          </SimpleGrid>
        </>
      )}
    </Stack>
  );
}
