import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { getPrinters, getSettings, updateSettings } from "@/lib/admin.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin/printer")({
  head: () => ({
    meta: [
      { title: "Printer management — SmartPrint" },
      { name: "description", content: "Monitor and configure your SmartPrint station printer." },
      { property: "og:title", content: "Printer management — SmartPrint" },
      { property: "og:description", content: "Monitor and configure your SmartPrint station printer." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PrinterPage,
});

function PrinterPage() {
  const queryClient = useQueryClient();
  const { data: printers, isLoading } = useQuery({
    queryKey: ["admin-printers"],
    queryFn: () => getPrinters(),
    refetchInterval: 10_000,
  });
  const { data: settings } = useQuery({ queryKey: ["admin-settings"], queryFn: () => getSettings() });

  const setMode = useMutation({
    mutationFn: (mode: "MOCK" | "REAL") => updateSettings({ data: { printer_mode: mode } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-printers"] });
      queryClient.invalidateQueries({ queryKey: ["admin-settings"] });
      toast.success("Printer mode updated.");
    },
    onError: () => toast.error("Could not change the printer mode."),
  });

  if (isLoading) return <Loader2 className="size-6 animate-spin text-primary" />;

  return (
    <div className="max-w-3xl space-y-4">
      <div>
        <h1 className="font-display text-2xl font-bold">Printer</h1>
        <p className="text-sm text-muted-foreground">
          The print agent on the counter PC checks in every few seconds and pulls the next job.
        </p>
      </div>

      <div className="surface p-5">
        <p className="text-sm font-medium">Printer mode</p>
        <div className="mt-2 flex gap-2">
          {(["MOCK", "REAL"] as const).map((mode) => (
            <Button
              key={mode}
              variant={settings?.printer_mode === mode ? "default" : "outline"}
              onClick={() => setMode.mutate(mode)}
              disabled={setMode.isPending}
            >
              {mode === "MOCK" ? "Mock printer (testing)" : "Real printer"}
            </Button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          In mock mode the agent simulates printing after a short delay so the whole flow can be tested
          without paper.
        </p>
      </div>

      {(printers as any[])?.map((printer) => (
        <div key={printer.id} className="surface p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">{printer.name}</h2>
            <span
              className={cn(
                "rounded-full px-2.5 py-1 text-xs font-medium",
                printer.online ? "bg-success/15 text-foreground" : "bg-destructive/15 text-destructive",
              )}
            >
              {printer.online ? "Online" : "Offline"}
            </span>
          </div>
          <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            <Row label="Location" value={printer.location ?? "—"} />
            <Row label="Reported status" value={printer.status} />
            <Row label="Mode" value={printer.mode} />
            <Row
              label="Last seen"
              value={printer.last_seen_at ? new Date(printer.last_seen_at).toLocaleString() : "never"}
            />
            <Row label="Last error" value={printer.last_error ?? "—"} />
          </dl>
          {!printer.online ? (
            <p className="mt-3 rounded-lg bg-warning/15 p-3 text-sm">
              This printer is offline. Paid jobs stay safely in the queue and resume automatically when the
              agent reconnects.
            </p>
          ) : null}
        </div>
      ))}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="truncate font-medium">{value}</dd>
    </div>
  );
}
