import { useMemo, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Bell, CalendarClock, Check, Circle, Flag, Plus, Trash2 } from "lucide-react";
import { format, isPast, isToday } from "date-fns";
import { toast } from "sonner";
import { useGoalStore } from "@/lib/store";
import { ensureNotifyPermission } from "@/lib/reminders";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/tasks")({ component: TasksPage });

function localDateTime(value: string): string | null {
  return value ? new Date(value).toISOString() : null;
}

function taskDateLabel(value: string): string {
  const date = new Date(value);
  if (isToday(date)) return `Today, ${format(date, "h:mm a")}`;
  return format(date, "EEE, MMM d · h:mm a");
}

function TasksPage() {
  const tasks = useGoalStore((state) => state.tasks);
  const goals = useGoalStore((state) => state.goals);
  const addTask = useGoalStore((state) => state.addTask);
  const toggleTask = useGoalStore((state) => state.toggleTask);
  const deleteTask = useGoalStore((state) => state.deleteTask);
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [goalId, setGoalId] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [remindAt, setRemindAt] = useState("");
  const [showCompleted, setShowCompleted] = useState(false);

  const visibleTasks = useMemo(() => tasks
    .filter((task) => showCompleted ? Boolean(task.completedAt) : !task.completedAt)
    .slice()
    .sort((a, b) => {
      if (!a.dueAt) return b.dueAt ? 1 : a.createdAt.localeCompare(b.createdAt);
      if (!b.dueAt) return -1;
      return a.dueAt.localeCompare(b.dueAt);
    }), [tasks, showCompleted]);
  const openCount = tasks.filter((task) => !task.completedAt).length;

  async function submitTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    if (remindAt) {
      const allowed = await ensureNotifyPermission();
      if (!allowed) {
        toast("Reminder saved without notifications", {
          description: "Allow notifications in your browser settings to receive alerts while Waymaker is open.",
        });
      }
    }
    addTask({
      title: cleanTitle,
      note: note.trim(),
      goalId: goalId || null,
      dueAt: localDateTime(dueAt),
      remindAt: localDateTime(remindAt),
    });
    setTitle("");
    setNote("");
    setGoalId("");
    setDueAt("");
    setRemindAt("");
    toast("Task added");
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 pt-2">
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Make the next step visible</p>
          <h1 className="mt-1 font-display text-3xl font-medium tracking-tight italic">Tasks</h1>
          <p className="mt-1 text-sm text-muted-foreground">{openCount} open {openCount === 1 ? "task" : "tasks"} to move forward.</p>
        </div>
        <Link to="/goals" className="text-xs font-medium text-sage hover:underline">Browse Marks</Link>
      </header>

      <section className="rounded-xl border border-border bg-card p-4 shadow-card">
        <div className="mb-3 flex items-center gap-2">
          <Plus className="size-4 text-sage" />
          <h2 className="text-sm font-medium">Add a task</h2>
        </div>
        <form onSubmit={submitTask} className="space-y-3">
          <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="What is the next small step?" aria-label="Task title" required maxLength={140} />
          <Input value={note} onChange={(event) => setNote(event.target.value)} placeholder="Add a note (optional)" aria-label="Task note" maxLength={300} />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="task-due">Due date</Label>
              <Input id="task-due" type="datetime-local" value={dueAt} onChange={(event) => setDueAt(event.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="task-reminder">Reminder</Label>
              <Input id="task-reminder" type="datetime-local" value={remindAt} onChange={(event) => setRemindAt(event.target.value)} />
            </div>
          </div>
          {goals.length > 0 ? (
            <div className="grid gap-1.5">
              <Label htmlFor="task-mark">Link to a Mark</Label>
              <select id="task-mark" value={goalId} onChange={(event) => setGoalId(event.target.value)} className="h-10 rounded-md border border-input bg-background px-3 text-sm">
                <option value="">No linked Mark</option>
                {goals.filter((goal) => goal.status !== "completed").map((goal) => <option key={goal.id} value={goal.id}>{goal.title}</option>)}
              </select>
            </div>
          ) : null}
          <div className="flex flex-col gap-2 border-t border-border/70 pt-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">Alerts can fire while Waymaker is open; closed-app delivery needs push setup.</p>
            <Button type="submit" className="shrink-0"><Plus className="size-4" />Add task</Button>
          </div>
        </form>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{showCompleted ? "Completed" : "Your list"}</h2>
          <button type="button" onClick={() => setShowCompleted((show) => !show)} className="text-xs font-medium text-sage hover:underline">
            {showCompleted ? "Show open tasks" : `Completed (${tasks.length - openCount})`}
          </button>
        </div>
        {visibleTasks.length > 0 ? visibleTasks.map((task) => {
          const linkedGoal = goals.find((goal) => goal.id === task.goalId);
          const overdue = task.dueAt && !task.completedAt && isPast(new Date(task.dueAt));
          return (
            <article key={task.id} className="flex items-start gap-3 rounded-xl border border-border bg-card px-3 py-3 shadow-card">
              <button type="button" onClick={() => toggleTask(task.id)} aria-label={task.completedAt ? `Reopen ${task.title}` : `Complete ${task.title}`} className={cn("mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border transition-colors", task.completedAt ? "border-sage bg-sage text-sage-foreground" : "border-border hover:border-sage")}>
                {task.completedAt ? <Check className="size-4" /> : <Circle className="size-4" />}
              </button>
              <div className="min-w-0 flex-1">
                <p className={cn("text-sm font-medium", task.completedAt && "text-muted-foreground line-through")}>{task.title}</p>
                {task.note ? <p className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">{task.note}</p> : null}
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                  {task.dueAt ? <span className={cn("inline-flex items-center gap-1", overdue && "font-medium text-destructive")}><CalendarClock className="size-3" />{overdue ? "Overdue · " : ""}{taskDateLabel(task.dueAt)}</span> : null}
                  {task.remindAt && !task.completedAt ? <span className="inline-flex items-center gap-1"><Bell className="size-3" />Reminder set</span> : null}
                  {linkedGoal ? <span className="inline-flex items-center gap-1"><Flag className="size-3" />{linkedGoal.title}</span> : null}
                </div>
              </div>
              <Button type="button" size="icon-sm" variant="ghost" aria-label={`Delete ${task.title}`} onClick={() => deleteTask(task.id)}><Trash2 className="size-3.5" /></Button>
            </article>
          );
        }) : (
          <div className="rounded-xl border border-dashed border-border px-4 py-10 text-center">
            <CalendarClock className="mx-auto size-6 text-muted-foreground/60" />
            <p className="mt-2 text-sm font-medium">{showCompleted ? "No completed tasks yet" : "Your list is clear"}</p>
            <p className="mt-1 text-xs text-muted-foreground">{showCompleted ? "Completed tasks will be collected here." : "Add one small action to give your next Mark a clear first step."}</p>
          </div>
        )}
      </section>
    </div>
  );
}
