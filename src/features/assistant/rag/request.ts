export function validateAssistantRequest(body: unknown): { query: string } | { error: string } {
  const query = typeof body === "object" && body !== null && "query" in body ? (body as { query?: unknown }).query : undefined;
  if (typeof query !== "string" || !query.trim() || query.length > 500) return { error: "Query must be a non-empty string of at most 500 characters." };
  return { query: query.trim() };
}
