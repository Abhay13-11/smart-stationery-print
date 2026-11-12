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
        store_phone: z.string().max(30).optional(),
        store_email: z.string().max(80).optional(),
        store_address: z.string().max(200).optional(),
        business_hours: z.string().max(100).optional(),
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

/** Stationery orders listing for staff */
export const getAdminStationeryOrders = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { status?: string; search?: string }) =>
    z.object({ status: z.string().optional(), search: z.string().max(60).optional() }).parse(data ?? {}),
  )
  .handler(async ({ context, data }) => {
    const db = await requireStaff(context as any);
    let query = db
      .from("stationery_orders")
      .select("id, order_number, customer_name, customer_phone, status, total_amount, currency, created_at, paid_at, completed_at")
      .order("created_at", { ascending: false })
      .limit(200);

    if (data.status && data.status !== "ALL") query = query.eq("status", data.status);
    if (data.search) {
      query = query.or(`order_number.ilike.%${data.search}%,customer_name.ilike.%${data.search}%`);
    }

    const { data: rows } = await query;
    return rows ?? [];
  });

/** Update stationery order status */
export const updateStationeryOrderStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { orderId: string; status: string; notes?: string }) =>
    z
      .object({
        orderId: z.string().uuid(),
        status: z.enum(["CONFIRMED", "PROCESSING", "READY_FOR_PICKUP", "COMPLETED", "CANCELLED"]),
        notes: z.string().max(200).optional(),
      })
      .parse(data),
  )
  .handler(async ({ context, data }) => {
    const db = await requireStaff(context as any);
    const { data: order } = await db
      .from("stationery_orders")
      .select("*")
      .eq("id", data.orderId)
      .maybeSingle();

    if (!order) throw new Error("Order not found.");

    const updates: {
      status: string;
      updated_at: string;
      completed_at?: string;
      cancelled_at?: string;
      cancel_reason?: string | null;
    } = {
      status: data.status,
      updated_at: new Date().toISOString(),
    };
    if (data.status === "COMPLETED") updates["completed_at"] = new Date().toISOString();
    if (data.status === "CANCELLED") {
      updates["cancelled_at"] = new Date().toISOString();
      updates["cancel_reason"] = data.notes ?? null;
    }

    await db.from("stationery_orders").update(updates as any).eq("id", data.orderId);

    await db.from("order_status_history").insert({
      order_type: "STATIONERY",
      order_id: data.orderId,
      previous_status: order.status,
      new_status: data.status,
      actor: "STAFF",
      actor_id: context.userId,
      notes: data.notes ?? null,
    });

    return { ok: true };
  });

/** Admin products catalogue management */
export const getAdminProducts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await requireStaff(context as any);
    const [{ data: products }, { data: categories }, { data: variants }] = await Promise.all([
      db.from("stationery_products").select("*").order("created_at", { ascending: false }),
      db.from("stationery_categories").select("*").order("display_order", { ascending: true }),
      db.from("product_variants").select("*").order("created_at", { ascending: true }),
    ]);

    const variantsByProd = new Map<string, any[]>();
    for (const v of variants ?? []) {
      const list = variantsByProd.get(v.product_id) || [];
      list.push(v);
      variantsByProd.set(v.product_id, list);
    }

    return {
      products: (products ?? []).map((p) => ({ ...p, variants: variantsByProd.get(p.id) || [] })),
      categories: categories ?? [],
    };
  });

/** Save or update a product */
export const saveStationeryProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: {
    id?: string;
    categoryId: string | null;
    name: string;
    description?: string;
    sku?: string;
    basePrice: number;
    stockQuantity: number;
    lowStockThreshold?: number;
    isActive?: boolean;
  }) =>
    z
      .object({
        id: z.string().uuid().optional(),
        categoryId: z.string().uuid().nullable(),
        name: z.string().min(2).max(100),
        description: z.string().max(500).optional(),
        sku: z.string().max(50).optional(),
        basePrice: z.number().min(0),
        stockQuantity: z.number().int().min(0),
        lowStockThreshold: z.number().int().min(0).default(5),
        isActive: z.boolean().default(true),
      })
      .parse(data),
  )
  .handler(async ({ context, data }) => {
    const db = await requireStaff(context as any);
    const slug = data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

    if (data.id) {
      const { error } = await db
        .from("stationery_products")
        .update({
          category_id: data.categoryId,
          name: data.name,
          slug,
          description: data.description ?? null,
          sku: data.sku ?? null,
          base_price: data.basePrice,
          stock_quantity: data.stockQuantity,
          low_stock_threshold: data.lowStockThreshold ?? 5,
          is_active: data.isActive ?? true,
          updated_at: new Date().toISOString(),
        })
        .eq("id", data.id);

      if (error) throw new Error(error.message);
    } else {
      const { error } = await db.from("stationery_products").insert({
        category_id: data.categoryId,
        name: data.name,
        slug: `${slug}-${Math.random().toString(36).substring(2, 6)}`,
        description: data.description ?? null,
        sku: data.sku ?? null,
        base_price: data.basePrice,
        stock_quantity: data.stockQuantity,
        low_stock_threshold: data.lowStockThreshold ?? 5,
        is_active: data.isActive ?? true,
      });

      if (error) throw new Error(error.message);
    }

    return { ok: true };
  });

/** Adjust inventory with audit trail */
export const adjustStock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: {
    productId: string;
    variantId?: string | null;
    changeType: "ADJUSTMENT" | "RESTOCK" | "DAMAGE" | "RETURN";
    quantityDelta: number;
    reason: string;
  }) =>
    z
      .object({
        productId: z.string().uuid(),
        variantId: z.string().uuid().nullable().optional(),
        changeType: z.enum(["ADJUSTMENT", "RESTOCK", "DAMAGE", "RETURN"]),
        quantityDelta: z.number().int(),
        reason: z.string().min(2).max(200),
      })
      .parse(data),
  )
  .handler(async ({ context, data }) => {
    const db = await requireStaff(context as any);

    if (data.variantId) {
      const { data: v } = await db.from("product_variants").select("stock_quantity").eq("id", data.variantId).single();
      if (!v) throw new Error("Variant not found");
      const newStock = Math.max(0, v.stock_quantity + data.quantityDelta);

      await db.from("product_variants").update({ stock_quantity: newStock, updated_at: new Date().toISOString() }).eq("id", data.variantId);
      await db.from("inventory_transactions").insert({
        product_id: data.productId,
        variant_id: data.variantId,
        change_type: data.changeType,
        quantity_change: data.quantityDelta,
        previous_stock: v.stock_quantity,
        new_stock: newStock,
        reason: data.reason,
        actor_id: context.userId,
      });
    } else {
      const { data: p } = await db.from("stationery_products").select("stock_quantity").eq("id", data.productId).single();
      if (!p) throw new Error("Product not found");
      const newStock = Math.max(0, p.stock_quantity + data.quantityDelta);

      await db.from("stationery_products").update({ stock_quantity: newStock, updated_at: new Date().toISOString() }).eq("id", data.productId);
      await db.from("inventory_transactions").insert({
        product_id: data.productId,
        variant_id: null,
        change_type: data.changeType,
        quantity_change: data.quantityDelta,
        previous_stock: p.stock_quantity,
        new_stock: newStock,
        reason: data.reason,
        actor_id: context.userId,
      });
    }

    return { ok: true };
  });

/** Confirm cash payment at counter */
export const confirmCounterCashPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { orderType: "PRINT" | "STATIONERY"; orderId: string; notes?: string }) =>
    z
      .object({
        orderType: z.enum(["PRINT", "STATIONERY"]),
        orderId: z.string().uuid(),
        notes: z.string().max(200).optional(),
      })
      .parse(data),
  )
  .handler(async ({ context, data }) => {
    const db = await requireStaff(context as any);
    const { data: res, error } = await db.rpc("confirm_counter_payment", {
      _order_type: data.orderType,
      _order_id: data.orderId,
      _staff_id: context.userId,
      _notes: data.notes || "Paid at counter desk",
    });

    if (error) throw new Error(error.message);
    return res;
  });

/** Send a physical / mock test print job to the active printer */
export const triggerTestPrint = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await requireStaff(context as any);
    const { PDFDocument, rgb, StandardFonts } = await import("pdf-lib");

    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage([595.28, 841.89]); // A4
    const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const textFont = await pdfDoc.embedFont(StandardFonts.Helvetica);

    page.drawText("SmartPrint — Diagnostic Test Document", { x: 50, y: 780, size: 20, font, color: rgb(0.1, 0.2, 0.4) });
    page.drawText(`Printed: ${new Date().toLocaleString()}`, { x: 50, y: 750, size: 12, font: textFont });
    page.drawText(`Operator ID: ${context.userId}`, { x: 50, y: 730, size: 12, font: textFont });
    page.drawText("Print Spooler & Windows Print Agent Verification: OK", { x: 50, y: 700, size: 12, font });

    // Draw alignment boxes
    page.drawRectangle({ x: 50, y: 550, width: 200, height: 120, borderColor: rgb(0, 0, 0), borderWidth: 1.5 });
    page.drawText("Printer Alignment & Scale Check", { x: 60, y: 640, size: 10, font });
    page.drawText("Standard 200x120 pt Test Box", { x: 60, y: 620, size: 9, font: textFont });

    const pdfBytes = await pdfDoc.save();
    const storagePath = `uploads/diagnostics/test_${Date.now()}.pdf`;

    await db.storage.from("print-documents").upload(storagePath, pdfBytes, { contentType: "application/pdf" });

    const { data: numberRow } = await db.rpc("next_order_number");
    const orderNumber = (numberRow as unknown as string) || `TEST-${Date.now()}`;

    const { data: order, error: orderErr } = await db
      .from("print_orders")
      .insert({
        order_number: orderNumber,
        status: "QUEUED",
        total_amount: 0.00,
        currency: "INR",
      })
      .select("id")
      .single();

    if (orderErr || !order) throw new Error("Could not create test print order");

    await db.from("print_settings").insert({
      order_id: order.id,
      orientation: "PORTRAIT",
      color_mode: "BW",
      duplex: "SINGLE",
      copies: 1,
      page_range: "ALL",
      page_count: 1,
      printable_pages: 1,
    });

    await db.from("print_files").insert({
      order_id: order.id,
      storage_path: storagePath,
      original_name: "smartprint-test-page.pdf",
      size_bytes: pdfBytes.byteLength,
      page_count: 1,
    });

    const { data: q, error: qErr } = await db
      .from("print_queue")
      .insert({
        order_id: order.id,
        queue_number: Date.now(),
        status: "QUEUED",
      })
      .select("queue_number")
      .single();

    if (qErr) throw new Error("Could not enqueue test print");

    const { logEvent } = await import("./settings.server");
    await logEvent(db, "TEST_PRINT_ENQUEUED", order.id, "ADMIN", { queue_number: q?.queue_number });

    return { orderNumber, queueNumber: q?.queue_number };
  });

/** Printer diagnostics information */
export const getPrinterDiagnostics = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await requireStaff(context as any);
    const [{ data: printer }, { data: queueCount }, { data: recentHeartbeats }] = await Promise.all([
      db.from("printers").select("*").eq("is_active", true).limit(1).maybeSingle(),
      db.from("print_queue").select("id, status").in("status", ["QUEUED", "PROCESSING", "PRINTING"]),
      db.from("printer_heartbeats").select("*").order("created_at", { ascending: false }).limit(20),
    ]);

    const lastSeen = printer?.last_seen_at ? new Date(printer.last_seen_at).getTime() : 0;
    const isOnline = Date.now() - lastSeen < 60_000;

    return {
      printer: printer ? { ...printer, isOnline } : null,
      activeQueueCount: (queueCount ?? []).length,
      recentHeartbeats: recentHeartbeats ?? [],
    };
  });
