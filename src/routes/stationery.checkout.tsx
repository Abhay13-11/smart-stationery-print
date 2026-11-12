import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, CheckCircle2, CreditCard, Loader2, ShoppingBag, ShieldCheck } from "lucide-react";

import { StudentShell } from "@/components/smartprint/Shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useCart } from "@/lib/cart";
import { formatMoney } from "@/lib/printing";
import { getPrintConfig } from "@/lib/print.functions";
import {
  placeStationeryOrder,
  payStationeryWithDev,
  initiateStationeryRazorpay,
  verifyStationeryRazorpay,
} from "@/lib/stationery.functions";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/stationery/checkout")({
  head: () => ({
    meta: [
      { title: "Checkout Stationery Order — SmartPrint" },
      { name: "description", content: "Review and complete your stationery order for counter pickup." },
    ],
  }),
  component: StationeryCheckoutPage,
});

function StationeryCheckoutPage() {
  const navigate = useNavigate();
  const { items, totalPrice, clear } = useCart();
  const { data: config } = useQuery({ queryKey: ["print-config"], queryFn: () => getPrintConfig() });

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [createdOrder, setCreatedOrder] = useState<{
    orderId: string;
    orderNumber: string;
    accessToken: string;
    totalAmount: number;
  } | null>(null);

  const placeOrder = useMutation({
    mutationFn: async () => {
      if (items.length === 0) throw new Error("Your cart is empty.");
      if (!name.trim()) throw new Error("Please enter your name.");
      if (!phone.trim()) throw new Error("Please enter your phone number.");

      const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));

      const payload: {
        customerName: string;
        customerPhone: string;
        customerEmail?: string;
        pickupNotes?: string;
        userId?: string | null;
        items: { productId: string; variantId?: string | null; quantity: number }[];
      } = {
        customerName: name.trim(),
        customerPhone: phone.trim(),
        userId: authData.user?.id || null,
        items: items.map((it) => ({
          productId: it.productId,
          variantId: it.variantId || null,
          quantity: it.quantity,
        })),
      };
      if (email.trim()) payload.customerEmail = email.trim();
      if (notes.trim()) payload.pickupNotes = notes.trim();

      return placeStationeryOrder({ data: payload });
    },
    onSuccess: (data) => {
      setCreatedOrder(data);
      clear();
      toast.success(`Order ${data.orderNumber} created! Please complete payment.`);
    },
    onError: (err: any) => {
      toast.error(err.message || "Could not place order.");
    },
  });

  const payDev = useMutation({
    mutationFn: async () => {
      if (!createdOrder) throw new Error("No active order to pay.");
      return payStationeryWithDev({ data: { orderId: createdOrder.orderId } });
    },
    onSuccess: (res) => {
      toast.success("Payment confirmed!");
      navigate({ to: "/so/$token", params: { token: res.accessToken } });
    },
    onError: (err: any) => toast.error(err.message || "Payment failed."),
  });

  const payRazorpay = useMutation({
    mutationFn: async () => {
      if (!createdOrder) throw new Error("No active order.");
      const rzpData = await initiateStationeryRazorpay({ data: { orderId: createdOrder.orderId } });

      return new Promise((resolve, reject) => {
        const options = {
          key: rzpData.keyId,
          amount: rzpData.amount,
          currency: rzpData.currency,
          name: config?.storeName || "SmartStationery",
          description: `Order ${rzpData.orderNumber}`,
          order_id: rzpData.razorpayOrderId,
          handler: async (response: any) => {
            try {
              const verified = await verifyStationeryRazorpay({
                data: {
                  orderId: createdOrder.orderId,
                  razorpayOrderId: response.razorpay_order_id,
                  razorpayPaymentId: response.razorpay_payment_id,
                  razorpaySignature: response.razorpay_signature,
                },
              });
              resolve(verified);
            } catch (vErr) {
              reject(vErr);
            }
          },
          prefill: {
            name,
            contact: phone,
            email,
          },
          theme: { color: "#2563eb" },
        };

        if (typeof (window as any).Razorpay === "undefined") {
          reject(new Error("Razorpay SDK not loaded. Please check your internet connection or use test payment."));
          return;
        }

        const rzp = new (window as any).Razorpay(options);
        rzp.on("payment.failed", (resp: any) => {
          reject(new Error(resp.error?.description || "Payment failed"));
        });
        rzp.open();
      });
    },
    onSuccess: (res: any) => {
      toast.success("Payment successful!");
      navigate({ to: "/so/$token", params: { token: res.accessToken } });
    },
    onError: (err: any) => toast.error(err.message || "Razorpay payment failed."),
  });

  if (items.length === 0 && !createdOrder) {
    return (
      <StudentShell storeName={config?.storeName}>
        <div className="surface p-8 text-center rounded-2xl max-w-md mx-auto">
          <ShoppingBag className="mx-auto size-12 text-muted-foreground/50" />
          <h2 className="mt-3 font-display text-lg font-bold">Your cart is empty</h2>
          <p className="mt-1 text-sm text-muted-foreground">Add stationery items before proceeding to checkout.</p>
          <Button asChild className="mt-6 rounded-xl">
            <Link to="/stationery">Browse Catalogue</Link>
          </Button>
        </div>
      </StudentShell>
    );
  }

  return (
    <StudentShell storeName={config?.storeName}>
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" asChild className="rounded-lg">
            <Link to="/stationery">
              <ArrowLeft className="size-4 mr-1" /> Back to Store
            </Link>
          </Button>
        </div>

        {!createdOrder ? (
          <div className="grid gap-6">
            <div className="surface p-6 rounded-2xl">
              <h2 className="font-display text-lg font-bold">Order Summary</h2>
              <div className="divide-y divide-border mt-3">
                {items.map((it) => (
                  <div key={`${it.productId}-${it.variantId}`} className="py-2.5 flex justify-between text-sm">
                    <div>
                      <p className="font-semibold">{it.name}</p>
                      {it.variantTitle && <p className="text-xs text-muted-foreground">{it.variantTitle}</p>}
                      <p className="text-xs text-muted-foreground">Qty: {it.quantity}</p>
                    </div>
                    <span className="font-semibold">{formatMoney(it.price * it.quantity)}</span>
                  </div>
                ))}
              </div>
              <div className="border-t border-border mt-3 pt-3 flex justify-between font-bold text-base">
                <span>Total</span>
                <span className="text-primary">{formatMoney(totalPrice)}</span>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                placeOrder.mutate();
              }}
              className="surface p-6 rounded-2xl space-y-4"
            >
              <h2 className="font-display text-lg font-bold">Customer Details for Pickup</h2>

              <div>
                <Label htmlFor="custName">Student / Customer Full Name *</Label>
                <Input
                  id="custName"
                  required
                  placeholder="e.g. Aryan Singh"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1.5 h-11 rounded-xl"
                />
              </div>

              <div>
                <Label htmlFor="custPhone">Mobile Number (for pickup SMS / WhatsApp) *</Label>
                <Input
                  id="custPhone"
                  required
                  type="tel"
                  placeholder="e.g. 9876543210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1.5 h-11 rounded-xl"
                />
              </div>

              <div>
                <Label htmlFor="custEmail">Email (Optional, for receipt)</Label>
                <Input
                  id="custEmail"
                  type="email"
                  placeholder="student@college.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1.5 h-11 rounded-xl"
                />
              </div>

              <div>
                <Label htmlFor="custNotes">Special Instructions / Pickup Note (Optional)</Label>
                <Textarea
                  id="custNotes"
                  placeholder="e.g. Please pack in blue folder if possible..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="mt-1.5 rounded-xl"
                  rows={2}
                />
              </div>

              <Button
                type="submit"
                disabled={placeOrder.isPending}
                className="w-full h-12 rounded-xl text-base font-semibold"
              >
                {placeOrder.isPending ? <Loader2 className="size-5 animate-spin" /> : "Proceed to Payment"}
              </Button>
            </form>
          </div>
        ) : (
          <div className="surface p-6 rounded-2xl text-center space-y-5">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-success/15 text-success mx-auto">
              <CheckCircle2 className="size-8" />
            </div>

            <div>
              <h2 className="font-display text-xl font-bold">Order Placed: {createdOrder.orderNumber}</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Total payable amount:{" "}
                <span className="font-bold text-foreground">{formatMoney(createdOrder.totalAmount)}</span>
              </p>
            </div>

            <div className="space-y-3 pt-2 max-w-sm mx-auto">
              {config?.paymentMode === "DEV" && (
                <Button
                  onClick={() => payDev.mutate()}
                  disabled={payDev.isPending}
                  className="w-full h-12 rounded-xl text-sm font-semibold"
                >
                  {payDev.isPending ? <Loader2 className="size-4 animate-spin" /> : "Pay with Test Payment (DEV mode)"}
                </Button>
              )}

              <Button
                onClick={() => payRazorpay.mutate()}
                disabled={payRazorpay.isPending}
                variant="outline"
                className="w-full h-12 rounded-xl text-sm font-semibold gap-2"
              >
                <CreditCard className="size-4" />
                {payRazorpay.isPending ? <Loader2 className="size-4 animate-spin" /> : "Pay via Razorpay / UPI"}
              </Button>

              <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground pt-2">
                <ShieldCheck className="size-4 text-success" />
                <span>256-bit encrypted secure payment</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </StudentShell>
  );
}
