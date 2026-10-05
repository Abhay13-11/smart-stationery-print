import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, RotateCcw, XCircle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { cancelJob, getQueue, retryJob } from "@/lib/admin.functions";
import { formatMoney } from "@/lib/printing";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin/queue")({
  head: () => ({
    meta: [
      { title: "Print queue — SmartPrint" },
      { name: "description", content: "Manage the live SmartPrint FIFO print queue." },
      { property: "og:title", content: "Print queue — SmartPrint" },
      { property: "og:description", content: "Manage the live SmartPrint FIFO print queue." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: QueuePage,
});

const STATUS_STYLE: Record<string, string> = {
  QUEUED: "bg-secondary text-secondary-foreground",
  PROCESSING: "bg-primary/15 text-primary",
  PRINTING: "bg-primary text-primary-foreground",
  COMPLETED: "bg-success/15 text-foreground",
  FAILED: "bg-destructive/15 text-destructive",
  CANCELLED: "bg-muted text-muted-foreground",
};

function QueuePage() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["admin-queue"],
    queryFn: () => getQueue(),
    refetchInterval: 5000,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["admin-queue"] });

  const retry = useMutation({
    mutationFn: (queueId: string) => retryJob({ data: { queueId } }),
    onSuccess: () => {
      invalidate();
      toast.success("Job re-queued at its original position.");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Retry failed."),
  });

  const cancel = useMutation({
    mutationFn: (queueId: string) => cancelJob({ data: { queueId } }),
    onSuccess: () => {
      invalidate();
      toast.success("Job cancelled and logged.");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Cancel failed."),
  });

  if (isLoading) return <Loader2 className="size-6 animate-spin text-primary" />;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-bold">Print queue</h1>
        <p className="text-sm text-muted-foreground">
          Jobs always print in the order they were paid. A failed job blocks the queue until it is retried or
          cancelled.
        </p>
      </div>

      <div className="surface overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="border-b border-border text-left text-xs uppercase text-muted-foreground">
            <tr>
              {["#", "Order", "Time", "Pages", "Copies", "Colour", "Sides", "Amount", "Status", ""].map((head) => (
                <th key={head} className="px-3 py-2.5 font-medium">
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(data ?? []).map((row: any) => (
              <tr key={row.id} className="border-b border-border last:border-0">
                <td className="px-3 py-2.5 font-semibold">{row.queue_number}</td>
                <td className="px-3 py-2.5">
                  <Link
                    to="/admin/orders/$orderId"
                    params={{ orderId: row.order_id }}
                    className="font-medium text-primary hover:underline"
                  >
                    {row.print_orders?.order_number}
                  </Link>
                </td>
                <td className="px-3 py-2.5 text-muted-foreground">
                  {new Date(row.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </td>
                <td className="px-3 py-2.5">{row.settings?.printable_pages ?? "—"}</td>
                <td className="px-3 py-2.5">{row.settings?.copies ?? "—"}</td>
                <td className="px-3 py-2.5">{row.settings?.color_mode === "COLOR" ? "Colour" : "B&W"}</td>
                <td className="px-3 py-2.5">{row.settings?.duplex === "DOUBLE" ? "Double" : "Single"}</td>
                <td className="px-3 py-2.5">{formatMoney(Number(row.print_orders?.total_amount ?? 0))}</td>
                <td className="px-3 py-2.5">
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-xs font-medium",
                      STATUS_STYLE[row.status] ?? "bg-muted",
                    )}
                  >
                    {row.status}
                  </span>
                  {row.last_error ? (
                    <p className="mt-1 max-w-40 truncate text-xs text-destructive">{row.last_error}</p>
                  ) : null}
                </td>
                <td className="px-3 py-2.5">
                  <div className="flex justify-end gap-1">
                    {["FAILED", "PROCESSING", "PRINTING"].includes(row.status) ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => retry.mutate(row.id)}
                        disabled={retry.isPending}
                      >
                        <RotateCcw className="size-3.5" />
                      </Button>
                    ) : null}
                    {!["COMPLETED", "CANCELLED"].includes(row.status) ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => cancel.mutate(row.id)}
                        disabled={cancel.isPending}
                      >
                        <XCircle className="size-3.5" />
                      </Button>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
            {(data ?? []).length === 0 ? (
              <tr>
                <td colSpan={10} className="px-3 py-10 text-center text-muted-foreground">
                  No jobs in the queue yet.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
