// Pure helper (no elysia import) so the frontend can use it at runtime without
// bundling the backend. The name to show: preferred/public name if set, else legal name.
export function displayName(c: { name: string; public_name?: string | null }): string {
  return c.public_name?.trim() || c.name;
}
