import { supabase, TABLES } from "./supabase";

const VAPID_PUBLIC_KEY = import.meta.env.VITE_WEB_PUSH_PUBLIC_KEY?.trim() ?? "";

export type PushSupport = "unsupported" | "not_configured" | "available";

export function getPushSupport(): PushSupport {
  if (
    typeof window === "undefined" ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    !("Notification" in window)
  ) {
    return "unsupported";
  }
  return VAPID_PUBLIC_KEY ? "available" : "not_configured";
}

function applicationServerKey(value: string): ArrayBuffer {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const buffer = new ArrayBuffer(raw.length);
  const bytes = new Uint8Array(buffer);
  for (let index = 0; index < raw.length; index += 1) {
    bytes[index] = raw.charCodeAt(index);
  }
  return buffer;
}

async function currentAccountId(): Promise<string> {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw new Error(error.message);
  const user = data.session?.user;
  if (!user || user.is_anonymous) {
    throw new Error("Sign in to enable reminders on this device.");
  }
  return user.id;
}

export async function getDevicePushSubscription(): Promise<PushSubscription | null> {
  if (
    typeof window === "undefined" ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window)
  ) {
    return null;
  }
  const registration = await navigator.serviceWorker.ready;
  return registration.pushManager.getSubscription();
}

export async function enablePushReminders(): Promise<void> {
  if (getPushSupport() !== "available") {
    throw new Error("Push reminders are not configured for this app yet.");
  }

  const userId = await currentAccountId();
  const permission =
    Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("Allow notifications in your browser or device settings to continue.");
  }

  const registration = await navigator.serviceWorker.ready;
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey(VAPID_PUBLIC_KEY),
    }));
  const serialized = subscription.toJSON();
  if (!serialized.endpoint || !serialized.keys?.auth || !serialized.keys.p256dh) {
    throw new Error("This device returned an incomplete push subscription.");
  }

  const { error } = await supabase.from(TABLES.PUSH_SUBSCRIPTIONS).upsert(
    {
      user_id: userId,
      endpoint: serialized.endpoint,
      subscription: serialized,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,endpoint" },
  );
  if (error) {
    throw new Error(`Could not save this device for reminders: ${error.message}`);
  }
}

export async function disablePushReminders(): Promise<void> {
  const subscription = await getDevicePushSubscription();
  if (!subscription) return;

  const userId = await currentAccountId();
  const { error } = await supabase
    .from(TABLES.PUSH_SUBSCRIPTIONS)
    .delete()
    .eq("user_id", userId)
    .eq("endpoint", subscription.endpoint);
  if (error) {
    throw new Error(`Could not remove this device: ${error.message}`);
  }

  const unsubscribed = await subscription.unsubscribe();
  if (!unsubscribed) {
    throw new Error(
      "The subscription was removed from your account but the browser could not disable it.",
    );
  }
}
