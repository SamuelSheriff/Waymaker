import assert from "node:assert/strict";
import test from "node:test";
import { EMPTY_WELLNESS, normalizeWellnessState } from "./wellness.ts";
import {
  monthlySubstanceSpending,
  substanceSpendingByCategory,
  toSubstanceExpense,
} from "./substance-use.ts";
import type { SubstanceUseEntry } from "./types.ts";

const entries: SubstanceUseEntry[] = [
  {
    id: "khat-1",
    substance: "Khat",
    otherName: "",
    amount: 2,
    unit: "bundles",
    cost: 120,
    date: "2026-12-01",
    createdAt: "2026-12-01T10:00:00.000Z",
  },
  {
    id: "khat-2",
    substance: "Khat",
    otherName: "",
    amount: 1,
    unit: "bundle",
    cost: 70,
    date: "2026-12-02",
    createdAt: "2026-12-02T10:00:00.000Z",
  },
  {
    id: "other-1",
    substance: "Other",
    otherName: "Example",
    amount: 1,
    unit: "item",
    cost: 0,
    date: "2026-11-30",
    createdAt: "2026-11-30T10:00:00.000Z",
  },
];

test("legacy Wellness data normalizes without treating old medication records as substance use", () => {
  const wellness = normalizeWellnessState({
    ...EMPTY_WELLNESS,
    water: 750,
    medications: [{ id: "legacy", name: "Old record" }],
  });
  assert.equal(wellness.water, 750);
  assert.deepEqual(wellness.substanceUseEntries, []);
  assert.equal("medications" in wellness, false);
});

test("substance spending totals support monthly and per-category views", () => {
  assert.equal(monthlySubstanceSpending(entries, "2026-12"), 190);
  assert.equal(monthlySubstanceSpending(entries), 190);
  assert.deepEqual(substanceSpendingByCategory(entries, "2026-12"), [{ label: "Khat", amount: 190 }]);
});

test("paid use creates a linked Finance expense; zero-cost use does not", () => {
  const transaction = toSubstanceExpense(entries[0]);
  assert.equal(transaction?.id, "substance-use:khat-1");
  assert.equal(transaction?.category, "Substance use");
  assert.equal(transaction?.type, "out");
  assert.equal(transaction?.amount, 120);
  assert.equal(transaction?.source, "wellness-substance");
  assert.equal(toSubstanceExpense(entries[2]), null);
});
