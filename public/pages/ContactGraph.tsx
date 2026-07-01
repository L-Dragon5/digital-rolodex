import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Stack, Title, Text, Center, Loader, Box, Avatar, Group } from "@mantine/core";
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  Handle,
  Position,
  useNodesState,
  useEdgesState,
  useReactFlow,
  type Node,
  type Edge,
  type NodeProps,
} from "@xyflow/react";
import {
  forceSimulation,
  forceManyBody,
  forceLink,
  forceCenter,
  forceCollide,
  forceX,
  forceY,
  type SimulationNodeDatum,
} from "d3-force";
import "@xyflow/react/dist/style.css";
import { api, type Graph } from "../api.ts";

type ContactNodeData = { label: string; photo: string | null };

// A contact rendered as an avatar + name chip. Edges attach at its center.
function ContactNode({ data }: NodeProps) {
  const d = data as ContactNodeData;
  const centered = { left: "50%", top: "50%", opacity: 0, border: 0 } as const;
  return (
    <Group
      gap="xs"
      wrap="nowrap"
      style={{
        background: "var(--mantine-color-body)",
        border: "1px solid var(--mantine-color-default-border)",
        borderRadius: 999,
        padding: "4px 10px 4px 4px",
        boxShadow: "var(--mantine-shadow-xs)",
        cursor: "pointer",
      }}
    >
      <Handle type="target" position={Position.Top} style={centered} />
      <Handle type="source" position={Position.Bottom} style={centered} />
      <Avatar size={26} radius="xl" src={d.photo ? `/uploads/${d.photo}` : undefined}>
        {d.label[0]?.toUpperCase()}
      </Avatar>
      <Text size="sm" fw={500} style={{ whiteSpace: "nowrap" }}>
        {d.label}
      </Text>
    </Group>
  );
}

const nodeTypes = { contact: ContactNode };

type SimNode = SimulationNodeDatum & { id: number };

// Force-directed layout: relaxes a deterministic circle into a web so the graph
// looks the same on every load (no random seeding).
function layout(graph: Graph): { nodes: Node[]; edges: Edge[] } {
  const sim: SimNode[] = graph.nodes.map((n, i) => {
    const a = (i / Math.max(graph.nodes.length, 1)) * 2 * Math.PI;
    return { id: n.id, x: Math.cos(a) * 250, y: Math.sin(a) * 250 };
  });
  const links = graph.edges.map((e) => ({ source: e.source, target: e.target }));

  forceSimulation(sim)
    .force("charge", forceManyBody().strength(-350))
    .force(
      "link",
      forceLink(links)
        .id((d: SimulationNodeDatum) => (d as SimNode).id)
        .distance(150)
        .strength(0.7),
    )
    .force("center", forceCenter(0, 0))
    .force("collide", forceCollide(70))
    // Gentle pull toward center so isolated nodes don't fly off.
    .force("x", forceX(0).strength(0.08))
    .force("y", forceY(0).strength(0.08))
    .stop()
    .tick(400);

  const pos = new Map(sim.map((s) => [s.id, { x: s.x ?? 0, y: s.y ?? 0 }]));

  const nodes: Node[] = graph.nodes.map((n) => ({
    id: String(n.id),
    type: "contact",
    position: pos.get(n.id)!,
    data: { label: n.name, photo: n.photo } satisfies ContactNodeData,
  }));

  const edges: Edge[] = graph.edges.map((e) => ({
    id: String(e.id),
    source: String(e.source),
    target: String(e.target),
    type: "straight",
    label: e.type === "partner" && e.status ? `${e.type} · ${e.status}` : e.type,
    labelStyle: { fontSize: 11 },
    labelBgPadding: [4, 2] as [number, number],
  }));

  return { nodes, edges };
}

function Flow() {
  const nav = useNavigate();
  const { fitView } = useReactFlow();
  const { data, isLoading } = useQuery({ queryKey: ["graph"], queryFn: api.graph });

  const graph = useMemo(() => (data ? layout(data) : { nodes: [], edges: [] }), [data]);
  const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  useEffect(() => {
    setNodes(graph.nodes);
    setEdges(graph.edges);
    // Fit after the new layout paints.
    const t = setTimeout(() => fitView({ padding: 0.2, duration: 300 }), 0);
    return () => clearTimeout(t);
  }, [graph, setNodes, setEdges, fitView]);

  if (isLoading)
    return (
      <Center h={200}>
        <Loader />
      </Center>
    );

  if (data && data.nodes.length === 0)
    return <Text c="dimmed">No contacts yet. Add some and link relationships to see the web.</Text>;

  return (
    <Box
      style={{
        height: "calc(100vh - 150px)",
        border: "1px solid var(--mantine-color-default-border)",
        borderRadius: 8,
      }}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={(_, node) => nav(`/contacts/${node.id}`)}
        fitView
        minZoom={0.2}
        proOptions={{ hideAttribution: true }}
      >
        <Background />
        <Controls />
        <MiniMap pannable zoomable />
      </ReactFlow>
    </Box>
  );
}

export function ContactGraph() {
  return (
    <Stack>
      <Title order={2}>Relationship web</Title>
      <Text size="sm" c="dimmed">
        Drag nodes to rearrange, scroll to zoom, click a contact to open it.
      </Text>
      <ReactFlowProvider>
        <Flow />
      </ReactFlowProvider>
    </Stack>
  );
}
