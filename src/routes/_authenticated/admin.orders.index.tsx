import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Loader2 } from "lucide-react";

import { Input } from "@/components/ui/input";
import { getOrders } from "@/lib/admin.functions";
import { formatMoney, ORDER_STATUS_LABEL } from "@/lib/printing";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin/orders/")({
  head: () => ({
    meta: [
      { title: "Manage orders — SmartPrint" },
      { name: "description", content: "Search and manage orders at your SmartPrint station." },
      { property: "og:title", content: "Manage orders — SmartPrint" },
      { property: "og:description", content: "Search and manage orders at your SmartPrint station." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OrdersPage,
});

const FILTERS = ["ALL", "PAYMENT_PENDING", "QUEUED", "PRINTING", "COMPLETED", "FAILED", "CANCELLED"];

function OrdersPage() {
  const [status, setStatus] = useState("ALL");
  const [search, setSearch] = useState("");
  const { data, isLoading } = useQuery({
    queryKey: ["admin-orders", status, search],
    queryFn: () => getOrders({ data: { status, search } }),
    refetchInterval: 15_000,
  });

  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold">Orders</h1>

      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((item) => (
          <button
            key={item}
            onClick={() => setStatus(item)}
            className={cn(
              "rounded-full px-3 py-1.5 text-xs font-medium",
              status === item ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground",
            )}
          >
            {item === "ALL" ? "All" : (ORDER_STATUS_LABEL[item] ?? item)}
          </button>
        ))}
        <Input
          placeholder="Search order number"
          className="h-9 w-56"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      {isLoading ? (
        <Loader2 className="size-6 animate-spin text-primary" />
      ) : (
        <div className="surface overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="border-b border-border text-left text-xs uppercase text-muted-foreground">
              <tr>
                {["Order", "Created", "Amount", "Status", "Completed"].map((head) => (
                  <th key={head} className="px-3 py-2.5 font-medium">
                    {head}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(data ?? []).map((order: any) => (
                <tr key={order.id} className="border-b border-border last:border-0">
                  <td className="px-3 py-2.5">
                    <Link
                      to="/admin/orders/$orderId"
                      params={{ orderId: order.id }}
                      className="font-medium text-primary hover:underline"
                    >
                      {order.order_number}
                    </Link>
                  </td>
                  <td className="px-3 py-2.5 text-muted-foreground">
                    {new Date(order.created_at).toLocaleString()}
                  </td>
                  <td className="px-3 py-2.5">{formatMoney(Number(order.total_amount))}</td>
                  <td className="px-3 py-2.5">{ORDER_STATUS_LABEL[order.status] ?? order.status}</td>
                  <td className="px-3 py-2.5 text-muted-foreground">
                    {order.completed_at ? new Date(order.completed_at).toLocaleTimeString() : "—"}
                  </td>
                </tr>
              ))}
              {(data ?? []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-3 py-10 text-center text-muted-foreground">
                    No orders found.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
