import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Bell, BookOpen, Brain, HeartPulse, WalletCards } from "lucide-react";

export const Route = createFileRoute("/explore")({ component: ExplorePage });

const destinations = [
  { to: "/tasks", label: "Tasks & reminders", description: "Keep next steps and due dates together.", icon: Bell, tone: "text-amber-400" },
  { to: "/quotes", label: "Daily words", description: "A daily quote and a collection of favorites.", icon: BookOpen, tone: "text-sage" },
  { to: "/play", label: "Take a pause", description: "A small memory game for a mindful break.", icon: Brain, tone: "text-violet-300" },
  { to: "/wellness", label: "Wellness", description: "Track daily signals for body and mind.", icon: HeartPulse, tone: "text-rose-300" },
  { to: "/finance", label: "Finance", description: "See your money, assets, and cash flow.", icon: WalletCards, tone: "text-sky-300" },
] as const;

function ExplorePage() {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 pt-2">
      <header>
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Tools for the whole journey</p>
        <h1 className="mt-1 font-display text-3xl font-medium tracking-tight italic">Explore</h1>
        <p className="mt-1 text-sm text-muted-foreground">Choose a space that helps you take your next step.</p>
      </header>
      <div className="grid gap-3 sm:grid-cols-2">
        {destinations.map((destination) => {
          const Icon = destination.icon;
          return (
            <Link key={destination.to} to={destination.to} className="group flex min-h-28 items-start gap-3 rounded-xl border border-border bg-card p-4 shadow-card transition hover:border-sage/40 hover:bg-secondary/30">
              <span className="rounded-lg border border-border bg-background p-2"><Icon className={`size-4 ${destination.tone}`} /></span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2 text-sm font-medium">{destination.label}<ArrowRight className="size-3.5 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-sage" /></span>
                <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{destination.description}</span>
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
