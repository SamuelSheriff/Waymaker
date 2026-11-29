import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { format, parseISO, subDays } from "date-fns";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CalendarCheck2, CheckCircle2, Compass, Shield, Sparkles, TrendingUp, Zap } from "lucide-react";
import { useGoalStore } from "@/lib/store";
import { formatAmount, progressOf, todayKey } from "@/lib/format";
import { habitStreak, logsInRange } from "@/lib/stats";
import { KIND_META, type GoalKind } from "@/lib/types";
import { calculateMomentum, generateWeeklyReview } from "@/lib/intelligence";
import { ProgressRing } from "@/components/progress-ring";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/insights")({ component: InsightsPage });

function localKey(iso: string): string {
  const d = parseISO(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return todayKey(d);
}

function InsightsPage() {
  const goals = useGoalStore((s) => s.goals);
  const active = goals.filter((g) => g.status === "active");
  const done = goals.filter((g) => g.status === "completed");
  const overall = goals.length ? goals.reduce((a, g) => a + progressOf(g), 0) / goals.length : 0;

  const momentum = useMemo(() => calculateMomentum(goals), [goals]);
  const weeklyReview = useMemo(() => generateWeeklyReview(goals), [goals]);

  const byKind = (Object.keys(KIND_META) as GoalKind[]).map((k) => {
    const list = goals.filter((g) => g.kind === k);
    const avg = list.length ? list.reduce((a, g) => a + progressOf(g), 0) / list.length : 0;
    return { kind: k, label: KIND_META[k].label, count: list.length, avg };
  });

  const byCategory = useMemo(() => {
    const map = new Map<string, { sum: number; count: number }>();
    for (const g of active) {
      const cat = g.category || "General";
      const cur = map.get(cat) ?? { sum: 0, count: 0 };
      cur.sum += progressOf(g);
      cur.count += 1;
      map.set(cat, cur);
    }
    return [...map.entries()]
      .map(([category, v]) => ({ category, count: v.count, avg: v.sum / v.count }))
      .sort((a, b) => b.avg - a.avg);
  }, [active]);

  const series = useMemo(() => {
    const days = Array.from({ length: 14 }, (_, i) => {
      const d = subDays(new Date(), 13 - i);
      const key = format(d, "yyyy-MM-dd");
      let logs = 0;
      for (const g of goals) {
        for (const c of g.checkIns) {
          if (localKey(c.at) === key) logs += 1;
        }
      }
      return { day: format(d, "d"), key, logs };
    });
    return days;
  }, [goals]);

  const totalLogs = goals.reduce((a, g) => a + g.checkIns.length, 0);
  const weekStart = format(subDays(new Date(), 6), "yyyy-MM-dd");
  const weekLogs = logsInRange(goals, weekStart, todayKey());
  const bestStreak = goals
    .filter((g) => g.kind === "habit" && g.status === "active")
    .reduce((best, g) => Math.max(best, habitStreak(g)), 0);

  const purchases = goals.filter((g) => g.kind === "purchase");
  const savedByUnit = new Map<string, { saved: number; count: number }>();
  for (const g of purchases) {
    const unit = g.unit || "USD";
    const row = savedByUnit.get(unit) ?? { saved: 0, count: 0 };
    row.saved += g.current;
    row.count += 1;
    savedByUnit.set(unit, row);
  }
  const savedRows = [...savedByUnit.entries()].filter(([, row]) => row.saved > 0);
  const purchaseCount = active.filter((g) => g.kind === "purchase").length || purchases.length;

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 pt-2">
      <header>
        <h1 className="font-display text-3xl font-medium tracking-tight italic">Pulse</h1>
        <p className="mt-1 text-sm text-muted-foreground">How the path looks from above.</p>
      </header>

      {/* Primary Stats */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <Stat label="On course" value={`${Math.round(overall * 100)}%`} />
        <div className="rounded-xl border border-border bg-card px-2 py-4 text-center shadow-card">
          <p className="font-display text-2xl tabular-nums tracking-tight">{String(weekLogs)}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            This week
            {weeklyReview.deltaPct !== null && (
              <span
                className={cn(
                  "ml-1 font-medium",
                  weeklyReview.deltaPct >= 0 ? "text-sage" : "text-amber-500",
                )}
              >
                ({weeklyReview.deltaPct >= 0 ? "+" : ""}
                {weeklyReview.deltaPct}%)
              </span>
            )}
          </p>
        </div>
        <Stat label="Best streak" value={`${bestStreak}d`} />
        <div className="rounded-xl border border-sage/40 bg-secondary/30 px-2 py-4 text-center shadow-card">
          <p className="font-display text-2xl tabular-nums tracking-tight text-sage">
            {momentum.score}
          </p>
          <p className="mt-1 text-xs text-muted-foreground font-medium">
            Momentum · {momentum.momentumXp} XP
          </p>
        </div>
      </section>

      {/* Weekly Review */}
      <section className="rounded-xl border border-border bg-card p-5 shadow-card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarCheck2 className="size-4 text-sage" />
            <h2 className="text-xs font-semibold tracking-wide uppercase text-muted-foreground">
              Weekly Review
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            {weeklyReview.shieldsUsedThisWeek > 0 && (
              <Badge variant="outline" className="text-[11px] border-amber-500/40 text-amber-500 gap-1">
                <Shield className="size-3" />
                {weeklyReview.shieldsUsedThisWeek} shield{weeklyReview.shieldsUsedThisWeek > 1 ? "s" : ""}
              </Badge>
            )}
            <Badge variant="outline" className="text-[11px]">
              {weeklyReview.activeDaysThisWeek}/7 active days
            </Badge>
          </div>
        </div>

        {/* 7-day consistency bar */}
        <div className="flex items-center justify-between gap-1.5 rounded-lg border border-border/70 bg-secondary/20 px-3 py-2.5">
          <div className="flex items-center gap-1.5">
            {weeklyReview.dailyMask.map((hit, idx) => {
              const d = subDays(new Date(), 6 - idx);
              return (
                <div key={idx} className="flex flex-col items-center gap-1">
                  <span
                    className={cn(
                      "size-3.5 rounded-full border transition-colors",
                      hit ? "border-sage bg-sage" : "border-border bg-background",
                    )}
                    title={format(d, "EEE MMM d")}
                  />
                  <span className="text-[10px] text-muted-foreground">{format(d, "EEEEE")}</span>
                </div>
              );
            })}
          </div>
          <div className="text-right text-xs">
            {weeklyReview.topCategory ? (
              <p className="text-muted-foreground">
                Top domain: <span className="font-medium text-foreground">{weeklyReview.topCategory}</span>
              </p>
            ) : (
              <p className="text-muted-foreground">Log a mark to set pace</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="space-y-1.5 rounded-lg border border-border/70 bg-secondary/20 p-3">
            <p className="font-semibold uppercase tracking-wider text-sage flex items-center gap-1.5">
              <CheckCircle2 className="size-3.5" />
              <span>This Week's Wins</span>
            </p>
            <ul className="space-y-1 text-muted-foreground leading-relaxed">
              {weeklyReview.wins.map((w, i) => (
                <li key={i}>• {w}</li>
              ))}
            </ul>
          </div>
          <div className="space-y-1.5 rounded-lg border border-border/70 bg-secondary/20 p-3">
            <p className="font-semibold uppercase tracking-wider text-amber-500 flex items-center gap-1.5">
              <Compass className="size-3.5" />
              <span>Next Week Focus</span>
            </p>
            <ul className="space-y-1 text-muted-foreground leading-relaxed">
              {weeklyReview.focusNextWeek.map((f, i) => (
                <li key={i}>• {f}</li>
              ))}
            </ul>
          </div>
        </div>

        <p className="rounded-lg border border-dashed border-border px-3 py-2 text-xs italic text-muted-foreground">
          Reflection prompt: "{weeklyReview.reflectionPrompt}"
        </p>
      </section>

      {/* Intelligent Momentum & Trajectory Intelligence */}
      <section className="rounded-xl border border-border bg-card p-5 shadow-card space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="size-4 text-sage" />
            <h2 className="text-xs font-semibold tracking-wide uppercase text-muted-foreground">
              Intelligent Trajectory & Predictions
            </h2>
          </div>
          <Badge variant="outline" className="text-sage border-sage/50">
            {momentum.level}
          </Badge>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">
          {momentum.summary}
        </p>

        {momentum.recommendations.length > 0 && (
          <div className="flex items-start gap-2 rounded-lg border border-border/80 bg-secondary/25 px-3 py-2.5 text-xs">
            <Zap className="size-3.5 shrink-0 text-amber-500 mt-0.5" />
            <p className="text-muted-foreground leading-relaxed">{momentum.recommendations[0]}</p>
          </div>
        )}

        {momentum.projectedCompletions.length > 0 && (
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <TrendingUp className="size-3.5 text-sage" />
                <span>Projected Completion Dates</span>
              </p>
              <span className="text-[11px] text-muted-foreground">Based on recent pace</span>
            </div>
            <ul className="space-y-2">
              {momentum.projectedCompletions.slice(0, 6).map((p) => {
                const row = (
                  <div className="flex items-center justify-between gap-2 text-xs rounded-md border border-border bg-secondary/30 px-3 py-2 hover:bg-secondary/50 transition-colors">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-foreground truncate">{p.goalTitle}</p>
                      {p.paceLabel && (
                        <p className="text-[11px] text-muted-foreground mt-0.5">{p.paceLabel}</p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <p className="tabular-nums font-medium text-foreground">{p.estimatedDate}</p>
                      <span
                        className={cn(
                          "inline-block text-[10px] font-medium",
                          p.onTrack ? "text-sage" : "text-amber-500",
                        )}
                      >
                        {p.onTrack ? "On track" : "Needs pace"}
                      </span>
                    </div>
                  </div>
                );
                return (
                  <li key={p.goalId || p.goalTitle}>
                    {p.goalId ? (
                      <Link to="/goals/$goalId" params={{ goalId: p.goalId }}>
                        {row}
                      </Link>
                    ) : (
                      row
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>

      {/* Check-in Activity Chart */}
      <section className="rounded-xl border border-border bg-card p-4 shadow-card">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Check-ins · 14 days
          </h2>
          <span className="text-xs tabular-nums text-muted-foreground">
            {totalLogs} all time · {done.length} finished
          </span>
        </div>
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={series} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="var(--color-border)" vertical={false} />
              <XAxis
                dataKey="day"
                tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  background: "var(--color-popover)",
                  border: "1px solid var(--color-border)",
                  borderRadius: 12,
                  color: "var(--color-foreground)",
                  fontSize: 12,
                }}
                labelFormatter={(_, payload) => {
                  const row = payload?.[0]?.payload as { key?: string } | undefined;
                  return row?.key ?? "";
                }}
              />
              <Area
                type="monotone"
                dataKey="logs"
                stroke="var(--color-sage)"
                fill="var(--color-sage)"
                fillOpacity={0.18}
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Savings Summary */}
      {savedRows.length > 0 ? (
        <section className="rounded-xl border border-border bg-card px-4 py-4 shadow-card">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Saved toward things
          </p>
          <ul className="mt-1 space-y-1">
            {savedRows.map(([unit, row]) => (
              <li key={unit} className="font-display text-2xl tabular-nums">
                {formatAmount(row.saved, unit)}
              </li>
            ))}
          </ul>
          <p className="mt-1 text-sm text-muted-foreground">
            Across {purchaseCount} {purchaseCount === 1 ? "purchase" : "purchases"}.
          </p>
        </section>
      ) : null}

      {/* By Kind */}
      <section className="rounded-xl border border-border bg-card p-5 shadow-card">
        <h2 className="mb-4 text-xs font-medium tracking-wide text-muted-foreground uppercase">By kind</h2>
        <ul className="space-y-4">
          {byKind.map((row) => (
            <li key={row.kind}>
              <div className="mb-1.5 flex items-baseline justify-between text-sm">
                <span>{row.label}</span>
                <span className="tabular-nums text-muted-foreground">
                  {row.count} · {Math.round(row.avg * 100)}%
                </span>
              </div>
              <Progress value={Math.round(row.avg * 100)} />
            </li>
          ))}
        </ul>
      </section>

      {/* By Domain */}
      {byCategory.length > 0 && (
        <section className="rounded-xl border border-border bg-card p-5 shadow-card">
          <h2 className="mb-4 text-xs font-medium tracking-wide text-muted-foreground uppercase">
            Domain balance
          </h2>
          <ul className="space-y-4">
            {byCategory.map((row) => (
              <li key={row.category}>
                <div className="mb-1.5 flex items-baseline justify-between text-sm">
                  <span>{row.category}</span>
                  <span className="tabular-nums text-muted-foreground">
                    {row.count} active · {Math.round(row.avg * 100)}%
                  </span>
                </div>
                <Progress value={Math.round(row.avg * 100)} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* All Marks */}
      <section className="rounded-xl border border-border bg-card p-5 shadow-card">
        <h2 className="mb-4 text-xs font-medium tracking-wide text-muted-foreground uppercase">Each mark</h2>
        {goals.length === 0 ? (
          <p className="text-sm text-muted-foreground">No marks yet.</p>
        ) : (
          <ul className="space-y-3">
            {goals.map((g) => {
              const pct = Math.round(progressOf(g) * 100);
              return (
                <li key={g.id} className="flex items-center gap-3">
                  <ProgressRing value={progressOf(g)} size={36} stroke={3} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{g.title}</p>
                    <p className="text-xs text-muted-foreground">{KIND_META[g.kind].label}</p>
                  </div>
                  <span className="tabular-nums text-sm text-muted-foreground">{pct}%</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-card px-2 py-4 text-center shadow-card">
      <p className="font-display text-2xl tabular-nums tracking-tight">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{label}</p>
    </div>
  );
}
