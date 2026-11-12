import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getRazorpayCredentials, createRazorpayOrder, verifyRazorpaySignature, confirmStationeryPayment } from "./payment.server";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export type CartItemInput = {
  productId: string;
  variantId?: string | null;
  quantity: number;
};

const cartItemSchema = z.object({
  productId: z.string().uuid(),
  variantId: z.string().uuid().nullable().optional(),
  quantity: z.number().int().min(1).max(50),
});

/**
 * Public catalogue listing: active categories and active products
 */
export const getStationeryCatalogue = createServerFn({ method: "GET" }).handler(async () => {
  const db = await admin();
  const [{ data: categories }, { data: products }, { data: variants }] = await Promise.all([
    db.from("stationery_categories").select("*").eq("is_active", true).order("display_order", { ascending: true }),
    db.from("stationery_products").select("*").eq("is_active", true).order("name", { ascending: true }),
    db.from("product_variants").select("*").eq("is_active", true),
  ]);

  const variantsByProduct = new Map<string, any[]>();
  for (const v of variants ?? []) {
    const list = variantsByProduct.get(v.product_id) || [];
    list.push(v);
    variantsByProduct.set(v.product_id, list);
  }

  const enrichedProducts = (products ?? []).map((p) => ({
    ...p,
    variants: variantsByProduct.get(p.id) || [],
  }));

  return {
    categories: categories ?? [],
    products: enrichedProducts,
  };
});

/**
 * Single product detail with variants
 */
export const getStationeryProduct = createServerFn({ method: "POST" })
  .inputValidator((data: { slug: string }) => z.object({ slug: z.string().min(1) }).parse(data))
  .handler(async ({ data }) => {
    const db = await admin();
    const { data: product, error } = await db
      .from("stationery_products")
      .select("*, stationery_categories(id, name, slug)")
      .eq("slug", data.slug)
      .eq("is_active", true)
      .maybeSingle();

    if (error || !product) throw new Error("Product not found");

    const { data: variants } = await db
      .from("product_variants")
      .select("*")
      .eq("product_id", product.id)
      .eq("is_active", true);

    return {
      product,
      variants: variants ?? [],
    };
  });

/**
 * Place a new stationery order
 */
export const placeStationeryOrder = createServerFn({ method: "POST" })
  .inputValidator((data: {
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    pickupNotes?: string;
    userId?: string | null;
    items: CartItemInput[];
  }) =>
    z
      .object({
        customerName: z.string().min(2).max(100),
        customerPhone: z.string().min(8).max(20),
        customerEmail: z.string().email().optional().or(z.literal("")),
        pickupNotes: z.string().max(300).optional(),
        userId: z.string().uuid().nullable().optional(),
        items: z.array(cartItemSchema).min(1),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const db = await admin();

    const itemsPayload = data.items.map((it) => ({
      product_id: it.productId,
      variant_id: it.variantId || null,
      quantity: it.quantity,
    }));

    const { data: rpcResult, error } = await db.rpc("create_stationery_order", {
      _user_id: data.userId || null,
      _customer_name: data.customerName,
      _customer_phone: data.customerPhone,
      _customer_email: data.customerEmail || "",
      _items: itemsPayload as any,
      _pickup_notes: data.pickupNotes || "",
    });

    if (error || !rpcResult || rpcResult.length === 0) {
      console.error("[Create Stationery Order Error]", error);
      throw new Error(error?.message || "Could not create stationery order.");
    }

    const order = rpcResult[0]!;
    return {
      orderId: order.order_id,
      orderNumber: order.order_number,
      accessToken: order.access_token,
      totalAmount: Number(order.total_amount),
      currency: order.currency,
    };
  });

/**
 * Get stationery order by access token
 */
export const getStationeryOrderByToken = createServerFn({ method: "POST" })
  .inputValidator((data: { token: string }) => z.object({ token: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const db = await admin();
    const { data: order, error } = await db
      .from("stationery_orders")
      .select("*")
      .eq("access_token", data.token)
      .maybeSingle();

    if (error || !order) throw new Error("Order not found.");

    const [{ data: items }, { data: history }] = await Promise.all([
      db.from("stationery_order_items").select("*").eq("order_id", order.id),
      db.from("order_status_history").select("*").eq("order_id", order.id).order("created_at", { ascending: true }),
    ]);

    return {
      order,
      items: items ?? [],
      history: history ?? [],
    };
  });

/**
 * Dev payment for stationery order
 */
export const payStationeryWithDev = createServerFn({ method: "POST" })
  .inputValidator((data: { orderId: string }) => z.object({ orderId: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const db = await admin();
    const { loadSettings } = await import("./settings.server");
    const settings = await loadSettings(db);

    if (settings.payment_mode !== "DEV") {
      throw new Error("Test payments are disabled. Please use the live payment option.");
    }

    const { data: order } = await db
      .from("stationery_orders")
      .select("id, access_token, status, total_amount")
      .eq("id", data.orderId)
      .maybeSingle();

    if (!order) throw new Error("Order not found.");

    await confirmStationeryPayment(db, order.id, "DEV", `dev_st_${order.id}`, { simulated: true });

    return { accessToken: order.access_token as string };
  });

/**
 * Initialize Razorpay checkout for stationery order
 */
export const initiateStationeryRazorpay = createServerFn({ method: "POST" })
  .inputValidator((data: { orderId: string }) => z.object({ orderId: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const db = await admin();
    const { data: order } = await db
      .from("stationery_orders")
      .select("id, order_number, total_amount, currency")
      .eq("id", data.orderId)
      .maybeSingle();

    if (!order) throw new Error("Order not found.");

    const { keyId, isConfigured } = getRazorpayCredentials();
    if (!isConfigured || !keyId) {
      throw new Error("Razorpay is not configured on this server yet. Contact administrator.");
    }

    const rzpOrder = await createRazorpayOrder(Number(order.total_amount), order.order_number, {
      order_type: "STATIONERY",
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

/**
 * Verify Razorpay payment signature
 */
export const verifyStationeryRazorpay = createServerFn({ method: "POST" })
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
    const { keySecret } = getRazorpayCredentials();
    if (!keySecret) throw new Error("Razorpay secret is not configured.");

    const isValid = verifyRazorpaySignature(
      data.razorpayOrderId,
      data.razorpayPaymentId,
      data.razorpaySignature,
      keySecret,
    );

    if (!isValid) throw new Error("Invalid payment signature. Verification failed.");

    await confirmStationeryPayment(db, data.orderId, "RAZORPAY", data.razorpayPaymentId, {
      razorpay_order_id: data.razorpayOrderId,
      razorpay_payment_id: data.razorpayPaymentId,
    });

    const { data: order } = await db
      .from("stationery_orders")
      .select("access_token")
      .eq("id", data.orderId)
      .maybeSingle();

    return { accessToken: order?.access_token };
  });
