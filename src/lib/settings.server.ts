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
};

const DEFAULTS: AppSettings = {
  store_name: "SmartPrint",
  currency: "INR",
  max_file_mb: 20,
  max_pages: 200,
  max_copies: 20,
  avg_job_seconds: 60,
  file_retention_hours: 6,
  printer_mode: "MOCK",
  queue_paused: false,
  payment_mode: "DEV",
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
