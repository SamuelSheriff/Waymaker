import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { CheckCircle2, Link2, MailCheck, RefreshCw, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import {
  getAccountUser,
  resendVerificationOtp,
  sendMagicLink,
  supabase,
  toAccountUser,
  verifyAccountOtp,
} from "@/lib/supabase";
import { resyncCloud } from "@/lib/sync";
import { useGoalStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/verify")({
  validateSearch: (search: Record<string, unknown>): { email?: string } => ({
    email: typeof search.email === "string" && search.email.trim() ? search.email : undefined,
  }),
  component: VerifyPage,
});

function VerifyPage() {
  const { email: initialEmail } = Route.useSearch();
  const navigate = useNavigate();
  const setName = useGoalStore((s) => s.setName);
  const setProfile = useGoalStore((s) => s.setProfile);
  const switchAccountWorkspace = useGoalStore((s) => s.switchAccountWorkspace);

  const [email, setEmail] = useState(initialEmail ?? "");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [sendingMagic, setSendingMagic] = useState(false);
  const [verified, setVerified] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [magicSent, setMagicSent] = useState(false);

  useEffect(() => {
    let active = true;
    const markVerified = (u: { id: string; username: string; emailVerified: boolean } | null) => {
      if (!active || !u || !u.emailVerified) return;
      setVerified(true);
      switchAccountWorkspace(u.id);
      setName(u.username);
      setProfile({ userId: u.id });
      void resyncCloud();
    };

    void getAccountUser().then(markVerified);

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      markVerified(toAccountUser(session?.user));
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [setName, setProfile, switchAccountWorkspace]);

  async function handleVerify(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await verifyAccountOtp({ email, token: code });
      if (res.error) {
        setErrorMsg(res.error);
        return;
      }
      setVerified(true);
      if (res.user) {
        switchAccountWorkspace(res.user.id);
        setName(res.user.username);
        setProfile({ userId: res.user.id });
      }
      void resyncCloud();
      toast("Email verified! Your account is active.");
      void navigate({ to: "/account" });
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    setErrorMsg(null);
    if (!email.trim()) {
      setErrorMsg("Enter your email address first so we can resend the code.");
      return;
    }
    setResending(true);
    try {
      const res = await resendVerificationOtp(email);
      if (res.error) {
        setErrorMsg(res.error);
        return;
      }
      toast("Verification email resent! Check your inbox (and spam folder).");
    } finally {
      setResending(false);
    }
  }

  async function handleMagicLink() {
    setErrorMsg(null);
    if (!email.trim()) {
      setErrorMsg("Enter your email address first.");
      return;
    }
    setSendingMagic(true);
    try {
      const res = await sendMagicLink(email);
      if (res.error) {
        setErrorMsg(res.error);
        return;
      }
      setMagicSent(true);
      toast("Magic link sent! Click the link in your email to sign in instantly.");
    } finally {
      setSendingMagic(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md space-y-6 pt-4">
      <header className="space-y-1">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sage">
          <MailCheck className="size-3.5" />
          <span>Account Verification</span>
        </div>
        <h1 className="font-display text-3xl font-medium tracking-tight italic">Verify your email</h1>
        <p className="text-sm text-muted-foreground">
          Enter the 6-digit verification code from your inbox, or click the confirmation link in your email.
        </p>
      </header>

      {verified ? (
        <div className="rounded-xl border border-sage/50 bg-secondary/30 p-6 text-center space-y-3">
          <CheckCircle2 className="size-10 text-sage mx-auto" />
          <h2 className="font-display text-xl font-medium">Account verified</h2>
          <p className="text-xs text-muted-foreground">
            Your Waymaker account is verified and synced across your devices.
          </p>
          <Button asChild className="w-full">
            <Link to="/account">Go to Account</Link>
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <form onSubmit={handleVerify} className="rounded-xl border border-border bg-card p-5 shadow-card space-y-4">
            <div className="grid gap-1.5">
              <Label htmlFor="verify-email">Email</Label>
              <Input
                id="verify-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="verify-code">Verification Code</Label>
              <Input
                id="verify-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
                className="font-mono tracking-widest text-center text-base"
                required
              />
            </div>

            {errorMsg && (
              <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {errorMsg}
              </div>
            )}

            <Button type="submit" className="w-full" disabled={loading}>
              <ShieldCheck className="size-4" />
              {loading ? "Verifying..." : "Verify & activate account"}
            </Button>
          </form>

          {/* Alternative methods */}
          <div className="rounded-xl border border-border bg-card/50 p-4 space-y-2.5">
            <p className="text-xs font-medium text-muted-foreground">Didn&apos;t get the code?</p>

            <Button
              type="button"
              variant="outline"
              className="w-full text-xs"
              onClick={handleResend}
              disabled={resending}
            >
              <RefreshCw className="size-3.5" />
              {resending ? "Resending..." : "Resend verification code"}
            </Button>

            {magicSent ? (
              <div className="rounded-lg border border-sage/40 bg-sage/10 px-3 py-2 text-xs text-sage">
                ✓ Magic link sent — check your inbox and click the link to sign in instantly.
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                className="w-full text-xs"
                onClick={handleMagicLink}
                disabled={sendingMagic}
              >
                <Link2 className="size-3.5" />
                {sendingMagic ? "Sending..." : "Send magic link instead"}
              </Button>
            )}

            <p className="text-[11px] text-muted-foreground leading-relaxed">
              Check your <strong>spam / junk folder</strong>. Emails may take a few minutes.
              The magic link option sends a one-click sign-in link to your inbox.
            </p>
          </div>
        </div>
      )}

      <p className="text-center text-xs text-muted-foreground">
        Already verified?{" "}
        <Link to="/login" className="font-medium text-foreground underline underline-offset-4 hover:text-sage">
          Sign in
        </Link>
      </p>
    </div>
  );
}
