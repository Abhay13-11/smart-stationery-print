import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";

import { getLogs } from "@/lib/admin.functions";

export const Route = createFileRoute("/_authenticated/admin/logs")({
  head: () => ({
    meta: [
      { title: "Activity logs — SmartPrint" },
      { name: "description", content: "Review SmartPrint station activity and order events." },
      { property: "og:title", content: "Activity logs — SmartPrint" },
      { property: "og:description", content: "Review SmartPrint station activity and order events." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LogsPage,
});

function LogsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["admin-logs"],
    queryFn: () => getLogs(),
    refetchInterval: 10_000,
  });

  if (isLoading) return <Loader2 className="size-6 animate-spin text-primary" />;

  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold">Activity logs</h1>
      <div className="surface overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="border-b border-border text-left text-xs uppercase text-muted-foreground">
            <tr>
              {["Time", "Event", "Order", "Actor", "Details"].map((head) => (
                <th key={head} className="px-3 py-2.5 font-medium">
                  {head}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(data as any[]).map((log) => (
              <tr key={log.id} className="border-b border-border last:border-0">
                <td className="px-3 py-2 text-muted-foreground">{new Date(log.created_at).toLocaleString()}</td>
                <td className="px-3 py-2 font-medium">{log.event.replaceAll("_", " ").toLowerCase()}</td>
                <td className="px-3 py-2">{log.print_orders?.order_number ?? "—"}</td>
                <td className="px-3 py-2">{log.actor}</td>
                <td className="max-w-xs truncate px-3 py-2 text-muted-foreground">
                  {log.details ? JSON.stringify(log.details) : "—"}
                </td>
              </tr>
            ))}
            {(data as any[]).length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-10 text-center text-muted-foreground">
                  No activity yet.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
