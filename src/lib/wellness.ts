import type { SubstanceUseEntry, WellnessState } from "./types.ts";
import { SUBSTANCE_CATEGORIES } from "./types.ts";

export const EMPTY_WELLNESS: WellnessState = {
  water: 0,
  waterGoal: 2500,
  sleep: 0,
  sleepGoal: 8,
  steps: 0,
  stepsGoal: 10000,
  mood: "",
  journal: "",
  intentions: [],
  waterEntries: [],
  sleepEntries: [],
  stepsEntries: [],
  substanceUseEntries: [],
  updatedAt: new Date(0).toISOString(),
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function normalizeSubstanceUseEntry(value: unknown): SubstanceUseEntry | null {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.substance !== "string" ||
    !SUBSTANCE_CATEGORIES.includes(value.substance as SubstanceUseEntry["substance"]) ||
    typeof value.amount !== "number" ||
    !Number.isFinite(value.amount) ||
    value.amount <= 0 ||
    typeof value.cost !== "number" ||
    !Number.isFinite(value.cost) ||
    value.cost < 0 ||
    typeof value.date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value.date) ||
    typeof value.createdAt !== "string"
  ) {
    return null;
  }
  return {
    id: value.id,
    substance: value.substance as SubstanceUseEntry["substance"],
    otherName: typeof value.otherName === "string" ? value.otherName : "",
    amount: value.amount,
    unit: typeof value.unit === "string" ? value.unit : "",
    cost: value.cost,
    date: value.date,
    createdAt: value.createdAt,
  };
}

export function normalizeWellnessState(value: unknown): WellnessState {
  const source = isRecord(value) ? value : {};
  const normalizedSource = { ...source };
  delete normalizedSource.medications;
  delete normalizedSource.medicationLogs;
  return {
    ...EMPTY_WELLNESS,
    ...normalizedSource,
    intentions: Array.isArray(source.intentions) ? source.intentions as WellnessState["intentions"] : [],
    waterEntries: Array.isArray(source.waterEntries) ? source.waterEntries as WellnessState["waterEntries"] : [],
    sleepEntries: Array.isArray(source.sleepEntries) ? source.sleepEntries as WellnessState["sleepEntries"] : [],
    stepsEntries: Array.isArray(source.stepsEntries) ? source.stepsEntries as WellnessState["stepsEntries"] : [],
    substanceUseEntries: Array.isArray(source.substanceUseEntries)
      ? source.substanceUseEntries
        .map(normalizeSubstanceUseEntry)
        .filter((entry): entry is SubstanceUseEntry => entry !== null)
      : [],
    updatedAt: typeof source.updatedAt === "string" ? source.updatedAt : EMPTY_WELLNESS.updatedAt,
  };
}
