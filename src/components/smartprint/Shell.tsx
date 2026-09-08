import { Link } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export function StudentShell({
  children,
  storeName,
}: {
  children: ReactNode;
  storeName?: string | undefined;
}) {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 border-b border-border bg-card/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
          <Link to="/" className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Printer className="size-4" />
            </span>
            <span className="font-display text-lg font-bold">SmartPrint</span>
          </Link>
          {storeName ? (
            <span className="max-w-[45%] truncate text-xs text-muted-foreground">{storeName}</span>
          ) : null}
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 pb-24 pt-5">{children}</main>
    </div>
  );
}

const STEPS = ["Upload", "Settings", "Payment", "Queue", "Done"] as const;

export function StepIndicator({ current }: { current: number }) {
  return (
    <ol className="mb-6 flex items-center gap-1.5">
      {STEPS.map((step, index) => {
        const state = index < current ? "done" : index === current ? "active" : "todo";
        return (
          <li key={step} className="flex-1">
            <div
              className={cn(
                "h-1.5 rounded-full transition-colors",
                state === "todo" ? "bg-muted" : state === "active" ? "bg-primary" : "bg-success",
              )}
            />
            <span
              className={cn(
                "mt-1.5 block text-[11px] font-medium",
                state === "active" ? "text-primary" : "text-muted-foreground",
              )}
            >
              {step}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
