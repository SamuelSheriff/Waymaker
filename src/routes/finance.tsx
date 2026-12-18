import { useMemo, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { format, subDays } from "date-fns";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BarChart3, Landmark, Plus, Trash2, TrendingDown, TrendingUp, WalletCards } from "lucide-react";
import { toast } from "sonner";
import { useGoalStore } from "@/lib/store";
import { nid } from "@/lib/utils";
import { todayKey } from "@/lib/format";
import type { FinanceAsset, FinanceLiability, FinanceTransaction } from "@/lib/types";
import { monthlySubstanceSpending, substanceSpendingByCategory } from "@/lib/substance-use";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/finance")({ component: FinancePage });

function FinancePage() {
  const finance = useGoalStore((s) => s.finance);
  const substanceUseEntries = useGoalStore((s) => s.wellness.substanceUseEntries);
  const setFinance = useGoalStore((s) => s.setFinance);
  const [assetOpen, setAssetOpen] = useState(false);
  const [liabilityOpen, setLiabilityOpen] = useState(false);
  const [transactionOpen, setTransactionOpen] = useState(false);
  const [assetName, setAssetName] = useState("");
  const [assetValue, setAssetValue] = useState("");
  const [assetCategory, setAssetCategory] = useState<FinanceAsset["category"]>("Cash");
  const [liabilityName, setLiabilityName] = useState("");
  const [liabilityBalance, setLiabilityBalance] = useState("");
  const [liabilityCategory, setLiabilityCategory] = useState<FinanceLiability["category"]>("Credit Card");
  const [txType, setTxType] = useState<"in" | "out">("out");
  const [txAmount, setTxAmount] = useState("");
  const [txCategory, setTxCategory] = useState("Food & Groceries");
  const [txNote, setTxNote] = useState("");

  const assetValueTotal = useMemo(() => finance.assets.reduce((sum, asset) => sum + asset.quantity * asset.unitValue, 0), [finance.assets]);
  const liabilityTotal = useMemo(() => finance.liabilities.reduce((sum, liability) => sum + liability.balance, 0), [finance.liabilities]);
  const netWorth = assetValueTotal - liabilityTotal;
  const symbol = finance.currency === "KES" ? "KSh " : "$";
  const cashFlow = useMemo(() => Array.from({ length: 14 }, (_, index) => {
    const date = subDays(new Date(), 13 - index);
    const key = format(date, "yyyy-MM-dd");
    const rows = finance.transactions.filter((transaction) => transaction.date === key);
    return {
      date: key,
      label: format(date, "MMM d"),
      income: rows.filter((transaction) => transaction.type === "in").reduce((sum, transaction) => sum + transaction.amount, 0),
      expenses: rows.filter((transaction) => transaction.type === "out").reduce((sum, transaction) => sum + transaction.amount, 0),
    };
  }), [finance.transactions]);
  const hasCashFlow = cashFlow.some((day) => day.income > 0 || day.expenses > 0);
  const currentMonth = todayKey().slice(0, 7);
  const substanceSpendThisMonth = monthlySubstanceSpending(substanceUseEntries, currentMonth);
  const substanceSpendAllTime = monthlySubstanceSpending(substanceUseEntries);
  const substanceBreakdown = substanceSpendingByCategory(substanceUseEntries, currentMonth);

  const addAsset = (event: FormEvent) => {
    event.preventDefault();
    const value = Number(assetValue);
    if (!assetName.trim() || !Number.isFinite(value) || value < 0) return;
    setFinance({
      assets: [...finance.assets, { id: nid(), name: assetName.trim(), category: assetCategory, quantity: 1, unitValue: value, updatedAt: new Date().toISOString() }],
    });
    setAssetName("");
    setAssetValue("");
    setAssetOpen(false);
  };

  const addLiability = (event: FormEvent) => {
    event.preventDefault();
    const balance = Number(liabilityBalance);
    if (!liabilityName.trim() || !Number.isFinite(balance) || balance < 0) return;
    setFinance({
      liabilities: [...finance.liabilities, { id: nid(), name: liabilityName.trim(), category: liabilityCategory, balance, updatedAt: new Date().toISOString() }],
    });
    setLiabilityName("");
    setLiabilityBalance("");
    setLiabilityOpen(false);
  };

  const addTransaction = (event: FormEvent) => {
    event.preventDefault();
    const amount = Number(txAmount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    const transaction: FinanceTransaction = {
      id: nid(),
      date: todayKey(),
      type: txType,
      amount,
      category: txCategory,
      note: txNote.trim(),
      updatedAt: new Date().toISOString(),
    };
    setFinance({ transactions: [transaction, ...finance.transactions] });
    setTxAmount("");
    setTxNote("");
    setTransactionOpen(false);
    toast("Transaction added");
  };

  const fmt = (value: number) => `${symbol}${value.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 pt-2">
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Money & Cash Flow</p>
          <h1 className="mt-1 font-display text-3xl font-medium tracking-tight italic">Finance</h1>
          <p className="mt-1 text-sm text-muted-foreground">A clear view of assets, obligations, and monthly movement.</p>
        </div>
        <div className="flex rounded-lg border border-border bg-card p-1 text-xs">
          {(["KES", "USD"] as const).map((currency) => (
            <button key={currency} type="button" className={`rounded px-2 py-1 ${finance.currency === currency ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`} onClick={() => setFinance({ currency })}>
              {currency}
            </button>
          ))}
        </div>
      </header>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-sage/40 bg-secondary/30 p-4 shadow-card">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Net worth</p>
          <p className="mt-2 font-display text-2xl tabular-nums text-sage">{fmt(netWorth)}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 shadow-card">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Assets</p>
          <p className="mt-2 font-display text-2xl tabular-nums">{fmt(assetValueTotal)}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 shadow-card">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Liabilities</p>
          <p className="mt-2 font-display text-2xl tabular-nums">{fmt(liabilityTotal)}</p>
        </div>
      </section>

      <section className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 shadow-card">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Substance-use spending</p>
            <p className="mt-1 text-xs text-muted-foreground">Tracked from Wellness and included in cash flow and expenses.</p>
          </div>
          <span className="shrink-0 rounded-full bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-700 dark:text-amber-300">This month</span>
        </div>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <p className="font-display text-2xl tabular-nums">{fmt(substanceSpendThisMonth)}</p>
          <p className="text-xs text-muted-foreground">All-time tracked: {fmt(substanceSpendAllTime)}</p>
        </div>
        {substanceBreakdown.length > 0 ? (
          <ul className="mt-3 space-y-2 border-t border-border/70 pt-3">
            {substanceBreakdown.map((item) => (
              <li key={item.label} className="flex items-center justify-between gap-3 text-sm">
                <span className="truncate">{item.label}</span>
                <span className="shrink-0 tabular-nums">{fmt(item.amount)}</span>
              </li>
            ))}
          </ul>
        ) : <p className="mt-3 border-t border-border/70 pt-3 text-xs text-muted-foreground">No substance-use spending logged this month.</p>}
      </section>

      <section className="rounded-xl border border-border bg-card p-4 shadow-card">
        <div className="flex items-center gap-2"><BarChart3 className="size-4 text-sage" /><div><h2 className="text-sm font-medium">Cash flow</h2><p className="text-xs text-muted-foreground">Income and spending over the last 14 days.</p></div></div>
        {hasCashFlow ? (
          <div className="mt-4 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={cashFlow} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="finance-income" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="var(--color-sage)" stopOpacity={0.28} /><stop offset="95%" stopColor="var(--color-sage)" stopOpacity={0} /></linearGradient>
                  <linearGradient id="finance-expenses" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#d08c78" stopOpacity={0.24} /><stop offset="95%" stopColor="#d08c78" stopOpacity={0} /></linearGradient>
                </defs>
                <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 5" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "var(--color-muted-foreground)", fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={24} />
                <YAxis tick={{ fill: "var(--color-muted-foreground)", fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={(value: number) => value.toLocaleString()} />
                <Tooltip formatter={(value) => fmt(Number(value))} contentStyle={{ background: "var(--color-popover)", border: "1px solid var(--color-border)", borderRadius: 10, fontSize: 12 }} />
                <Area type="monotone" dataKey="income" name="Income" stroke="var(--color-sage)" strokeWidth={2} fill="url(#finance-income)" />
                <Area type="monotone" dataKey="expenses" name="Expenses" stroke="#d08c78" strokeWidth={2} fill="url(#finance-expenses)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : <p className="mt-4 rounded-lg border border-dashed border-border py-8 text-center text-xs text-muted-foreground">Add a transaction to start seeing your cash-flow trend.</p>}
      </section>

      <section className="rounded-xl border border-border bg-card p-4 shadow-card">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2"><WalletCards className="size-4 text-sage" /><h2 className="text-sm font-medium">Assets</h2></div>
          <Button size="sm" variant="outline" onClick={() => setAssetOpen((open) => !open)}><Plus className="size-3.5" />Add</Button>
        </div>
        {assetOpen ? (
          <form onSubmit={addAsset} className="mt-3 grid grid-cols-1 sm:grid-cols-[1fr_150px_130px_auto] gap-2">
            <Input value={assetName} onChange={(event) => setAssetName(event.target.value)} placeholder="Asset name" required />
            <Input value={assetValue} onChange={(event) => setAssetValue(event.target.value)} type="number" min="0" step="0.01" placeholder="Value" required />
            <select value={assetCategory} onChange={(event) => setAssetCategory(event.target.value as FinanceAsset["category"])} className="h-11 rounded-md border border-input bg-background px-3 text-sm">
              <option>Cash</option><option>Crypto</option><option>Stocks</option><option>Real Estate</option><option>Other</option>
            </select>
            <Button type="submit" size="sm">Save</Button>
          </form>
        ) : null}
        <div className="mt-3 space-y-2">
          {finance.assets.map((asset) => (
            <div key={asset.id} className="flex items-center justify-between rounded-lg border border-border/70 bg-secondary/20 px-3 py-2.5">
              <div><p className="text-sm font-medium">{asset.name}</p><p className="text-xs text-muted-foreground">{asset.category}</p></div>
              <div className="flex items-center gap-3"><span className="text-sm tabular-nums">{fmt(asset.unitValue)}</span><Button size="icon-sm" variant="ghost" onClick={() => setFinance({ assets: finance.assets.filter((item) => item.id !== asset.id) })} aria-label={`Delete ${asset.name}`}><Trash2 className="size-3.5" /></Button></div>
            </div>
          ))}
          {finance.assets.length === 0 ? <p className="rounded-lg border border-dashed border-border py-6 text-center text-xs text-muted-foreground">No assets logged.</p> : null}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-4 shadow-card">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2"><Landmark className="size-4 text-sage" /><h2 className="text-sm font-medium">Liabilities</h2></div>
          <Button size="sm" variant="outline" onClick={() => setLiabilityOpen((open) => !open)}><Plus className="size-3.5" />Add</Button>
        </div>
        {liabilityOpen ? (
          <form onSubmit={addLiability} className="mt-3 grid grid-cols-1 sm:grid-cols-[1fr_150px_130px_auto] gap-2">
            <Input value={liabilityName} onChange={(event) => setLiabilityName(event.target.value)} placeholder="Debt name" required />
            <Input value={liabilityBalance} onChange={(event) => setLiabilityBalance(event.target.value)} type="number" min="0" step="0.01" placeholder="Balance" required />
            <select value={liabilityCategory} onChange={(event) => setLiabilityCategory(event.target.value as FinanceLiability["category"])} className="h-11 rounded-md border border-input bg-background px-3 text-sm">
              <option>Credit Card</option><option>Loan</option><option>Mortgage</option><option>Other</option>
            </select>
            <Button type="submit" size="sm">Save</Button>
          </form>
        ) : null}
        <div className="mt-3 space-y-2">
          {finance.liabilities.map((liability) => (
            <div key={liability.id} className="flex items-center justify-between rounded-lg border border-border/70 bg-secondary/20 px-3 py-2.5">
              <div><p className="text-sm font-medium">{liability.name}</p><p className="text-xs text-muted-foreground">{liability.category}</p></div>
              <div className="flex items-center gap-3"><span className="text-sm tabular-nums text-destructive">{fmt(liability.balance)}</span><Button size="icon-sm" variant="ghost" onClick={() => setFinance({ liabilities: finance.liabilities.filter((item) => item.id !== liability.id) })} aria-label={`Delete ${liability.name}`}><Trash2 className="size-3.5" /></Button></div>
            </div>
          ))}
          {finance.liabilities.length === 0 ? <p className="rounded-lg border border-dashed border-border py-6 text-center text-xs text-muted-foreground">No liabilities logged.</p> : null}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-4 shadow-card">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2"><BarChart3 className="size-4 text-sage" /><h2 className="text-sm font-medium">Transactions</h2></div>
          <Button size="sm" variant="outline" onClick={() => setTransactionOpen((open) => !open)}><Plus className="size-3.5" />Add</Button>
        </div>
        {transactionOpen ? (
          <form onSubmit={addTransaction} className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="grid gap-1.5"><Label>Type</Label><select value={txType} onChange={(event) => setTxType(event.target.value as "in" | "out")} className="h-11 rounded-md border border-input bg-background px-3 text-sm"><option value="in">Income</option><option value="out">Expense</option></select></div>
            <div className="grid gap-1.5"><Label>Amount</Label><Input value={txAmount} onChange={(event) => setTxAmount(event.target.value)} type="number" min="0.01" step="0.01" required /></div>
            <div className="grid gap-1.5"><Label>Category</Label><select value={txCategory} onChange={(event) => setTxCategory(event.target.value)} className="h-11 rounded-md border border-input bg-background px-3 text-sm"><option>Rent/Housing</option><option>Food & Groceries</option><option>Transport</option><option>Utilities</option><option>Entertainment</option><option>Health</option><option>Shopping</option><option>Salary</option><option>Business</option><option>Investment returns</option><option>Other</option></select></div>
            <div className="grid gap-1.5"><Label>Note</Label><Input value={txNote} onChange={(event) => setTxNote(event.target.value)} placeholder="Optional" /></div>
            <Button type="submit" size="sm" className="sm:col-span-2">Save transaction</Button>
          </form>
        ) : null}
        <div className="mt-3 space-y-2">
          {finance.transactions.slice(0, 12).map((transaction) => (
            <div key={transaction.id} className="flex items-center justify-between rounded-lg border border-border/70 bg-secondary/20 px-3 py-2.5">
              <div className="flex min-w-0 items-center gap-2">{transaction.type === "in" ? <TrendingUp className="size-4 shrink-0 text-sage" /> : <TrendingDown className="size-4 shrink-0 text-destructive" />}<div className="min-w-0"><p className="truncate text-sm font-medium">{transaction.category}</p><p className="text-xs text-muted-foreground">{transaction.date}{transaction.note ? ` · ${transaction.note}` : ""}</p></div></div>
              <div className="flex items-center gap-2"><span className={`text-sm tabular-nums ${transaction.type === "in" ? "text-sage" : "text-destructive"}`}>{transaction.type === "in" ? "+" : "-"}{fmt(transaction.amount)}</span>{transaction.source === "wellness-substance" ? <span className="text-[10px] text-muted-foreground">Manage in Wellness</span> : <Button size="icon-sm" variant="ghost" onClick={() => setFinance({ transactions: finance.transactions.filter((item) => item.id !== transaction.id) })} aria-label="Delete transaction"><Trash2 className="size-3.5" /></Button>}</div>
            </div>
          ))}
          {finance.transactions.length === 0 ? <p className="rounded-lg border border-dashed border-border py-6 text-center text-xs text-muted-foreground">No transactions logged.</p> : null}
        </div>
      </section>
    </div>
  );
}
