import { createFileRoute } from "@tanstack/react-router";
import { getRazorpayCredentials, verifyWebhookSignature } from "@/lib/payment.server";

export const Route = createFileRoute("/api/public/payments/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const signature = request.headers.get("x-razorpay-signature") || "";
        const rawBody = await request.text();

        const { webhookSecret } = getRazorpayCredentials();
        if (!webhookSecret) {
          console.warn("[Webhook Warning] Razorpay webhook received but RAZORPAY_WEBHOOK_SECRET is not configured.");
          return Response.json({ error: "Webhook secret not configured" }, { status: 500 });
        }

        const isValid = verifyWebhookSignature(rawBody, signature, webhookSecret);
        if (!isValid) {
          console.error("[Webhook Error] Invalid Razorpay webhook signature.");
          return Response.json({ error: "Invalid signature" }, { status: 400 });
        }

        let eventPayload: any;
        try {
          eventPayload = JSON.parse(rawBody);
        } catch {
          return Response.json({ error: "Invalid JSON" }, { status: 400 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const eventId = eventPayload.id || `evt_${Date.now()}_${Math.random().toString(36).substring(7)}`;
        const eventType = eventPayload.event || "unknown";

        // Idempotency check: record in payment_webhooks
        const { data: existing } = await supabaseAdmin
          .from("payment_webhooks")
          .select("id, processed")
          .eq("event_id", eventId)
          .maybeSingle();

        if (existing?.processed) {
          return Response.json({ status: "already_processed" });
        }

        if (!existing) {
          await supabaseAdmin.from("payment_webhooks").insert({
            event_id: eventId,
            event_type: eventType,
            payload: eventPayload,
            processed: false,
          });
        }

        try {
          if (eventType === "payment.captured" || eventType === "order.paid") {
            const payment = eventPayload.payload?.payment?.entity;
            const orderNotes = payment?.notes || {};
            const orderType = orderNotes.order_type; // 'PRINT' or 'STATIONERY'
            const orderId = orderNotes.order_id;
            const paymentId = payment?.id;

            if (orderType === "PRINT" && orderId && paymentId) {
              await supabaseAdmin.rpc("confirm_payment_and_enqueue", {
                _order_id: orderId,
                _provider: "RAZORPAY",
                _provider_payment_id: paymentId,
                _payload: eventPayload,
              });
            } else if (orderType === "STATIONERY" && orderId && paymentId) {
              await supabaseAdmin.rpc("confirm_stationery_payment", {
                _order_id: orderId,
                _provider: "RAZORPAY",
                _provider_payment_id: paymentId,
                _payload: eventPayload,
              });
            }
          }

          await supabaseAdmin
            .from("payment_webhooks")
            .update({ processed: true, processed_at: new Date().toISOString() })
            .eq("event_id", eventId);

          return Response.json({ status: "ok" });
        } catch (err: any) {
          console.error("[Webhook Processing Error]", err);
          await supabaseAdmin
            .from("payment_webhooks")
            .update({ error: err.message || "Processing failed" })
            .eq("event_id", eventId);

          return Response.json({ error: "Processing error" }, { status: 500 });
        }
      },
    },
  },
});
