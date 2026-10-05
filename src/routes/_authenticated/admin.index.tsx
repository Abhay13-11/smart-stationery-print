import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Pause, Play } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { getDashboard, setQueuePaused } from "@/lib/admin.functions";
import { formatMoney } from "@/lib/printing";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => ({
    meta: [
      { title: "Station overview — SmartPrint" },
      { name: "description", content: "Monitor SmartPrint orders, revenue and queue activity." },
      { property: "og:title", content: "Station overview — SmartPrint" },
      { property: "og:description", content: "Monitor SmartPrint orders, revenue and queue activity." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Overview,
});

function Overview() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["admin-dashboard"],
    queryFn: () => getDashboard(),
    refetchInterval: 10_000,
  });

  const pause = useMutation({
    mutationFn: (paused: boolean) => setQueuePaused({ data: { paused } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
      toast.success("Queue updated.");
    },
    onError: () => toast.error("Could not update the queue."),
  });

  if (isLoading || !data) {
    return <Loader2 className="size-6 animate-spin text-primary" />;
  }

  const cards = [
    { label: "Orders today", value: String(data.ordersToday) },
    { label: "Revenue today", value: formatMoney(data.revenueToday, data.currency) },
    { label: "Pending jobs", value: String(data.pending) },
    { label: "Completed", value: String(data.completed) },
    { label: "Failed", value: String(data.failed) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Overview</h1>
          <p className="text-sm text-muted-foreground">{data.storeName}</p>
        </div>
        <Button
          variant={data.queuePaused ? "default" : "outline"}
          onClick={() => pause.mutate(!data.queuePaused)}
          disabled={pause.isPending}
        >
          {data.queuePaused ? (
            <>
              <Play className="mr-1.5 size-4" /> Resume printing
            </>
          ) : (
            <>
              <Pause className="mr-1.5 size-4" /> Pause printing
            </>
          )}
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {cards.map((card) => (
          <div key={card.label} className="surface p-4">
            <p className="text-xs text-muted-foreground">{card.label}</p>
            <p className="mt-1 font-display text-2xl font-bold">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="surface p-5">
        <h2 className="font-display text-lg font-semibold">Printer status</h2>
        {data.printer ? (
          <div className="mt-3 flex flex-wrap items-center gap-x-8 gap-y-2 text-sm">
            <span className="flex items-center gap-2 font-medium">
              <span
                className={cn("size-2.5 rounded-full", data.printer.online ? "bg-success" : "bg-destructive")}
              />
              {data.printer.online ? "Online" : "Offline"}
            </span>
            <span className="text-muted-foreground">Name: {data.printer.name}</span>
            <span className="text-muted-foreground">Mode: {data.printer.mode}</span>
            <span className="text-muted-foreground">
              Last seen:{" "}
              {data.printer.last_seen_at ? new Date(data.printer.last_seen_at).toLocaleTimeString() : "never"}
            </span>
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">No printer configured.</p>
        )}
        {data.queuePaused ? (
          <p className="mt-3 rounded-lg bg-warning/15 p-3 text-sm">
            Printing is paused. Orders keep arriving and stay safely in the queue.
          </p>
        ) : null}
      </div>
    </div>
  );
}
