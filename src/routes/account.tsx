import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { CheckCircle2, Cloud, KeyRound, LogIn, LogOut, ShieldAlert, ShieldCheck, Trash2, UserPlus, UserRound } from "lucide-react";
import { toast } from "sonner";
import {
  getAccountUser,
  signOutAccount,
  updateAccountPassword,
  type AccountUser,
  deleteAllCloudData,
} from "@/lib/supabase";
import {
  getCloudSyncStatus,
  resyncCloud,
  subscribeCloudSyncStatus,
  teardownCloudSync,
  type CloudSyncStatus,
} from "@/lib/sync";
import { useGoalStore } from "@/lib/store";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/account")({ component: AccountPage });

function AccountPage() {
  const navigate = useNavigate();
  const profile = useGoalStore((s) => s.profile);
  const goalsCount = useGoalStore((s) => s.goals.length);
  const boardsCount = useGoalStore((s) => s.boards.length);
  const clearAllData = useGoalStore((s) => s.clearAllData);
  const setName = useGoalStore((s) => s.setName);
  const setProfile = useGoalStore((s) => s.setProfile);

  const [user, setUser] = useState<AccountUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [newPassword, setNewPassword] = useState("");
  const [updatingPw, setUpdatingPw] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>(getCloudSyncStatus());

  useEffect(() => {
    let active = true;
    void getAccountUser().then((u) => {
      if (!active) return;
      setUser(u);
      setChecking(false);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => subscribeCloudSyncStatus(setSyncStatus), []);

  async function handleUpdatePassword(e: FormEvent) {
    e.preventDefault();
    setUpdatingPw(true);
    try {
      const res = await updateAccountPassword(newPassword);
      if (res.error) {
        toast(res.error);
        return;
      }
      setNewPassword("");
      toast("Password updated!");
    } finally {
      setUpdatingPw(false);
    }
  }

  async function handleSignOut() {
    // Stop cloud sync before clearing local state so sign-out doesn't
    // propagate an empty workspace as deletions to the account.
    await teardownCloudSync();
    await signOutAccount();
    setProfile({ userId: undefined });
    setName("");
    setUser(null);
    toast("Signed out");
    void navigate({ to: "/login" });
  }

  async function handleClearAll() {
    const deleted = await deleteAllCloudData();
    if (!deleted) {
      toast("Cloud data could not be cleared. Try again after checking your connection.");
      return;
    }
    clearAllData();
    setConfirmClear(false);
    toast("Workspace cleared — ready for a fresh start");
  }

  return (
    <div className="mx-auto w-full max-w-xl space-y-6 pt-2">
      <header>
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Identity & Sync</p>
        <h1 className="mt-1 font-display text-3xl font-medium tracking-tight italic">Account</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your username, verification status, and cross-device cloud sync.
        </p>
      </header>

      {checking ? (
        <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          Checking account session...
        </div>
      ) : user ? (
        <>
          <section className="rounded-xl border border-border bg-card p-5 shadow-card space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-sage/20 border border-sage/40 text-sage">
                  <UserRound className="size-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-xl font-medium truncate">{user.username}</p>
                  <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                </div>
              </div>
              {user.emailVerified ? (
                <Badge variant="sage" className="gap-1 shrink-0">
                  <CheckCircle2 className="size-3" />
                  Verified
                </Badge>
              ) : (
                <Badge variant="outline" className="gap-1 shrink-0 border-amber-500/50 text-amber-500">
                  <ShieldAlert className="size-3" />
                  Unverified
                </Badge>
              )}
            </div>

            {!user.emailVerified && (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-xs">
                <span className="text-amber-200">Your email is not verified yet.</span>
                <Button asChild size="sm" variant="outline" className="h-7 text-xs shrink-0">
                  <Link to="/verify" search={{ email: user.email }}>
                    <ShieldCheck className="size-3.5" />
                    Verify now
                  </Link>
                </Button>
              </div>
            )}

            <div className="flex items-center justify-between rounded-lg border border-border/70 bg-secondary/25 px-3 py-2.5 text-xs">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Cloud className="size-4 text-sage" />
                <span>
                  {syncStatus === "syncing"
                    ? `Syncing ${goalsCount} marks & ${boardsCount} boards`
                    : syncStatus === "offline"
                      ? "Sync offline — changes stay on this device"
                      : `${goalsCount} marks & ${boardsCount} boards synced`}
                </span>
              </div>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 px-2 text-xs"
                disabled={syncStatus === "syncing"}
                onClick={async () => {
                  await resyncCloud();
                  toast(
                    getCloudSyncStatus() === "synced"
                      ? "Cloud sync complete"
                      : "Cloud sync unavailable",
                  );
                }}
              >
                Sync now
              </Button>
            </div>
          </section>

          <form onSubmit={handleUpdatePassword} className="rounded-xl border border-border bg-card p-5 shadow-card space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <KeyRound className="size-3.5 text-sage" />
              <span>Change Password</span>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="new-pw">New Password</Label>
              <Input
                id="new-pw"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 6 characters"
                minLength={6}
                required
              />
            </div>
            <Button type="submit" variant="secondary" size="sm" disabled={updatingPw}>
              {updatingPw ? "Updating..." : "Update password"}
            </Button>
          </form>

          <section className="rounded-xl border border-border bg-card p-5 shadow-card space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <Trash2 className="size-3.5 text-destructive" />
              <span>Workspace Data</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Start with a clean slate by removing all existing marks, check-in logs, and visual boards from your account.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-destructive border-destructive/40 hover:bg-destructive/10"
              onClick={() => setConfirmClear(true)}
            >
              <Trash2 className="size-3.5" />
              Clear all marks &amp; boards
            </Button>
          </section>

          <Button type="button" variant="outline" className="w-full text-destructive" onClick={handleSignOut}>
            <LogOut className="size-4" />
            Sign out
          </Button>

          <AlertDialog open={confirmClear} onOpenChange={setConfirmClear}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Clear all marks &amp; boards?</AlertDialogTitle>
                <AlertDialogDescription>
                  This permanently deletes all {goalsCount} marks and your visual boards so you can start fresh.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground"
                  onClick={() => {
                    void handleClearAll();
                  }}
                >
                  Clear everything
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      ) : (
        <section className="rounded-xl border border-border bg-card p-6 shadow-card space-y-4">
          <div className="space-y-1">
            <p className="font-display text-xl font-medium">
              {profile.name ? `Guest mode (${profile.name})` : "Not signed in"}
            </p>
            <p className="text-sm text-muted-foreground">
              Your marks are saved on this device. Sign in or create a verified account to access them anywhere with your username and password.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <Button asChild>
              <Link to="/login">
                <LogIn className="size-4" />
                Sign in
              </Link>
            </Button>
            <Button asChild variant="secondary">
              <Link to="/register">
                <UserPlus className="size-4" />
                Create account
              </Link>
            </Button>
          </div>
          <div className="pt-1 text-center">
            <Link
              to="/verify"
              search={{ email: undefined }}
              className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              Already registered? Enter verification code
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
