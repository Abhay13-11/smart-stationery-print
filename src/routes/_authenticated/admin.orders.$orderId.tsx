import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Loader2, DollarSign } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { getOrderDetail, confirmCounterCashPayment } from "@/lib/admin.functions";
import { formatMoney, ORDER_STATUS_LABEL } from "@/lib/printing";

export const Route = createFileRoute("/_authenticated/admin/orders/$orderId")({
  head: () => ({
    meta: [
      { title: "Order details — SmartPrint" },
      { name: "description", content: "Review a SmartPrint order, document settings and payment history." },
      { property: "og:title", content: "Order details — SmartPrint" },
      { property: "og:description", content: "Review a SmartPrint order, document settings and payment history." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OrderDetail,
});

function OrderDetail() {
  const { orderId } = Route.useParams();
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-order", orderId],
    queryFn: () => getOrderDetail({ data: { orderId } }),
    refetchInterval: 8000,
  });

  const queryClient = useQueryClient();
  const acceptCash = useMutation({
    mutationFn: async () => {
      return confirmCounterCashPayment({
        data: {
          orderType: "PRINT",
          orderId,
          notes: "Cash accepted at counter",
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-order", orderId] });
      toast.success("Cash payment confirmed! Job enqueued.");
    },
    onError: (err: any) => toast.error(err.message || "Failed to confirm payment"),
  });

  if (isLoading) return <Loader2 className="size-6 animate-spin text-primary" />;
  if (error || !data) return <p className="text-sm text-destructive">Order not found.</p>;

  const { order, settings, file, queue, payments, logs } = data;

  return (
    <div className="space-y-5">
      <Link to="/admin/orders" className="inline-flex items-center gap-1 text-sm text-muted-foreground">
        <ArrowLeft className="size-4" /> Back to orders
      </Link>
      <div className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-bold">{order.order_number}</h1>
        {order.status === "PAYMENT_PENDING" && (
          <Button
            size="sm"
            onClick={() => acceptCash.mutate()}
            disabled={acceptCash.isPending}
            className="rounded-xl font-semibold gap-1.5"
          >
            <DollarSign className="size-4" /> Accept Cash Payment
          </Button>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="surface p-5">
          <h2 className="font-display text-base font-semibold">Document &amp; settings</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <Row label="Document" value={file?.original_name ?? "deleted"} />
            <Row label="Pages in file" value={String(settings?.page_count ?? "—")} />
            <Row label="Pages printed" value={String(settings?.printable_pages ?? "—")} />
            <Row label="Page range" value={settings?.page_range ?? "—"} />
            <Row label="Copies" value={String(settings?.copies ?? "—")} />
            <Row label="Orientation" value={settings?.orientation ?? "—"} />
            <Row label="Colour" value={settings?.color_mode ?? "—"} />
            <Row label="Sides" value={settings?.duplex ?? "—"} />
            <Row label="File status" value={file?.deleted_at ? "Deleted (retention)" : file ? "Stored" : "—"} />
          </dl>
        </div>

        <div className="surface p-5">
          <h2 className="font-display text-base font-semibold">Order &amp; payment</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <Row label="Amount" value={formatMoney(Number(order.total_amount), order.currency)} />
            <Row label="Status" value={ORDER_STATUS_LABEL[order.status] ?? order.status} />
            <Row label="Queue number" value={queue ? String(queue.queue_number) : "not queued"} />
            <Row label="Queue status" value={queue?.status ?? "—"} />
            <Row label="Attempts" value={String(queue?.attempts ?? 0)} />
            <Row label="Created" value={new Date(order.created_at).toLocaleString()} />
            <Row label="Paid" value={order.paid_at ? new Date(order.paid_at).toLocaleString() : "—"} />
            <Row
              label="Completed"
              value={order.completed_at ? new Date(order.completed_at).toLocaleString() : "—"}
            />
            <Row label="Failure" value={order.failure_reason ?? "—"} />
          </dl>
          <div className="mt-4 border-t border-border pt-3 text-sm">
            {payments.length === 0 ? (
              <p className="text-muted-foreground">No payment recorded.</p>
            ) : (
              payments.map((payment: any) => (
                <div key={payment.id} className="flex justify-between">
                  <span className="text-muted-foreground">
                    {payment.provider} · {payment.provider_payment_id}
                  </span>
                  <span className="font-medium">{payment.status}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="surface p-5">
        <h2 className="font-display text-base font-semibold">Activity</h2>
        <ol className="mt-3 space-y-2 text-sm">
          {logs.map((log: any) => (
            <li key={log.id} className="flex justify-between gap-4">
              <span className="font-medium">{log.event.replaceAll("_", " ").toLowerCase()}</span>
              <span className="text-muted-foreground">
                {log.actor} · {new Date(log.created_at).toLocaleTimeString()}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="max-w-[60%] truncate text-right font-medium">{value}</dd>
    </div>
  );
}
