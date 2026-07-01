import type { Database } from "bun:sqlite";
import { displayName } from "../contacts/display.ts";

export type GraphNode = {
  id: number;
  name: string; // display name
  photo: string | null;
  groups: string[];
};

export type GraphEdge = {
  id: number;
  source: number;
  target: number;
  type: string;
  status: string | null;
};

export type Graph = { nodes: GraphNode[]; edges: GraphEdge[] };

export class GraphService {
  constructor(private db: Database) {}

  build(): Graph {
    const contactRows = this.db
      .query(`SELECT id, name, public_name, photo FROM contacts ORDER BY id`)
      .all() as { id: number; name: string; public_name: string | null; photo: string | null }[];

    const groupRows = this.db
      .query(
        `SELECT cg.contact_id, g.name FROM contact_groups cg JOIN groups g ON g.id = cg.group_id`,
      )
      .all() as { contact_id: number; name: string }[];
    const groupsBy = new Map<number, string[]>();
    for (const g of groupRows) {
      const list = groupsBy.get(g.contact_id) ?? [];
      list.push(g.name);
      groupsBy.set(g.contact_id, list);
    }

    const nodes: GraphNode[] = contactRows.map((c) => ({
      id: c.id,
      name: displayName(c),
      photo: c.photo,
      groups: (groupsBy.get(c.id) ?? []).sort((a, b) => a.localeCompare(b)),
    }));

    // One edge per relationship pair (the reciprocal edges share a pair_id;
    // from_id < to_id picks exactly one row per couple).
    const edges = this.db
      .query(
        `SELECT id, from_id AS source, to_id AS target, type, status
         FROM relationships WHERE from_id < to_id`,
      )
      .all() as GraphEdge[];

    return { nodes, edges };
  }
}
