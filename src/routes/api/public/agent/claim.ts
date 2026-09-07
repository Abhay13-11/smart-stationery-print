import { createFileRoute } from "@tanstack/react-router";

import { agentGuard, jsonError } from "@/lib/agent.server";

/** FIFO claim: the database picks and locks the oldest queued job atomically. */
export const Route = createFileRoute("/api/public/agent/claim")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!agentGuard(request).ok) return jsonError("Unauthorized", 401);

        const body = (await request.json().catch(() => ({}))) as { printerId?: string };
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        let printerId = body.printerId;
        if (!printerId) {
          const { data: printer } = await supabaseAdmin
            .from("printers")
            .select("id")
            .eq("is_active", true)
            .limit(1)
            .maybeSingle();
          printerId = printer?.id;
        }
        if (!printerId) return jsonError("No active printer configured", 404);

        const { data, error } = await supabaseAdmin.rpc("claim_next_job", { _printer_id: printerId });
        if (error) return jsonError(error.message, 500);

        const job = Array.isArray(data) ? data[0] : null;
        if (!job) return Response.json({ job: null });

        const { data: signed, error: signError } = await supabaseAdmin.storage
          .from("print-documents")
          .createSignedUrl(job.storage_path, 300);
        if (signError || !signed) {
          await supabaseAdmin.rpc("report_job_status", {
            _queue_id: job.queue_id,
            _status: "FAILED",
            _error: "Document could not be retrieved",
          });
          return jsonError("Document unavailable", 500);
        }

        return Response.json({
          job: {
            queueId: job.queue_id,
            orderId: job.order_id,
            orderNumber: job.order_number,
            downloadUrl: signed.signedUrl,
            settings: {
              orientation: job.orientation,
              colorMode: job.color_mode,
              duplex: job.duplex,
              copies: job.copies,
              pageRange: job.page_range,
            },
          },
        });
      },
    },
  },
});
