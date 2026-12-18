import { createClient } from "@supabase/supabase-js";
import type { Goal, Board, Profile, WellnessState, FinanceState, TaskCollection } from "./types";
import { nid } from "./utils";
import { normalizeWellnessState } from "./wellness";

const DEFAULT_SUPABASE_URL = "https://whlgohipahpdazdodlwp.supabase.co";
const DEFAULT_SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndobGdvaGlwYWhwZGF6ZG9kbHdwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM2OTI3MjMsImV4cCI6MjA5OTI2ODcyM30.-CPYM8nRRsOnE38GZ7HyUO-iPEVCelfey06sXiUv5_I";

export const SUPABASE_URL =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || DEFAULT_SUPABASE_URL;
export const SUPABASE_ANON_KEY =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || DEFAULT_SUPABASE_ANON_KEY;

const CLIENT_ID_KEY = "waymark_client_uuid";
const LOCAL_AI_KEY = "waymark_local_ai_api_key";
const USERNAME_EMAIL_MAP_KEY = "waymark_username_email_map";

export interface AccountUser {
  id: string;
  email: string;
  username: string;
  emailVerified: boolean;
  isAnonymous: boolean;
}

function loadUsernameMap(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(USERNAME_EMAIL_MAP_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function rememberUsernameEmail(username: string, email: string): void {
  if (typeof window === "undefined") return;
  const cleanUser = username.trim().toLowerCase();
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanUser || !cleanEmail) return;
  try {
    const map = loadUsernameMap();
    map[cleanUser] = cleanEmail;
    localStorage.setItem(USERNAME_EMAIL_MAP_KEY, JSON.stringify(map));
  } catch {
    /* ignore storage errors */
  }
}

export function resolveEmailForUsername(username: string): string | null {
  const clean = username.trim().toLowerCase();
  if (!clean) return null;
  return loadUsernameMap()[clean] ?? null;
}

export function getClientId(): string {
  if (typeof window === "undefined") return "default_client";
  let id = localStorage.getItem(CLIENT_ID_KEY);
  if (!id) {
    id = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function" ? crypto.randomUUID() : nid();
    localStorage.setItem(CLIENT_ID_KEY, id);
  }
  return id;
}

// Zero-Leak Client-Only AI API Key storage
export function getLocalAIKey(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(LOCAL_AI_KEY) || "";
}

export function setLocalAIKey(key: string): void {
  if (typeof window === "undefined") return;
  if (!key) {
    localStorage.removeItem(LOCAL_AI_KEY);
  } else {
    localStorage.setItem(LOCAL_AI_KEY, key.trim());
  }
}

// Global Supabase Client with client-id security header
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  global: {
    headers: {
      "x-client-id": typeof window !== "undefined" ? getClientId() : "default_client",
    },
  },
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});

let cachedUserId: string | null = null;

export function clearCachedAuthUser(): void {
  cachedUserId = null;
}

/**
 * Initializes and ensures an authenticated session.
 * Uses Supabase Anonymous Auth (issuing genuine signed JWTs) when enabled,
 * and falls back gracefully to the device client ID if offline or auth is disabled.
 */
export async function ensureAuthSession(): Promise<{
  userId: string;
  clientId: string;
  isAccountUser: boolean;
}> {
  const clientId = getClientId();
  if (typeof window === "undefined") {
    return { userId: clientId, clientId, isAccountUser: false };
  }

  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData?.session?.user) {
      cachedUserId = sessionData.session.user.id;
      return {
        userId: cachedUserId,
        clientId,
        isAccountUser: !sessionData.session.user.is_anonymous,
      };
    }

    // Attempt anonymous sign-in
    if (typeof supabase.auth.signInAnonymously === "function") {
      const { data: anonData, error: anonError } = await supabase.auth.signInAnonymously();
      if (!anonError && anonData?.user) {
        cachedUserId = anonData.user.id;
        return { userId: cachedUserId, clientId, isAccountUser: false };
      }
    }
  } catch (err) {
    console.warn("[Auth] Session initialization warning (using local client identity):", err);
  }

  cachedUserId = clientId;
  return { userId: clientId, clientId, isAccountUser: false };
}

export function toAccountUser(user: {
  id: string;
  email?: string | null;
  email_confirmed_at?: string | null;
  confirmed_at?: string | null;
  is_anonymous?: boolean;
  user_metadata?: Record<string, unknown>;
} | null | undefined): AccountUser | null {
  if (!user || user.is_anonymous || !user.email) return null;
  const metaUsername =
    typeof user.user_metadata?.username === "string" ? user.user_metadata.username : "";
  return {
    id: user.id,
    email: user.email,
    username: metaUsername || user.email.split("@")[0] || "Waymaker",
    emailVerified: Boolean(user.email_confirmed_at || user.confirmed_at),
    isAnonymous: false,
  };
}

export async function getAccountUser(): Promise<AccountUser | null> {
  if (typeof window === "undefined") return null;
  try {
    const { data } = await supabase.auth.getSession();
    return toAccountUser(data?.session?.user);
  } catch {
    return null;
  }
}

export async function signUpWithAccount(params: {
  username: string;
  email: string;
  password: string;
}): Promise<{ user: AccountUser | null; needsVerification: boolean; error: string | null }> {
  const cleanUsername = params.username.trim();
  const cleanEmail = params.email.trim().toLowerCase();
  if (!cleanUsername || cleanUsername.length < 2) {
    return { user: null, needsVerification: false, error: "Username must be at least 2 characters." };
  }
  if (!cleanEmail.includes("@")) {
    return { user: null, needsVerification: false, error: "Enter a valid email address." };
  }
  if (params.password.length < 6) {
    return { user: null, needsVerification: false, error: "Password must be at least 6 characters." };
  }

  rememberUsernameEmail(cleanUsername, cleanEmail);
  const redirectTo = typeof window !== "undefined" ? `${window.location.origin}/verify` : undefined;

  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password: params.password,
    options: {
      data: { username: cleanUsername, display_name: cleanUsername },
      emailRedirectTo: redirectTo,
    },
  });

  if (error) {
    return { user: null, needsVerification: false, error: error.message };
  }

  if (data.user) {
    cachedUserId = data.user.id;
  }

  const accountUser = toAccountUser(data.user);
  const needsVerification = !data.session;
  return { user: accountUser, needsVerification, error: null };
}

export async function signInWithUsernameOrEmail(params: {
  identifier: string;
  password: string;
}): Promise<{
  user: AccountUser | null;
  error: string | null;
  needsVerification?: boolean;
  email?: string;
}> {
  const raw = params.identifier.trim();
  if (!raw) {
    return { user: null, error: "Enter your username or email." };
  }

  let resolvedEmail = raw;
  if (!raw.includes("@")) {
    const mapped = resolveEmailForUsername(raw);
    if (!mapped) {
      return {
        user: null,
        error: "Username not found on this device. Sign in with your email address once to link it here.",
      };
    }
    resolvedEmail = mapped;
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: resolvedEmail.toLowerCase(),
    password: params.password,
  });

  if (error) {
    const needsVerification = error.message.toLowerCase().includes("email not confirmed");
    return {
      user: null,
      error: error.message,
      needsVerification,
      email: resolvedEmail.toLowerCase(),
    };
  }

  if (data.user) {
    cachedUserId = data.user.id;
    const metaUsername =
      typeof data.user.user_metadata?.username === "string" ? data.user.user_metadata.username : "";
    if (metaUsername && data.user.email) {
      rememberUsernameEmail(metaUsername, data.user.email);
    }
  }

  return { user: toAccountUser(data.user), error: null };
}

export async function verifyAccountOtp(params: {
  email: string;
  token: string;
}): Promise<{ user: AccountUser | null; error: string | null }> {
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanToken = params.token.trim();
  if (!cleanEmail || !cleanToken) {
    return { user: null, error: "Enter both your email and verification code." };
  }

  // Try "email" type first (used when Supabase sends OTP emails directly),
  // then fall back to "signup" type (used for email confirmation flows).
  for (const type of ["email", "signup"] as const) {
    const { data, error } = await supabase.auth.verifyOtp({
      email: cleanEmail,
      token: cleanToken,
      type,
    });

    if (!error && data.user) {
      cachedUserId = data.user.id;
      return { user: toAccountUser(data.user), error: null };
    }
  }

  // If both fail, return a helpful error
  return {
    user: null,
    error:
      "Invalid or expired code. Try resending the verification email, or click the confirmation link in your inbox.",
  };
}

export async function resendVerificationOtp(email: string): Promise<{ error: string | null }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail.includes("@")) {
    return { error: "Enter a valid email address." };
  }
  const redirectTo = typeof window !== "undefined" ? `${window.location.origin}/verify` : undefined;
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: cleanEmail,
    options: { emailRedirectTo: redirectTo },
  });
  return { error: error ? error.message : null };
}

/**
 * Sends a "magic link" (OTP link) to the user's email.
 * This is a fallback when standard signup OTP emails aren't arriving.
 * Clicking the link in the email will auto-verify and sign the user in.
 */
export async function sendMagicLink(email: string): Promise<{ error: string | null }> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail.includes("@")) {
    return { error: "Enter a valid email address." };
  }
  const redirectTo = typeof window !== "undefined" ? `${window.location.origin}/verify` : undefined;
  const { error } = await supabase.auth.signInWithOtp({
    email: cleanEmail,
    options: {
      emailRedirectTo: redirectTo,
      shouldCreateUser: false, // Only send to existing (registered) users
    },
  });
  return { error: error ? error.message : null };
}

export async function updateAccountPassword(newPassword: string): Promise<{ error: string | null }> {
  if (newPassword.length < 6) {
    return { error: "Password must be at least 6 characters." };
  }
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  return { error: error ? error.message : null };
}

export async function signOutAccount(): Promise<{ error: string | null }> {
  try {
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) return { error: error.message };
    clearCachedAuthUser();
    return { error: null };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not sign out." };
  }
}

export async function signOutOtherSessions(): Promise<{ error: string | null }> {
  try {
    const { error } = await supabase.auth.signOut({ scope: "others" });
    return { error: error ? error.message : null };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not sign out other devices." };
  }
}

// Isolated table names to prevent collision with other apps in the same Supabase project
export const TABLES = {
  GOALS: "waymark_goals",
  BOARDS: "waymark_boards",
  PROFILE: "waymark_profile",
  WELLNESS: "waymaker_wellness",
  FINANCE: "waymaker_finance",
  TASKS: "waymaker_tasks",
  PUSH_SUBSCRIPTIONS: "waymaker_push_subscriptions",
} as const;

export async function fetchTasksFromCloud(): Promise<TaskCollection | null> {
  try {
    const { userId, isAccountUser } = await ensureAuthSession();
    if (!isAccountUser) return null;
    const { data, error } = await supabase
      .from(TABLES.TASKS)
      .select("data")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) {
      console.warn("[Supabase] Tasks fetch warning:", error.message);
      return null;
    }
    if (!data?.data || typeof data.data !== "object") return null;
    const collection = data.data as Partial<TaskCollection>;
    if (!Array.isArray(collection.items) || typeof collection.updatedAt !== "string") {
      console.warn("[Supabase] Tasks data has an unexpected shape.");
      return null;
    }
    return collection as TaskCollection;
  } catch (err) {
    console.warn("[Supabase] Tasks fetch exception:", err);
    return null;
  }
}

export async function syncTasksToCloud(tasks: TaskCollection): Promise<boolean> {
  try {
    const { userId, clientId, isAccountUser } = await ensureAuthSession();
    if (!isAccountUser) return true;
    const { error } = await supabase.from(TABLES.TASKS).upsert({
      id: userId,
      user_id: userId,
      client_id: clientId,
      data: tasks,
      updated_at: tasks.updatedAt,
    });
    if (error) {
      console.warn("[Supabase] Tasks upsert warning:", error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn("[Supabase] Tasks sync exception:", err);
    return false;
  }
}

export async function fetchWellnessFromCloud(): Promise<WellnessState | null> {
  try {
    const { userId, isAccountUser } = await ensureAuthSession();
    if (!isAccountUser) return null;
    const { data, error } = await supabase
      .from(TABLES.WELLNESS)
      .select("data")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) {
      console.warn("[Supabase] Wellness fetch warning:", error.message);
      return null;
    }
    return data?.data ? normalizeWellnessState(data.data) : null;
  } catch (err) {
    console.warn("[Supabase] Wellness fetch exception:", err);
    return null;
  }
}

export async function syncWellnessToCloud(wellness: WellnessState): Promise<boolean> {
  try {
    const { userId, clientId, isAccountUser } = await ensureAuthSession();
    if (!isAccountUser) return true;
    const { error } = await supabase.from(TABLES.WELLNESS).upsert({
      id: userId,
      user_id: userId,
      client_id: clientId,
      data: wellness,
      updated_at: wellness.updatedAt,
    });
    if (error) {
      console.warn("[Supabase] Wellness upsert warning:", error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn("[Supabase] Wellness sync exception:", err);
    return false;
  }
}

export async function fetchFinanceFromCloud(): Promise<FinanceState | null> {
  try {
    const { userId, isAccountUser } = await ensureAuthSession();
    if (!isAccountUser) return null;
    const { data, error } = await supabase
      .from(TABLES.FINANCE)
      .select("data")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) {
      console.warn("[Supabase] Finance fetch warning:", error.message);
      return null;
    }
    return data?.data ? (data.data as FinanceState) : null;
  } catch (err) {
    console.warn("[Supabase] Finance fetch exception:", err);
    return null;
  }
}

export async function syncFinanceToCloud(finance: FinanceState): Promise<boolean> {
  try {
    const { userId, clientId, isAccountUser } = await ensureAuthSession();
    if (!isAccountUser) return true;
    const { error } = await supabase.from(TABLES.FINANCE).upsert({
      id: userId,
      user_id: userId,
      client_id: clientId,
      data: finance,
      updated_at: finance.updatedAt,
    });
    if (error) {
      console.warn("[Supabase] Finance upsert warning:", error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn("[Supabase] Finance sync exception:", err);
    return false;
  }
}

export async function fetchGoalsFromCloud(): Promise<Goal[] | null> {
  try {
    const { userId, clientId, isAccountUser } = await ensureAuthSession();
    // Scope to user_id when signed into an account so another user on the same browser doesn't inherit old client_id rows
    const filter = isAccountUser ? `user_id.eq.${userId}` : `client_id.eq.${clientId},user_id.eq.${userId}`;
    const { data, error } = await supabase
      .from(TABLES.GOALS)
      .select("*")
      .or(filter)
      .order("created_at", { ascending: false });

    if (error) {
      console.warn("[Supabase] Failed to fetch goals:", error.message);
      return null;
    }

    return (data || []).map((row) => ({
      id: row.id,
      userId: row.user_id || userId,
      title: row.title,
      why: row.why || "",
      kind: row.kind,
      status: row.status,
      target: Number(row.target) || 0,
      current: Number(row.current) || 0,
      unit: row.unit || "",
      deadline: row.deadline || null,
      createdAt: row.created_at || new Date().toISOString(),
      milestones: Array.isArray(row.milestones) ? row.milestones : [],
      checkIns: Array.isArray(row.check_ins) ? row.check_ins : [],
      reminder: row.reminder || null,
      boardId: row.board_id || row.id,
      category: row.category || undefined,
      priority: row.priority || undefined,
      obstacle: row.obstacle || undefined,
      protocol: row.protocol || undefined,
      frequencyPerWeek: row.frequency_per_week ? Number(row.frequency_per_week) : undefined,
      updatedAt: row.updated_at || undefined,
    }));
  } catch (err) {
    console.warn("[Supabase] Fetch goals exception:", err);
    return null;
  }
}

export async function syncGoalsBatch(goals: Goal[]): Promise<boolean> {
  if (goals.length === 0) return true;
  try {
    const { userId, clientId } = await ensureAuthSession();
    const payload = goals.map((goal) => ({
      id: goal.id,
      user_id: userId,
      client_id: clientId,
      title: goal.title,
      why: goal.why,
      kind: goal.kind,
      status: goal.status,
      target: goal.target,
      current: goal.current,
      unit: goal.unit,
      deadline: goal.deadline,
      created_at: goal.createdAt,
      milestones: goal.milestones,
      check_ins: goal.checkIns,
      reminder: goal.reminder,
      board_id: goal.boardId,
      category: goal.category,
      priority: goal.priority,
      obstacle: goal.obstacle,
      protocol: goal.protocol,
      frequency_per_week: goal.frequencyPerWeek,
      updated_at: new Date().toISOString(),
    }));

    const { error } = await supabase.from(TABLES.GOALS).upsert(payload);
    if (error) {
      console.warn("[Supabase] Goals batch upsert warning:", error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn("[Supabase] Goals batch sync exception:", err);
    return false;
  }
}

export async function deleteGoalFromCloud(id: string): Promise<boolean> {
  try {
    const { userId, clientId } = await ensureAuthSession();
    const { error } = await supabase
      .from(TABLES.GOALS)
      .delete()
      .eq("id", id)
      .or(`client_id.eq.${clientId},user_id.eq.${userId}`);
    if (error) {
      console.warn("[Supabase] Goal delete warning:", error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn("[Supabase] Goal delete exception:", err);
    return false;
  }
}

export async function fetchBoardsFromCloud(): Promise<Board[] | null> {
  try {
    const { userId, clientId, isAccountUser } = await ensureAuthSession();
    const filter = isAccountUser ? `user_id.eq.${userId}` : `client_id.eq.${clientId},user_id.eq.${userId}`;
    const { data, error } = await supabase
      .from(TABLES.BOARDS)
      .select("*")
      .or(filter);

    if (error) {
      console.warn("[Supabase] Failed to fetch boards:", error.message);
      return null;
    }

    return (data || []).map((row) => ({
      id: row.id,
      userId: row.user_id || userId,
      title: row.title,
      goalId: row.goal_id || null,
      strokes: Array.isArray(row.strokes) ? row.strokes : [],
      stickies: Array.isArray(row.stickies) ? row.stickies : [],
      connections: Array.isArray(row.connections) ? row.connections : [],
      updatedAt: row.updated_at || new Date().toISOString(),
    }));
  } catch (err) {
    console.warn("[Supabase] Fetch boards exception:", err);
    return null;
  }
}

export async function syncBoardsBatch(boards: Board[]): Promise<boolean> {
  if (boards.length === 0) return true;
  try {
    const { userId, clientId } = await ensureAuthSession();
    const payload = boards.map((board) => ({
      id: board.id,
      user_id: userId,
      client_id: clientId,
      title: board.title,
      goal_id: board.goalId,
      strokes: board.strokes,
      stickies: board.stickies,
      connections: board.connections || [],
      updated_at: board.updatedAt || new Date().toISOString(),
    }));

    const { error } = await supabase.from(TABLES.BOARDS).upsert(payload);
    if (error) {
      console.warn("[Supabase] Boards batch upsert warning:", error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn("[Supabase] Boards batch sync exception:", err);
    return false;
  }
}

export async function deleteBoardFromCloud(id: string): Promise<boolean> {
  try {
    const { userId, clientId } = await ensureAuthSession();
    const { error } = await supabase
      .from(TABLES.BOARDS)
      .delete()
      .eq("id", id)
      .or(`client_id.eq.${clientId},user_id.eq.${userId}`);
    if (error) {
      console.warn("[Supabase] Board delete warning:", error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn("[Supabase] Board delete exception:", err);
    return false;
  }
}

export async function deleteAllCloudData(): Promise<boolean> {
  try {
    const { userId, clientId, isAccountUser } = await ensureAuthSession();
    const ownership = isAccountUser
      ? `user_id.eq.${userId}`
      : `client_id.eq.${clientId},user_id.eq.${userId}`;

    const [goalsResult, boardsResult, profileResult, wellnessResult, financeResult, tasksResult] = await Promise.all([
      supabase.from(TABLES.GOALS).delete().or(ownership),
      supabase.from(TABLES.BOARDS).delete().or(ownership),
      supabase.from(TABLES.PROFILE).delete().or(
        isAccountUser ? `user_id.eq.${userId}` : `id.eq.${clientId},user_id.eq.${userId}`,
      ),
      supabase.from(TABLES.WELLNESS).delete().eq("user_id", userId),
      supabase.from(TABLES.FINANCE).delete().eq("user_id", userId),
      supabase.from(TABLES.TASKS).delete().eq("user_id", userId),
    ]);

    const error =
      goalsResult.error ??
      boardsResult.error ??
      profileResult.error ??
      wellnessResult.error ??
      financeResult.error ??
      tasksResult.error;
    if (error) {
      console.warn("[Supabase] Workspace clear warning:", error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.warn("[Supabase] Workspace clear exception:", err);
    return false;
  }
}

export async function fetchProfileFromCloud(): Promise<Profile | null> {
  try {
    const { userId, clientId, isAccountUser } = await ensureAuthSession();
    const filter = isAccountUser ? `user_id.eq.${userId}` : `id.eq.${clientId},user_id.eq.${userId}`;
    const { data, error } = await supabase
      .from(TABLES.PROFILE)
      .select("*")
      .or(filter)
      .maybeSingle();

    if (error) {
      console.warn("[Supabase] Profile fetch warning:", error.message);
      return null;
    }

    if (!data) return null;
    return {
      name: data.name || "",
      userId: data.user_id || userId,
      // Zero-leak security: read local key directly, never trust or expect cloud for AI keys
      aiApiKey: getLocalAIKey() || undefined,
      aiProvider: data.ai_provider || undefined,
      favoriteQuotes: Array.isArray(data.favorite_quotes)
        ? data.favorite_quotes.filter((quoteId: unknown): quoteId is string => typeof quoteId === "string")
        : [],
    };
  } catch (err) {
    console.warn("[Supabase] Profile fetch exception:", err);
    return null;
  }
}

export async function syncProfileToCloud(profile: Profile): Promise<void> {
  try {
    const { userId, clientId } = await ensureAuthSession();
    // Security: explicitly omit aiApiKey from payload to guarantee zero cloud exposure
    const payload = {
      id: clientId,
      user_id: userId,
      client_id: clientId,
      name: profile.name,
      ai_provider: profile.aiProvider || null,
      favorite_quotes: profile.favoriteQuotes || [],
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase.from(TABLES.PROFILE).upsert(payload);
    if (error) {
      console.warn("[Supabase] Profile upsert warning:", error.message);
    }
  } catch (err) {
    console.warn("[Supabase] Profile sync exception:", err);
  }
}
