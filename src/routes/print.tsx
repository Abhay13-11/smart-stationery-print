import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { FileText, Loader2, Trash2, Upload, ShieldCheck } from "lucide-react";

import { StepIndicator, StudentShell } from "@/components/smartprint/Shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import {
  createOrder,
  createUploadTicket,
  discardUpload,
  getPrintConfig,
  payWithTestPayment,
  registerUpload,
} from "@/lib/print.functions";
import { calculateQuote, formatMoney, type PrintOptions } from "@/lib/printing";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/print")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Upload & print a document — SmartPrint" },
      { name: "description", content: "Upload your PDF, choose print settings, see the price and pay." },
      { property: "og:title", content: "Upload & print a document — SmartPrint" },
      { property: "og:description", content: "Upload your PDF, choose settings and pay in seconds." },
    ],
  }),
  component: PrintFlow,
});

type UploadedFile = { fileId: string; pageCount: number; originalName: string; sizeBytes: number };

function friendly(error: unknown) {
  const message = error instanceof Error ? error.message : "Something went wrong. Please try again.";
  return message.replace(/^Error:\s*/, "");
}

function PrintFlow() {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState(0);
  const [file, setFile] = useState<UploadedFile | null>(null);
  const [options, setOptions] = useState<PrintOptions>({
    orientation: "PORTRAIT",
    colorMode: "BW",
    duplex: "SINGLE",
    copies: 1,
    pageRange: "ALL",
  });
  const [customRange, setCustomRange] = useState(false);
  const [copiesRaw, setCopiesRaw] = useState("1");
  const [order, setOrder] = useState<{ orderId: string; orderNumber: string; amount: number } | null>(null);

  const { data: config } = useQuery({ queryKey: ["print-config"], queryFn: () => getPrintConfig() });

  const upload = useMutation({
    mutationFn: async (selected: File) => {
      const ticket = await createUploadTicket({ data: { fileName: selected.name, sizeBytes: selected.size } });
      const { error } = await supabase.storage
        .from("print-documents")
        .uploadToSignedUrl(ticket.path, ticket.token, selected);
      if (error) throw new Error("Upload failed. Please check your connection and try again.");
      return registerUpload({ data: { path: ticket.path, originalName: selected.name } });
    },
    onSuccess: (result) => {
      setFile(result);
      setStep(1);
    },
    onError: (error) => toast.error(friendly(error)),
  });

  const place = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error("Please upload a document first.");
      const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
      return createOrder({ data: { fileId: file.fileId, options, userId: authData.user?.id || null } });
    },
    onSuccess: (result) => {
      setOrder({ orderId: result.orderId, orderNumber: result.orderNumber, amount: result.amount });
      setStep(2);
    },
    onError: (error) => toast.error(friendly(error)),
  });

  const pay = useMutation({
    mutationFn: async () => {
      if (!order) throw new Error("No order to pay for.");
      return payWithTestPayment({ data: { orderId: order.orderId } });
    },
    onSuccess: (result) => navigate({ to: "/t/$token", params: { token: result.accessToken } }),
    onError: (error) => toast.error(friendly(error)),
  });

  const payRazorpay = useMutation({
    mutationFn: async () => {
      if (!order) throw new Error("No order to pay for.");
      const { initiatePrintRazorpay, verifyPrintRazorpay } = await import("@/lib/print.functions");
      const rzpData = await initiatePrintRazorpay({ data: { orderId: order.orderId } });

      return new Promise<{ accessToken: string }>((resolve, reject) => {
        const options = {
          key: rzpData.keyId,
          amount: rzpData.amount,
          currency: rzpData.currency,
          name: config?.storeName || "SmartPrint",
          description: `Print Order ${rzpData.orderNumber}`,
          order_id: rzpData.razorpayOrderId,
          handler: async (response: any) => {
            try {
              const verified = await verifyPrintRazorpay({
                data: {
                  orderId: order.orderId,
                  razorpayOrderId: response.razorpay_order_id,
                  razorpayPaymentId: response.razorpay_payment_id,
                  razorpaySignature: response.razorpay_signature,
                },
              });
              resolve(verified as any);
            } catch (vErr) {
              reject(vErr);
            }
          },
          theme: { color: "#2563eb" },
        };

        if (typeof (window as any).Razorpay === "undefined") {
          reject(new Error("Razorpay SDK not loaded. Please ensure you are connected to the internet."));
          return;
        }

        const rzp = new (window as any).Razorpay(options);
        rzp.on("payment.failed", (resp: any) => reject(new Error(resp.error?.description || "Payment failed")));
        rzp.open();
      });
    },
    onSuccess: (result) => navigate({ to: "/t/$token", params: { token: result.accessToken } }),
    onError: (error) => toast.error(friendly(error)),
  });

  let quote: ReturnType<typeof calculateQuote> | null = null;
  let quoteError: string | null = null;
  if (file && config?.pricing?.length) {
    try {
      quote = calculateQuote(config.pricing, options, file.pageCount);
    } catch (error) {
      quoteError = friendly(error);
    }
  }

  return (
    <StudentShell storeName={config?.storeName}>
      <StepIndicator current={step} />

      {step === 0 ? (
        <section className="surface p-5">
          <h1 className="font-display text-xl font-bold">Upload your document</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            PDF only{config ? `, up to ${config.maxFileMb} MB and ${config.maxPages} pages` : ""}.
          </p>

          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(event) => {
              const selected = event.target.files?.[0];
              event.target.value = "";
              if (!selected) return;
              if (!selected.name.toLowerCase().endsWith(".pdf")) {
                toast.error("Only PDF files are supported.");
                return;
              }
              upload.mutate(selected);
            }}
          />

          <button
            type="button"
            disabled={upload.isPending}
            onClick={() => inputRef.current?.click()}
            className="mt-5 flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-secondary/60 px-4 py-12 transition-colors hover:border-primary disabled:opacity-60"
          >
            {upload.isPending ? (
              <>
                <Loader2 className="size-7 animate-spin text-primary" />
                <span className="text-sm font-medium">Checking your document…</span>
              </>
            ) : (
              <>
                <Upload className="size-7 text-primary" />
                <span className="text-base font-semibold">Choose a PDF</span>
                <span className="text-xs text-muted-foreground">Tap to open your files</span>
              </>
            )}
          </button>

          <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5" /> Your file is stored privately and deleted after printing.
          </p>
        </section>
      ) : null}

      {step === 1 && file ? (
        <section className="space-y-4">
          <div className="surface flex items-center gap-3 p-4">
            <FileText className="size-6 shrink-0 text-primary" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{file.originalName}</p>
              <p className="text-xs text-muted-foreground">
                {file.pageCount} page{file.pageCount === 1 ? "" : "s"} ·{" "}
                {(file.sizeBytes / 1024 / 1024).toFixed(2)} MB
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Remove file"
              onClick={() => {
                discardUpload({ data: { fileId: file.fileId } }).catch(() => undefined);
                setFile(null);
                setStep(0);
              }}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>

          <div className="surface space-y-5 p-5">
            <h2 className="font-display text-lg font-bold">Print settings</h2>

            <OptionGroup
              label="Orientation"
              value={options.orientation}
              onChange={(value) => setOptions((o) => ({ ...o, orientation: value as PrintOptions["orientation"] }))}
              options={[
                { value: "PORTRAIT", label: "Portrait" },
                { value: "LANDSCAPE", label: "Landscape" },
              ]}
            />
            <OptionGroup
              label="Colour"
              value={options.colorMode}
              onChange={(value) => setOptions((o) => ({ ...o, colorMode: value as PrintOptions["colorMode"] }))}
              options={[
                { value: "BW", label: "Black & White" },
                { value: "COLOR", label: "Colour" },
              ]}
            />
            <OptionGroup
              label="Sides"
              value={options.duplex}
              onChange={(value) => setOptions((o) => ({ ...o, duplex: value as PrintOptions["duplex"] }))}
              options={[
                { value: "SINGLE", label: "Single-sided" },
                { value: "DOUBLE", label: "Double-sided" },
              ]}
            />

            <div>
              <Label htmlFor="copies">Copies</Label>
              <Input
                id="copies"
                inputMode="numeric"
                className="mt-1.5 h-12"
                value={copiesRaw}
                onChange={(event) => {
                  const raw = event.target.value.replace(/\D/g, "");
                  setCopiesRaw(raw);
                  const max = config?.maxCopies ?? 20;
                  const value = Math.min(Math.max(Number(raw) || 1, 1), max);
                  setOptions((o) => ({ ...o, copies: value }));
                  if (raw && Number(raw) > max) setCopiesRaw(String(max));
                }}
                onBlur={() => {
                  if (!copiesRaw) {
                    setCopiesRaw("1");
                    setOptions((o) => ({ ...o, copies: 1 }));
                  }
                }}
              />
              <p className="mt-1 text-xs text-muted-foreground">Maximum {config?.maxCopies ?? 20} copies.</p>
            </div>

            <div>
              <Label>Pages</Label>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                <Choice
                  active={!customRange}
                  label="All pages"
                  onClick={() => {
                    setCustomRange(false);
                    setOptions((o) => ({ ...o, pageRange: "ALL" }));
                  }}
                />
                <Choice
                  active={customRange}
                  label="Custom range"
                  onClick={() => {
                    setCustomRange(true);
                    setOptions((o) => ({ ...o, pageRange: "" }));
                  }}
                />
              </div>
              {customRange ? (
                <Input
                  className="mt-2 h-12"
                  placeholder="e.g. 1-5, 8, 10-12"
                  value={options.pageRange}
                  onChange={(event) => setOptions((o) => ({ ...o, pageRange: event.target.value }))}
                />
              ) : null}
              {quoteError ? <p className="mt-2 text-sm text-destructive">{quoteError}</p> : null}
            </div>
          </div>

          <div className="surface p-5">
            <h2 className="font-display text-lg font-bold">Price summary</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <Row label="Pages to print" value={quote ? String(quote.printablePages) : "—"} />
              <Row label="Copies" value={String(options.copies)} />
              <Row label="Colour" value={options.colorMode === "BW" ? "Black & White" : "Colour"} />
              <Row label="Sides" value={options.duplex === "SINGLE" ? "Single-sided" : "Double-sided"} />
              <Row
                label={options.duplex === "DOUBLE" ? "Sheets billed" : "Pages billed"}
                value={quote ? `${quote.billedUnits} × ${formatMoney(quote.unitPrice, config?.currency)}` : "—"}
              />
            </dl>
            <div className="mt-4 flex items-baseline justify-between border-t border-border pt-4">
              <span className="text-sm font-medium">Total</span>
              <span className="font-display text-3xl font-bold text-primary">
                {quote ? formatMoney(quote.total, config?.currency) : "—"}
              </span>
            </div>
            <Button
              className="mt-5 h-14 w-full rounded-2xl text-base font-semibold"
              disabled={!quote || place.isPending}
              onClick={() => place.mutate()}
            >
              {place.isPending ? <Loader2 className="size-5 animate-spin" /> : "Proceed to Payment"}
            </Button>
          </div>
        </section>
      ) : null}

      {step === 2 && order && file ? (
        <section className="surface p-5">
          <h1 className="font-display text-xl font-bold">Confirm and pay</h1>
          <p className="mt-1 text-sm text-muted-foreground">Order {order.orderNumber}</p>

          <dl className="mt-4 space-y-2 text-sm">
            <Row label="Document" value={file.originalName} />
            <Row label="Pages" value={String(file.pageCount)} />
            <Row label="Copies" value={String(options.copies)} />
            <Row label="Orientation" value={options.orientation === "PORTRAIT" ? "Portrait" : "Landscape"} />
            <Row label="Colour" value={options.colorMode === "BW" ? "Black & White" : "Colour"} />
            <Row label="Sides" value={options.duplex === "SINGLE" ? "Single-sided" : "Double-sided"} />
            <Row label="Page range" value={options.pageRange === "ALL" || !options.pageRange ? "All pages" : options.pageRange} />
          </dl>

          <div className="mt-4 flex items-baseline justify-between border-t border-border pt-4">
            <span className="text-sm font-medium">Amount payable</span>
            <span className="font-display text-3xl font-bold text-primary">
              {formatMoney(order.amount, config?.currency)}
            </span>
          </div>

          <div className="mt-5 space-y-3">
            {config?.paymentMode === "DEV" && (
              <>
                <Button
                  className="h-14 w-full rounded-2xl text-base font-semibold"
                  disabled={pay.isPending}
                  onClick={() => pay.mutate()}
                >
                  {pay.isPending ? <Loader2 className="size-5 animate-spin" /> : "Test Payment (Dev Simulator)"}
                </Button>
                <p className="text-center text-xs text-muted-foreground">
                  Test mode enabled — confirms payment and immediately enqueues print job.
                </p>
              </>
            )}

            <Button
              variant={config?.paymentMode === "DEV" ? "outline" : "default"}
              className="h-14 w-full rounded-2xl text-base font-semibold"
              disabled={payRazorpay.isPending}
              onClick={() => payRazorpay.mutate()}
            >
              {payRazorpay.isPending ? <Loader2 className="size-5 animate-spin" /> : "Pay via Razorpay / UPI"}
            </Button>
          </div>
        </section>
      ) : null}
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

function Choice({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "h-12 rounded-xl border px-3 text-sm font-medium transition-colors",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card text-foreground hover:bg-secondary",
      )}
    >
      {label}
    </button>
  );
}

function OptionGroup({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <Label>{label}</Label>
      <div className="mt-1.5 grid grid-cols-2 gap-2">
        {options.map((option) => (
          <Choice
            key={option.value}
            active={value === option.value}
            label={option.label}
            onClick={() => onChange(option.value)}
          />
        ))}
      </div>
    </div>
  );
}
