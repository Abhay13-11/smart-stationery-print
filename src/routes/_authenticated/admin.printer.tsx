import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Printer, PlayCircle, Activity, CheckCircle2, AlertTriangle, Terminal } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { getPrinters, getSettings, updateSettings, triggerTestPrint, getPrinterDiagnostics } from "@/lib/admin.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin/printer")({
  head: () => ({
    meta: [
      { title: "Printer & Diagnostics — SmartPrint" },
      { name: "description", content: "Monitor and configure your SmartPrint station printer." },
    ],
  }),
  component: PrinterPage,
});

function PrinterPage() {
  const queryClient = useQueryClient();
  const { data: printers, isLoading } = useQuery({
    queryKey: ["admin-printers"],
    queryFn: () => getPrinters(),
    refetchInterval: 5_000,
  });

  const { data: diagnostics } = useQuery({
    queryKey: ["admin-diagnostics"],
    queryFn: () => getPrinterDiagnostics(),
    refetchInterval: 5_000,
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

  const runTestPrint = useMutation({
    mutationFn: () => triggerTestPrint(),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["admin-printers"] });
      queryClient.invalidateQueries({ queryKey: ["admin-diagnostics"] });
      toast.success(`Test print enqueued (Order #${res.orderNumber}, Queue #${res.queueNumber}). Check your printer!`);
    },
    onError: (err: any) => toast.error(err.message || "Failed to trigger test print"),
  });

  if (isLoading) return <Loader2 className="size-6 animate-spin text-primary" />;

  const activePrinter = printers?.[0];

  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold">Printer & Hardware Diagnostics</h1>
          <p className="text-sm text-muted-foreground">
            Monitor Windows Print Agent connection, switch operating mode, and send physical test pages.
          </p>
        </div>

        <Button
          onClick={() => runTestPrint.mutate()}
          disabled={runTestPrint.isPending}
          className="rounded-xl font-semibold gap-1.5 shadow-sm"
        >
          {runTestPrint.isPending ? <Loader2 className="size-4 animate-spin" /> : <PlayCircle className="size-4" />}
          Send Test Print
        </Button>
      </div>

      <div className="surface p-5 rounded-2xl border border-border">
        <p className="text-sm font-semibold">Printer Operating Mode</p>
        <div className="mt-2.5 flex gap-2">
          {(["MOCK", "REAL"] as const).map((mode) => (
            <Button
              key={mode}
              variant={settings?.printer_mode === mode ? "default" : "outline"}
              onClick={() => setMode.mutate(mode)}
              disabled={setMode.isPending}
              className="rounded-xl font-semibold"
            >
              {mode === "MOCK" ? "Mock Mode (Simulated / Testing)" : "Physical Printer Mode (SumatraPDF)"}
            </Button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {settings?.printer_mode === "MOCK"
            ? "In Mock Mode, the agent simulates printing delay without consuming ink or paper."
            : "In Real Mode, the agent downloads the PDF and dispatches it directly to the Windows Print Spooler via SumatraPDF."}
        </p>
      </div>

      {(printers as any[])?.map((printer) => (
        <div key={printer.id} className="surface p-5 rounded-2xl border border-border">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-primary/10 text-primary">
                <Printer className="size-5" />
              </span>
              <div>
                <h2 className="font-display text-base font-bold">{printer.name}</h2>
                <p className="text-xs text-muted-foreground">{printer.location || "Counter Desk"}</p>
              </div>
            </div>

            <span
              className={cn(
                "rounded-full px-3 py-1 text-xs font-semibold flex items-center gap-1.5",
                printer.online ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive",
              )}
            >
              <span
                className={`size-2 rounded-full ${printer.online ? "bg-success animate-pulse" : "bg-destructive"}`}
              />
              {printer.online ? "ONLINE" : "OFFLINE"}
            </span>
          </div>

          <dl className="mt-4 grid gap-2.5 text-xs sm:grid-cols-2 pt-3 border-t border-border">
            <Row label="Hardware Spooler Status" value={printer.status} />
            <Row label="Active Driver Mode" value={printer.mode} />
            <Row
              label="Last Heartbeat Received"
              value={printer.last_seen_at ? new Date(printer.last_seen_at).toLocaleTimeString() : "Never"}
            />
            <Row label="Last Reported Error" value={printer.last_error ?? "None"} />
          </dl>

          {!printer.online && (
            <div className="mt-4 rounded-xl bg-warning/10 border border-warning/30 p-3.5 text-xs text-foreground">
              <p className="font-semibold text-warning flex items-center gap-1.5">
                <AlertTriangle className="size-4" /> Agent Not Detected
              </p>
              <p className="mt-1 text-muted-foreground">
                The local agent on the counter PC is currently offline. Paid print jobs will remain queued safely and
                print automatically once the Windows Print Agent is started.
              </p>
            </div>
          )}
        </div>
      ))}

      {/* Windows Print Agent Guide */}
      <div className="surface p-5 rounded-2xl border border-border space-y-3">
        <div className="flex items-center gap-2">
          <Terminal className="size-4 text-primary" />
          <h3 className="font-display text-sm font-bold">Counter PC Agent Setup Guide</h3>
        </div>
        <p className="text-xs text-muted-foreground">
          Run these commands on the shop computer connected to the printer:
        </p>

        <div className="space-y-2 text-xs font-mono bg-muted/60 p-3.5 rounded-xl border border-border">
          <p className="text-muted-foreground"># 1. Run hardware diagnostics check</p>
          <p className="text-foreground select-all">node print-agent/index.js --diagnose</p>
          <p className="text-muted-foreground pt-1"># 2. List installed Windows printers</p>
          <p className="text-foreground select-all">node print-agent/index.js --printers</p>
          <p className="text-muted-foreground pt-1"># 3. Start print agent daemon</p>
          <p className="text-foreground select-all">print-agent\start-agent.bat</p>
        </div>
      </div>

      {/* Heartbeat History */}
      {diagnostics?.recentHeartbeats && diagnostics.recentHeartbeats.length > 0 && (
        <div className="surface p-5 rounded-2xl border border-border space-y-3">
          <div className="flex items-center gap-2">
            <Activity className="size-4 text-primary" />
            <h3 className="font-display text-sm font-bold">Recent Agent Heartbeats</h3>
          </div>
          <div className="divide-y divide-border text-xs max-h-48 overflow-y-auto">
            {diagnostics.recentHeartbeats.slice(0, 8).map((hb: any) => (
              <div key={hb.id} className="py-2 flex justify-between items-center text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="size-1.5 rounded-full bg-success" />
                  Status: <strong className="text-foreground">{hb.status}</strong>
                </span>
                <span>{new Date(hb.created_at).toLocaleTimeString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="truncate font-semibold">{value}</dd>
    </div>
  );
}
