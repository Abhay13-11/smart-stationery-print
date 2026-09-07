/** Shared helpers for the local Print Agent HTTP interface. */

export function agentGuard(request: Request): { ok: boolean } {
  const expected = process.env["PRINT_AGENT_TOKEN"];
  const header = request.headers.get("authorization") ?? "";
  const token = header.replace(/^Bearer\s+/i, "").trim();
  if (!expected || !token) return { ok: false };
  if (token.length !== expected.length) return { ok: false };
  let mismatch = 0;
  for (let i = 0; i < expected.length; i++) mismatch |= token.charCodeAt(i) ^ expected.charCodeAt(i);
  return { ok: mismatch === 0 };
}

export function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}
