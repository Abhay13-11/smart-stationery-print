import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Bolt, Lock, RefreshCcw, ArrowRight, Printer } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ClientScene } from "@/components/three/ClientScene";
import { getPrintConfig } from "@/lib/print.functions";
import { formatMoney } from "@/lib/printing";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "SmartPrint — Print your documents without waiting" },
      {
        name: "description",
        content:
          "Scan, upload your PDF, choose print settings, pay online and collect your printout from the college stationery. No queue, no waiting.",
      },
      { property: "og:title", content: "SmartPrint — Print your documents without waiting" },
      {
        property: "og:description",
        content: "Self-service college printing. Scan. Upload. Pay. Print.",
      },
    ],
  }),
  component: Landing,
});

function Landing() {
  const { data: config } = useQuery({ queryKey: ["print-config"], queryFn: () => getPrintConfig() });
  const bw = config?.pricing.find((p) => p.color_mode === "BW" && p.duplex === "SINGLE");
  const color = config?.pricing.find((p) => p.color_mode === "COLOR" && p.duplex === "SINGLE");

  return (
    <div className="min-h-screen bg-background">
      <section className="hero-stage relative overflow-hidden px-5 pb-16 pt-10 text-primary-foreground">
        {/* live 3D printer, runs behind the copy */}
        <ClientScene className="pointer-events-none absolute inset-x-0 top-[42%] h-[58%] sm:left-auto sm:right-0 sm:top-0 sm:h-full sm:w-[52%]" />

        <div className="relative mx-auto max-w-5xl">
          <div className="flex min-h-36 items-start gap-2">
            <span className="glass flex size-9 items-center justify-center rounded-xl">
              <Printer className="size-5" />
            </span>
            <span className="font-display text-xl font-bold">SmartPrint</span>
          </div>

          <div className="sm:max-w-lg">
            <p className="rise-in mt-10 inline-flex items-center gap-2 rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-3 py-1 text-xs font-medium">
              <span className="size-1.5 animate-pulse rounded-full bg-accent" />
              Live printer · fully automated
            </p>

            <h1 className="rise-in mt-5 font-display text-[2.6rem] font-bold leading-[1.05] sm:text-6xl">
              <span className="text-shine">Print in seconds.</span>
              <br />
              Zero queue.
            </h1>
            <p className="rise-in mt-4 max-w-md text-base text-primary-foreground/75">
              Scan. Upload. Pay. Print. Your file flies straight to the stationery printer — no staff,
              no waiting at the counter.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 mt-8">
              <Button
                asChild
                size="lg"
                className="glow-ring rise-in h-14 rounded-2xl text-base font-semibold transition-transform hover:scale-[1.02] px-8"
              >
                <Link to="/print">
                  Start Printing <ArrowRight className="ml-1 size-5" />
                </Link>
              </Button>

              <Button
                asChild
                size="lg"
                variant="outline"
                className="rise-in h-14 rounded-2xl text-base font-semibold bg-primary-foreground/10 border-primary-foreground/20 text-primary-foreground hover:bg-primary-foreground/20 px-8"
              >
                <Link to="/stationery">
                  Stationery Store
                </Link>
              </Button>
            </div>

            <div className="mt-8 grid grid-cols-3 gap-3 text-center">
              {[
                { icon: Bolt, label: "Fast" },
                { icon: Lock, label: "Secure" },
                { icon: RefreshCcw, label: "Automatic" },
              ].map(({ icon: Icon, label }, index) => (
                <div
                  key={label}
                  className="glass float-soft px-2 py-4"
                  style={{ animationDelay: `${index * 0.4}s` }}
                >
                  <Icon className="mx-auto size-5" />
                  <p className="mt-2 text-sm font-medium">{label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* keeps room for the 3D printer on phones */}
          <div className="h-64 sm:hidden" />
        </div>
      </section>

      <section className="mx-auto max-w-2xl px-5 py-10">
        <h2 className="font-display text-lg font-semibold">How it works</h2>
        <ol className="mt-4 space-y-3">
          {[
            "Upload your PDF from your phone.",
            "Choose colour, sides, copies and page range.",
            "See the exact price and pay online.",
            "Get a queue number and watch your job print.",
          ].map((step, index) => (
            <li key={step} className="surface flex items-start gap-3 p-4">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">
                {index + 1}
              </span>
              <span className="text-sm">{step}</span>
            </li>
          ))}
        </ol>

        {bw && color ? (
          <div className="surface mt-6 p-5">
            <h3 className="font-display text-base font-semibold">Today's rates</h3>
            <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-secondary p-3">
                <p className="text-muted-foreground">Black &amp; White</p>
                <p className="mt-1 font-display text-xl font-bold">
                  {formatMoney(Number(bw.price_per_unit), config?.currency)}
                  <span className="text-xs font-medium text-muted-foreground"> / page</span>
                </p>
              </div>
              <div className="rounded-xl bg-secondary p-3">
                <p className="text-muted-foreground">Colour</p>
                <p className="mt-1 font-display text-xl font-bold">
                  {formatMoney(Number(color.price_per_unit), config?.currency)}
                  <span className="text-xs font-medium text-muted-foreground"> / page</span>
                </p>
              </div>
            </div>
          </div>
        ) : null}

        <p className="mt-8 text-center text-xs text-muted-foreground">
          Stationery staff?{" "}
          <Link to="/auth" className="font-medium text-primary underline-offset-2 hover:underline">
            Admin login
          </Link>
        </p>
      </section>
    </div>
  );
}
