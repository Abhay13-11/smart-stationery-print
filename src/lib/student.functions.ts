import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export const getStudentDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin();
    const userId = context.userId;

    const [
      { data: profile },
      { data: printOrders },
      { data: stationeryOrders },
      { data: notifications },
    ] = await Promise.all([
      db.from("user_profiles").select("*").eq("id", userId).maybeSingle(),
      db
        .from("print_orders")
        .select("id, order_number, status, total_amount, currency, access_token, created_at, paid_at, completed_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(20),
      db
        .from("stationery_orders")
        .select("id, order_number, status, total_amount, currency, access_token, created_at, paid_at, completed_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(20),
      db
        .from("notifications")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

    return {
      profile: profile ?? {
        id: userId,
        email: context.claims?.email ?? "",
        full_name: null,
        phone: null,
        student_id: null,
        department: null,
      },
      printOrders: printOrders ?? [],
      stationeryOrders: stationeryOrders ?? [],
      notifications: notifications ?? [],
    };
  });

export const updateStudentProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { fullName?: string; phone?: string; studentId?: string; department?: string }) =>
    z
      .object({
        fullName: z.string().max(100).optional(),
        phone: z.string().max(20).optional(),
        studentId: z.string().max(50).optional(),
        department: z.string().max(100).optional(),
      })
      .parse(data),
  )
  .handler(async ({ context, data }) => {
    const db = await admin();
    const { error } = await db
      .from("user_profiles")
      .upsert({
        id: context.userId,
        email: context.claims?.email ?? "",
        full_name: data.fullName ?? null,
        phone: data.phone ?? null,
        student_id: data.studentId ?? null,
        department: data.department ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", context.userId);

    if (error) throw new Error("Could not update profile.");
    return { ok: true };
  });

export const markNotificationRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { notificationId: string }) => z.object({ notificationId: z.string().uuid() }).parse(data))
  .handler(async ({ context, data }) => {
    const db = await admin();
    await db
      .from("notifications")
      .update({ is_read: true })
      .eq("id", data.notificationId)
      .eq("user_id", context.userId);
    return { ok: true };
  });
