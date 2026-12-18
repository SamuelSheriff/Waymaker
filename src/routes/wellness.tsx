import { useState, type FormEvent, type ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { format, subDays } from "date-fns";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Check, Droplets, Footprints, HeartPulse, Moon, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useGoalStore } from "@/lib/store";
import { todayKey } from "@/lib/format";
import { nid } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { SUBSTANCE_CATEGORIES, type SubstanceCategory, type SubstanceUseEntry, type WellnessEntry } from "@/lib/types";
import { substanceLabel } from "@/lib/substance-use";

export const Route = createFileRoute("/wellness")({ component: WellnessPage });

const MOODS = ["Peaceful", "Focused", "Grateful", "Strong", "Restless", "Tired"];

function TrendPanel({ title, unit, goal, entries, color }: {
  title: string;
  unit: string;
  goal: number;
  entries: WellnessEntry[];
  color: string;
}) {
  const series = Array.from({ length: 14 }, (_, index) => {
    const date = subDays(new Date(), 13 - index);
    const key = format(date, "yyyy-MM-dd");
    return {
      label: format(date, "MMM d"),
      actual: entries.find((entry) => entry.date === key)?.value ?? null,
    };
  });
  const hasEntries = series.some((day) => day.actual !== null);
  return (
    <article className="rounded-xl border border-border bg-card p-3 shadow-card">
      <div className="flex items-start justify-between gap-2">
        <div><h3 className="text-sm font-medium">{title}</h3><p className="text-[11px] text-muted-foreground">Last 14 days · goal {goal.toLocaleString()} {unit}</p></div>
      </div>
      {hasEntries ? (
        <div className="mt-2 h-36">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={series} margin={{ top: 8, right: 4, left: -20, bottom: 0 }}>
              <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 5" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: "var(--color-muted-foreground)", fontSize: 9 }} tickLine={false} axisLine={false} minTickGap={22} />
              <YAxis tick={{ fill: "var(--color-muted-foreground)", fontSize: 9 }} tickLine={false} axisLine={false} width={34} />
              <Tooltip formatter={(value) => [`${Number(value).toLocaleString()} ${unit}`, title]} contentStyle={{ background: "var(--color-popover)", border: "1px solid var(--color-border)", borderRadius: 10, fontSize: 11 }} />
              <Line type="monotone" dataKey="actual" name={title} stroke={color} strokeWidth={2.5} dot={{ r: 2, fill: color }} activeDot={{ r: 4 }} connectNulls />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : <p className="mt-3 flex h-28 items-center justify-center rounded-lg border border-dashed border-border px-3 text-center text-xs text-muted-foreground">Log a daily value to see your trend.</p>}
    </article>
  );
}

function MetricCard({
  title,
  value,
  goal,
  unit,
  icon,
  onChange,
}: {
  title: string;
  value: number;
  goal: number;
  unit: string;
  icon: ReactNode;
  onChange: (value: number) => void;
}) {
  const percent = goal > 0 ? Math.min(100, Math.round((value / goal) * 100)) : 0;
  const increment = title === "Sleep" ? 1 : title === "Steps" ? 500 : 250;
  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-card">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-medium">
          <span className="text-sage">{icon}</span>
          {title}
        </div>
        <span className="font-display text-lg tabular-nums">{value.toLocaleString()} <span className="text-xs text-muted-foreground">{unit}</span></span>
      </div>
      <Progress value={percent} className="mt-3 h-2" />
      <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
        <span>{percent}% of {goal.toLocaleString()} {unit}</span>
        <div className="flex gap-1.5">
          <Button type="button" size="sm" variant="outline" className="h-7 px-2" onClick={() => onChange(Math.max(0, value - increment))}>-</Button>
          <Button type="button" size="sm" className="h-7 px-2" onClick={() => onChange(value + increment)}>+</Button>
        </div>
      </div>
    </div>
  );
}

function WellnessPage() {
  const wellness = useGoalStore((s) => s.wellness);
  const setWellness = useGoalStore((s) => s.setWellness);
  const addSubstanceUse = useGoalStore((s) => s.addSubstanceUse);
  const updateSubstanceUse = useGoalStore((s) => s.updateSubstanceUse);
  const removeSubstanceUse = useGoalStore((s) => s.removeSubstanceUse);
  const finance = useGoalStore((s) => s.finance);
  const [newIntention, setNewIntention] = useState("");
  const [journalDraft, setJournalDraft] = useState(wellness.journal);
  const [substance, setSubstance] = useState<SubstanceCategory>("Khat");
  const [otherName, setOtherName] = useState("");
  const [useAmount, setUseAmount] = useState("");
  const [useUnit, setUseUnit] = useState("");
  const [useCost, setUseCost] = useState("");
  const [useDate, setUseDate] = useState(todayKey());
  const [editingSubstanceId, setEditingSubstanceId] = useState<string | null>(null);

  const currentDate = todayKey();
  const currentMonth = currentDate.slice(0, 7);
  const substanceHistory = [...wellness.substanceUseEntries]
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const monthlySubstanceSpend = wellness.substanceUseEntries
    .filter((entry) => entry.date.startsWith(currentMonth))
    .reduce((total, entry) => total + entry.cost, 0);
  const allTimeSubstanceSpend = wellness.substanceUseEntries
    .reduce((total, entry) => total + entry.cost, 0);
  const currencySymbol = finance.currency === "KES" ? "KSh " : "$";

  const setWater = (value: number) => {
    setWellness({
      water: value,
      waterEntries: [...wellness.waterEntries.filter((entry) => entry.date !== todayKey()), { date: todayKey(), value }],
    });
  };
  const setSleep = (value: number) => {
    setWellness({
      sleep: value,
      sleepEntries: [...wellness.sleepEntries.filter((entry) => entry.date !== todayKey()), { date: todayKey(), value }],
    });
  };
  const setSteps = (value: number) => {
    setWellness({
      steps: value,
      stepsEntries: [...wellness.stepsEntries.filter((entry) => entry.date !== todayKey()), { date: todayKey(), value }],
    });
  };
  const addIntention = () => {
    const title = newIntention.trim();
    if (!title) return;
    setWellness({ intentions: [...wellness.intentions, { id: nid(), title, done: false }] });
    setNewIntention("");
  };
  const resetSubstanceForm = () => {
    setEditingSubstanceId(null);
    setSubstance("Khat");
    setOtherName("");
    setUseAmount("");
    setUseUnit("");
    setUseCost("");
    setUseDate(todayKey());
  };
  const submitSubstanceUse = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const amount = Number(useAmount);
    const cost = Number(useCost || 0);
    if (
      !Number.isFinite(amount) || amount <= 0 ||
      !Number.isFinite(cost) || cost < 0 ||
      !useDate || !useUnit.trim() ||
      (substance === "Other" && !otherName.trim())
    ) {
      toast("Enter a valid substance, amount, date, and cost");
      return;
    }
    const entry: Omit<SubstanceUseEntry, "id" | "createdAt"> = {
      substance,
      otherName: substance === "Other" ? otherName.trim() : "",
      amount,
      unit: useUnit.trim() || "units",
      cost,
      date: useDate,
    };
    if (editingSubstanceId) {
      updateSubstanceUse(editingSubstanceId, entry);
      toast("Substance-use entry updated");
    } else {
      addSubstanceUse(entry);
      toast("Entry saved; its cost is included in Finance");
    }
    resetSubstanceForm();
  };
  const editSubstanceEntry = (entry: SubstanceUseEntry) => {
    setEditingSubstanceId(entry.id);
    setSubstance(entry.substance);
    setOtherName(entry.otherName);
    setUseAmount(String(entry.amount));
    setUseUnit(entry.unit);
    setUseCost(String(entry.cost));
    setUseDate(entry.date);
    document.getElementById("substance-use-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
  };
  const completed = wellness.intentions.filter((item) => item.done).length;
  const formatMoney = (value: number) => `${currencySymbol}${value.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 pt-2">
      <header>
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Body & Mind</p>
        <h1 className="mt-1 font-display text-3xl font-medium tracking-tight italic">Wellness</h1>
        <p className="mt-1 text-sm text-muted-foreground">Daily signals for a clearer, steadier path.</p>
      </header>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <MetricCard title="Water" value={wellness.water} goal={wellness.waterGoal} unit="ml" icon={<Droplets className="size-4" />} onChange={setWater} />
        <MetricCard title="Sleep" value={wellness.sleep} goal={wellness.sleepGoal} unit="hrs" icon={<Moon className="size-4" />} onChange={setSleep} />
        <MetricCard title="Steps" value={wellness.steps} goal={wellness.stepsGoal} unit="steps" icon={<Footprints className="size-4" />} onChange={setSteps} />
      </section>

      <section>
        <div className="mb-3"><h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Your trends</h2><p className="mt-1 text-xs text-muted-foreground">Use the daily + / − controls above to build a history.</p></div>
        <div className="grid gap-3 md:grid-cols-3">
          <TrendPanel title="Water" unit="ml" goal={wellness.waterGoal} entries={wellness.waterEntries} color="var(--color-sky-400)" />
          <TrendPanel title="Sleep" unit="hrs" goal={wellness.sleepGoal} entries={wellness.sleepEntries} color="var(--color-violet-400)" />
          <TrendPanel title="Steps" unit="steps" goal={wellness.stepsGoal} entries={wellness.stepsEntries} color="var(--color-sage)" />
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-4 shadow-card">
        <div className="flex items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-sage/30 bg-sage/10 text-sage">
            <HeartPulse className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-medium">Substance-use log</h2>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Track what you use, the amount, and what it costs. Logged costs are added to Finance as expenses.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-lg border border-border/70 bg-secondary/20 p-3">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">This month</p>
            <p className="mt-1 text-lg font-medium tabular-nums">{formatMoney(monthlySubstanceSpend)}</p>
          </div>
          <div className="rounded-lg border border-border/70 bg-secondary/20 p-3">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">All-time tracked</p>
            <p className="mt-1 text-lg font-medium tabular-nums">{formatMoney(allTimeSubstanceSpend)}</p>
          </div>
        </div>

        <form id="substance-use-form" onSubmit={submitSubstanceUse} className="mt-4 space-y-3 rounded-lg border border-border/70 bg-secondary/15 p-3">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{editingSubstanceId ? "Edit entry" : "Log use"}</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1.5 text-xs font-medium">
              Substance
              <select value={substance} onChange={(event) => setSubstance(event.target.value as SubstanceCategory)} className="h-11 rounded-md border border-input bg-background px-3 text-sm">
                {SUBSTANCE_CATEGORIES.map((category) => <option key={category}>{category}</option>)}
              </select>
            </label>
            {substance === "Other" ? (
              <label className="grid gap-1.5 text-xs font-medium">
                Name
                <Input value={otherName} onChange={(event) => setOtherName(event.target.value)} maxLength={60} placeholder="Name the substance" required />
              </label>
            ) : null}
            <label className="grid gap-1.5 text-xs font-medium">
              Amount
              <Input value={useAmount} onChange={(event) => setUseAmount(event.target.value)} type="number" min="0.001" step="any" placeholder="e.g. 2" required />
            </label>
            <label className="grid gap-1.5 text-xs font-medium">
              Unit
              <Input value={useUnit} onChange={(event) => setUseUnit(event.target.value)} maxLength={30} placeholder="e.g. cups, grams, sticks" required />
            </label>
            <label className="grid gap-1.5 text-xs font-medium">
              Cost ({finance.currency})
              <Input value={useCost} onChange={(event) => setUseCost(event.target.value)} type="number" min="0" step="0.01" placeholder="0 if no cost" />
            </label>
            <label className="grid gap-1.5 text-xs font-medium">
              Date
              <Input value={useDate} onChange={(event) => setUseDate(event.target.value)} type="date" required />
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" className="gap-1.5"><Plus className="size-3.5" />{editingSubstanceId ? "Save changes" : "Save entry"}</Button>
            {editingSubstanceId ? <Button type="button" size="sm" variant="ghost" onClick={resetSubstanceForm}>Cancel</Button> : null}
          </div>
        </form>

        <div className="mt-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Use history</h3>
            <span className="text-[11px] text-muted-foreground">{wellness.substanceUseEntries.length} total</span>
          </div>
          {substanceHistory.length > 0 ? (
            <ul className="mt-2 space-y-2">
              {substanceHistory.map((entry) => (
                <li key={entry.id} className="flex items-center gap-2 rounded-lg border border-border/70 bg-background/50 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{substanceLabel(entry)}</p>
                    <p className="truncate text-[11px] text-muted-foreground">{entry.date} · {entry.amount} {entry.unit} · {formatMoney(entry.cost)}</p>
                  </div>
                  <Button type="button" size="icon-sm" variant="ghost" aria-label={`Edit ${substanceLabel(entry)} entry`} onClick={() => editSubstanceEntry(entry)}>
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button type="button" size="icon-sm" variant="ghost" aria-label={`Delete ${substanceLabel(entry)} entry`} onClick={() => {
                    removeSubstanceUse(entry.id);
                    if (editingSubstanceId === entry.id) resetSubstanceForm();
                    toast("Entry removed from Wellness and Finance");
                  }}>
                    <Trash2 className="size-3.5" />
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 rounded-lg border border-dashed border-border px-3 py-5 text-center text-xs text-muted-foreground">No entries yet. Your log is private to your account.</p>
          )}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-4 shadow-card">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Intentions</p>
            <p className="mt-1 text-sm">{completed} of {wellness.intentions.length} complete</p>
          </div>
          {completed === wellness.intentions.length && wellness.intentions.length > 0 ? (
            <span className="rounded-full border border-sage/40 bg-sage/10 px-2.5 py-1 text-xs font-medium text-sage">Complete</span>
          ) : null}
        </div>
        <div className="mt-3 flex gap-2">
          <Input value={newIntention} onChange={(event) => setNewIntention(event.target.value)} onKeyDown={(event) => event.key === "Enter" && addIntention()} placeholder="One intention for today" />
          <Button size="icon" onClick={addIntention} aria-label="Add intention"><Plus className="size-4" /></Button>
        </div>
        <div className="mt-3 space-y-2">
          {wellness.intentions.map((item) => (
            <div key={item.id} className="flex items-center gap-2 rounded-lg border border-border/70 bg-secondary/20 px-3 py-2">
              <button
                type="button"
                className={cn("flex size-7 shrink-0 items-center justify-center rounded-full border", item.done ? "border-sage bg-sage text-sage-foreground" : "border-border")}
                onClick={() => setWellness({ intentions: wellness.intentions.map((entry) => entry.id === item.id ? { ...entry, done: !entry.done } : entry) })}
                aria-label={item.done ? `Mark ${item.title} incomplete` : `Complete ${item.title}`}
              >
                {item.done ? <Check className="size-4" /> : null}
              </button>
              <span className={cn("min-w-0 flex-1 text-sm", item.done && "text-muted-foreground line-through")}>{item.title}</span>
              <Button type="button" size="icon-sm" variant="ghost" onClick={() => setWellness({ intentions: wellness.intentions.filter((entry) => entry.id !== item.id) })} aria-label={`Delete ${item.title}`}>
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          ))}
          {wellness.intentions.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border py-6 text-center text-xs text-muted-foreground">No intentions for today.</p>
          ) : null}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-4 shadow-card">
        <div className="flex items-center gap-2">
          <HeartPulse className="size-4 text-sage" />
          <h2 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Mood</h2>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {MOODS.map((mood) => (
            <button
              type="button"
              key={mood}
              onClick={() => setWellness({ mood })}
              className={cn("h-11 rounded-lg border text-sm transition-colors", wellness.mood === mood ? "border-sage bg-sage/10 text-sage" : "border-border bg-secondary/20 text-muted-foreground")}
            >
              {mood}
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-4 shadow-card">
        <div className="mb-3">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Journal</p>
        </div>
        <textarea
          value={journalDraft}
          onChange={(event) => setJournalDraft(event.target.value)}
          className="min-h-28 w-full resize-y rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          placeholder="A few honest lines about today..."
        />
        <Button className="mt-3" size="sm" onClick={() => { setWellness({ journal: journalDraft }); toast("Journal saved"); }}>Save entry</Button>
      </section>
    </div>
  );
}
