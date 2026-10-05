import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Clock, Loader2, Printer } from "lucide-react";

import { StepIndicator, StudentShell } from "@/components/smartprint/Shell";
import { Button } from "@/components/ui/button";
import { getOrderByToken } from "@/lib/print.functions";
import { formatMoney, formatWait, ORDER_STATUS_LABEL } from "@/lib/printing";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/t/$token")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Your print order — SmartPrint" },
      { name: "description", content: "Track your queue position and printing status live." },
      { property: "og:title", content: "Your print order — SmartPrint" },
      { property: "og:description", content: "Track your queue position and printing status live." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Tracking,
});

const FLOW = ["PAID", "QUEUED", "PROCESSING", "PRINTING", "COMPLETED"];

function Tracking() {
  const { token } = Route.useParams();
  const { data, isLoading, error } = useQuery({
    queryKey: ["order", token],
    queryFn: () => getOrderByToken({ data: { token } }),
    refetchInterval: 5000,
  });

  if (isLoading) {
    return (
      <StudentShell>
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="size-6 animate-spin text-primary" />
        </div>
      </StudentShell>
    );
  }

  if (error || !data) {
    return (
      <StudentShell>
        <div className="surface p-6 text-center">
          <AlertTriangle className="mx-auto size-8 text-destructive" />
          <h1 className="mt-3 font-display text-lg font-bold">We couldn't find this order</h1>
          <p className="mt-1 text-sm text-muted-foreground">Please check the link, or start a new print.</p>
          <Button asChild className="mt-5 h-12 w-full rounded-2xl">
            <Link to="/print">Start a new print</Link>
          </Button>
        </div>
      </StudentShell>
    );
  }

  const { order, settings, file, position, etaSeconds, printer, queuePaused } = data;
  const status = order.status as string;
  const stepIndex = status === "COMPLETED" ? 4 : status === "FAILED" ? 3 : status === "QUEUED" ? 3 : 3;
  const printerOffline =
    !printer || printer.status !== "ONLINE" ||
    !printer.last_seen_at ||
    Date.now() - new Date(printer.last_seen_at).getTime() > 60_000;

  return (
    <StudentShell>
      <StepIndicator current={stepIndex} />

      <section
        className={cn(
          "surface p-6 text-center",
          status === "COMPLETED" && "border-success",
          status === "FAILED" && "border-destructive",
        )}
      >
        {status === "COMPLETED" ? (
          <>
            <CheckCircle2 className="mx-auto size-10 text-success" />
            <h1 className="mt-3 font-display text-2xl font-bold">Printing completed</h1>
            <p className="mt-1 text-sm text-muted-foreground">Please collect your document at the counter.</p>
          </>
        ) : status === "FAILED" ? (
          <>
            <AlertTriangle className="mx-auto size-10 text-destructive" />
            <h1 className="mt-3 font-display text-2xl font-bold">Printing didn't finish</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Your order is safe and the counter has been notified. {order.failure_reason ?? ""}
            </p>
          </>
        ) : status === "PRINTING" || status === "PROCESSING" ? (
          <>
            <Printer className="mx-auto size-10 animate-pulse text-primary" />
            <h1 className="mt-3 font-display text-2xl font-bold">Your document is printing</h1>
            <p className="mt-1 text-sm text-muted-foreground">Please wait near the counter.</p>
          </>
        ) : status === "CANCELLED" ? (
          <>
            <AlertTriangle className="mx-auto size-10 text-muted-foreground" />
            <h1 className="mt-3 font-display text-2xl font-bold">Order cancelled</h1>
          </>
        ) : status === "QUEUED" ? (
          <>
            <Clock className="mx-auto size-10 text-primary" />
            <h1 className="mt-3 font-display text-2xl font-bold">You're in the queue</h1>
            <p className="mt-1 text-sm text-muted-foreground">Your document has been added to the print queue.</p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-secondary p-4">
                <p className="text-xs text-muted-foreground">Queue position</p>
                <p className="font-display text-3xl font-bold">{position}</p>
              </div>
              <div className="rounded-2xl bg-secondary p-4">
                <p className="text-xs text-muted-foreground">Estimated wait</p>
                <p className="font-display text-lg font-bold">{formatWait(etaSeconds)}</p>
              </div>
            </div>
          </>
        ) : (
          <>
            <Loader2 className="mx-auto size-10 animate-spin text-primary" />
            <h1 className="mt-3 font-display text-2xl font-bold">Waiting for payment</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Your order will enter the queue as soon as payment is verified.
            </p>
          </>
        )}
      </section>

      {printerOffline && ["QUEUED", "PROCESSING"].includes(status) ? (
        <p className="mt-3 rounded-xl bg-warning/15 p-3 text-center text-sm text-foreground">
          The printer is temporarily unavailable. Your order has not been lost — it will print automatically
          when the printer is back.
        </p>
      ) : null}
      {queuePaused && status === "QUEUED" ? (
        <p className="mt-3 rounded-xl bg-secondary p-3 text-center text-sm">
          Printing is paused at the counter right now. Your place in the queue is held.
        </p>
      ) : null}

      <section className="surface mt-4 p-5">
        <h2 className="font-display text-base font-semibold">Order {order.order_number}</h2>
        <ol className="mt-4 space-y-2 text-sm">
          {FLOW.map((stage) => {
            const reached =
              FLOW.indexOf(status) >= FLOW.indexOf(stage) ||
              (stage === "PAID" && order.paid_at) ||
              (stage === "QUEUED" && order.paid_at);
            const current = status === stage;
            return (
              <li key={stage} className="flex items-center gap-2">
                <span
                  className={cn(
                    "size-2.5 rounded-full",
                    current ? "bg-primary" : reached ? "bg-success" : "bg-muted",
                  )}
                />
                <span className={cn(reached || current ? "font-medium" : "text-muted-foreground")}>
                  {ORDER_STATUS_LABEL[stage]}
                </span>
              </li>
            );
          })}
        </ol>

        <dl className="mt-5 space-y-2 border-t border-border pt-4 text-sm">
          <Row label="Document" value={file?.original_name ?? "—"} />
          <Row label="Pages" value={settings ? `${settings.printable_pages} of ${settings.page_count}` : "—"} />
          <Row label="Copies" value={settings ? String(settings.copies) : "—"} />
          <Row
            label="Colour"
            value={settings ? (settings.color_mode === "BW" ? "Black & White" : "Colour") : "—"}
          />
          <Row
            label="Sides"
            value={settings ? (settings.duplex === "SINGLE" ? "Single-sided" : "Double-sided") : "—"}
          />
          <Row label="Amount paid" value={formatMoney(Number(order.total_amount), data.currency)} />
          <Row label="Status" value={ORDER_STATUS_LABEL[status] ?? status} />
        </dl>
      </section>

      <Button asChild variant="outline" className="mt-4 h-12 w-full rounded-2xl">
        <Link to="/print">Print another document</Link>
      </Button>
    </StudentShell>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="max-w-[60%] truncate text-right font-medium">{value}</dd>
    </div>
  );
}
