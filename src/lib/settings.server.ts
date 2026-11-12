import type { SupabaseClient } from "@supabase/supabase-js";

export type AppSettings = {
  store_name: string;
  currency: string;
  max_file_mb: number;
  max_pages: number;
  max_copies: number;
  avg_job_seconds: number;
  file_retention_hours: number;
  printer_mode: "MOCK" | "REAL";
  queue_paused: boolean;
  payment_mode: "DEV" | "RAZORPAY";
  store_phone: string;
  store_email: string;
  store_address: string;
  business_hours: string;
};

const DEFAULTS: AppSettings = {
  store_name: "Campus Smart Stationery & Print",
  currency: "INR",
  max_file_mb: 25,
  max_pages: 300,
  max_copies: 25,
  avg_job_seconds: 45,
  file_retention_hours: 12,
  printer_mode: "MOCK",
  queue_paused: false,
  payment_mode: "DEV",
  store_phone: "+91 9876543210",
  store_email: "stationery@campusprint.internal",
  store_address: "Ground Floor, Near Central Library",
  business_hours: "Monday - Saturday: 8:30 AM - 7:30 PM",
};

export async function loadSettings(client: SupabaseClient): Promise<AppSettings> {
  const { data } = await client.from("system_settings").select("key, value");
  const settings = { ...DEFAULTS } as Record<string, unknown>;
  for (const row of data ?? []) settings[row.key as string] = row.value;
  return settings as AppSettings;
}

export async function logEvent(
  client: SupabaseClient,
  event: string,
  orderId: string | null,
  actor = "SYSTEM",
  details?: Record<string, unknown>,
) {
  await client.from("activity_logs").insert({
    event,
    order_id: orderId,
    actor,
    details: details ?? null,
  });
}
