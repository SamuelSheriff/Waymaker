import { useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Eye, EyeOff, Sparkles, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { signUpWithAccount } from "@/lib/supabase";
import { resyncCloud, teardownCloudSync } from "@/lib/sync";
import { useGoalStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/register")({ component: RegisterPage });

function RegisterPage() {
  const navigate = useNavigate();
  const setName = useGoalStore((s) => s.setName);
  const setProfile = useGoalStore((s) => s.setProfile);

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await signUpWithAccount({ username, email, password });
      if (res.error) {
        setErrorMsg(res.error);
        return;
      }

      // New account should start clean locally. Tear down any active sync first
      // so this local reset cannot be interpreted as deletions to push.
      await teardownCloudSync();
      useGoalStore.getState().clearAllData();
      setName(username.trim());
      if (res.user) {
        setProfile({ userId: res.user.id });
      }

      if (res.needsVerification) {
        toast("Account created! Check your email for the verification code.");
        void navigate({ to: "/verify", search: { email: email.trim().toLowerCase() } });
      } else {
        void resyncCloud();
        toast("Account created and signed in!");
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
          <Sparkles className="size-3.5" />
          <span>New Account</span>
        </div>
        <h1 className="font-display text-3xl font-medium tracking-tight italic">Create account</h1>
        <p className="text-sm text-muted-foreground">
          Choose a username and password to back up and verify your Waymaker profile.
        </p>
      </header>

      <form onSubmit={handleSubmit} className="rounded-xl border border-border bg-card p-5 shadow-card space-y-4">
        <div className="grid gap-1.5">
          <Label htmlFor="reg-username">Username</Label>
          <Input
            id="reg-username"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="e.g. samuel"
            minLength={2}
            required
          />
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="reg-email">Email (for verification)</Label>
          <Input
            id="reg-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
          />
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="reg-password">Password</Label>
          <div className="relative">
            <Input
              id="reg-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              minLength={6}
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

        <div className="grid gap-1.5">
          <Label htmlFor="reg-confirm">Confirm Password</Label>
          <Input
            id="reg-confirm"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter your password"
            minLength={6}
            required
          />
        </div>

        {errorMsg && (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {errorMsg}
          </div>
        )}

        <Button type="submit" className="w-full" disabled={loading}>
          <UserPlus className="size-4" />
          {loading ? "Creating account..." : "Register & send verification"}
        </Button>
      </form>

      <p className="text-center text-xs text-muted-foreground">
        Already have an account?{" "}
        <Link to="/login" className="font-medium text-foreground underline underline-offset-4 hover:text-sage">
          Sign in
        </Link>
      </p>
    </div>
  );
}
