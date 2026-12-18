import { useGoalStore } from "./store";
import {
  fetchGoalsFromCloud,
  fetchBoardsFromCloud,
  fetchProfileFromCloud,
  syncGoalsBatch,
  syncBoardsBatch,
  syncProfileToCloud,
  deleteGoalFromCloud,
  deleteBoardFromCloud,
  fetchWellnessFromCloud,
  syncWellnessToCloud,
  fetchFinanceFromCloud,
  syncFinanceToCloud,
  fetchTasksFromCloud,
  syncTasksToCloud,
  supabase,
  TABLES,
  ensureAuthSession,
} from "./supabase";
import type { Goal, Board, TaskCollection } from "./types";

let initialized = false;
let initPromise: Promise<void> | null = null;
let isSyncing = false;
let activeChannel: ReturnType<typeof supabase.channel> | null = null;
let unsubscribeStore: (() => void) | null = null;
let syncTimeout: number | undefined;

export type CloudSyncStatus = "idle" | "syncing" | "synced" | "offline";
let cloudStatus: CloudSyncStatus = "idle";
const statusListeners = new Set<(status: CloudSyncStatus) => void>();

export function getCloudSyncStatus(): CloudSyncStatus {
  return cloudStatus;
}

export function subscribeCloudSyncStatus(listener: (status: CloudSyncStatus) => void): () => void {
  statusListeners.add(listener);
  listener(cloudStatus);
  return () => statusListeners.delete(listener);
}

function setCloudStatus(status: CloudSyncStatus): void {
  cloudStatus = status;
  statusListeners.forEach((listener) => listener(status));
}

function mergeGoals(local: Goal[], cloud: Goal[]): Goal[] {
  const map = new Map<string, Goal>();
  for (const g of local) map.set(g.id, g);
  for (const cg of cloud) {
    const lg = map.get(cg.id);
    if (!lg) {
      map.set(cg.id, cg);
    } else {
      // Pick newer by updatedAt or checkIn count
      const localTime = new Date(lg.updatedAt || lg.createdAt).getTime();
      const cloudTime = new Date(cg.updatedAt || cg.createdAt).getTime();
      if (cloudTime > localTime || cg.checkIns.length > lg.checkIns.length) {
        map.set(cg.id, cg);
      }
    }
  }
  return Array.from(map.values());
}

function mergeBoards(local: Board[], cloud: Board[]): Board[] {
  const map = new Map<string, Board>();
  for (const b of local) map.set(b.id, b);
  for (const cb of cloud) {
    const lb = map.get(cb.id);
    if (!lb) {
      map.set(cb.id, cb);
    } else {
      const localTime = new Date(lb.updatedAt).getTime();
      const cloudTime = new Date(cb.updatedAt).getTime();
      if (cloudTime > localTime) {
        map.set(cb.id, cb);
      }
    }
  }
  return Array.from(map.values());
}

function newerTaskCollection(local: TaskCollection, cloud: TaskCollection): TaskCollection {
  return new Date(cloud.updatedAt).getTime() > new Date(local.updatedAt).getTime() ? cloud : local;
}

export async function resyncCloud(): Promise<void> {
  await teardownCloudSync();
  await initCloudSync();
}

export async function teardownCloudSync(): Promise<void> {
  initialized = false;
  initPromise = null;
  setCloudStatus("idle");
  if (typeof window !== "undefined" && syncTimeout) {
    window.clearTimeout(syncTimeout);
    syncTimeout = undefined;
  }
  if (unsubscribeStore) {
    unsubscribeStore();
    unsubscribeStore = null;
  }
  if (activeChannel) {
    try {
      await supabase.removeChannel(activeChannel);
    } catch (error) {
      console.warn("[CloudSync] Failed to remove the realtime channel:", error);
    }
    activeChannel = null;
  }
}

export async function initCloudSync(): Promise<void> {
  if (initialized || typeof window === "undefined") return;
  if (initPromise) return initPromise;
  setCloudStatus("syncing");
  initPromise = (async () => {
    initialized = true;

    try {
      const { userId, clientId, isAccountUser } = await ensureAuthSession();

    // 1. Initial pull from Supabase
      const [cloudGoals, cloudBoards, cloudProfile, cloudWellness, cloudFinance, cloudTasks] = await Promise.all([
        fetchGoalsFromCloud(),
        fetchBoardsFromCloud(),
        fetchProfileFromCloud(),
        fetchWellnessFromCloud(),
        fetchFinanceFromCloud(),
        fetchTasksFromCloud(),
      ]);
      if (cloudGoals === null || cloudBoards === null) {
        throw new Error("Cloud fetch failed");
      }

      const state = useGoalStore.getState();

    // Intelligent two-way merge for goals
      if (cloudGoals.length > 0) {
        const merged = mergeGoals(state.goals, cloudGoals);
        useGoalStore.setState({ goals: merged });
        if (!(await syncGoalsBatch(merged))) {
          throw new Error("Could not push goal changes");
        }
      } else if (state.goals.length > 0) {
        if (!(await syncGoalsBatch(state.goals))) {
          throw new Error("Could not upload goals");
        }
      }

    // Intelligent two-way merge for boards
    if (cloudBoards.length > 0) {
      const mergedBoards = mergeBoards(state.boards, cloudBoards);
      useGoalStore.setState({ boards: mergedBoards });
      if (!(await syncBoardsBatch(mergedBoards))) {
        throw new Error("Could not push board changes");
      }
    } else if (state.boards.length > 0) {
      if (!(await syncBoardsBatch(state.boards))) {
        throw new Error("Could not upload boards");
      }
    }

    // Sync profile safely
      if (cloudProfile) {
      useGoalStore.setState((s) => ({
        profile: {
          ...s.profile,
          name: cloudProfile.name,
          aiProvider: cloudProfile.aiProvider || s.profile.aiProvider,
          favoriteQuotes: cloudProfile.favoriteQuotes || s.profile.favoriteQuotes || [],
          userId,
        },
      }));
      } else if (state.profile.name || state.profile.favoriteQuotes?.length) {
      await syncProfileToCloud({ ...state.profile, userId });
    }

      if (cloudWellness) {
        const localUpdated = new Date(state.wellness.updatedAt).getTime();
        const cloudUpdated = new Date(cloudWellness.updatedAt).getTime();
        if (!state.wellness.updatedAt || cloudUpdated >= localUpdated) {
          useGoalStore.setState({ wellness: cloudWellness });
        } else {
          await syncWellnessToCloud(state.wellness);
        }
      } else {
        await syncWellnessToCloud(state.wellness);
      }

      if (cloudFinance) {
        const localUpdated = new Date(state.finance.updatedAt).getTime();
        const cloudUpdated = new Date(cloudFinance.updatedAt).getTime();
        if (!state.finance.updatedAt || cloudUpdated >= localUpdated) {
          useGoalStore.setState({ finance: cloudFinance });
        } else {
          await syncFinanceToCloud(state.finance);
        }
      } else {
        await syncFinanceToCloud(state.finance);
      }

      const localTasks: TaskCollection = { items: state.tasks, updatedAt: state.tasksUpdatedAt };
      if (cloudTasks) {
        const mergedTasks = newerTaskCollection(localTasks, cloudTasks);
        useGoalStore.setState({ tasks: mergedTasks.items, tasksUpdatedAt: mergedTasks.updatedAt });
        if (!(await syncTasksToCloud(mergedTasks))) {
          throw new Error("Could not sync tasks");
        }
      } else if (!(await syncTasksToCloud(localTasks))) {
        throw new Error("Could not upload tasks");
      }

    // 2. Setup Real-time Subscription for multi-device sync scoped to clientId
    if (activeChannel) {
      try {
        await supabase.removeChannel(activeChannel);
      } catch (error) {
        console.warn("[CloudSync] Failed to replace the realtime channel:", error);
      }
    }
      const realtimeFilter = isAccountUser
        ? `user_id=eq.${userId}`
        : `client_id=eq.${clientId}`;
      activeChannel = supabase
        .channel(`waymark_realtime_${isAccountUser ? userId : clientId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: TABLES.GOALS,
          filter: realtimeFilter,
        },
        async () => {
          if (isSyncing) return;
          const freshGoals = await fetchGoalsFromCloud();
          if (freshGoals) {
            useGoalStore.setState((s) => ({ goals: mergeGoals(s.goals, freshGoals) }));
          }
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: TABLES.BOARDS,
          filter: realtimeFilter,
        },
        async () => {
          if (isSyncing) return;
          const freshBoards = await fetchBoardsFromCloud();
          if (freshBoards) {
            useGoalStore.setState((s) => ({ boards: mergeBoards(s.boards, freshBoards) }));
          }
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: TABLES.WELLNESS,
          filter: realtimeFilter,
        },
        async () => {
          if (isSyncing) return;
          const freshWellness = await fetchWellnessFromCloud();
          if (freshWellness) useGoalStore.setState({ wellness: freshWellness });
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: TABLES.FINANCE,
          filter: realtimeFilter,
        },
        async () => {
          if (isSyncing) return;
          const freshFinance = await fetchFinanceFromCloud();
          if (freshFinance) useGoalStore.setState({ finance: freshFinance });
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: TABLES.TASKS,
          filter: realtimeFilter,
        },
        async () => {
          if (isSyncing) return;
          const freshTasks = await fetchTasksFromCloud();
          if (freshTasks) {
            useGoalStore.setState((s) => {
              const local: TaskCollection = { items: s.tasks, updatedAt: s.tasksUpdatedAt };
              const merged = newerTaskCollection(local, freshTasks);
              return { tasks: merged.items, tasksUpdatedAt: merged.updatedAt };
            });
          }
        },
      )
      .subscribe();

    // 3. Listen to local Zustand store mutations and sync to cloud (batch debounced)
    if (unsubscribeStore) {
      unsubscribeStore();
      unsubscribeStore = null;
    }
      unsubscribeStore = useGoalStore.subscribe((curr, prev) => {
      if (
        curr.goals === prev.goals &&
        curr.boards === prev.boards &&
        curr.profile === prev.profile &&
        curr.wellness === prev.wellness &&
        curr.finance === prev.finance &&
        curr.tasks === prev.tasks &&
        curr.tasksUpdatedAt === prev.tasksUpdatedAt
      ) {
        return;
      }

      window.clearTimeout(syncTimeout);
      syncTimeout = window.setTimeout(async () => {
        isSyncing = true;
        try {
          // Batch sync all current goals
          if (curr.goals.length > 0) {
            await syncGoalsBatch(curr.goals);
          }

          // Detect deleted goals
          const deletedGoals = prev.goals.filter((pg) => !curr.goals.some((cg) => cg.id === pg.id));
          for (const dg of deletedGoals) {
            await deleteGoalFromCloud(dg.id);
          }

          // Batch sync all current boards
          if (curr.boards.length > 0) {
            await syncBoardsBatch(curr.boards);
          }

          // Detect deleted boards
          const deletedBoards = prev.boards.filter((pb) => !curr.boards.some((cb) => cb.id === pb.id));
          for (const db of deletedBoards) {
            await deleteBoardFromCloud(db.id);
          }

          // Sync profile: only sync public fields, NEVER leak client API keys
          if (
            curr.profile.name !== prev.profile.name ||
            curr.profile.aiProvider !== prev.profile.aiProvider ||
            curr.profile.favoriteQuotes !== prev.profile.favoriteQuotes
          ) {
            await syncProfileToCloud(curr.profile);
          }

          if (curr.wellness !== prev.wellness) {
            await syncWellnessToCloud(curr.wellness);
          }
          if (curr.finance !== prev.finance) {
            await syncFinanceToCloud(curr.finance);
          }
          if (curr.tasks !== prev.tasks || curr.tasksUpdatedAt !== prev.tasksUpdatedAt) {
            if (!(await syncTasksToCloud({ items: curr.tasks, updatedAt: curr.tasksUpdatedAt }))) {
              setCloudStatus("offline");
            }
          }
        } finally {
          isSyncing = false;
        }
      }, 700);
      });
      setCloudStatus("synced");
    } catch (err) {
      initialized = false;
      initPromise = null;
      setCloudStatus("offline");
      console.warn("[CloudSync] Initialization warning:", err);
    }
  })();
  return initPromise;
}
