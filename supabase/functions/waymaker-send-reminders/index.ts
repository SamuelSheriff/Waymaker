import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

type PushSubscriptionRow = {
  id: string;
  user_id: string;
  endpoint: string;
  subscription: {
    endpoint: string;
    expirationTime?: number | null;
    keys: { p256dh: string; auth: string };
  };
  timezone: string;
};

type GoalRow = {
  id: string;
  user_id: string;
  title: string;
  status: string;
  reminder: {
    enabled?: boolean;
    time?: string;
    days?: number[];
  } | null;
};

type TaskRow = {
  user_id: string;
  data: { items?: unknown } | null;
};

type ReminderTask = {
  id: string;
  title: string;
  remindAt: string | null;
  completedAt: string | null;
};

const response = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

async function loadAll<T>(db: ReturnType<typeof createClient>, table: string, columns: string) {
  const rows: T[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await db
      .from(table)
      .select(columns)
      .range(offset, offset + 499);
    if (error) throw new Error(`Could not read ${table}: ${error.message}`);
    const page = (data ?? []) as T[];
    rows.push(...page);
    if (page.length < 500) return rows;
  }
}

function isReminderTask(value: unknown): value is ReminderTask {
  if (!value || typeof value !== "object") return false;
  const task = value as Record<string, unknown>;
  return (
    typeof task.id === "string" &&
    typeof task.title === "string" &&
    (typeof task.remindAt === "string" || task.remindAt === null) &&
    (typeof task.completedAt === "string" || task.completedAt === null)
  );
}

function localClock(now: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const weekdays: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return {
    weekday: weekdays[values.weekday],
    date: `${values.year}-${values.month}-${values.day}`,
    time: `${values.hour}:${values.minute}`,
  };
}

async function sendOnce(
  db: ReturnType<typeof createClient>,
  subscription: PushSubscriptionRow,
  reminderKey: string,
) {
  const { error: claimError } = await db.from("waymaker_push_deliveries").insert({
    subscription_id: subscription.id,
    reminder_key: reminderKey,
  });
  if (claimError?.code === "23505") return "duplicate" as const;
  if (claimError) throw new Error(`Could not claim reminder delivery: ${claimError.message}`);

  try {
    await webpush.sendNotification(
      subscription.subscription,
      JSON.stringify({
        title: "Waymaker reminder",
        body: "You have a reminder due. Open Waymaker to view it.",
        tag: reminderKey,
      }),
    );
    return "sent" as const;
  } catch (error) {
    const statusCode =
      typeof error === "object" && error !== null && "statusCode" in error
        ? Number(error.statusCode)
        : 0;
    if (statusCode === 404 || statusCode === 410) {
      const { error: deleteError } = await db
        .from("waymaker_push_subscriptions")
        .delete()
        .eq("id", subscription.id);
      if (deleteError) {
        console.error("[push] Could not remove expired subscription:", deleteError.message);
      }
      return "expired" as const;
    }

    const { error: releaseError } = await db
      .from("waymaker_push_deliveries")
      .delete()
      .eq("subscription_id", subscription.id)
      .eq("reminder_key", reminderKey);
    if (releaseError) {
      console.error("[push] Could not release failed delivery claim:", releaseError.message);
    }
    throw new Error(`Push provider rejected a notification (status ${statusCode || "unknown"}).`);
  }
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return response({ error: "Method not allowed." }, 405);

  const cronSecret = Deno.env.get("PUSH_CRON_SECRET");
  if (!cronSecret) return response({ error: "Push sender is not configured." }, 500);
  if (request.headers.get("Authorization") !== `Bearer ${cronSecret}`) {
    return response({ error: "Unauthorized." }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const vapidPublicKey = Deno.env.get("VAPID_PUBLIC_KEY");
  const vapidPrivateKey = Deno.env.get("VAPID_PRIVATE_KEY");
  const vapidSubject = Deno.env.get("VAPID_SUBJECT");
  if (!supabaseUrl || !serviceRoleKey || !vapidPublicKey || !vapidPrivateKey || !vapidSubject) {
    return response({ error: "Push sender secrets are incomplete." }, 500);
  }

  try {
    webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
    const db = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const [subscriptions, goals, taskRows] = await Promise.all([
      loadAll<PushSubscriptionRow>(
        db,
        "waymaker_push_subscriptions",
        "id,user_id,endpoint,subscription,timezone",
      ),
      loadAll<GoalRow>(db, "waymark_goals", "id,user_id,title,status,reminder"),
      loadAll<TaskRow>(db, "waymaker_tasks", "user_id,data"),
    ]);

    const goalsByUser = new Map<string, GoalRow[]>();
    for (const goal of goals) {
      const userGoals = goalsByUser.get(goal.user_id) ?? [];
      userGoals.push(goal);
      goalsByUser.set(goal.user_id, userGoals);
    }

    const tasksByUser = new Map<string, ReminderTask[]>();
    for (const row of taskRows) {
      const items = row.data?.items;
      if (!Array.isArray(items)) continue;
      const userTasks = tasksByUser.get(row.user_id) ?? [];
      userTasks.push(...items.filter(isReminderTask));
      tasksByUser.set(row.user_id, userTasks);
    }

    const now = new Date();
    const currentMinute = Math.floor(now.getTime() / 60_000);
    let sent = 0;
    let expired = 0;
    let duplicates = 0;

    for (const subscription of subscriptions) {
      let clock: ReturnType<typeof localClock>;
      try {
        clock = localClock(now, subscription.timezone || "UTC");
      } catch {
        console.warn("[push] Skipping subscription with an invalid time zone:", subscription.id);
        continue;
      }
      const userGoals = goalsByUser.get(subscription.user_id) ?? [];
      const userTasks = tasksByUser.get(subscription.user_id) ?? [];
      const due: string[] = [];

      for (const goal of userGoals) {
        const reminder = goal.reminder;
        if (
          goal.status === "active" &&
          reminder?.enabled === true &&
          reminder.time === clock.time &&
          Array.isArray(reminder.days) &&
          reminder.days.includes(clock.weekday)
        ) {
          due.push(`goal:${goal.id}:${clock.date}`);
        }
      }

      for (const task of userTasks) {
        if (!task.remindAt || task.completedAt) continue;
        const reminderTime = new Date(task.remindAt).getTime();
        if (Number.isFinite(reminderTime) && Math.floor(reminderTime / 60_000) === currentMinute) {
          due.push(`task:${task.id}:${task.remindAt}`);
        }
      }

      for (const reminderKey of due) {
        const result = await sendOnce(db, subscription, reminderKey);
        if (result === "sent") sent += 1;
        if (result === "expired") expired += 1;
        if (result === "duplicate") duplicates += 1;
      }
    }

    return response({ sent, expired, duplicates });
  } catch (error) {
    console.error("[push] Reminder delivery failed:", error);
    return response({ error: "Reminder delivery failed." }, 500);
  }
});
