import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MantineProvider, AppShell, Group, Title, Button } from "@mantine/core";
import { ModalsProvider } from "@mantine/modals";
import { Notifications } from "@mantine/notifications";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Link, useLocation } from "react-router-dom";

import "@mantine/core/styles.css";
import "@mantine/dates/styles.css";
import "@mantine/schedule/styles.css";
import "@mantine/notifications/styles.css";

import { Dashboard } from "./pages/Dashboard.tsx";
import { ContactList } from "./pages/ContactList.tsx";
import { ContactDetail } from "./pages/ContactDetail.tsx";
import { ContactGraph } from "./pages/ContactGraph.tsx";

const qc = new QueryClient();

function TopNav() {
  const { pathname } = useLocation();
  const link = (to: string, label: string, active: boolean) => (
    <Button component={Link} to={to} variant={active ? "light" : "subtle"} size="sm">
      {label}
    </Button>
  );
  return (
    <Group gap="xs">
      {link("/", "Dashboard", pathname === "/")}
      {link("/contacts", "Contacts", pathname.startsWith("/contacts"))}
      {link("/graph", "Graph", pathname === "/graph")}
    </Group>
  );
}

function Shell() {
  return (
    <AppShell header={{ height: 56 }} padding="md">
      <AppShell.Header>
        <Group h="100%" px="md" gap="xl">
          <Title order={3}>Digital Rolodex</Title>
          <TopNav />
        </Group>
      </AppShell.Header>
      <AppShell.Main>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/contacts" element={<ContactList />} />
          <Route path="/contacts/new" element={<ContactDetail />} />
          <Route path="/contacts/:id" element={<ContactDetail />} />
          <Route path="/graph" element={<ContactGraph />} />
        </Routes>
      </AppShell.Main>
    </AppShell>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MantineProvider defaultColorScheme="auto">
      <Notifications />
      <ModalsProvider>
        <QueryClientProvider client={qc}>
          <BrowserRouter>
            <Shell />
          </BrowserRouter>
        </QueryClientProvider>
      </ModalsProvider>
    </MantineProvider>
  </StrictMode>,
);
