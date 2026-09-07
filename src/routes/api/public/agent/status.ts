import { createFileRoute } from "@tanstack/react-router";

import { agentGuard, jsonError } from "@/lib/agent.server";

/** The agent reports PRINTING / COMPLETED / FAILED back to the backend. */
export const Route = createFileRoute("/api/public/agent/status")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!agentGuard(request).ok) return jsonError("Unauthorized", 401);

        const body = (await request.json().catch(() => ({}))) as {
          queueId?: string;
          status?: string;
          error?: string;
        };
        if (!body.queueId || !["PRINTING", "COMPLETED", "FAILED"].includes(body.status ?? "")) {
          return jsonError("Invalid payload", 400);
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { error } = await supabaseAdmin.rpc("report_job_status", {
          _queue_id: body.queueId,
          _status: body.status!,
          _error: body.error ?? null,
        });
        if (error) return jsonError(error.message, 500);

        if (body.status === "COMPLETED") await runRetention(supabaseAdmin);
        return Response.json({ ok: true });
      },
    },
  },
});

/** Privacy: delete stored PDFs once the retention window has elapsed. */
async function runRetention(db: any) {
  const { loadSettings } = await import("@/lib/settings.server");
  const settings = await loadSettings(db);
  const cutoff = new Date(Date.now() - Number(settings.file_retention_hours) * 3600_000).toISOString();

  const { data: files } = await db
    .from("print_files")
    .select("id, storage_path, order_id, print_orders(status, completed_at)")
    .is("deleted_at", null)
    .limit(50);

  const stale = (files ?? []).filter((f: any) => {
    const order = f.print_orders;
    if (!order) return false;
    if (!["COMPLETED", "CANCELLED"].includes(order.status)) return false;
    return !order.completed_at || order.completed_at <= cutoff;
  });

  for (const file of stale) {
    await db.storage.from("print-documents").remove([file.storage_path]);
    await db.from("print_files").update({ deleted_at: new Date().toISOString() }).eq("id", file.id);
    await db.from("activity_logs").insert({ order_id: file.order_id, event: "FILE_DELETED", actor: "SYSTEM" });
  }
}
