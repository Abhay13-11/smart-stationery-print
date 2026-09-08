import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

/** Every admin function re-checks the caller's role server-side. */
async function requireStaff(context: { supabase: any; userId: string }) {
  const { data, error } = await context.supabase.rpc("is_staff", { _user_id: context.userId });
  if (error || !data) throw new Error("Forbidden");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** First-run bootstrap: the first signed-in user can claim the admin role. */
export const claimAdminRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count } = await supabaseAdmin.from("user_roles").select("id", { count: "exact", head: true });
    if ((count ?? 0) > 0) throw new Error("An administrator already exists for this store.");
    const { error } = await supabaseAdmin.from("user_roles").insert({ user_id: context.userId, role: "admin" });
    if (error) throw new Error("Could not assign the administrator role.");
    return { ok: true };
  });

export const getAdminSession = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { count } = await supabaseAdmin.from("user_roles").select("id", { count: "exact", head: true });
    const { data: isStaff } = await context.supabase.rpc("is_staff", { _user_id: context.userId });
    return { isStaff: Boolean(isStaff), anyAdminExists: (count ?? 0) > 0, email: context.claims?.email ?? null };
  });

export const getDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await requireStaff(context as any);
    const { loadSettings } = await import("./settings.server");
    const settings = await loadSettings(db);
    const since = new Date();
    since.setHours(0, 0, 0, 0);

    const { data: today } = await db
      .from("print_orders")
      .select("status, total_amount, paid_at")
      .gte("created_at", since.toISOString());
    const rows = today ?? [];
    const paid = rows.filter((r) => r.paid_at);

    const { data: pending } = await db
      .from("print_queue")
      .select("id", { count: "exact", head: false })
      .in("status", ["QUEUED", "PROCESSING", "PRINTING"]);
    const { data: printer } = await db
      .from("printers")
      .select("*")
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();

    const lastSeen = printer?.last_seen_at ? new Date(printer.last_seen_at).getTime() : 0;
    const online = Date.now() - lastSeen < 60_000;

    return {
      ordersToday: rows.length,
      revenueToday: paid.reduce((sum, r) => sum + Number(r.total_amount), 0),
      pending: (pending ?? []).length,
      completed: rows.filter((r) => r.status === "COMPLETED").length,
      failed: rows.filter((r) => r.status === "FAILED").length,
      printer: printer ? { ...printer, online } : null,
      queuePaused: Boolean(settings.queue_paused),
      currency: settings.currency,
      storeName: settings.store_name,
    };
  });

export const getQueue = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await requireStaff(context as any);
    const { data } = await db
      .from("print_queue")
      .select(
        "id, queue_number, status, attempts, last_error, created_at, order_id, print_orders(order_number, total_amount, created_at, status)",
      )
      .order("queue_number", { ascending: true })
      .limit(200);

    const orderIds = (data ?? []).map((r: any) => r.order_id);
    const { data: settingsRows } = await db.from("print_settings").select("*").in("order_id", orderIds);
    const byOrder = new Map((settingsRows ?? []).map((s: any) => [s.order_id, s]));
    return (data ?? []).map((row: any) => ({ ...row, settings: byOrder.get(row.order_id) ?? null }));
  });

export const getOrders = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { status?: string; search?: string }) =>
    z.object({ status: z.string().optional(), search: z.string().max(60).optional() }).parse(data ?? {}),
  )
  .handler(async ({ context, data }) => {
    const db = await requireStaff(context as any);
    let query = db
      .from("print_orders")
      .select("id, order_number, status, total_amount, created_at, paid_at, completed_at")
      .order("created_at", { ascending: false })
      .limit(200);
    if (data.status && data.status !== "ALL") query = query.eq("status", data.status);
    if (data.search) query = query.ilike("order_number", `%${data.search}%`);
    const { data: rows } = await query;
    return rows ?? [];
  });

export const getOrderDetail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { orderId: string }) => z.object({ orderId: z.string().uuid() }).parse(data))
  .handler(async ({ context, data }) => {
    const db = await requireStaff(context as any);
    const [{ data: order }, { data: settings }, { data: file }, { data: queue }, { data: payments }, { data: logs }] =
      await Promise.all([
        db.from("print_orders").select("*").eq("id", data.orderId).maybeSingle(),
        db.from("print_settings").select("*").eq("order_id", data.orderId).maybeSingle(),
        db.from("print_files").select("*").eq("order_id", data.orderId).maybeSingle(),
        db.from("print_queue").select("*").eq("order_id", data.orderId).maybeSingle(),
        db.from("payments").select("*").eq("order_id", data.orderId),
        db.from("activity_logs").select("*").eq("order_id", data.orderId).order("created_at", { ascending: true }),
      ]);
    if (!order) throw new Error("Order not found.");
    return { order, settings, file, queue, payments: payments ?? [], logs: logs ?? [] };
  });

export const retryJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { queueId: string }) => z.object({ queueId: z.string().uuid() }).parse(data))
  .handler(async ({ context, data }) => {
    const db = await requireStaff(context as any);
    const { logEvent } = await import("./settings.server");
    const { data: job } = await db.from("print_queue").select("*").eq("id", data.queueId).maybeSingle();
    if (!job) throw new Error("Job not found.");
    if (!["FAILED", "PROCESSING", "PRINTING"].includes(job.status)) {
      throw new Error("Only failed or stuck jobs can be retried.");
    }
    await db.from("print_queue").update({ status: "QUEUED", last_error: null }).eq("id", job.id);
    await db
      .from("print_orders")
      .update({ status: "QUEUED", failed_at: null, failure_reason: null, retry_count: (job.attempts ?? 0) + 1 })
      .eq("id", job.order_id);
    await logEvent(db, "PRINT_RETRIED", job.order_id, "ADMIN");
    return { ok: true };
  });

export const cancelJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { queueId: string; reason?: string }) =>
    z.object({ queueId: z.string().uuid(), reason: z.string().max(200).optional() }).parse(data),
  )
  .handler(async ({ context, data }) => {
    const db = await requireStaff(context as any);
    const { logEvent } = await import("./settings.server");
    const { data: job } = await db.from("print_queue").select("*").eq("id", data.queueId).maybeSingle();
    if (!job) throw new Error("Job not found.");
    if (job.status === "COMPLETED") throw new Error("Completed jobs cannot be cancelled.");
    await db.from("print_queue").update({ status: "CANCELLED", completed_at: new Date().toISOString() }).eq("id", job.id);
    await db.from("print_orders").update({ status: "CANCELLED" }).eq("id", job.order_id);
    await logEvent(db, "ORDER_CANCELLED", job.order_id, "ADMIN", { reason: data.reason ?? null });
    return { ok: true };
  });

export const setQueuePaused = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { paused: boolean }) => z.object({ paused: z.boolean() }).parse(data))
  .handler(async ({ context, data }) => {
    const db = await requireStaff(context as any);
    const { logEvent } = await import("./settings.server");
    await db
      .from("system_settings")
      .update({ value: data.paused, updated_at: new Date().toISOString() })
      .eq("key", "queue_paused");
    await logEvent(db, data.paused ? "QUEUE_PAUSED" : "QUEUE_RESUMED", null, "ADMIN");
    return { ok: true };
  });

export const getPricing = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await requireStaff(context as any);
    const { data } = await db.from("pricing_config").select("*").order("color_mode").order("duplex");
    return data ?? [];
  });

export const updatePricing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { rows: { id: string; price: number }[] }) =>
    z
      .object({ rows: z.array(z.object({ id: z.string().uuid(), price: z.number().min(0).max(10000) })).min(1) })
      .parse(data),
  )
  .handler(async ({ context, data }) => {
    const db = await requireStaff(context as any);
    const { logEvent } = await import("./settings.server");
    for (const row of data.rows) {
      await db
        .from("pricing_config")
        .update({ price_per_unit: row.price, updated_at: new Date().toISOString() })
        .eq("id", row.id);
    }
    await logEvent(db, "PRICING_UPDATED", null, "ADMIN", { rows: data.rows.length });
    return { ok: true };
  });

export const getSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await requireStaff(context as any);
    const { loadSettings } = await import("./settings.server");
    return loadSettings(db);
  });

export const updateSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: Record<string, unknown>) =>
    z
      .object({
        store_name: z.string().min(1).max(80).optional(),
        currency: z.string().min(1).max(8).optional(),
        max_file_mb: z.number().int().min(1).max(50).optional(),
        max_pages: z.number().int().min(1).max(2000).optional(),
        max_copies: z.number().int().min(1).max(200).optional(),
        avg_job_seconds: z.number().int().min(5).max(3600).optional(),
        file_retention_hours: z.number().int().min(0).max(720).optional(),
        payment_mode: z.enum(["DEV", "RAZORPAY"]).optional(),
        printer_mode: z.enum(["MOCK", "REAL"]).optional(),
      })
      .parse(data),
  )
  .handler(async ({ context, data }) => {
    const db = await requireStaff(context as any);
    const { logEvent } = await import("./settings.server");
    for (const [key, value] of Object.entries(data)) {
      if (value === undefined) continue;
      await db.from("system_settings").update({ value, updated_at: new Date().toISOString() }).eq("key", key);
      if (key === "printer_mode") {
        await db.from("printers").update({ mode: String(value) }).eq("is_active", true);
      }
    }
    await logEvent(db, "SETTINGS_UPDATED", null, "ADMIN", data);
    return { ok: true };
  });

export const getPrinters = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await requireStaff(context as any);
    const { data } = await db.from("printers").select("*").order("created_at");
    return (data ?? []).map((p: any) => ({
      ...p,
      online: p.last_seen_at ? Date.now() - new Date(p.last_seen_at).getTime() < 60_000 : false,
    }));
  });

export const getLogs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await requireStaff(context as any);
    const { data } = await db
      .from("activity_logs")
      .select("id, event, actor, details, created_at, order_id, print_orders(order_number)")
      .order("created_at", { ascending: false })
      .limit(150);
    return data ?? [];
  });
