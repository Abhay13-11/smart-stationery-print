import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Clock, PackageCheck, AlertTriangle, Loader2, ShoppingBag, ArrowLeft } from "lucide-react";

import { StudentShell } from "@/components/smartprint/Shell";
import { Button } from "@/components/ui/button";
import { getStationeryOrderByToken } from "@/lib/stationery.functions";
import { formatMoney } from "@/lib/printing";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/so/$token")({
  head: () => ({
    meta: [
      { title: "Track Stationery Order — SmartPrint" },
      { name: "description", content: "Track your stationery order status live." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: StationeryTrackingPage,
});

const STATUS_CONFIG: Record<string, { label: string; desc: string; color: string }> = {
  PENDING_PAYMENT: { label: "Payment Pending", desc: "Waiting for payment verification.", color: "text-warning" },
  PAID: { label: "Payment Received", desc: "Payment verified. Preparing your items.", color: "text-primary" },
  CONFIRMED: { label: "Order Confirmed", desc: "Counter staff confirmed your order.", color: "text-primary" },
  PROCESSING: { label: "Packing Order", desc: "Staff is packing your stationery items.", color: "text-primary" },
  READY_FOR_PICKUP: {
    label: "Ready for Pickup!",
    desc: "Your order is ready at the stationery counter. Show this screen to collect.",
    color: "text-success",
  },
  COMPLETED: { label: "Order Completed", desc: "Collected from the counter.", color: "text-success" },
  CANCELLED: { label: "Order Cancelled", desc: "This order was cancelled.", color: "text-destructive" },
};

function StationeryTrackingPage() {
  const { token } = Route.useParams();
  const { data, isLoading, error } = useQuery({
    queryKey: ["stationery-order", token],
    queryFn: () => getStationeryOrderByToken({ data: { token } }),
    refetchInterval: (query) => {
      const status = query.state.data?.order?.status;
      if (status === "COMPLETED" || status === "CANCELLED") return false;
      return 6000;
    },
  });

  if (isLoading) {
    return (
      <StudentShell>
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="size-6 animate-spin text-primary" />
        </div>
      </StudentShell>
    );
  }

  if (error || !data) {
    return (
      <StudentShell>
        <div className="surface p-8 text-center rounded-2xl max-w-md mx-auto">
          <AlertTriangle className="mx-auto size-10 text-destructive" />
          <h2 className="mt-3 font-display text-lg font-bold">Order Not Found</h2>
          <p className="mt-1 text-sm text-muted-foreground">Please check your tracking link.</p>
          <Button asChild className="mt-6 rounded-xl">
            <Link to="/stationery">Go to Stationery Store</Link>
          </Button>
        </div>
      </StudentShell>
    );
  }

  const { order, items, history } = data;
  const statusInfo = STATUS_CONFIG[order.status] || {
    label: order.status,
    desc: "Status updated.",
    color: "text-foreground",
  };

  return (
    <StudentShell>
      <div className="max-w-xl mx-auto space-y-6">
        <div className="surface p-6 rounded-2xl text-center">
          <div
            className={cn(
              "mx-auto flex size-14 items-center justify-center rounded-2xl mb-3",
              order.status === "READY_FOR_PICKUP" || order.status === "COMPLETED"
                ? "bg-success/15 text-success"
                : order.status === "CANCELLED"
                  ? "bg-destructive/15 text-destructive"
                  : "bg-primary/15 text-primary",
            )}
          >
            {order.status === "READY_FOR_PICKUP" || order.status === "COMPLETED" ? (
              <PackageCheck className="size-8" />
            ) : order.status === "CANCELLED" ? (
              <AlertTriangle className="size-8" />
            ) : (
              <Clock className="size-8 animate-pulse" />
            )}
          </div>

          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Order #{order.order_number}
          </span>
          <h1 className="mt-1 font-display text-2xl font-bold">{statusInfo.label}</h1>
          <p className="mt-1 text-sm text-muted-foreground max-w-sm mx-auto">{statusInfo.desc}</p>

          {order.status === "READY_FOR_PICKUP" && (
            <div className="mt-5 rounded-xl bg-success/10 border border-success/30 p-4 text-left">
              <p className="text-xs font-bold text-success uppercase">Counter Pickup Instructions</p>
              <p className="text-sm mt-1">
                Please proceed to the Stationery Counter and show Order Number <strong>{order.order_number}</strong> to collect your items.
              </p>
            </div>
          )}
        </div>

        {/* Items Summary */}
        <div className="surface p-6 rounded-2xl space-y-3">
          <h2 className="font-display text-base font-bold">Ordered Items</h2>
          <div className="divide-y divide-border">
            {items.map((it: any) => (
              <div key={it.id} className="py-2.5 flex justify-between text-sm">
                <div>
                  <p className="font-semibold">{it.product_name}</p>
                  {it.variant_title && <p className="text-xs text-muted-foreground">{it.variant_title}</p>}
                  <p className="text-xs text-muted-foreground">Qty: {it.quantity}</p>
                </div>
                <span className="font-semibold">{formatMoney(Number(it.total_price))}</span>
              </div>
            ))}
          </div>

          <div className="border-t border-border pt-3 flex justify-between font-bold text-base">
            <span>Total Paid</span>
            <span className="text-primary">{formatMoney(Number(order.total_amount))}</span>
          </div>
        </div>

        {/* Customer Info */}
        <div className="surface p-5 rounded-2xl text-xs space-y-2 text-muted-foreground">
          <div className="flex justify-between">
            <span>Customer Name:</span>
            <span className="font-medium text-foreground">{order.customer_name}</span>
          </div>
          {order.customer_phone && (
            <div className="flex justify-between">
              <span>Mobile:</span>
              <span className="font-medium text-foreground">{order.customer_phone}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span>Placed At:</span>
            <span className="font-medium text-foreground">{new Date(order.created_at).toLocaleString()}</span>
          </div>
        </div>

        <div className="flex justify-center gap-3">
          <Button variant="outline" asChild className="rounded-xl">
            <Link to="/stationery">Shop More</Link>
          </Button>
          <Button asChild className="rounded-xl">
            <Link to="/student">My Orders</Link>
          </Button>
        </div>
      </div>
    </StudentShell>
  );
}
