import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getSettings, updateSettings } from "@/lib/admin.functions";

export const Route = createFileRoute("/_authenticated/admin/settings")({
  head: () => ({
    meta: [
      { title: "Station Settings — SmartPrint" },
      { name: "description", content: "Configure your SmartPrint station and shop settings." },
    ],
  }),
  component: SettingsPage,
});

const NUMERIC_FIELDS = [
  { key: "max_file_mb", label: "Maximum PDF upload size (MB)" },
  { key: "max_pages", label: "Maximum pages per document" },
  { key: "max_copies", label: "Maximum copies allowed per order" },
  { key: "avg_job_seconds", label: "Average print time per job (for queue ETA in seconds)" },
  { key: "file_retention_hours", label: "Auto-delete completed uploaded PDFs after (hours)" },
] as const;

function SettingsPage() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["admin-settings"], queryFn: () => getSettings() });
  const [draft, setDraft] = useState<Record<string, string>>({});

  useEffect(() => {
    if (data) {
      setDraft({
        store_name: String(data.store_name || ""),
        currency: String(data.currency || "INR"),
        payment_mode: String(data.payment_mode || "DEV"),
        store_phone: String(data.store_phone || ""),
        store_email: String(data.store_email || ""),
        store_address: String(data.store_address || ""),
        business_hours: String(data.business_hours || ""),
        ...Object.fromEntries(NUMERIC_FIELDS.map((f) => [f.key, String((data as any)[f.key] ?? "")])),
      });
    }
  }, [data]);

  const save = useMutation({
    mutationFn: () =>
      updateSettings({
        data: {
          store_name: draft["store_name"],
          currency: draft["currency"],
          payment_mode: draft["payment_mode"] as "DEV" | "RAZORPAY",
          store_phone: draft["store_phone"],
          store_email: draft["store_email"],
          store_address: draft["store_address"],
          business_hours: draft["business_hours"],
          max_file_mb: Number(draft["max_file_mb"]),
          max_pages: Number(draft["max_pages"]),
          max_copies: Number(draft["max_copies"]),
          avg_job_seconds: Number(draft["avg_job_seconds"]),
          file_retention_hours: Number(draft["file_retention_hours"]),
        },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-settings"] });
      queryClient.invalidateQueries({ queryKey: ["print-config"] });
      toast.success("Settings saved successfully.");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not save settings."),
  });

  if (isLoading) return <Loader2 className="size-6 animate-spin text-primary" />;

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Store &amp; System Settings</h1>
        <p className="text-sm text-muted-foreground">
          Configure business details, printing limits, retention policies, and payment modes.
        </p>
      </div>

      <div className="surface space-y-4 p-6 rounded-2xl border border-border">
        <h2 className="font-display text-base font-bold">Shop Information</h2>

        <div>
          <Label htmlFor="store_name">Store / Brand Name</Label>
          <Input
            id="store_name"
            className="mt-1.5 h-11 rounded-xl"
            value={draft["store_name"] ?? ""}
            onChange={(event) => setDraft((d) => ({ ...d, store_name: event.target.value }))}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Label htmlFor="store_phone">Store Phone Number</Label>
            <Input
              id="store_phone"
              className="mt-1.5 h-11 rounded-xl"
              value={draft["store_phone"] ?? ""}
              onChange={(event) => setDraft((d) => ({ ...d, store_phone: event.target.value }))}
            />
          </div>

          <div>
            <Label htmlFor="store_email">Store Contact Email</Label>
            <Input
              id="store_email"
              type="email"
              className="mt-1.5 h-11 rounded-xl"
              value={draft["store_email"] ?? ""}
              onChange={(event) => setDraft((d) => ({ ...d, store_email: event.target.value }))}
            />
          </div>
        </div>

        <div>
          <Label htmlFor="store_address">Stationery Counter / Pickup Location</Label>
          <Input
            id="store_address"
            className="mt-1.5 h-11 rounded-xl"
            value={draft["store_address"] ?? ""}
            onChange={(event) => setDraft((d) => ({ ...d, store_address: event.target.value }))}
          />
        </div>

        <div>
          <Label htmlFor="business_hours">Business Hours</Label>
          <Input
            id="business_hours"
            className="mt-1.5 h-11 rounded-xl"
            value={draft["business_hours"] ?? ""}
            onChange={(event) => setDraft((d) => ({ ...d, business_hours: event.target.value }))}
          />
        </div>
      </div>

      <div className="surface space-y-4 p-6 rounded-2xl border border-border">
        <h2 className="font-display text-base font-bold">Printing Limits &amp; Privacy</h2>

        <div>
          <Label htmlFor="currency">Currency Code</Label>
          <Input
            id="currency"
            className="mt-1.5 h-11 rounded-xl"
            value={draft["currency"] ?? ""}
            onChange={(event) => setDraft((d) => ({ ...d, currency: event.target.value.toUpperCase() }))}
          />
        </div>

        {NUMERIC_FIELDS.map((field) => (
          <div key={field.key}>
            <Label htmlFor={field.key}>{field.label}</Label>
            <Input
              id={field.key}
              type="number"
              className="mt-1.5 h-11 rounded-xl"
              value={draft[field.key] ?? ""}
              onChange={(event) => setDraft((d) => ({ ...d, [field.key]: event.target.value }))}
            />
          </div>
        ))}
      </div>

      <div className="surface space-y-4 p-6 rounded-2xl border border-border">
        <h2 className="font-display text-base font-bold">Payment Configuration</h2>

        <div>
          <Label htmlFor="payment_mode">Payment Mode</Label>
          <select
            id="payment_mode"
            className="mt-1.5 w-full rounded-xl border border-input bg-card p-2.5 text-sm font-medium"
            value={draft["payment_mode"] ?? "DEV"}
            onChange={(event) => setDraft((d) => ({ ...d, payment_mode: event.target.value }))}
          >
            <option value="DEV">DEV Mode (Instant Test Payment Simulator)</option>
            <option value="RAZORPAY">Live Razorpay Payment Gateway</option>
          </select>
          <p className="mt-1.5 text-xs text-muted-foreground">
            In DEV mode, students can test the entire workflow with simulated payments. In Razorpay mode, real payments
            are processed through the credentials specified in your server environment variables.
          </p>
        </div>
      </div>

      <div className="flex justify-end">
        <Button
          onClick={() => save.mutate()}
          disabled={save.isPending}
          className="rounded-xl px-8 h-11 font-semibold"
        >
          {save.isPending ? "Saving..." : "Save All Settings"}
        </Button>
      </div>
    </div>
  );
}
