import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  Bell,
  CheckCircle2,
  Cloud,
  Download,
  KeyRound,
  LogIn,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import {
  getAccountUser,
  signOutAccount,
  signOutOtherSessions,
  updateAccountPassword,
  type AccountUser,
  deleteAllCloudData,
} from "@/lib/supabase";
import { ensureNotifyPermission, sendNotification } from "@/lib/reminders";
import {
  disablePushReminders,
  enablePushReminders,
  getDevicePushSubscription,
  getPushSupport,
  type PushSupport,
} from "@/lib/push";
import {
  getCloudSyncStatus,
  initCloudSync,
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
  const exportSnapshot = useGoalStore((s) => s.exportSnapshot);
  const setName = useGoalStore((s) => s.setName);
  const setProfile = useGoalStore((s) => s.setProfile);

  const [user, setUser] = useState<AccountUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [displayName, setDisplayName] = useState(profile.name);
  const [newPassword, setNewPassword] = useState("");
  const [updatingPw, setUpdatingPw] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmSignOutOthers, setConfirmSignOutOthers] = useState(false);
  const [signingOutOthers, setSigningOutOthers] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | "unsupported" | "checking"
  >("checking");
  const [pushSupport, setPushSupport] = useState<PushSupport>("unsupported");
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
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

  useEffect(() => setDisplayName(profile.name), [profile.name]);

  useEffect(() => {
    setNotificationPermission(
      typeof window !== "undefined" && "Notification" in window
        ? Notification.permission
        : "unsupported",
    );
  }, []);

  useEffect(() => {
    const support = getPushSupport();
    setPushSupport(support);
    if (support === "unsupported") return;
    let active = true;
    void getDevicePushSubscription()
      .then((subscription) => {
        if (active) setPushEnabled(Boolean(subscription));
      })
      .catch((error) => {
        console.warn("[Push] Could not read this device subscription:", error);
      });
    return () => {
      active = false;
    };
  }, []);

  function handleUpdateDisplayName(e: FormEvent) {
    e.preventDefault();
    setName(displayName.trim());
    toast("Display name saved.");
  }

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
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not update your password.");
    } finally {
      setUpdatingPw(false);
    }
  }

  async function handleSignOut() {
    // Stop cloud sync before clearing local state so sign-out doesn't
    // propagate an empty workspace as deletions to the account.
    await teardownCloudSync();
    const result = await signOutAccount();
    if (result.error) {
      await initCloudSync();
      toast(result.error);
      return;
    }
    setProfile({ userId: undefined });
    setName("");
    setUser(null);
    toast("Signed out");
    void navigate({ to: "/login" });
  }

  async function handleSignOutOtherSessions() {
    setSigningOutOthers(true);
    try {
      const result = await signOutOtherSessions();
      if (result.error) {
        toast(result.error);
        return;
      }
      setConfirmSignOutOthers(false);
      toast("Other sessions signed out.");
    } finally {
      setSigningOutOthers(false);
    }
  }

  async function handleEnableNotifications() {
    try {
      const granted = await ensureNotifyPermission();
      const permission =
        typeof window !== "undefined" && "Notification" in window
          ? Notification.permission
          : "unsupported";
      setNotificationPermission(permission);
      if (!granted) {
        toast(
          permission === "denied"
            ? "Notifications are blocked. Allow them in your browser or device settings."
            : "Notifications are not available in this browser.",
        );
        return;
      }

      const sent = await sendNotification("Waymaker test", {
        body: "Notifications are enabled on this device.",
        icon: "/icon-192.png",
      });
      toast(
        sent
          ? "Test notification sent."
          : "Waymaker could not display a notification on this device.",
      );
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not test notifications.");
    }
  }

  async function handleTogglePush() {
    setPushBusy(true);
    try {
      if (pushEnabled) {
        await disablePushReminders();
        setPushEnabled(false);
        toast("Reminders disabled for this device.");
      } else {
        await enablePushReminders();
        setPushEnabled(true);
        setNotificationPermission(Notification.permission);
        toast("This device is set up for push reminders.");
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not update push settings.");
    } finally {
      setPushBusy(false);
    }
  }

  function downloadBackup() {
    const snapshot = exportSnapshot();
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `waymaker-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast("Backup downloaded. It does not include your AI API key.");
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
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Identity & Sync
        </p>
        <h1 className="mt-1 font-display text-3xl font-medium tracking-tight italic">Account</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your profile, sign-in security, notifications, and cloud sync.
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
                <Badge
                  variant="outline"
                  className="gap-1 shrink-0 border-amber-500/50 text-amber-500"
                >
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

          <form
            onSubmit={handleUpdateDisplayName}
            className="rounded-xl border border-border bg-card p-5 shadow-card space-y-3"
          >
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <UserRound className="size-3.5 text-sage" />
              <span>Profile</span>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="account-display-name">Display name</Label>
              <Input
                id="account-display-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={80}
                placeholder="What Waymaker should call you"
              />
            </div>
            <p className="text-xs text-muted-foreground">
              This personalizes Waymaker and does not change your sign-in username.
            </p>
            <Button type="submit" variant="secondary" size="sm">
              Save display name
            </Button>
          </form>

          <form
            onSubmit={handleUpdatePassword}
            className="rounded-xl border border-border bg-card p-5 shadow-card space-y-3"
          >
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
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <ShieldCheck className="size-3.5 text-sage" />
                <span>Session security</span>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={signingOutOthers}
                onClick={() => setConfirmSignOutOthers(true)}
              >
                {signingOutOthers ? "Signing out..." : "Sign out other devices"}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Revoke other active Waymaker sessions while keeping this device signed in.
            </p>
          </section>

          <section className="rounded-xl border border-border bg-card p-5 shadow-card space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <Bell className="size-3.5 text-sage" />
                <span>Notifications</span>
              </div>
              <span className="text-xs font-medium capitalize text-foreground">
                {notificationPermission}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Push reminders can arrive while Waymaker is closed after the Supabase sender and VAPID
              keys are configured. On iPhone or iPad, install Waymaker to your Home Screen first.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant={pushEnabled ? "secondary" : "outline"}
                disabled={pushBusy || (pushSupport !== "available" && !pushEnabled)}
                onClick={handleTogglePush}
              >
                <Bell className="size-3.5" />
                {pushBusy
                  ? "Saving..."
                  : pushEnabled
                    ? "Disable on this device"
                    : pushSupport === "not_configured"
                      ? "Push setup required"
                      : pushSupport === "unsupported"
                        ? "Push not supported"
                        : "Enable push reminders"}
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={handleEnableNotifications}>
                Test notification
              </Button>
            </div>
          </section>

          <section className="rounded-xl border border-border bg-card p-5 shadow-card space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <Download className="size-3.5 text-sage" />
              <span>Privacy &amp; data</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Download a portable backup of your Waymaker workspace. Keep the file private; it may
              contain personal, wellness, and financial details. API keys are excluded.
            </p>
            <Button type="button" size="sm" variant="outline" onClick={downloadBackup}>
              <Download className="size-3.5" />
              Download backup
            </Button>
          </section>

          <section className="rounded-xl border border-border bg-card p-5 shadow-card space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <Trash2 className="size-3.5 text-destructive" />
              <span>Workspace Data</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Permanently clears your marks, boards, tasks, wellness logs, and finance records from
              this workspace. Your sign-in account remains active.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-destructive border-destructive/40 hover:bg-destructive/10"
              onClick={() => setConfirmClear(true)}
            >
              <Trash2 className="size-3.5" />
              Clear workspace data
            </Button>
          </section>

          <p className="text-center text-xs text-muted-foreground">
            Deleting your sign-in account is not available in the app yet.
          </p>

          <Button
            type="button"
            variant="outline"
            className="w-full text-destructive"
            onClick={handleSignOut}
          >
            <LogOut className="size-4" />
            Sign out
          </Button>

          <AlertDialog open={confirmClear} onOpenChange={setConfirmClear}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Clear all workspace data?</AlertDialogTitle>
                <AlertDialogDescription>
                  This permanently deletes {goalsCount} marks, your boards, tasks, wellness logs,
                  and finance records from your cloud workspace. Your sign-in account will remain.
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
          <AlertDialog open={confirmSignOutOthers} onOpenChange={setConfirmSignOutOthers}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Sign out other devices?</AlertDialogTitle>
                <AlertDialogDescription>
                  Other active Waymaker sessions will need to sign in again. This device stays
                  signed in.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={(event) => {
                    event.preventDefault();
                    void handleSignOutOtherSessions();
                  }}
                  disabled={signingOutOthers}
                >
                  Sign out other devices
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
              Your marks are saved on this device. Sign in or create a verified account to access
              them anywhere with your username and password.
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
