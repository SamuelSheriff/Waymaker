import { useState, type ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Droplets, Moon, Footprints, HeartPulse, Plus, Check, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useGoalStore } from "@/lib/store";
import { todayKey } from "@/lib/format";
import { nid } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/wellness")({ component: WellnessPage });

const MOODS = ["Peaceful", "Focused", "Grateful", "Strong", "Restless", "Tired"];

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
