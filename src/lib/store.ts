import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type {
  Board,
  Goal,
  GoalKind,
  GoalStatus,
  Reminder,
  Sticky,
  Stroke,
  BoardConnection,
  Milestone,
  Profile,
  WellnessState,
  FinanceState,
  Task,
  HabitDifficulty,
  HabitTimeOfDay,
  SubstanceUseEntry,
} from "./types";
import { KIND_META } from "./types";
import { EMPTY_WELLNESS, normalizeWellnessState } from "./wellness";
import { substanceUseTransactionId, toSubstanceExpense } from "./substance-use";
import { nid } from "./utils";
import { INBOX_BOARD_ID, SEED_BOARDS, SEED_GOALS } from "./seed";
import { effectiveTarget, todayKey } from "./format";
import { checkInDays } from "./stats";

export interface GoalDraft {
  title: string;
  why: string;
  kind: GoalKind;
  target: number;
  unit: string;
  deadline: string | null;
  category?: string;
  priority?: "gentle" | "medium" | "core";
  obstacle?: string;
  protocol?: string;
  frequencyPerWeek?: number;
  timeOfDay?: HabitTimeOfDay;
  difficulty?: HabitDifficulty;
  milestones?: Array<{ title: string; notes?: string }>;
  boardId?: string;
}

export interface WaymarkSnapshot {
  v: 4;
  profile: Profile;
  goals: Goal[];
  boards: Board[];
  lastBoardId: string;
  wellness: WellnessState;
  finance: FinanceState;
  tasks: Task[];
  tasksUpdatedAt: string;
  bestMemorySeconds: number;
}

interface GoalState {
  hasInitialized: boolean;
  profile: Profile;
  goals: Goal[];
  boards: Board[];
  lastBoardId: string;
  wellness: WellnessState;
  finance: FinanceState;
  tasks: Task[];
  tasksUpdatedAt: string;
  bestMemorySeconds: number;
  hydrateReady: boolean;
  setHydrateReady: (v: boolean) => void;
  ensureInitialized: () => void;
  loadDemoData: () => void;
  clearAllData: () => void;
  switchAccountWorkspace: (userId: string) => void;
  setName: (name: string) => void;
  setProfile: (profile: Partial<Profile>) => void;
  addGoal: (draft: GoalDraft) => string;
  updateGoal: (
    id: string,
    patch: Partial<
      Pick<
        Goal,
        | "title"
        | "why"
        | "target"
        | "unit"
        | "deadline"
        | "status"
        | "category"
        | "priority"
        | "obstacle"
        | "protocol"
        | "frequencyPerWeek"
        | "timeOfDay"
        | "difficulty"
        | "streakShields"
        | "shieldUsedDates"
      >
    >,
  ) => void;
  deleteGoal: (id: string) => void;
  setStatus: (id: string, status: GoalStatus) => void;
  logProgress: (id: string, amount: number, note: string) => void;
  useStreakShield: (goalId: string, dateKey?: string) => void;
  replenishShields: (goalId: string, count?: number) => void;
  undoLastCheckIn: (id: string) => void;
  toggleMilestone: (goalId: string, milestoneId: string) => void;
  addMilestone: (goalId: string, title: string, notes?: string) => void;
  removeMilestone: (goalId: string, milestoneId: string) => void;
  updateMilestone: (goalId: string, milestoneId: string, patch: Partial<Milestone>) => void;
  reorderMilestones: (goalId: string, fromIndex: number, toIndex: number) => void;
  setReminder: (goalId: string, reminder: Reminder | null) => void;
  markReminderFired: (goalId: string, dateKey: string) => void;
  addTask: (draft: Pick<Task, "title" | "note" | "goalId" | "dueAt" | "remindAt">) => string;
  toggleTask: (taskId: string) => void;
  deleteTask: (taskId: string) => void;
  markTaskReminderFired: (taskId: string) => void;
  addSubstanceUse: (draft: Omit<SubstanceUseEntry, "id" | "createdAt">) => string;
  updateSubstanceUse: (id: string, patch: Partial<Omit<SubstanceUseEntry, "id" | "createdAt">>) => void;
  removeSubstanceUse: (id: string) => void;
  recordMemoryGameBest: (seconds: number) => void;
  toggleFavoriteQuote: (quoteId: string) => void;
  addStroke: (boardId: string, stroke: Stroke) => void;
  setBoardStrokes: (boardId: string, strokes: Stroke[]) => void;
  addSticky: (boardId: string, sticky: Omit<Sticky, "id">) => string;
  updateSticky: (boardId: string, stickyId: string, patch: Partial<Sticky>) => void;
  removeSticky: (boardId: string, stickyId: string) => void;
  addConnection: (boardId: string, connection: Omit<BoardConnection, "id">) => string;
  removeConnection: (boardId: string, connectionId: string) => void;
  populateBoardWithPlan: (boardId: string, stickies: Sticky[], connections: BoardConnection[]) => void;
  setLastBoard: (id: string) => void;
  createBoard: (title: string, goalId: string | null) => string;
  renameBoard: (boardId: string, title: string) => void;
  clearBoard: (boardId: string) => void;
  deleteBoard: (boardId: string) => void;
  setWellness: (patch: Partial<WellnessState>) => void;
  setFinance: (patch: Partial<FinanceState>) => void;
  exportSnapshot: () => WaymarkSnapshot;
  importSnapshot: (data: unknown) => boolean;
}

const emptyReminder = (): Reminder => ({
  enabled: true,
  time: "08:00",
  days: [1, 2, 3, 4, 5],
  lastFiredDate: null,
  message: "",
});

const EMPTY_INBOX: Board = {
  id: INBOX_BOARD_ID,
  title: "Ideas",
  goalId: null,
  strokes: [],
  stickies: [],
  connections: [],
  updatedAt: new Date(0).toISOString(),
};

const EMPTY_FINANCE: FinanceState = {
  currency: "KES",
  assets: [],
  liabilities: [],
  transactions: [],
  budgets: [],
  history: [],
  updatedAt: new Date(0).toISOString(),
};

const EMPTY_TASKS: Task[] = [];

function isTaskArray(value: unknown): value is Task[] {
  return Array.isArray(value) && value.every((task) => {
    if (!task || typeof task !== "object") return false;
    const item = task as Record<string, unknown>;
    return (
      typeof item.id === "string" &&
      typeof item.title === "string" &&
      typeof item.note === "string" &&
      (typeof item.goalId === "string" || item.goalId === null) &&
      (typeof item.dueAt === "string" || item.dueAt === null) &&
      (typeof item.remindAt === "string" || item.remindAt === null) &&
      (typeof item.reminderFiredAt === "string" || item.reminderFiredAt === null) &&
      (typeof item.completedAt === "string" || item.completedAt === null) &&
      typeof item.createdAt === "string" &&
      typeof item.updatedAt === "string"
    );
  });
}

function nextTaskCollection(tasks: Task[]): Pick<GoalState, "tasks" | "tasksUpdatedAt"> {
  return { tasks, tasksUpdatedAt: new Date().toISOString() };
}

function syncProjectCurrent(goal: Goal): Goal {
  if (goal.kind !== "project" || goal.milestones.length === 0) return goal;
  const current = goal.milestones.filter((m) => m.done).length;
  const target = goal.milestones.length;
  const completed = current >= target;
  return {
    ...goal,
    current,
    target,
    status: completed ? "completed" : goal.status === "completed" ? "active" : goal.status,
  };
}

function isGoalArray(v: unknown): v is Goal[] {
  return Array.isArray(v) && v.every((goal) => {
    if (!goal || typeof goal !== "object") return false;
    const g = goal as Record<string, unknown>;
    return (
      typeof g.id === "string" &&
      typeof g.title === "string" &&
      typeof g.kind === "string" &&
      typeof g.status === "string" &&
      typeof g.target === "number" &&
      typeof g.current === "number" &&
      typeof g.createdAt === "string" &&
      Array.isArray(g.milestones) &&
      Array.isArray(g.checkIns)
    );
  });
}

function isBoardArray(v: unknown): v is Board[] {
  return Array.isArray(v) && v.every((board) => {
    if (!board || typeof board !== "object") return false;
    const b = board as Record<string, unknown>;
    return (
      typeof b.id === "string" &&
      typeof b.title === "string" &&
      Array.isArray(b.strokes) &&
      Array.isArray(b.stickies) &&
      (b.connections === undefined || Array.isArray(b.connections))
    );
  });
}

function repairBoards(boards: Board[], lastBoardId: string): { boards: Board[]; lastBoardId: string } {
  const next: Board[] = boards.map((b) => ({
    ...b,
    connections: Array.isArray(b.connections) ? b.connections : [],
  }));
  if (!next.some((b) => b.id === INBOX_BOARD_ID)) {
    next.unshift({ ...EMPTY_INBOX, updatedAt: new Date().toISOString() });
  }
  const last = next.some((b) => b.id === lastBoardId) ? lastBoardId : INBOX_BOARD_ID;
  return { boards: next, lastBoardId: last };
}

function normalizeProfile(profile: Partial<Profile> | null | undefined): Profile {
  const favoriteQuotes = Array.isArray(profile?.favoriteQuotes)
    ? profile.favoriteQuotes.filter((quoteId): quoteId is string => typeof quoteId === "string")
    : [];
  return {
    ...profile,
    name: typeof profile?.name === "string" ? profile.name : "",
    favoriteQuotes,
  };
}

function isSnapshot(data: unknown): data is WaymarkSnapshot | (WaymarkSnapshot & { v?: number }) {
  if (!data || typeof data !== "object") return false;
  const d = data as Record<string, unknown>;
  return isGoalArray(d.goals) && isBoardArray(d.boards) && typeof d.profile === "object" && d.profile !== null;
}

export const useGoalStore = create<GoalState>()(
  persist(
    (set, get) => ({
      hasInitialized: false,
      hydrateReady: true,
      profile: { name: "", aiProvider: "offline", favoriteQuotes: [] },
      goals: [],
      boards: [{ ...EMPTY_INBOX }],
      lastBoardId: INBOX_BOARD_ID,
      wellness: EMPTY_WELLNESS,
      finance: EMPTY_FINANCE,
      tasks: EMPTY_TASKS,
      tasksUpdatedAt: new Date(0).toISOString(),
      bestMemorySeconds: 0,
      setHydrateReady: (v) => set({ hydrateReady: v }),
      ensureInitialized: () => {
        if (!useGoalStore.persist.hasHydrated()) return;
        const state = get();
        if (!state.hasInitialized) {
          // Fresh install: start empty. Demo data is opt-in to avoid leaking
          // sample content into a real account on first cloud sync.
          set({
            hasInitialized: true,
            hydrateReady: true,
            profile: normalizeProfile(state.profile),
            goals: Array.isArray(state.goals) ? state.goals : [],
            wellness: normalizeWellnessState(state.wellness),
            finance: state.finance ?? EMPTY_FINANCE,
            tasks: isTaskArray(state.tasks) ? state.tasks : EMPTY_TASKS,
            tasksUpdatedAt: state.tasksUpdatedAt || new Date(0).toISOString(),
            bestMemorySeconds: Number.isFinite(state.bestMemorySeconds) ? state.bestMemorySeconds : 0,
            boards: repairBoards(
              Array.isArray(state.boards) && state.boards.length > 0 ? state.boards : [EMPTY_INBOX],
              state.lastBoardId || INBOX_BOARD_ID,
            ).boards,
            lastBoardId: state.lastBoardId || INBOX_BOARD_ID,
          });
          return;
        }
        const repaired = repairBoards(state.boards, state.lastBoardId);
        set({
          hydrateReady: true,
          profile: normalizeProfile(state.profile),
          boards: repaired.boards,
          lastBoardId: repaired.lastBoardId,
          wellness: normalizeWellnessState(state.wellness),
          finance: state.finance ?? EMPTY_FINANCE,
          tasks: isTaskArray(state.tasks) ? state.tasks : EMPTY_TASKS,
          tasksUpdatedAt: state.tasksUpdatedAt || new Date(0).toISOString(),
          bestMemorySeconds: Number.isFinite(state.bestMemorySeconds) ? state.bestMemorySeconds : 0,
        });
      },
      loadDemoData: () =>
        set({
          hasInitialized: true,
          hydrateReady: true,
          goals: SEED_GOALS,
          boards: SEED_BOARDS,
          lastBoardId: INBOX_BOARD_ID,
        }),
      clearAllData: () =>
        set({
          hasInitialized: true,
          hydrateReady: true,
          goals: [],
          boards: [{ ...EMPTY_INBOX, updatedAt: new Date().toISOString() }],
          lastBoardId: INBOX_BOARD_ID,
          wellness: EMPTY_WELLNESS,
          finance: EMPTY_FINANCE,
          tasks: EMPTY_TASKS,
          tasksUpdatedAt: new Date().toISOString(),
          bestMemorySeconds: 0,
          profile: { ...get().profile, favoriteQuotes: [] },
        }),
      switchAccountWorkspace: (userId) =>
        set((state) => {
          const currentOwner = state.profile.userId;
          if (currentOwner === userId) return state;

          if (currentOwner) {
            return {
              hasInitialized: true,
              hydrateReady: true,
              goals: [],
              boards: [{ ...EMPTY_INBOX, updatedAt: new Date().toISOString() }],
              lastBoardId: INBOX_BOARD_ID,
              wellness: EMPTY_WELLNESS,
              finance: EMPTY_FINANCE,
              tasks: EMPTY_TASKS,
              tasksUpdatedAt: new Date(0).toISOString(),
              bestMemorySeconds: 0,
              profile: { ...state.profile, userId, favoriteQuotes: [] },
            };
          }

          return {
            profile: { ...state.profile, userId },
          };
        }),
      setName: (name) => set((s) => ({ profile: { ...s.profile, name } })),
      setProfile: (patch) => set((s) => ({ profile: { ...s.profile, ...patch } })),
      setWellness: (patch) =>
        set((s) => ({
          wellness: normalizeWellnessState({
            ...s.wellness,
            ...patch,
            updatedAt: new Date().toISOString(),
          }),
        })),
      setFinance: (patch) =>
        set((s) => ({
          finance: {
            ...s.finance,
            ...patch,
            updatedAt: new Date().toISOString(),
          },
        })),
      addTask: (draft) => {
        const now = new Date().toISOString();
        const task: Task = {
          ...draft,
          id: nid(),
          title: draft.title.trim(),
          note: draft.note.trim(),
          reminderFiredAt: null,
          completedAt: null,
          createdAt: now,
          updatedAt: now,
        };
        set((state) => ({
          ...nextTaskCollection([task, ...state.tasks]),
        }));
        return task.id;
      },
      toggleTask: (taskId) =>
        set((state) => {
          const now = new Date().toISOString();
          return {
            ...nextTaskCollection(state.tasks.map((task) =>
              task.id === taskId
                ? { ...task, completedAt: task.completedAt ? null : now, updatedAt: now }
                : task,
            )),
          };
        }),
      deleteTask: (taskId) =>
        set((state) => ({
          ...nextTaskCollection(state.tasks.filter((task) => task.id !== taskId)),
        })),
      markTaskReminderFired: (taskId) =>
        set((state) => {
          const now = new Date().toISOString();
          return {
            ...nextTaskCollection(state.tasks.map((task) =>
              task.id === taskId ? { ...task, reminderFiredAt: now, updatedAt: now } : task,
            )),
          };
        }),
      addSubstanceUse: (draft) => {
        const id = nid();
        const now = new Date().toISOString();
        const entry: SubstanceUseEntry = { ...draft, id, createdAt: now };
        const expense = toSubstanceExpense(entry);
        set((state) => ({
          wellness: normalizeWellnessState({
            ...state.wellness,
            substanceUseEntries: [entry, ...state.wellness.substanceUseEntries],
            updatedAt: now,
          }),
          finance: {
            ...state.finance,
            transactions: expense
              ? [expense, ...state.finance.transactions.filter((transaction) => transaction.id !== expense.id)]
              : state.finance.transactions,
            updatedAt: now,
          },
        }));
        return id;
      },
      updateSubstanceUse: (id, patch) =>
        set((state) => {
          const currentEntry = state.wellness.substanceUseEntries.find((entry) => entry.id === id);
          if (!currentEntry) return state;
          const entry = { ...currentEntry, ...patch };
          const expense = toSubstanceExpense(entry);
          const transactions = state.finance.transactions.filter(
            (transaction) => transaction.id !== substanceUseTransactionId(id),
          );
          return {
            wellness: normalizeWellnessState({
              ...state.wellness,
              substanceUseEntries: state.wellness.substanceUseEntries.map((item) => item.id === id ? entry : item),
              updatedAt: new Date().toISOString(),
            }),
            finance: {
              ...state.finance,
              transactions: expense ? [expense, ...transactions] : transactions,
              updatedAt: new Date().toISOString(),
            },
          };
        }),
      removeSubstanceUse: (id) =>
        set((state) => ({
          wellness: normalizeWellnessState({
            ...state.wellness,
            substanceUseEntries: state.wellness.substanceUseEntries.filter((entry) => entry.id !== id),
            updatedAt: new Date().toISOString(),
          }),
          finance: {
            ...state.finance,
            transactions: state.finance.transactions.filter(
              (transaction) => transaction.id !== substanceUseTransactionId(id),
            ),
            updatedAt: new Date().toISOString(),
          },
        })),
      recordMemoryGameBest: (seconds) =>
        set((state) => ({
          bestMemorySeconds:
            seconds > 0 && (state.bestMemorySeconds === 0 || seconds < state.bestMemorySeconds)
              ? seconds
              : state.bestMemorySeconds,
        })),
      toggleFavoriteQuote: (quoteId) =>
        set((state) => {
          const current = state.profile.favoriteQuotes;
          const favoriteQuotes = current.includes(quoteId)
            ? current.filter((id) => id !== quoteId)
            : [...current, quoteId];
          return { profile: { ...state.profile, favoriteQuotes } };
        }),
      addGoal: (draft) => {
        const id = nid();
        const kindMeta = KIND_META[draft.kind];
        const boardId = draft.boardId || (draft.kind === "project" ? nid() : INBOX_BOARD_ID);
        const target = Number.isFinite(draft.target) && draft.target > 0 ? draft.target : kindMeta.defaultTarget;

        let initialMilestones: Milestone[] = [];
        if (draft.milestones && draft.milestones.length > 0) {
          initialMilestones = draft.milestones.map((m) => ({
            id: nid(),
            title: m.title.trim(),
            done: false,
            notes: m.notes,
          }));
        } else if (draft.kind === "project") {
          initialMilestones = Array.from({ length: Math.max(1, Math.round(target || 3)) }, (_, i) => ({
            id: nid(),
            title: `Step ${i + 1}`,
            done: false,
          }));
        }

        const goal: Goal = {
          id,
          title: draft.title.trim(),
          why: draft.why.trim(),
          kind: draft.kind,
          status: "active",
          target: Math.max(1, target),
          current: 0,
          unit: draft.unit || kindMeta.defaultUnit,
          deadline: draft.deadline,
          createdAt: new Date().toISOString(),
          milestones: initialMilestones,
          checkIns: [],
          reminder: null,
          boardId,
          category: draft.category || "Craft & Work",
          priority: draft.priority || "medium",
          obstacle: draft.obstacle?.trim() || undefined,
          protocol: draft.protocol?.trim() || undefined,
          frequencyPerWeek: draft.frequencyPerWeek || undefined,
          timeOfDay: draft.timeOfDay || (draft.kind === "habit" ? "anytime" : undefined),
          difficulty: draft.difficulty || (draft.kind === "habit" ? "medium" : undefined),
          streakShields: draft.kind === "habit" ? 2 : undefined,
          shieldUsedDates: draft.kind === "habit" ? [] : undefined,
          updatedAt: new Date().toISOString(),
        };

        const boards = get().boards.slice();
        if (draft.kind === "project" || draft.boardId) {
          const existingBoard = boards.find((board) => board.id === boardId);
          if (existingBoard) {
            const updatedBoards = boards.map((board) =>
              board.id === boardId
                ? { ...board, goalId: id, updatedAt: new Date().toISOString() }
                : board,
            );
            set({ goals: [goal, ...get().goals], boards: updatedBoards, lastBoardId: boardId });
            return id;
          }
          boards.push({
            id: boardId,
            title: goal.title,
            goalId: id,
            strokes: [],
            stickies: [],
            connections: [],
            updatedAt: new Date().toISOString(),
          });
        }
        set({ goals: [goal, ...get().goals], boards, lastBoardId: boardId });
        return id;
      },
      updateGoal: (id, patch) => {
        const goals = get().goals.map((g) =>
          g.id === id ? { ...g, ...patch, updatedAt: new Date().toISOString() } : g,
        );
        let boards = get().boards;
        if (typeof patch.title === "string") {
          const goal = goals.find((g) => g.id === id);
          if (goal?.kind === "project") {
            boards = boards.map((b) =>
              b.goalId === id
                ? { ...b, title: patch.title!.trim() || b.title, updatedAt: new Date().toISOString() }
                : b,
            );
          }
        }
        set({ goals, boards });
      },
      deleteGoal: (id) => {
        const goal = get().goals.find((g) => g.id === id);
        set({
          goals: get().goals.filter((g) => g.id !== id),
          boards: get().boards.filter((b) => !(goal && b.id === goal.boardId && b.goalId === id)),
        });
      },
      setStatus: (id, status) =>
        set({
          goals: get().goals.map((g) =>
            g.id === id ? { ...g, status, updatedAt: new Date().toISOString() } : g,
          ),
        }),
      logProgress: (id, amount, note) =>
        set({
          goals: get().goals.map((g) => {
            if (g.id !== id) return g;
            const milestoneDriven = g.kind === "project" && g.milestones.length > 0;
            const current = milestoneDriven ? g.current : Math.max(0, g.current + amount);

            // Behavioral Streak Shield: auto-freeze yesterday if missed but streak is maintained
            let streakShields = g.streakShields ?? (g.kind === "habit" ? 2 : 0);
            const shieldUsedDates = g.shieldUsedDates ? [...g.shieldUsedDates] : [];

            if (g.kind === "habit" && streakShields > 0) {
              const yesterdayCursor = new Date();
              yesterdayCursor.setDate(yesterdayCursor.getDate() - 1);
              const yesterday = todayKey(yesterdayCursor);

              const days = checkInDays(g.checkIns);
              const yesterdayCovered = days.has(yesterday) || shieldUsedDates.includes(yesterday);
              if (!yesterdayCovered) {
                // If user had an active day 2 days ago, protect the streak by shielding yesterday!
                const twoDaysAgoCursor = new Date();
                twoDaysAgoCursor.setDate(twoDaysAgoCursor.getDate() - 2);
                const twoDaysAgo = todayKey(twoDaysAgoCursor);
                if (days.has(twoDaysAgo) || shieldUsedDates.includes(twoDaysAgo)) {
                  shieldUsedDates.push(yesterday);
                  streakShields = Math.max(0, streakShields - 1);
                }
              }
            }

            const next: Goal = {
              ...g,
              current,
              streakShields,
              shieldUsedDates,
              updatedAt: new Date().toISOString(),
              checkIns: [
                ...g.checkIns,
                { id: nid(), at: new Date().toISOString(), amount, note: note.trim() },
              ],
            };
            if (!milestoneDriven && current >= effectiveTarget(next) && next.status === "active") {
              next.status = "completed";
            }
            return next;
          }),
        }),
      useStreakShield: (goalId, dateKey) =>
        set({
          goals: get().goals.map((g) => {
            if (g.id !== goalId) return g;
            const shields = g.streakShields ?? (g.kind === "habit" ? 2 : 0);
            if (shields <= 0) return g;
            const key = dateKey || todayKey(new Date());
            const existing = g.shieldUsedDates || [];
            if (existing.includes(key)) return g;
            return {
              ...g,
              streakShields: shields - 1,
              shieldUsedDates: [...existing, key],
              updatedAt: new Date().toISOString(),
            };
          }),
        }),
      replenishShields: (goalId, count = 2) =>
        set({
          goals: get().goals.map((g) => {
            if (g.id !== goalId) return g;
            return {
              ...g,
              streakShields: Math.min(5, (g.streakShields ?? 0) + count),
              updatedAt: new Date().toISOString(),
            };
          }),
        }),
      undoLastCheckIn: (id) =>
        set({
          goals: get().goals.map((g) => {
            if (g.id !== id || g.checkIns.length === 0) return g;
            const last = g.checkIns[g.checkIns.length - 1];
            const checkIns = g.checkIns.slice(0, -1);
            const current = Math.max(0, g.current - last.amount);
            return {
              ...g,
              checkIns,
              current,
              status: g.status === "completed" && current < effectiveTarget(g) ? "active" : g.status,
              updatedAt: new Date().toISOString(),
            };
          }),
        }),
      toggleMilestone: (goalId, milestoneId) =>
        set({
          goals: get().goals.map((g) => {
            if (g.id !== goalId) return g;
            const milestones = g.milestones.map((m) =>
              m.id === milestoneId ? { ...m, done: !m.done } : m,
            );
            return syncProjectCurrent({ ...g, milestones, updatedAt: new Date().toISOString() });
          }),
        }),
      addMilestone: (goalId, title, notes) =>
        set({
          goals: get().goals.map((g) => {
            if (g.id !== goalId) return g;
            const milestones = [
              ...g.milestones,
              { id: nid(), title: title.trim() || `Step ${g.milestones.length + 1}`, done: false, notes },
            ];
            return syncProjectCurrent({ ...g, milestones, updatedAt: new Date().toISOString() });
          }),
        }),
      removeMilestone: (goalId, milestoneId) =>
        set({
          goals: get().goals.map((g) => {
            if (g.id !== goalId) return g;
            const milestones = g.milestones.filter((m) => m.id !== milestoneId);
            return syncProjectCurrent({ ...g, milestones, updatedAt: new Date().toISOString() });
          }),
        }),
      updateMilestone: (goalId, milestoneId, patch) =>
        set({
          goals: get().goals.map((g) => {
            if (g.id !== goalId) return g;
            const milestones = g.milestones.map((m) => (m.id === milestoneId ? { ...m, ...patch } : m));
            return syncProjectCurrent({ ...g, milestones, updatedAt: new Date().toISOString() });
          }),
        }),
      reorderMilestones: (goalId, fromIndex, toIndex) =>
        set({
          goals: get().goals.map((g) => {
            if (g.id !== goalId) return g;
            const copy = [...g.milestones];
            const [item] = copy.splice(fromIndex, 1);
            copy.splice(toIndex, 0, item);
            return { ...g, milestones: copy, updatedAt: new Date().toISOString() };
          }),
        }),
      setReminder: (goalId, reminder) =>
        set({
          goals: get().goals.map((g) =>
            g.id === goalId ? { ...g, reminder, updatedAt: new Date().toISOString() } : g,
          ),
        }),
      markReminderFired: (goalId, dateKey) =>
        set({
          goals: get().goals.map((g) =>
            g.id === goalId && g.reminder
              ? {
                ...g,
                reminder: { ...g.reminder, lastFiredDate: dateKey },
                updatedAt: new Date().toISOString(),
              }
              : g,
          ),
        }),
      addStroke: (boardId, stroke) =>
        set({
          boards: get().boards.map((b) =>
            b.id === boardId
              ? { ...b, strokes: [...b.strokes, stroke].slice(-600), updatedAt: new Date().toISOString() }
              : b,
          ),
        }),
      setBoardStrokes: (boardId, strokes) =>
        set({
          boards: get().boards.map((b) =>
            b.id === boardId ? { ...b, strokes, updatedAt: new Date().toISOString() } : b,
          ),
        }),
      addSticky: (boardId, sticky) => {
        const id = nid();
        set({
          boards: get().boards.map((b) =>
            b.id === boardId
              ? {
                ...b,
                stickies: [...b.stickies, { ...sticky, id }],
                updatedAt: new Date().toISOString(),
              }
              : b,
          ),
        });
        return id;
      },
      updateSticky: (boardId, stickyId, patch) =>
        set({
          boards: get().boards.map((b) =>
            b.id === boardId
              ? {
                ...b,
                stickies: b.stickies.map((s) => (s.id === stickyId ? { ...s, ...patch } : s)),
                updatedAt: new Date().toISOString(),
              }
              : b,
          ),
        }),
      removeSticky: (boardId, stickyId) =>
        set({
          boards: get().boards.map((b) =>
            b.id === boardId
              ? {
                ...b,
                stickies: b.stickies.filter((s) => s.id !== stickyId),
                // Also clean up connections attached to this sticky
                connections: (b.connections || []).filter(
                  (c) => c.fromId !== stickyId && c.toId !== stickyId,
                ),
                updatedAt: new Date().toISOString(),
              }
              : b,
          ),
        }),
      addConnection: (boardId, connection) => {
        const id = nid();
        set({
          boards: get().boards.map((b) =>
            b.id === boardId
              ? {
                ...b,
                connections: [...(b.connections || []), { ...connection, id }],
                updatedAt: new Date().toISOString(),
              }
              : b,
          ),
        });
        return id;
      },
      removeConnection: (boardId, connectionId) =>
        set({
          boards: get().boards.map((b) =>
            b.id === boardId
              ? {
                ...b,
                connections: (b.connections || []).filter((c) => c.id !== connectionId),
                updatedAt: new Date().toISOString(),
              }
              : b,
          ),
        }),
      populateBoardWithPlan: (boardId, stickies, connections) =>
        set({
          boards: get().boards.map((b) =>
            b.id === boardId
              ? {
                ...b,
                stickies: [...b.stickies, ...stickies],
                connections: [...(b.connections || []), ...connections],
                updatedAt: new Date().toISOString(),
              }
              : b,
          ),
        }),
      setLastBoard: (id) => set({ lastBoardId: id }),
      createBoard: (title, goalId) => {
        const id = nid();
        set({
          boards: [
            ...get().boards,
            {
              id,
              title: title.trim() || "Untitled",
              goalId,
              strokes: [],
              stickies: [],
              connections: [],
              updatedAt: new Date().toISOString(),
            },
          ],
          lastBoardId: id,
        });
        return id;
      },
      renameBoard: (boardId, title) =>
        set({
          boards: get().boards.map((b) =>
            b.id === boardId
              ? { ...b, title: title.trim() || b.title, updatedAt: new Date().toISOString() }
              : b,
          ),
        }),
      clearBoard: (boardId) =>
        set({
          boards: get().boards.map((b) =>
            b.id === boardId
              ? {
                ...b,
                strokes: [],
                stickies: b.id === INBOX_BOARD_ID ? b.stickies : [],
                connections: b.id === INBOX_BOARD_ID ? b.connections : [],
                updatedAt: new Date().toISOString(),
              }
              : b,
          ),
        }),
      deleteBoard: (boardId) => {
        if (boardId === INBOX_BOARD_ID) return;
        const next = get().boards.filter((b) => b.id !== boardId);
        const repaired = repairBoards(
          next,
          get().lastBoardId === boardId ? INBOX_BOARD_ID : get().lastBoardId,
        );
        set({
          boards: repaired.boards,
          lastBoardId: repaired.lastBoardId,
          goals: get().goals.map((g) => (g.boardId === boardId ? { ...g, boardId: INBOX_BOARD_ID } : g)),
        });
      },
      exportSnapshot: () => {
        const { profile, goals, boards, lastBoardId, wellness, finance, tasks, tasksUpdatedAt, bestMemorySeconds } = get();
        return {
          v: 4,
          profile: { ...profile, aiApiKey: undefined },
          goals,
          boards,
          lastBoardId,
          wellness,
          finance,
          tasks,
          tasksUpdatedAt,
          bestMemorySeconds,
        };
      },
      importSnapshot: (data) => {
        if (!isSnapshot(data)) return false;
        const repaired = repairBoards(
          data.boards,
          typeof data.lastBoardId === "string" ? data.lastBoardId : INBOX_BOARD_ID,
        );
        const pObj = data.profile as unknown as Record<string, unknown> | undefined;
        const rawProvider = pObj?.aiProvider;
        const aiProvider: Profile["aiProvider"] =
          rawProvider === "gemini" || rawProvider === "openai" || rawProvider === "groq"
            ? rawProvider
            : "offline";
        const profile: Profile = {
          name: typeof pObj?.name === "string" ? pObj.name : "",
          aiApiKey: typeof pObj?.aiApiKey === "string" ? pObj.aiApiKey : undefined,
          aiProvider,
          favoriteQuotes: Array.isArray(pObj?.favoriteQuotes)
            ? pObj.favoriteQuotes.filter((quoteId): quoteId is string => typeof quoteId === "string")
            : [],
        };
        set({
          hasInitialized: true,
          hydrateReady: true,
          profile,
          goals: data.goals,
          boards: repaired.boards,
          lastBoardId: repaired.lastBoardId,
          wellness: normalizeWellnessState(data.wellness),
          finance: data.finance ?? EMPTY_FINANCE,
          tasks: isTaskArray((data as Partial<WaymarkSnapshot>).tasks) ? (data as Partial<WaymarkSnapshot>).tasks! : EMPTY_TASKS,
          tasksUpdatedAt: (data as Partial<WaymarkSnapshot>).tasksUpdatedAt || new Date(0).toISOString(),
          bestMemorySeconds: Number.isFinite((data as Partial<WaymarkSnapshot>).bestMemorySeconds)
            ? (data as Partial<WaymarkSnapshot>).bestMemorySeconds!
            : 0,
        });
        return true;
      },
    }),
    {
      name: "waymark.v2",
      storage: createJSONStorage(() => {
        if (typeof window === "undefined") {
          return {
            getItem: () => null,
            setItem: () => { },
            removeItem: () => { },
          };
        }
        return localStorage;
      }),
      skipHydration: true,
      partialize: (s) => ({
        hasInitialized: s.hasInitialized,
        profile: s.profile,
        goals: s.goals,
        boards: s.boards,
        lastBoardId: s.lastBoardId,
        wellness: s.wellness,
        finance: s.finance,
        tasks: s.tasks,
        tasksUpdatedAt: s.tasksUpdatedAt,
        bestMemorySeconds: s.bestMemorySeconds,
      }),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<GoalState>;
        const goals = isGoalArray(p.goals) ? p.goals : current.goals;
        const boards = isBoardArray(p.boards) ? repairBoards(p.boards, current.lastBoardId).boards : current.boards;
        return {
          ...current,
          ...p,
          goals,
          boards,
          lastBoardId: typeof p.lastBoardId === "string" ? p.lastBoardId : current.lastBoardId,
          profile: normalizeProfile(p.profile ?? current.profile),
          wellness: p.wellness ?? current.wellness,
          finance: p.finance ?? current.finance,
          tasks: isTaskArray(p.tasks) ? p.tasks : current.tasks,
          tasksUpdatedAt: typeof p.tasksUpdatedAt === "string" ? p.tasksUpdatedAt : current.tasksUpdatedAt,
          bestMemorySeconds:
            typeof p.bestMemorySeconds === "number" && Number.isFinite(p.bestMemorySeconds)
              ? p.bestMemorySeconds
              : current.bestMemorySeconds,
          hydrateReady: true,
        };
      },
    },
  ),
);

export function newReminder(): Reminder {
  return emptyReminder();
}

export function defaultDraft(kind: GoalKind = "purchase"): GoalDraft {
  const meta = KIND_META[kind];
  return {
    title: "",
    why: "",
    kind,
    target: meta.defaultTarget,
    unit: meta.defaultUnit,
    deadline: null,
    category: "Craft & Work",
    priority: "medium",
    timeOfDay: kind === "habit" ? "anytime" : undefined,
    difficulty: kind === "habit" ? "medium" : undefined,
  };
}

export { effectiveTarget };

if (typeof window !== "undefined") {
  void useGoalStore.persist.rehydrate();
}
