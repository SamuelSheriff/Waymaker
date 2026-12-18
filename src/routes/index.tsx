import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { Bookmark, BookmarkCheck, Bell, Check, ChevronRight, Moon, PenLine, Shield, Sparkles, Sun, Sunrise, Zap } from "lucide-react";
import { useGoalStore } from "@/lib/store";
import { greetingFor, progressOf } from "@/lib/format";
import { type HabitTimeOfDay } from "@/lib/types";
import { habitStreakInfo, nextMilestone } from "@/lib/stats";
import { calculateMomentum } from "@/lib/intelligence";
import { GoalCard } from "@/components/goal-card";
import { ProgressRing } from "@/components/progress-ring";
import { LogProgressSheet } from "@/components/composer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type { Goal } from "@/lib/types";
import { dailyQuote } from "@/lib/quotes";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  const goals = useGoalStore((s) => s.goals);
  const name = useGoalStore((s) => s.profile.name);
  const setName = useGoalStore((s) => s.setName);
  const logProgress = useGoalStore((s) => s.logProgress);
  const toggleMilestone = useGoalStore((s) => s.toggleMilestone);
  const applyStreakShield = useGoalStore((s) => s.useStreakShield);
  const tasks = useGoalStore((s) => s.tasks);
  const toggleTask = useGoalStore((s) => s.toggleTask);
  const favoriteQuotes = useGoalStore((s) => s.profile.favoriteQuotes ?? []);
  const toggleFavoriteQuote = useGoalStore((s) => s.toggleFavoriteQuote);
  const [logGoal, setLogGoal] = useState<Goal | null>(null);

  const currentHour = new Date().getHours();
  const currentPeriod: HabitTimeOfDay =
    currentHour < 12 ? "morning" : currentHour < 18 ? "afternoon" : "evening";
  const [periodFilter, setPeriodFilter] = useState<HabitTimeOfDay | "all">("all");

  const active = goals.filter((g) => g.status === "active");
  const done = goals.filter((g) => g.status === "completed");
  const overall = useMemo(() => {
    if (goals.length === 0) return 0;
    const sum = goals.reduce((a, g) => a + progressOf(g), 0);
    return sum / goals.length;
  }, [goals]);

  const dueToday = active.filter((g) => {
    const r = g.reminder;
    if (!r?.enabled) return false;
    return r.days.includes(new Date().getDay());
  });

  const todayHabits = active.filter((g) => g.kind === "habit");
  const filteredHabits = todayHabits.filter((h) => {
    if (periodFilter === "all") return true;
    return h.timeOfDay === periodFilter || h.timeOfDay === "anytime" || !h.timeOfDay;
  });

  const nextSteps = active.flatMap((g) => {
    if (g.kind !== "project") return [];
    const step = nextMilestone(g);
    return step ? [{ goal: g, step }] : [];
  });

  const momentum = useMemo(() => calculateMomentum(goals), [goals]);
  const quote = dailyQuote();
  const openTasks = useMemo(() => tasks
    .filter((task) => !task.completedAt)
    .sort((a, b) => a.dueAt && b.dueAt ? a.dueAt.localeCompare(b.dueAt) : a.dueAt ? -1 : b.dueAt ? 1 : a.createdAt.localeCompare(b.createdAt))
    .slice(0, 3), [tasks]);

  const greet = greetingFor();
  const hello = name.trim() ? `${greet}, ${name.trim()}` : greet;

  return (
    <div className="stagger-in mx-auto w-full max-w-2xl space-y-6 pt-2">
      <header>
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {format(new Date(), "EEEE d MMMM")}
        </p>
        <h1 className="mt-1 font-display text-3xl font-medium tracking-tight italic">{hello}</h1>
        {!name.trim() ? (
          <div className="mt-3 flex gap-2">
            <Input
              placeholder="What should we call you?"
              aria-label="Your name"
              className="max-w-xs"
              onKeyDown={(e) => {
                if (e.key === "Enter") setName((e.target as HTMLInputElement).value);
              }}
              onBlur={(e) => {
                if (e.target.value.trim()) setName(e.target.value);
              }}
            />
          </div>
        ) : null}
      </header>

      {/* Progress & Momentum Overview */}
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* On Course Average */}
        <div className="rounded-xl border border-border bg-card p-4 shadow-card flex items-center gap-4">
          <ProgressRing value={overall} size={76} stroke={6}>
            <span className="font-display text-base tabular-nums">{Math.round(overall * 100)}%</span>
          </ProgressRing>
          <div className="min-w-0">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">On Course</p>
            <p className="mt-0.5 font-display text-lg font-medium tracking-tight">
              {active.length} active · {done.length} complete
            </p>
            <p className="text-xs text-muted-foreground">Overall life alignment</p>
          </div>
        </div>

        {/* Intelligent Momentum Score */}
        <div className="rounded-xl border border-sage/40 bg-secondary/30 p-4 shadow-card flex items-center gap-4">
          <div className="flex flex-col items-center justify-center size-14 shrink-0 rounded-full bg-sage/20 border border-sage/40 text-sage">
            <span className="font-display text-lg tabular-nums leading-none">{momentum.score}</span>
            <span className="text-[9px] uppercase font-bold tracking-tight opacity-75 mt-0.5">{momentum.momentumXp} XP</span>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Sparkles className="size-3 text-sage" />
              <p className="text-xs font-semibold tracking-wide text-sage uppercase">
                {momentum.level} Velocity
              </p>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">
              {momentum.summary}
            </p>
          </div>
        </div>
      </section>

      {/* Intelligent Nudge Banner */}
      {momentum.recommendations.length > 0 && (
        <div className="flex items-start gap-2.5 rounded-lg border border-border/80 bg-card/60 p-3 text-xs">
          <Zap className="size-4 shrink-0 text-amber-500 mt-0.5" />
          <div className="min-w-0 flex-1">
            <span className="font-semibold text-foreground">Intelligent Focus Nudge: </span>
            <span className="text-muted-foreground">{momentum.recommendations[0]}</span>
          </div>
        </div>
      )}

      <section className="grid gap-3 sm:grid-cols-[1.15fr_.85fr]">
        <article className="rounded-xl border border-sage/35 bg-secondary/25 p-4 shadow-card">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-semibold tracking-[0.16em] text-sage uppercase">A thought for today</p>
            <button type="button" onClick={() => toggleFavoriteQuote(quote.id)} aria-label={favoriteQuotes.includes(quote.id) ? "Remove daily quote from favorites" : "Save daily quote"} className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-sage">
              {favoriteQuotes.includes(quote.id) ? <BookmarkCheck className="size-4" /> : <Bookmark className="size-4" />}
            </button>
          </div>
          <blockquote className="mt-2 font-display text-lg leading-snug italic">“{quote.text}”</blockquote>
          <Link to="/quotes" className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-sage hover:underline">More daily words <ChevronRight className="size-3" /></Link>
        </article>
        <article className="rounded-xl border border-border bg-card p-4 shadow-card">
          <div className="flex items-center justify-between gap-2">
            <div><p className="text-[10px] font-semibold tracking-[0.16em] text-muted-foreground uppercase">Next steps</p><p className="mt-1 text-sm font-medium">{openTasks.length ? `${openTasks.length} up next` : "Keep the path moving"}</p></div>
            <Link to="/tasks" className="rounded-md p-2 text-muted-foreground hover:bg-secondary" aria-label="Open tasks"><ChevronRight className="size-4" /></Link>
          </div>
          {openTasks.length ? (
            <ul className="mt-3 space-y-2">
              {openTasks.map((task) => (
                <li key={task.id} className="flex min-w-0 items-center gap-2 text-xs">
                  <button type="button" onClick={() => toggleTask(task.id)} aria-label={`Complete ${task.title}`} className="flex size-6 shrink-0 items-center justify-center rounded-full border border-border hover:border-sage hover:text-sage"><Check className="size-3.5" /></button>
                  <span className="min-w-0 flex-1 truncate">{task.title}</span>
                  {task.dueAt ? <span className="shrink-0 text-[10px] text-muted-foreground">{format(new Date(task.dueAt), "MMM d")}</span> : null}
                </li>
              ))}
            </ul>
          ) : <p className="mt-3 text-xs leading-relaxed text-muted-foreground">Add a small action and give your next Mark a clear first step.</p>}
          <Link to="/tasks" className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-sage hover:underline">{openTasks.length ? "Open task list" : "Add a task"} <ChevronRight className="size-3" /></Link>
        </article>
      </section>

      {/* Today Section with Time-of-Day Contextual Grouping */}
      {todayHabits.length > 0 || dueToday.length > 0 || nextSteps.length > 0 ? (
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Today</h2>
            {todayHabits.length > 0 && (
              <div className="flex items-center gap-1 rounded-lg border border-border bg-card/60 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setPeriodFilter("all")}
                  className={cn(
                    "px-2 py-0.5 rounded text-[11px] font-medium transition",
                    periodFilter === "all"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setPeriodFilter("morning")}
                  className={cn(
                    "flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium transition",
                    periodFilter === "morning"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                    currentPeriod === "morning" && periodFilter !== "morning" ? "text-amber-500 font-semibold" : "",
                  )}
                  title="Morning Habits"
                >
                  <Sunrise className="size-3" />
                  <span className="hidden sm:inline">Morning</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPeriodFilter("afternoon")}
                  className={cn(
                    "flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium transition",
                    periodFilter === "afternoon"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                    currentPeriod === "afternoon" && periodFilter !== "afternoon" ? "text-amber-500 font-semibold" : "",
                  )}
                  title="Afternoon Focus"
                >
                  <Sun className="size-3" />
                  <span className="hidden sm:inline">Afternoon</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPeriodFilter("evening")}
                  className={cn(
                    "flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium transition",
                    periodFilter === "evening"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                    currentPeriod === "evening" && periodFilter !== "evening" ? "text-amber-500 font-semibold" : "",
                  )}
                  title="Evening Reflection"
                >
                  <Moon className="size-3" />
                  <span className="hidden sm:inline">Evening</span>
                </button>
              </div>
            )}
          </div>

          <ul className="space-y-2">
            {filteredHabits.map((g) => {
              const info = habitStreakInfo(g);
              const doneToday = info.isCoveredToday;
              return (
                <li
                  key={`h-${g.id}`}
                  className="flex items-center gap-3 rounded-xl border border-border bg-card px-3 py-2.5 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-medium">{g.title}</p>
                      {g.difficulty && g.difficulty !== "medium" && (
                        <Badge variant="outline" className="text-[10px] px-1 py-0 h-4 capitalize opacity-70">
                          {g.difficulty}
                        </Badge>
                      )}
                      {g.timeOfDay && g.timeOfDay !== "anytime" && (
                        <Badge variant="outline" className="text-[10px] px-1 py-0 h-4 capitalize opacity-70">
                          {g.timeOfDay}
                        </Badge>
                      )}
                      {info.isShieldedToday && (
                        <Badge variant="outline" className="text-[10px] border-amber-500/50 text-amber-500 px-1 py-0 h-4 gap-0.5">
                          <Shield className="size-2.5 fill-amber-500/30" />
                          <span>Shield Active</span>
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5">
                      <span>{info.isShieldedToday ? "Streak protected with shield" : doneToday ? "Logged today" : "Not yet today"}</span>
                      {info.streak > 1 && <span className="text-sage font-medium">· {info.streak}d streak</span>}
                      {info.shieldsRemaining > 0 && !doneToday && (
                        <span className="text-amber-500/80">· {info.shieldsRemaining} shields available</span>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {info.canUseShieldToday && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 px-2 text-xs text-amber-500 hover:text-amber-400 hover:bg-amber-500/10 gap-1"
                        onClick={() => {
                          applyStreakShield(g.id);
                          toast(`Streak shield deployed for "${g.title}"! Rest easy today.`);
                        }}
                        title="Use Streak Freeze Shield (for rest, travel, or recovery)"
                      >
                        <Shield className="size-3.5" />
                        <span className="hidden sm:inline">Freeze</span>
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant={doneToday ? "secondary" : "default"}
                      onClick={() => !doneToday && logProgress(g.id, 1, "")}
                      aria-label={doneToday ? `${g.title} logged` : `Check in ${g.title}`}
                      disabled={doneToday}
                    >
                      <Check className="size-3.5" />
                      {doneToday ? "Done" : "Log"}
                    </Button>
                  </div>
                </li>
              );
            })}
            {dueToday
              .filter((g) => g.kind !== "habit")
              .map((g) => (
                <li
                  key={`d-${g.id}`}
                  className="flex items-center gap-3 rounded-xl border border-border bg-card px-3 py-2.5"
                >
                  <Bell className="size-4 shrink-0 text-sage" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{g.title}</p>
                    <p className="text-xs tabular-nums text-muted-foreground">{g.reminder?.time}</p>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => setLogGoal(g)}>
                    Log
                  </Button>
                </li>
              ))}
            {nextSteps.map(({ goal: g, step }) => (
              <li
                key={`s-${step.id}`}
                className="flex items-center gap-3 rounded-xl border border-border bg-card px-3 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{step.title}</p>
                  <p className="text-xs text-muted-foreground">Next for {g.title}</p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => toggleMilestone(g.id, step.id)}
                  aria-label={`Mark ${step.title} complete`}
                >
                  <Check className="size-3.5" />
                  Done
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Visual Planning Quick Access */}
      <section className="rounded-xl border border-border bg-card p-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-lg bg-ink border border-border">
            <PenLine className="size-5 text-sage" />
          </div>
          <div>
            <p className="text-sm font-medium">Visual Planning Board</p>
            <p className="text-xs text-muted-foreground">
              Connect shapes, sticky notes, and handwritten sketches.
            </p>
          </div>
        </div>
        <Button asChild size="sm" variant="outline" className="gap-1 text-xs">
          <Link to="/board" search={{ goal: undefined }}>
            <span>Open Board</span>
            <ChevronRight className="size-3.5" />
          </Link>
        </Button>
      </section>

      {/* Active Marks List */}
      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Marks</h2>
          <Link to="/goals" className="text-xs text-muted-foreground hover:text-foreground">
            All marks
          </Link>
        </div>
        {active.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            No marks active. Tap the plus below to begin.
          </div>
        ) : (
          <ul className="space-y-3">
            {active.map((g) => (
              <li key={g.id}>
                <GoalCard goal={g} onLog={() => setLogGoal(g)} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <LogProgressSheet goal={logGoal} open={Boolean(logGoal)} onOpenChange={(v) => !v && setLogGoal(null)} />
    </div>
  );
}
