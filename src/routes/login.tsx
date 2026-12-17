import { useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Eye, EyeOff, KeyRound, LogIn, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { signInWithUsernameOrEmail } from "@/lib/supabase";
import { resyncCloud } from "@/lib/sync";
import { useGoalStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/login")({ component: LoginPage });

function LoginPage() {
  const navigate = useNavigate();
  const setName = useGoalStore((s) => s.setName);
  const setProfile = useGoalStore((s) => s.setProfile);
  const switchAccountWorkspace = useGoalStore((s) => s.switchAccountWorkspace);

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setUnverifiedEmail(null);
    setLoading(true);

    try {
      const res = await signInWithUsernameOrEmail({ identifier, password });
      if (res.error) {
        setErrorMsg(res.error);
        if (res.needsVerification && res.email) {
          setUnverifiedEmail(res.email);
        }
        return;
      }

      if (res.user) {
        switchAccountWorkspace(res.user.id);
        setName(res.user.username);
        setProfile({ userId: res.user.id });
        void resyncCloud();
        toast(`Welcome back, ${res.user.username}!`);
        void navigate({ to: "/account" });
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md space-y-6 pt-4">
      <header className="space-y-1">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sage">
          <KeyRound className="size-3.5" />
          <span>Waymaker Account</span>
        </div>
        <h1 className="font-display text-3xl font-medium tracking-tight italic">Sign in</h1>
        <p className="text-sm text-muted-foreground">
          Log in with your username or email to sync your marks across devices.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="rounded-xl border border-border bg-card p-5 shadow-card space-y-4">
        <div className="grid gap-1.5">
          <Label htmlFor="login-identifier">Username or Email</Label>
          <Input
            id="login-identifier"
            autoComplete="username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="samuel or you@example.com"
            required
          />
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="login-password">Password</Label>
          <div className="relative">
            <Input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="pr-10"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-xs text-destructive space-y-2">
            <p>{errorMsg}</p>
            {unverifiedEmail && (
              <Button asChild size="sm" variant="outline" className="h-7 text-xs">
                <Link to="/verify" search={{ email: unverifiedEmail }}>
                  <ShieldCheck className="size-3.5" />
                  Verify email now
                </Link>
              </Button>
            )}
          </div>
        )}

        <Button type="submit" className="w-full" disabled={loading}>
          <LogIn className="size-4" />
          {loading ? "Signing in..." : "Sign in"}
        </Button>
      </form>

      <div className="flex flex-col gap-2 text-center text-xs text-muted-foreground">
        <p>
          New to Waymaker?{" "}
          <Link to="/register" className="font-medium text-foreground underline underline-offset-4 hover:text-sage">
            Create an account
          </Link>
        </p>
        <p>
          Have a verification code?{" "}
          <Link
            to="/verify"
            search={{ email: undefined }}
            className="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-4 hover:text-sage"
          >
            Verify account
            <ArrowRight className="size-3" />
          </Link>
        </p>
      </div>
    </div>
  );
}
