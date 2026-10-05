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
      { title: "Station settings — SmartPrint" },
      { name: "description", content: "Configure your SmartPrint station settings." },
      { property: "og:title", content: "Station settings — SmartPrint" },
      { property: "og:description", content: "Configure your SmartPrint station settings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

const NUMERIC_FIELDS = [
  { key: "max_file_mb", label: "Maximum PDF size (MB)" },
  { key: "max_pages", label: "Maximum pages per document" },
  { key: "max_copies", label: "Maximum copies" },
  { key: "avg_job_seconds", label: "Average print time per job (seconds)" },
  { key: "file_retention_hours", label: "Delete files after (hours)" },
] as const;

function SettingsPage() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["admin-settings"], queryFn: () => getSettings() });
  const [draft, setDraft] = useState<Record<string, string>>({});

  useEffect(() => {
    if (data) {
      setDraft({
        store_name: String(data.store_name),
        currency: String(data.currency),
        payment_mode: String(data.payment_mode),
        ...Object.fromEntries(NUMERIC_FIELDS.map((f) => [f.key, String((data as any)[f.key])])),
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
      toast.success("Settings saved.");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Could not save settings."),
  });

  if (isLoading) return <Loader2 className="size-6 animate-spin text-primary" />;

  return (
    <div className="max-w-2xl space-y-4">
      <h1 className="font-display text-2xl font-bold">Settings</h1>

      <div className="surface space-y-4 p-5">
        <div>
          <Label htmlFor="store_name">Store name</Label>
          <Input
            id="store_name"
            className="mt-1.5 h-11"
            value={draft["store_name"] ?? ""}
            onChange={(event) => setDraft((d) => ({ ...d, store_name: event.target.value }))}
          />
        </div>
        <div>
          <Label htmlFor="currency">Currency code</Label>
          <Input
            id="currency"
            className="mt-1.5 h-11"
            value={draft["currency"] ?? ""}
            onChange={(event) => setDraft((d) => ({ ...d, currency: event.target.value.toUpperCase() }))}
          />
        </div>

        {NUMERIC_FIELDS.map((field) => (
          <div key={field.key}>
            <Label htmlFor={field.key}>{field.label}</Label>
            <Input
              id={field.key}
              inputMode="numeric"
              className="mt-1.5 h-11"
              value={draft[field.key] ?? ""}
              onChange={(event) =>
                setDraft((d) => ({ ...d, [field.key]: event.target.value.replace(/\D/g, "") }))
              }
            />
          </div>
        ))}

        <div>
          <Label>Payment mode</Label>
          <div className="mt-1.5 flex gap-2">
            {(["DEV", "RAZORPAY"] as const).map((mode) => (
              <Button
                key={mode}
                type="button"
                variant={draft["payment_mode"] === mode ? "default" : "outline"}
                onClick={() => setDraft((d) => ({ ...d, payment_mode: mode }))}
              >
                {mode === "DEV" ? "Test payments" : "Live UPI / Razorpay"}
              </Button>
            ))}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Live mode requires the payment keys to be configured before students can pay.
          </p>
        </div>

        <Button className="h-12 w-full rounded-xl" disabled={save.isPending} onClick={() => save.mutate()}>
          {save.isPending ? <Loader2 className="size-5 animate-spin" /> : "Save settings"}
        </Button>
      </div>
    </div>
  );
}
