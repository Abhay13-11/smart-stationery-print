import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Search, ShoppingBag, CheckCircle2, Clock, PackageCheck, AlertCircle, Loader2, DollarSign } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  getAdminStationeryOrders,
  updateStationeryOrderStatus,
  confirmCounterCashPayment,
} from "@/lib/admin.functions";
import { formatMoney } from "@/lib/printing";

export const Route = createFileRoute("/_authenticated/admin/stationery")({
  head: () => ({
    meta: [
      { title: "Manage Stationery Orders — Admin" },
    ],
  }),
  component: AdminStationeryPage,
});

const STATUS_FILTERS = [
  "ALL",
  "PENDING_PAYMENT",
  "PAID",
  "CONFIRMED",
  "PROCESSING",
  "READY_FOR_PICKUP",
  "COMPLETED",
  "CANCELLED",
];

function AdminStationeryPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [search, setSearch] = useState("");

  const { data: orders, isLoading } = useQuery({
    queryKey: ["admin-stationery-orders", statusFilter, search],
    queryFn: () => getAdminStationeryOrders({ data: { status: statusFilter, search } }),
    refetchInterval: 8000,
  });

  const updateStatus = useMutation({
    mutationFn: async ({ orderId, status }: { orderId: string; status: any }) => {
      return updateStationeryOrderStatus({ data: { orderId, status } });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-stationery-orders"] });
      toast.success("Order status updated.");
    },
    onError: (err: any) => toast.error(err.message || "Failed to update status"),
  });

  const acceptCash = useMutation({
    mutationFn: async (orderId: string) => {
      return confirmCounterCashPayment({
        data: {
          orderType: "STATIONERY",
          orderId,
          notes: "Cash accepted at stationery desk",
        },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-stationery-orders"] });
      toast.success("Cash payment recorded & order confirmed!");
    },
    onError: (err: any) => toast.error(err.message || "Payment confirmation failed"),
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold">Stationery Orders</h1>
        <p className="text-sm text-muted-foreground">
          Manage student counter pickup orders, confirm cash payments, and mark orders ready for collection.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
          <Input
            placeholder="Search by order # or student name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-10 rounded-xl"
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {STATUS_FILTERS.map((s) => (
            <Button
              key={s}
              variant={statusFilter === s ? "default" : "outline"}
              size="sm"
              onClick={() => setStatusFilter(s)}
              className="rounded-full text-xs shrink-0"
            >
              {s.replace(/_/g, " ")}
            </Button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="surface rounded-2xl border border-border overflow-hidden">
        {isLoading ? (
          <div className="flex h-48 items-center justify-center">
            <Loader2 className="size-6 animate-spin text-primary" />
          </div>
        ) : (orders ?? []).length === 0 ? (
          <div className="p-8 text-center text-muted-foreground text-sm">
            No stationery orders found matching criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted/50 text-xs font-semibold uppercase text-muted-foreground border-b border-border">
                <tr>
                  <th className="p-3.5">Order #</th>
                  <th className="p-3.5">Customer</th>
                  <th className="p-3.5">Amount</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Placed At</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {orders?.map((ord: any) => (
                  <tr key={ord.id} className="hover:bg-muted/20 transition-colors">
                    <td className="p-3.5 font-bold font-mono text-xs">{ord.order_number}</td>
                    <td className="p-3.5">
                      <p className="font-semibold text-xs">{ord.customer_name}</p>
                      <p className="text-[11px] text-muted-foreground">{ord.customer_phone || "No phone"}</p>
                    </td>
                    <td className="p-3.5 font-bold">{formatMoney(Number(ord.total_amount))}</td>
                    <td className="p-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          ord.status === "READY_FOR_PICKUP" || ord.status === "COMPLETED"
                            ? "bg-success/15 text-success"
                            : ord.status === "CANCELLED"
                              ? "bg-destructive/15 text-destructive"
                              : ord.status === "PENDING_PAYMENT"
                                ? "bg-warning/15 text-warning"
                                : "bg-primary/15 text-primary"
                        }`}
                      >
                        {ord.status.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="p-3.5 text-xs text-muted-foreground">
                      {new Date(ord.created_at).toLocaleString()}
                    </td>
                    <td className="p-3.5 text-right space-x-1.5 whitespace-nowrap">
                      {ord.status === "PENDING_PAYMENT" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => acceptCash.mutate(ord.id)}
                          disabled={acceptCash.isPending}
                          className="h-8 rounded-lg text-xs font-semibold gap-1 text-success border-success/30 hover:bg-success/10"
                        >
                          <DollarSign className="size-3.5" /> Accept Cash
                        </Button>
                      )}

                      {ord.status === "PAID" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateStatus.mutate({ orderId: ord.id, status: "PROCESSING" })}
                          className="h-8 rounded-lg text-xs"
                        >
                          Start Packing
                        </Button>
                      )}

                      {(ord.status === "PROCESSING" || ord.status === "CONFIRMED") && (
                        <Button
                          size="sm"
                          onClick={() => updateStatus.mutate({ orderId: ord.id, status: "READY_FOR_PICKUP" })}
                          className="h-8 rounded-lg text-xs font-semibold bg-success hover:bg-success/90 text-white"
                        >
                          Ready for Pickup
                        </Button>
                      )}

                      {ord.status === "READY_FOR_PICKUP" && (
                        <Button
                          size="sm"
                          onClick={() => updateStatus.mutate({ orderId: ord.id, status: "COMPLETED" })}
                          className="h-8 rounded-lg text-xs font-semibold"
                        >
                          Mark Collected
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
