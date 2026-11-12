import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { calculateQuote, type PriceRow, type PrintOptions } from "./printing";

const BUCKET = "print-documents";

const optionsSchema = z.object({
  orientation: z.enum(["PORTRAIT", "LANDSCAPE"]),
  colorMode: z.enum(["BW", "COLOR"]),
  duplex: z.enum(["SINGLE", "DOUBLE"]),
  copies: z.number().int().min(1).max(200),
  pageRange: z.string().max(200).default("ALL"),
});

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** Public config: store name, limits and the CURRENT pricing table. */
export const getPrintConfig = createServerFn({ method: "GET" }).handler(async () => {
  const db = await admin();
  const { loadSettings } = await import("./settings.server");
  const settings = await loadSettings(db);
  const { data: pricing } = await db
    .from("pricing_config")
    .select("color_mode, duplex, price_per_unit")
    .eq("is_active", true);
  const { data: printer } = await db
    .from("printers")
    .select("status, mode, last_seen_at, name")
    .eq("is_active", true)
    .limit(1)
    .maybeSingle();

  return {
    storeName: settings.store_name,
    currency: settings.currency,
    maxFileMb: Number(settings.max_file_mb),
    maxPages: Number(settings.max_pages),
    maxCopies: Number(settings.max_copies),
    paymentMode: settings.payment_mode,
    queuePaused: Boolean(settings.queue_paused),
    printer: printer ?? null,
    pricing: (pricing ?? []) as PriceRow[],
  };
});

/** Step 1 of upload: hand the browser a short-lived signed upload URL. */
export const createUploadTicket = createServerFn({ method: "POST" })
  .inputValidator((data: { fileName: string; sizeBytes: number }) =>
    z.object({ fileName: z.string().min(1).max(255), sizeBytes: z.number().int().positive() }).parse(data),
  )
  .handler(async ({ data }) => {
    const db = await admin();
    const { loadSettings } = await import("./settings.server");
    const settings = await loadSettings(db);

    if (!data.fileName.toLowerCase().endsWith(".pdf")) {
      throw new Error("Only PDF files are supported.");
    }
    const maxBytes = Number(settings.max_file_mb) * 1024 * 1024;
    if (data.sizeBytes > maxBytes) {
      throw new Error(`Your file is larger than the allowed limit of ${settings.max_file_mb} MB.`);
    }
    if (data.sizeBytes < 100) throw new Error("That file appears to be empty.");

    const path = `uploads/${crypto.randomUUID()}/document.pdf`;
    const { data: signed, error } = await db.storage.from(BUCKET).createSignedUploadUrl(path);
    if (error || !signed) throw new Error("Upload could not be started. Please try again.");
    return { path, token: signed.token };
  });

/** Step 2: validate the uploaded PDF server-side and count its pages. */
export const registerUpload = createServerFn({ method: "POST" })
  .inputValidator((data: { path: string; originalName: string }) =>
    z
      .object({ path: z.string().startsWith("uploads/").max(300), originalName: z.string().min(1).max(255) })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const db = await admin();
    const { loadSettings } = await import("./settings.server");
    const settings = await loadSettings(db);

    const { data: file, error } = await db.storage.from(BUCKET).download(data.path);
    if (error || !file) throw new Error("We could not read your upload. Please try again.");

    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.byteLength < 100) throw new Error("That file appears to be empty.");
    const header = new TextDecoder().decode(bytes.slice(0, 5));
    if (header !== "%PDF-") {
      await db.storage.from(BUCKET).remove([data.path]);
      throw new Error("Only PDF files are supported.");
    }

    let pageCount = 0;
    try {
      const { PDFDocument } = await import("pdf-lib");
      const pdf = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
      pageCount = pdf.getPageCount();
    } catch {
      await db.storage.from(BUCKET).remove([data.path]);
      throw new Error("This PDF looks damaged or password protected. Please try another file.");
    }
    if (pageCount < 1) throw new Error("This PDF has no pages.");
    if (pageCount > Number(settings.max_pages)) {
      await db.storage.from(BUCKET).remove([data.path]);
      throw new Error(`Documents are limited to ${settings.max_pages} pages.`);
    }

    const { data: row, error: insertError } = await db
      .from("print_files")
      .insert({
        storage_path: data.path,
        original_name: data.originalName.slice(0, 255),
        size_bytes: bytes.byteLength,
        page_count: pageCount,
      })
      .select("id, page_count, size_bytes, original_name")
      .single();
    if (insertError || !row) throw new Error("Upload could not be saved. Please try again.");

    return { fileId: row.id as string, pageCount, sizeBytes: bytes.byteLength, originalName: row.original_name };
  });

/** Discard an uploaded file the student removed before ordering. */
export const discardUpload = createServerFn({ method: "POST" })
  .inputValidator((data: { fileId: string }) => z.object({ fileId: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const db = await admin();
    const { data: file } = await db
      .from("print_files")
      .select("id, storage_path, order_id")
      .eq("id", data.fileId)
      .maybeSingle();
    if (!file || file.order_id) return { ok: true };
    await db.storage.from(BUCKET).remove([file.storage_path]);
    await db.from("print_files").delete().eq("id", file.id);
    return { ok: true };
  });

async function quoteForFile(fileId: string, options: PrintOptions) {
  const db = await admin();
  const { loadSettings } = await import("./settings.server");
  const settings = await loadSettings(db);
  const { data: file } = await db
    .from("print_files")
    .select("id, page_count, order_id, original_name, storage_path")
    .eq("id", fileId)
    .maybeSingle();
  if (!file) throw new Error("Your document is no longer available. Please upload it again.");
  if (file.order_id) throw new Error("This document has already been ordered.");
  if (options.copies > Number(settings.max_copies)) {
    throw new Error(`You can order at most ${settings.max_copies} copies.`);
  }
  const { data: pricing } = await db
    .from("pricing_config")
    .select("color_mode, duplex, price_per_unit")
    .eq("is_active", true);
  const quote = calculateQuote((pricing ?? []) as PriceRow[], options, file.page_count);
  return { db, settings, file, quote };
}

/** Authoritative price — the frontend preview is never trusted. */
export const quoteOrder = createServerFn({ method: "POST" })
  .inputValidator((data: { fileId: string; options: PrintOptions }) =>
    z.object({ fileId: z.string().uuid(), options: optionsSchema }).parse(data),
  )
  .handler(async ({ data }) => {
    const { quote, settings } = await quoteForFile(data.fileId, data.options as PrintOptions);
    return { ...quote, currency: settings.currency };
  });

export const createOrder = createServerFn({ method: "POST" })
  .inputValidator((data: { fileId: string; options: PrintOptions; userId?: string | null }) =>
    z.object({ fileId: z.string().uuid(), options: optionsSchema, userId: z.string().uuid().nullable().optional() }).parse(data),
  )
  .handler(async ({ data }) => {
    const options = data.options as PrintOptions;
    const { db, settings, file, quote } = await quoteForFile(data.fileId, options);
    const { logEvent } = await import("./settings.server");

    const { data: numberRow, error: numberError } = await db.rpc("next_order_number");
    if (numberError) throw new Error("Order could not be created. Please try again.");

    const { data: order, error: orderError } = await db
      .from("print_orders")
      .insert({
        order_number: numberRow as unknown as string,
        status: "PAYMENT_PENDING",
        total_amount: quote.total,
        currency: settings.currency,
        user_id: data.userId || null,
      })
      .select("id, order_number, access_token, total_amount, currency, status")
      .single();
    if (orderError || !order) throw new Error("Order could not be created. Please try again.");

    const { error: settingsError } = await db.from("print_settings").insert({
      order_id: order.id,
      orientation: options.orientation,
      color_mode: options.colorMode,
      duplex: options.duplex,
      copies: options.copies,
      page_range: options.pageRange || "ALL",
      page_count: file.page_count,
      printable_pages: quote.printablePages,
    });
    if (settingsError) {
      await db.from("print_orders").delete().eq("id", order.id);
      throw new Error("Order could not be created. Please try again.");
    }

    await db.from("print_files").update({ order_id: order.id }).eq("id", file.id);
    await logEvent(db, "ORDER_CREATED", order.id, "STUDENT", { amount: quote.total });
    await logEvent(db, "FILE_UPLOADED", order.id, "STUDENT", { name: file.original_name });

    return {
      orderId: order.id as string,
      orderNumber: order.order_number as string,
      accessToken: order.access_token as string,
      amount: Number(order.total_amount),
      currency: order.currency as string,
    };
  });

/** Development / test payment. Only allowed while the store runs in DEV mode. */
export const payWithTestPayment = createServerFn({ method: "POST" })
  .inputValidator((data: { orderId: string }) => z.object({ orderId: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const db = await admin();
    const { loadSettings, logEvent } = await import("./settings.server");
    const settings = await loadSettings(db);
    if (settings.payment_mode !== "DEV") {
      throw new Error("Test payments are disabled. Please pay using the live payment option.");
    }

    const { data: order } = await db
      .from("print_orders")
      .select("id, status, access_token")
      .eq("id", data.orderId)
      .maybeSingle();
    if (!order) throw new Error("We could not find this order.");

    await logEvent(db, "PAYMENT_INITIATED", order.id, "STUDENT", { provider: "DEV" });

    // Idempotent: a duplicate call (refresh, double webhook) never creates a
    // second print job — the deterministic payment id + DB function guarantee it.
    const { error } = await db.rpc("confirm_payment_and_enqueue", {
      _order_id: order.id,
      _provider: "DEV",
      _provider_payment_id: `dev_${order.id}`,
      _payload: { simulated: true },
    });
    if (error) throw new Error("Payment could not be verified. Please try again.");

    return { accessToken: order.access_token as string };
  });

/** Initialize Razorpay checkout for a print order. */
export const initiatePrintRazorpay = createServerFn({ method: "POST" })
  .inputValidator((data: { orderId: string }) => z.object({ orderId: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const db = await admin();
    const { data: order } = await db
      .from("print_orders")
      .select("id, order_number, total_amount, currency")
      .eq("id", data.orderId)
      .maybeSingle();

    if (!order) throw new Error("Order not found.");

    const { getRazorpayCredentials, createRazorpayOrder } = await import("./payment.server");
    const { keyId, isConfigured } = getRazorpayCredentials();
    if (!isConfigured || !keyId) {
      throw new Error("Razorpay is not configured on this server yet. Contact administrator.");
    }

    const rzpOrder = await createRazorpayOrder(Number(order.total_amount), order.order_number, {
      order_type: "PRINT",
      order_id: order.id,
    });

    if (!rzpOrder) throw new Error("Failed to initialize Razorpay payment.");

    return {
      keyId,
      razorpayOrderId: rzpOrder.id,
      amount: rzpOrder.amount,
      currency: rzpOrder.currency,
      orderNumber: order.order_number,
    };
  });

/** Verify client Razorpay signature and enqueue print job atomically. */
export const verifyPrintRazorpay = createServerFn({ method: "POST" })
  .inputValidator((data: {
    orderId: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) =>
    z
      .object({
        orderId: z.string().uuid(),
        razorpayOrderId: z.string().min(1),
        razorpayPaymentId: z.string().min(1),
        razorpaySignature: z.string().min(1),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const db = await admin();
    const { getRazorpayCredentials, verifyRazorpaySignature, confirmPrintPayment } = await import("./payment.server");
    const { keySecret } = getRazorpayCredentials();
    if (!keySecret) throw new Error("Razorpay secret is not configured.");

    const isValid = verifyRazorpaySignature(
      data.razorpayOrderId,
      data.razorpayPaymentId,
      data.razorpaySignature,
      keySecret,
    );

    if (!isValid) throw new Error("Invalid payment signature. Verification failed.");

    await confirmPrintPayment(db, data.orderId, "RAZORPAY", data.razorpayPaymentId, {
      razorpay_order_id: data.razorpayOrderId,
      razorpay_payment_id: data.razorpayPaymentId,
    });

    const { data: order } = await db
      .from("print_orders")
      .select("access_token")
      .eq("id", data.orderId)
      .maybeSingle();

    return { accessToken: order?.access_token };
  });

export const getOrderByToken = createServerFn({ method: "POST" })
  .inputValidator((data: { token: string }) => z.object({ token: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const db = await admin();
    const { loadSettings } = await import("./settings.server");
    const settings = await loadSettings(db);

    const { data: order } = await db
      .from("print_orders")
      .select(
        "id, order_number, status, total_amount, currency, created_at, paid_at, completed_at, failed_at, failure_reason, retry_count",
      )
      .eq("access_token", data.token)
      .maybeSingle();
    if (!order) throw new Error("We could not find this order.");

    const [{ data: settingsRow }, { data: fileRow }, { data: queueRow }, { data: printer }] = await Promise.all([
      db.from("print_settings").select("*").eq("order_id", order.id).maybeSingle(),
      db.from("print_files").select("original_name, page_count").eq("order_id", order.id).maybeSingle(),
      db.from("print_queue").select("queue_number, status").eq("order_id", order.id).maybeSingle(),
      db.from("printers").select("status, name, last_seen_at").eq("is_active", true).limit(1).maybeSingle(),
    ]);

    let position = 0;
    if (queueRow && !["COMPLETED", "CANCELLED"].includes(queueRow.status)) {
      const { data: pos } = await db.rpc("queue_position", { _order_id: order.id });
      position = Number(pos ?? 0);
    }

    return {
      order,
      settings: settingsRow,
      file: fileRow,
      queue: queueRow,
      position,
      etaSeconds: position > 0 ? position * Number(settings.avg_job_seconds) : 0,
      printer: printer ?? null,
      queuePaused: Boolean(settings.queue_paused),
      currency: settings.currency,
    };
  });
