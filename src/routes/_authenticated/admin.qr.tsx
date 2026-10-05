import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Copy, Download, Printer } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/admin/qr")({
  head: () => ({
    meta: [
      { title: "Counter QR code — SmartPrint" },
      { name: "description", content: "Download your SmartPrint counter QR code." },
      { property: "og:title", content: "Counter QR code — SmartPrint" },
      { property: "og:description", content: "Download your SmartPrint counter QR code." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: QrPage,
});

function QrPage() {
  const [url, setUrl] = useState("");
  const [dataUrl, setDataUrl] = useState("");

  useEffect(() => {
    const target = `${window.location.origin}/print`;
    setUrl(target);
    import("qrcode").then((QRCode) =>
      QRCode.toDataURL(target, { width: 720, margin: 2 }).then(setDataUrl).catch(() => undefined),
    );
  }, []);

  return (
    <div className="max-w-xl space-y-4">
      <div>
        <h1 className="font-display text-2xl font-bold">Counter QR code</h1>
        <p className="text-sm text-muted-foreground">
          Print this and stick it on the counter. Students scan it to start a print.
        </p>
      </div>

      <div className="surface p-6 text-center print:border-0 print:shadow-none">
        {dataUrl ? (
          <img src={dataUrl} alt="QR code linking to the SmartPrint upload page" className="mx-auto size-64" />
        ) : (
          <div className="mx-auto size-64 animate-pulse rounded-xl bg-muted" />
        )}
        <p className="mt-4 break-all text-sm font-medium">{url}</p>
        <p className="mt-1 text-xs text-muted-foreground">Scan. Upload. Pay. Print.</p>
      </div>

      <div className="flex flex-wrap gap-2 print:hidden">
        <Button
          variant="outline"
          onClick={() => {
            navigator.clipboard.writeText(url);
            toast.success("Link copied.");
          }}
        >
          <Copy className="mr-1.5 size-4" /> Copy link
        </Button>
        <Button variant="outline" asChild disabled={!dataUrl}>
          <a href={dataUrl || "#"} download="smartprint-qr.png">
            <Download className="mr-1.5 size-4" /> Download QR
          </a>
        </Button>
        <Button onClick={() => window.print()}>
          <Printer className="mr-1.5 size-4" /> Print QR
        </Button>
      </div>
    </div>
  );
}
