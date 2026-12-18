export type GoalKind = "purchase" | "habit" | "project";
export type GoalStatus = "active" | "paused" | "completed";
export type StickyTone = "paper" | "sage" | "ink" | "clay" | "gold" | "sky" | "violet" | "rose" | "mint" | "orange";
export type DrawTool = "pen" | "line" | "highlighter" | "eraser";

export type HabitTimeOfDay = "morning" | "afternoon" | "evening" | "anytime";
export type HabitDifficulty = "easy" | "medium" | "hard";

export type BoardNodeKind = "card" | "rectangle" | "circle" | "diamond" | "pill" | "symbol";
export type BoardSymbol = "star" | "target" | "flag" | "sparkle" | "alert" | "heart" | "lightbulb" | "check";

export interface Milestone {
  id: string;
  title: string;
  done: boolean;
  dueDate?: string | null;
  notes?: string;
}

export interface CheckIn {
  id: string;
  at: string;
  amount: number;
  note: string;
}

export interface Reminder {
  enabled: boolean;
  time: string;
  days: number[];
  lastFiredDate: string | null;
  message: string;
}

export interface Task {
  id: string;
  title: string;
  note: string;
  goalId: string | null;
  dueAt: string | null;
  remindAt: string | null;
  reminderFiredAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskCollection {
  items: Task[];
  updatedAt: string;
}

export interface Goal {
  id: string;
  userId?: string;
  title: string;
  why: string;
  kind: GoalKind;
  status: GoalStatus;
  target: number;
  current: number;
  unit: string;
  deadline: string | null;
  createdAt: string;
  milestones: Milestone[];
  checkIns: CheckIn[];
  reminder: Reminder | null;
  boardId: string;
  category?: string;
  priority?: "gentle" | "medium" | "core";
  obstacle?: string;
  protocol?: string;
  frequencyPerWeek?: number;
  timeOfDay?: HabitTimeOfDay;
  difficulty?: HabitDifficulty;
  streakShields?: number;
  shieldUsedDates?: string[];
  updatedAt?: string;
}

export interface StrokePoint {
  x: number;
  y: number;
}

export interface Stroke {
  id: string;
  tool: DrawTool;
  color: string;
  size: number;
  points: StrokePoint[];
}

export interface Sticky {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  tone: StickyTone;
  kind?: BoardNodeKind;
  symbol?: BoardSymbol;
  status?: "todo" | "in_progress" | "done";
  linkedGoalId?: string;
  linkedMilestoneId?: string;
}

export interface BoardConnection {
  id: string;
  fromId: string;
  toId: string;
  label?: string;
  style?: "arrow" | "dashed" | "solid";
}

export interface Board {
  id: string;
  userId?: string;
  title: string;
  goalId: string | null;
  strokes: Stroke[];
  stickies: Sticky[];
  connections?: BoardConnection[];
  updatedAt: string;
}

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
}

export interface Profile {
  name: string;
  userId?: string;
  aiApiKey?: string;
  aiProvider?: "offline" | "gemini" | "openai" | "groq";
  favoriteQuotes: string[];
}

export interface WellnessIntention {
  id: string;
  title: string;
  done: boolean;
}

export interface WellnessEntry {
  date: string;
  value: number;
  note?: string;
}

export const SUBSTANCE_CATEGORIES = ["Khat", "Cannabis", "Alcohol", "Cigarettes", "Other"] as const;
export type SubstanceCategory = (typeof SUBSTANCE_CATEGORIES)[number];

export interface SubstanceUseEntry {
  id: string;
  substance: SubstanceCategory;
  otherName: string;
  amount: number;
  unit: string;
  cost: number;
  date: string;
  createdAt: string;
}

export interface WellnessState {
  water: number;
  waterGoal: number;
  sleep: number;
  sleepGoal: number;
  steps: number;
  stepsGoal: number;
  mood: string;
  journal: string;
  intentions: WellnessIntention[];
  waterEntries: WellnessEntry[];
  sleepEntries: WellnessEntry[];
  stepsEntries: WellnessEntry[];
  substanceUseEntries: SubstanceUseEntry[];
  updatedAt: string;
}

export interface FinanceAsset {
  id: string;
  name: string;
  category: "Cash" | "Crypto" | "Stocks" | "Real Estate" | "Other";
  quantity: number;
  unitValue: number;
  updatedAt: string;
}

export interface FinanceLiability {
  id: string;
  name: string;
  category: "Credit Card" | "Loan" | "Mortgage" | "Other";
  balance: number;
  updatedAt: string;
}

export interface FinanceTransaction {
  id: string;
  date: string;
  type: "in" | "out";
  amount: number;
  category: string;
  note: string;
  source?: "wellness-substance";
  updatedAt: string;
}

export interface FinanceBudget {
  id: string;
  category: string;
  limit: number;
  updatedAt: string;
}

export interface FinanceSnapshot {
  date: string;
  netWorth: number;
}

export interface FinanceState {
  currency: "KES" | "USD";
  assets: FinanceAsset[];
  liabilities: FinanceLiability[];
  transactions: FinanceTransaction[];
  budgets: FinanceBudget[];
  history: FinanceSnapshot[];
  updatedAt: string;
}

export const KIND_META: Record<
  GoalKind,
  { label: string; hint: string; defaultUnit: string; defaultTarget: number }
> = {
  purchase: {
    label: "Purchase",
    hint: "Save toward a thing you want",
    defaultUnit: "USD",
    defaultTarget: 500,
  },
  habit: {
    label: "Habit",
    hint: "Show up, count the days",
    defaultUnit: "days",
    defaultTarget: 30,
  },
  project: {
    label: "Project",
    hint: "Break a bigger thing into marks",
    defaultUnit: "steps",
    defaultTarget: 5,
  },
};

export const GOAL_CATEGORIES = [
  "Craft & Work",
  "Health & Body",
  "Mind & Spirit",
  "Finance",
  "Learning",
  "Life & Home",
] as const;

export const WEEKDAYS = [
  { id: 0, label: "S", name: "Sunday" },
  { id: 1, label: "M", name: "Monday" },
  { id: 2, label: "T", name: "Tuesday" },
  { id: 3, label: "W", name: "Wednesday" },
  { id: 4, label: "T", name: "Thursday" },
  { id: 5, label: "F", name: "Friday" },
  { id: 6, label: "S", name: "Saturday" },
] as const;
