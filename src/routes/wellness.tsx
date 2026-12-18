import { useState, type ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { format, subDays } from "date-fns";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Droplets, Moon, Footprints, HeartPulse, Plus, Check, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useGoalStore } from "@/lib/store";
import { todayKey } from "@/lib/format";
import { nid } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import type { WellnessEntry } from "@/lib/types";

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
  const increment =
    title === "Sleep" ? 1 : title === "Steps" ? 500 : 250;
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
  const [newIntention, setNewIntention] = useState("");
  const [journalDraft, setJournalDraft] = useState(wellness.journal);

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

  const completed = wellness.intentions.filter((item) => item.done).length;

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 pt-2">
      <header>
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Body & Mind</p>
        <h1 className="mt-1 font-display text-3xl font-medium tracking-tight italic">Wellness</h1>
        <p className="mt-1 text-sm text-muted-foreground">Daily signals for a clearer, steadier path.</p>
      </header>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
