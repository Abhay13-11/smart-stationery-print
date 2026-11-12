import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { User, Printer, ShoppingBag, Clock, CheckCircle2, ChevronRight, LogOut, Loader2, Edit2 } from "lucide-react";

import { StudentShell } from "@/components/smartprint/Shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { getStudentDashboard, updateStudentProfile } from "@/lib/student.functions";
import { formatMoney } from "@/lib/printing";

export const Route = createFileRoute("/student")({
  head: () => ({
    meta: [
      { title: "Student Portal — My Orders & Profile" },
      { name: "description", content: "View your campus print history, stationery purchases and profile." },
    ],
  }),
  component: StudentPortalPage,
});

function StudentPortalPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [sessionUser, setSessionUser] = useState<any>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [tab, setTab] = useState<"print" | "stationery">("print");
  const [editingProfile, setEditingProfile] = useState(false);

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [studentId, setStudentId] = useState("");
  const [department, setDepartment] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSessionUser(data.session?.user ?? null);
      setCheckingAuth(false);
    });
  }, []);

  const { data: dashboard, isLoading } = useQuery({
    queryKey: ["student-dashboard"],
    queryFn: () => getStudentDashboard(),
    enabled: Boolean(sessionUser),
  });

  useEffect(() => {
    if (dashboard?.profile) {
      setFullName(dashboard.profile.full_name || "");
      setPhone(dashboard.profile.phone || "");
      setStudentId(dashboard.profile.student_id || "");
      setDepartment(dashboard.profile.department || "");
    }
  }, [dashboard]);

  const saveProfile = useMutation({
    mutationFn: async () => {
      return updateStudentProfile({
        data: {
          fullName,
          phone,
          studentId,
          department,
        },
      });
    },
    onSuccess: () => {
      toast.success("Profile updated successfully!");
      setEditingProfile(false);
      queryClient.invalidateQueries({ queryKey: ["student-dashboard"] });
    },
    onError: (err: any) => toast.error(err.message || "Failed to update profile"),
  });

  async function handleSignOut() {
    await supabase.auth.signOut();
    setSessionUser(null);
    queryClient.clear();
    toast.success("Signed out successfully.");
  }

  if (checkingAuth) {
    return (
      <StudentShell>
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="size-6 animate-spin text-primary" />
        </div>
      </StudentShell>
    );
  }

  if (!sessionUser) {
    return (
      <StudentShell>
        <div className="surface max-w-md mx-auto p-8 rounded-2xl text-center space-y-4">
          <div className="size-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto">
            <User className="size-7" />
          </div>
          <h2 className="font-display text-xl font-bold">Student Account Portal</h2>
          <p className="text-sm text-muted-foreground">
            Sign in to track your print queue jobs, review past print receipts, and manage stationery orders.
          </p>
          <div className="pt-2 flex flex-col gap-2.5">
            <Button asChild className="rounded-xl h-11">
              <Link to="/auth">Sign In / Register</Link>
            </Button>
            <Button variant="outline" asChild className="rounded-xl h-11">
              <Link to="/print">Start Guest Print</Link>
            </Button>
          </div>
        </div>
      </StudentShell>
    );
  }

  return (
    <StudentShell>
      <div className="space-y-6">
        {/* Profile Card */}
        <div className="surface p-6 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="size-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center font-bold text-xl">
              {fullName ? fullName.charAt(0).toUpperCase() : sessionUser.email?.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-lg font-bold">{fullName || "Student Account"}</h1>
                <span className="rounded-md bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                  {studentId || "Student"}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">{sessionUser.email}</p>
              {department && <p className="text-xs text-muted-foreground mt-0.5">{department}</p>}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEditingProfile(!editingProfile)}
              className="rounded-xl text-xs gap-1.5"
            >
              <Edit2 className="size-3.5" /> {editingProfile ? "Cancel" : "Edit Profile"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleSignOut}
              className="rounded-xl text-xs text-destructive hover:bg-destructive/10 gap-1.5"
            >
              <LogOut className="size-3.5" /> Sign Out
            </Button>
          </div>
        </div>

        {/* Profile Editor */}
        {editingProfile && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveProfile.mutate();
            }}
            className="surface p-6 rounded-2xl space-y-4 animate-in fade-in"
          >
            <h3 className="font-display text-sm font-bold">Edit Profile Details</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="sName">Full Name</Label>
                <Input
                  id="sName"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 h-10 rounded-xl"
                />
              </div>
              <div>
                <Label htmlFor="sRoll">Student ID / Roll Number</Label>
                <Input
                  id="sRoll"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  className="mt-1 h-10 rounded-xl"
                />
              </div>
              <div>
                <Label htmlFor="sPhone">Phone Number</Label>
                <Input
                  id="sPhone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1 h-10 rounded-xl"
                />
              </div>
              <div>
                <Label htmlFor="sDept">Department / Year</Label>
                <Input
                  id="sDept"
                  placeholder="e.g. Computer Science, 3rd Year"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="mt-1 h-10 rounded-xl"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setEditingProfile(false)} className="rounded-xl">
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={saveProfile.isPending} className="rounded-xl">
                {saveProfile.isPending ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </form>
        )}

        {/* Orders Section */}
        <div>
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex gap-2">
              <Button
                variant={tab === "print" ? "default" : "ghost"}
                size="sm"
                onClick={() => setTab("print")}
                className="rounded-xl text-xs font-semibold gap-1.5"
              >
                <Printer className="size-3.5" /> Print Orders ({(dashboard?.printOrders ?? []).length})
              </Button>
              <Button
                variant={tab === "stationery" ? "default" : "ghost"}
                size="sm"
                onClick={() => setTab("stationery")}
                className="rounded-xl text-xs font-semibold gap-1.5"
              >
                <ShoppingBag className="size-3.5" /> Stationery Orders ({(dashboard?.stationeryOrders ?? []).length})
              </Button>
            </div>

            <Button asChild size="sm" className="rounded-xl text-xs">
              {tab === "print" ? <Link to="/print">New Print</Link> : <Link to="/stationery">Buy Stationery</Link>}
            </Button>
          </div>

          <div className="mt-4 space-y-3">
            {tab === "print" ? (
              (dashboard?.printOrders ?? []).length === 0 ? (
                <div className="surface p-8 text-center rounded-2xl">
                  <Printer className="mx-auto size-8 text-muted-foreground/50" />
                  <p className="mt-2 text-sm text-muted-foreground">No print orders found.</p>
                  <Button asChild size="sm" className="mt-4 rounded-xl">
                    <Link to="/print">Upload & Print PDF</Link>
                  </Button>
                </div>
              ) : (
                dashboard?.printOrders.map((order: any) => (
                  <Link
                    key={order.id}
                    to="/t/$token"
                    params={{ token: order.access_token }}
                    className="surface block p-4 rounded-2xl border border-border hover:border-primary/50 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="size-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                          <Printer className="size-4" />
                        </div>
                        <div>
                          <p className="font-display text-sm font-bold">{order.order_number}</p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(order.created_at).toLocaleDateString()} · {formatMoney(Number(order.total_amount))}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            order.status === "COMPLETED"
                              ? "bg-success/15 text-success"
                              : order.status === "FAILED"
                                ? "bg-destructive/15 text-destructive"
                                : "bg-primary/15 text-primary"
                          }`}
                        >
                          {order.status}
                        </span>
                        <ChevronRight className="size-4 text-muted-foreground" />
                      </div>
                    </div>
                  </Link>
                ))
              )
            ) : (dashboard?.stationeryOrders ?? []).length === 0 ? (
              <div className="surface p-8 text-center rounded-2xl">
                <ShoppingBag className="mx-auto size-8 text-muted-foreground/50" />
                <p className="mt-2 text-sm text-muted-foreground">No stationery orders found.</p>
                <Button asChild size="sm" className="mt-4 rounded-xl">
                  <Link to="/stationery">Browse Stationery Catalogue</Link>
                </Button>
              </div>
            ) : (
              dashboard?.stationeryOrders.map((order: any) => (
                <Link
                  key={order.id}
                  to="/so/$token"
                  params={{ token: order.access_token }}
                  className="surface block p-4 rounded-2xl border border-border hover:border-primary/50 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="size-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                        <ShoppingBag className="size-4" />
                      </div>
                      <div>
                        <p className="font-display text-sm font-bold">{order.order_number}</p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(order.created_at).toLocaleDateString()} · {formatMoney(Number(order.total_amount))}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          order.status === "READY_FOR_PICKUP" || order.status === "COMPLETED"
                            ? "bg-success/15 text-success"
                            : order.status === "CANCELLED"
                              ? "bg-destructive/15 text-destructive"
                              : "bg-primary/15 text-primary"
                        }`}
                      >
                        {order.status}
                      </span>
                      <ChevronRight className="size-4 text-muted-foreground" />
                    </div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    </StudentShell>
  );
}
