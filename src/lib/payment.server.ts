import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

export type PaymentProvider = "DEV" | "RAZORPAY" | "CASH_COUNTER";

export function getRazorpayCredentials() {
  const keyId = process.env["RAZORPAY_KEY_ID"];
  const keySecret = process.env["RAZORPAY_KEY_SECRET"];
  const webhookSecret = process.env["RAZORPAY_WEBHOOK_SECRET"];

  return {
    keyId: keyId || null,
    keySecret: keySecret || null,
    webhookSecret: webhookSecret || null,
    isConfigured: Boolean(keyId && keySecret),
  };
}

/**
 * Verifies Razorpay payment signature from client checkout:
 * crypto.createHmac("sha256", secret).update(order_id + "|" + payment_id).digest("hex")
 */
export function verifyRazorpaySignature(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  signature: string,
  secret: string,
): boolean {
  if (!razorpayOrderId || !razorpayPaymentId || !signature || !secret) return false;
  const body = `${razorpayOrderId}|${razorpayPaymentId}`;
  const expectedSignature = crypto.createHmac("sha256", secret).update(body).digest("hex");
  return crypto.timingSafeEqual(Buffer.from(signature, "utf-8"), Buffer.from(expectedSignature, "utf-8"));
}

/**
 * Verifies incoming Razorpay webhook signature header `x-razorpay-signature`
 */
export function verifyWebhookSignature(rawBody: string, signature: string, webhookSecret: string): boolean {
  if (!rawBody || !signature || !webhookSecret) return false;
  const expectedSignature = crypto.createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  if (signature.length !== expectedSignature.length) return false;
  return crypto.timingSafeEqual(Buffer.from(signature, "utf-8"), Buffer.from(expectedSignature, "utf-8"));
}

/**
 * Creates a server-side order with Razorpay API (via direct HTTPS request, no heavy SDK required)
 */
export async function createRazorpayOrder(
  amountInRupees: number,
  receipt: string,
  notes: Record<string, string> = {},
): Promise<{ id: string; amount: number; currency: string } | null> {
  const { keyId, keySecret, isConfigured } = getRazorpayCredentials();
  if (!isConfigured || !keyId || !keySecret) {
    throw new Error("Razorpay credentials are not configured on this server. Contact administrator.");
  }

  const amountInPaise = Math.round(amountInRupees * 100);
  const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");

  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Basic ${authHeader}`,
    },
    body: JSON.stringify({
      amount: amountInPaise,
      currency: "INR",
      receipt: receipt.slice(0, 40),
      notes,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("[Razorpay API Error]", response.status, errorText);
    throw new Error(`Failed to create payment order with Razorpay: ${response.statusText}`);
  }

  const data = (await response.json()) as { id: string; amount: number; currency: string };
  return data;
}

/**
 * Confirm print order payment safely and idempotently
 */
export async function confirmPrintPayment(
  db: SupabaseClient,
  orderId: string,
  provider: PaymentProvider,
  providerPaymentId: string,
  payload: Record<string, unknown> = {},
) {
  const { data, error } = await db.rpc("confirm_payment_and_enqueue", {
    _order_id: orderId,
    _provider: provider,
    _provider_payment_id: providerPaymentId,
    _payload: payload as any,
  });

  if (error) {
    console.error("[Confirm Print Payment Error]", error);
    throw new Error(error.message || "Failed to confirm payment and enqueue print job.");
  }

  return data;
}

/**
 * Confirm stationery order payment safely and idempotently
 */
export async function confirmStationeryPayment(
  db: SupabaseClient,
  orderId: string,
  provider: PaymentProvider,
  providerPaymentId: string,
  payload: Record<string, unknown> = {},
) {
  const { data, error } = await db.rpc("confirm_stationery_payment", {
    _order_id: orderId,
    _provider: provider,
    _provider_payment_id: providerPaymentId,
    _payload: payload as any,
  });

  if (error) {
    console.error("[Confirm Stationery Payment Error]", error);
    throw new Error(error.message || "Failed to confirm stationery payment.");
  }

  return data;
}
