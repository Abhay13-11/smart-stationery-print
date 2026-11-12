import { createFileRoute, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard,
  ListOrdered,
  Receipt,
  IndianRupee,
  Printer,
  Settings,
  ScrollText,
  QrCode,
  LogOut,
  Loader2,
  ShoppingBag,
  Package,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { claimAdminRole, getAdminSession } from "@/lib/admin.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin")({
  component: AdminLayout,
});

type NavItem = { to: string; label: string; icon: typeof LayoutDashboard; exact?: boolean };

const NAV: NavItem[] = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { to: "/admin/queue", label: "Print Queue", icon: ListOrdered },
  { to: "/admin/orders", label: "Print Orders", icon: Receipt },
  { to: "/admin/stationery", label: "Stationery Orders", icon: ShoppingBag },
  { to: "/admin/inventory", label: "Inventory & Stock", icon: Package },
  { to: "/admin/pricing", label: "Pricing", icon: IndianRupee },
  { to: "/admin/printer", label: "Printer & Diagnostics", icon: Printer },
  { to: "/admin/settings", label: "Settings", icon: Settings },
  { to: "/admin/logs", label: "Logs", icon: ScrollText },
  { to: "/admin/qr", label: "QR Code", icon: QrCode },
];

function AdminLayout() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { data: session, isLoading, refetch } = useQuery({
    queryKey: ["admin-session"],
    queryFn: () => getAdminSession(),
  });

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  if (!session?.isStaff) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="surface w-full max-w-sm p-6 text-center">
          <h1 className="font-display text-xl font-bold">
            {session?.anyAdminExists ? "No access" : "Set up this print station"}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {session?.anyAdminExists
              ? "This account is not a SmartPrint operator. Ask the store administrator for access."
              : "You're the first user here. Claim the administrator role to manage this station."}
          </p>
          {!session?.anyAdminExists ? (
            <Button
              className="mt-5 h-12 w-full rounded-xl"
              onClick={async () => {
                try {
                  await claimAdminRole();
                  await refetch();
                  toast.success("You are now the administrator.");
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : "Could not claim the role.");
                }
              }}
            >
              Become administrator
            </Button>
          ) : null}
          <Button variant="ghost" className="mt-2 w-full" onClick={signOut}>
            Sign out
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="hidden w-60 shrink-0 flex-col bg-sidebar p-4 text-sidebar-foreground lg:flex">
        <div className="flex items-center gap-2 px-2 py-3">
          <span className="flex size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
            <Printer className="size-4" />
          </span>
          <span className="font-display text-lg font-bold">SmartPrint</span>
        </div>
        <nav className="mt-4 flex-1 space-y-1">
          {NAV.map((item) => {
            const active = item.exact ? pathname === item.to : pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-sidebar-primary text-sidebar-primary-foreground"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent",
                )}
              >
                <item.icon className="size-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-sidebar-border pt-3">
          <p className="truncate px-3 text-xs text-sidebar-foreground/60">{session.email}</p>
          <button
            onClick={signOut}
            className="mt-2 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-sidebar-accent"
          >
            <LogOut className="size-4" /> Sign out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex gap-1 overflow-x-auto border-b border-border bg-card px-3 py-2 lg:hidden">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                "whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium",
                (item.exact ? pathname === item.to : pathname.startsWith(item.to))
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground",
              )}
            >
              {item.label}
            </Link>
          ))}
        </div>
        <main className="min-w-0 flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
