import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Avatar, Button, Group, FileButton } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { api, type Contact } from "../api.ts";

export function PhotoUpload({ contact }: { contact: Contact }) {
  const qc = useQueryClient();
  const upload = useMutation({
    mutationFn: (file: File) => api.contacts.uploadPhoto(contact.id, file),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["contact", contact.id] }),
    onError: (e) => notifications.show({ color: "red", message: String(e) }),
  });

  return (
    <Group>
      <Avatar
        size={96}
        radius="md"
        src={contact.photo ? `/uploads/${contact.photo}` : undefined}
      >
        {contact.name[0]?.toUpperCase()}
      </Avatar>
      <FileButton accept="image/*" onChange={(f) => f && upload.mutate(f)}>
        {(props) => (
          <Button {...props} variant="light" loading={upload.isPending}>
            {contact.photo ? "Change photo" : "Add photo"}
          </Button>
        )}
      </FileButton>
    </Group>
  );
}
