import { Link } from "@tanstack/react-router";
import { Printer, ShoppingBag, BookOpen, User } from "lucide-react";
import type { ReactNode } from "react";
import { CartDrawer } from "./CartDrawer";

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
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4">
          <div className="flex items-center gap-6">
            <Link to="/" className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Printer className="size-4" />
              </span>
              <span className="font-display text-lg font-bold">SmartPrint</span>
            </Link>

            <nav className="hidden sm:flex items-center gap-4 text-sm font-medium">
              <Link to="/print" className="text-muted-foreground hover:text-foreground transition-colors">
                Print PDF
              </Link>
              <Link to="/stationery" className="text-muted-foreground hover:text-foreground transition-colors">
                Stationery
              </Link>
              <Link to="/student" className="text-muted-foreground hover:text-foreground transition-colors">
                My Orders
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            {storeName ? (
              <span className="hidden md:inline max-w-[200px] truncate text-xs text-muted-foreground">
                {storeName}
              </span>
            ) : null}
            <CartDrawer />
            <Link
              to="/student"
              className="flex items-center justify-center size-9 rounded-xl border border-input bg-background/80 text-foreground transition-colors hover:bg-accent"
              title="Student Portal"
            >
              <User className="size-4" />
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 pb-24 pt-6">{children}</main>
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
