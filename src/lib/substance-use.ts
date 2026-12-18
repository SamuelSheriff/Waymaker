import type { FinanceTransaction, SubstanceUseEntry } from "./types.ts";

export const SUBSTANCE_EXPENSE_CATEGORY = "Substance use";
const TRANSACTION_ID_PREFIX = "substance-use:";

export function substanceUseTransactionId(entryId: string): string {
  return `${TRANSACTION_ID_PREFIX}${entryId}`;
}

export function substanceLabel(entry: Pick<SubstanceUseEntry, "substance" | "otherName">): string {
  return entry.substance === "Other" ? entry.otherName.trim() || "Other" : entry.substance;
}

export function toSubstanceExpense(entry: SubstanceUseEntry): FinanceTransaction | null {
  if (entry.cost <= 0) return null;
  return {
    id: substanceUseTransactionId(entry.id),
    date: entry.date,
    type: "out",
    amount: entry.cost,
    category: SUBSTANCE_EXPENSE_CATEGORY,
    note: `${substanceLabel(entry)} · ${entry.amount} ${entry.unit}`,
    source: "wellness-substance",
    updatedAt: new Date().toISOString(),
  };
}

export function monthlySubstanceSpending(entries: SubstanceUseEntry[], month?: string): number {
  return entries
    .filter((entry) => !month || entry.date.startsWith(month))
    .reduce((total, entry) => total + entry.cost, 0);
}

export function substanceSpendingByCategory(entries: SubstanceUseEntry[], month?: string): Array<{
  label: string;
  amount: number;
}> {
  const totals = new Map<string, number>();
  for (const entry of entries) {
    if (month && !entry.date.startsWith(month)) continue;
    const label = substanceLabel(entry);
    totals.set(label, (totals.get(label) ?? 0) + entry.cost);
  }
  return Array.from(totals, ([label, amount]) => ({ label, amount }))
    .sort((a, b) => b.amount - a.amount || a.label.localeCompare(b.label));
}
