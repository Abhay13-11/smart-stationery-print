import { createFileRoute } from "@tanstack/react-router";

import { agentGuard, jsonError } from "@/lib/agent.server";

export const Route = createFileRoute("/api/public/agent/heartbeat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const guard = agentGuard(request);
        if (!guard.ok) return jsonError("Unauthorized", 401);

        const body = (await request.json().catch(() => ({}))) as {
          printerName?: string;
          status?: string;
          error?: string;
        };
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { loadSettings } = await import("@/lib/settings.server");

        const { data: printer } = await supabaseAdmin
          .from("printers")
          .select("*")
          .eq("is_active", true)
          .limit(1)
          .maybeSingle();
        if (!printer) return jsonError("No active printer configured", 404);

        const status = ["ONLINE", "OFFLINE", "ERROR", "PAUSED"].includes(body.status ?? "")
          ? body.status!
          : "ONLINE";

        await supabaseAdmin
          .from("printers")
          .update({
            status,
            last_seen_at: new Date().toISOString(),
            last_error: body.error ?? null,
            ...(body.printerName ? { name: body.printerName } : {}),
          })
          .eq("id", printer.id);

        // Record heartbeat history for printer diagnostics
        await supabaseAdmin.from("printer_heartbeats").insert({
          printer_id: printer.id,
          status,
          details: body.error ? { error: body.error } : null,
        });

        const settings = await loadSettings(supabaseAdmin);
        return Response.json({
          printerId: printer.id,
          mode: settings.printer_mode,
          queuePaused: Boolean(settings.queue_paused),
          retentionHours: Number(settings.file_retention_hours),
        });
      },
    },
  },
});
