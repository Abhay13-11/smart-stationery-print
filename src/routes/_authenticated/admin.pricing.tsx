import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getPricing, updatePricing } from "@/lib/admin.functions";
import { formatMoney } from "@/lib/printing";

export const Route = createFileRoute("/_authenticated/admin/pricing")({
  head: () => ({
    meta: [
      { title: "Print pricing — SmartPrint" },
      { name: "description", content: "Manage SmartPrint colour and black-and-white printing rates." },
      { property: "og:title", content: "Print pricing — SmartPrint" },
      { property: "og:description", content: "Manage SmartPrint colour and black-and-white printing rates." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PricingPage,
});

function label(colorMode: string, duplex: string) {
  return `${colorMode === "BW" ? "Black & White" : "Colour"} — ${
    duplex === "SINGLE" ? "Single-side (per page)" : "Double-side (per sheet)"
  }`;
}

function PricingPage() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["admin-pricing"], queryFn: () => getPricing() });
  const [draft, setDraft] = useState<Record<string, string>>({});

  useEffect(() => {
    if (data) {
      setDraft(Object.fromEntries((data as any[]).map((row) => [row.id, String(Number(row.price_per_unit))])));
    }
  }, [data]);

  const save = useMutation({
    mutationFn: () =>
      updatePricing({
        data: {
          rows: Object.entries(draft).map(([id, price]) => ({ id, price: Number(price) || 0 })),
        },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-pricing"] });
      queryClient.invalidateQueries({ queryKey: ["print-config"] });
      toast.success("Pricing updated. New orders use these rates immediately.");
    },
    onError: () => toast.error("Pricing could not be saved."),
  });

  if (isLoading) return <Loader2 className="size-6 animate-spin text-primary" />;

  return (
    <div className="max-w-2xl space-y-4">
      <div>
        <h1 className="font-display text-2xl font-bold">Pricing</h1>
        <p className="text-sm text-muted-foreground">
          Prices are applied by the server when an order is created — students can never change them.
        </p>
      </div>

      <div className="surface divide-y divide-border">
        {(data as any[]).map((row) => (
          <div key={row.id} className="flex items-center justify-between gap-4 p-4">
            <div>
              <p className="text-sm font-medium">{label(row.color_mode, row.duplex)}</p>
              <p className="text-xs text-muted-foreground">
                Preview: {label(row.color_mode, row.duplex)} = {formatMoney(Number(draft[row.id] ?? 0))}
              </p>
            </div>
            <Input
              inputMode="decimal"
              className="h-11 w-28 text-right"
              value={draft[row.id] ?? ""}
              onChange={(event) =>
                setDraft((current) => ({ ...current, [row.id]: event.target.value.replace(/[^\d.]/g, "") }))
              }
            />
          </div>
        ))}
      </div>

      <Button className="h-12 rounded-xl" disabled={save.isPending} onClick={() => save.mutate()}>
        {save.isPending ? <Loader2 className="size-5 animate-spin" /> : "Save pricing"}
      </Button>
    </div>
  );
}
