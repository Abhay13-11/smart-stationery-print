import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, Lock, User, ShieldAlert, ArrowLeft } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign In / Register — Smart Stationery Print" },
      { name: "description", content: "Sign in to your student portal or access staff management." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [roleTab, setRoleTab] = useState<"student" | "staff">("student");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        if (roleTab === "staff") {
          navigate({ to: "/admin", replace: true });
        } else {
          navigate({ to: "/student", replace: true });
        }
      }
    });
  }, [navigate, roleTab]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName.trim() },
            emailRedirectTo: `${window.location.origin}/${roleTab === "staff" ? "admin" : "student"}`,
          },
        });
        if (error) throw error;
        toast.success("Account created successfully! Signing you in…");
      }

      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;

      if (roleTab === "staff") {
        navigate({ to: "/admin", replace: true });
      } else {
        navigate({ to: "/student", replace: true });
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Authentication failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-8">
      <div className="surface w-full max-w-md p-6 rounded-2xl border border-border shadow-lg">
        <div className="flex items-center justify-between mb-4">
          <Button variant="ghost" size="sm" asChild className="rounded-lg text-xs">
            <Link to="/">
              <ArrowLeft className="size-3.5 mr-1" /> Home
            </Link>
          </Button>

          <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
            Smart Stationery Print
          </span>
        </div>

        {/* Tab Selection */}
        <div className="grid grid-cols-2 p-1 bg-muted rounded-xl mb-6">
          <button
            type="button"
            onClick={() => {
              setRoleTab("student");
              setMode("signin");
            }}
            className={`py-2 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
              roleTab === "student" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <User className="size-3.5" /> Student Portal
          </button>
          <button
            type="button"
            onClick={() => {
              setRoleTab("staff");
              setMode("signin");
            }}
            className={`py-2 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
              roleTab === "staff" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Lock className="size-3.5" /> Staff Desk
          </button>
        </div>

        <div className="mb-5">
          <h1 className="font-display text-xl font-bold">
            {roleTab === "student"
              ? mode === "signin"
                ? "Student Sign In"
                : "Create Student Account"
              : "Stationery Staff Login"}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {roleTab === "student"
              ? "Access your order history, queue tracking and saved documents."
              : "Restricted staff area for order dispatch, queue monitoring and shop inventory."}
          </p>
        </div>

        <form onSubmit={submit} className="space-y-4">
          {mode === "signup" && roleTab === "student" && (
            <div>
              <Label htmlFor="authName" className="text-xs">Your Full Name</Label>
              <Input
                id="authName"
                required
                placeholder="e.g. Aryan Singh"
                className="mt-1 h-11 rounded-xl"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
          )}

          <div>
            <Label htmlFor="authEmail" className="text-xs">Email Address</Label>
            <Input
              id="authEmail"
              type="email"
              required
              autoComplete="email"
              placeholder="you@college.edu"
              className="mt-1 h-11 rounded-xl"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <Label htmlFor="authPassword" className="text-xs">Password</Label>
            <Input
              id="authPassword"
              type="password"
              required
              minLength={6}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              className="mt-1 h-11 rounded-xl"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <Button type="submit" className="h-11 w-full rounded-xl text-sm font-semibold" disabled={busy}>
            {busy ? (
              <Loader2 className="size-4 animate-spin" />
            ) : mode === "signin" ? (
              roleTab === "student" ? "Sign In to Student Account" : "Sign In to Staff Desk"
            ) : (
              "Create Account"
            )}
          </Button>

          {roleTab === "student" && (
            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
                className="text-xs text-primary font-semibold hover:underline"
              >
                {mode === "signin" ? "Don't have an account? Sign up" : "Already have an account? Sign in"}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
