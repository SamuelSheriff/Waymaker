import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  CalendarCheck2,
  Compass,
  Flame,
  KeyRound,
  Layers,
  LogIn,
  PenLine,
  Shield,
  Sparkles,
  TrendingUp,
  UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";

function WaymakerEmblem({ className = "size-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <rect x="2" y="2" width="36" height="36" rx="10" fill="#171714" stroke="#2c2c27" strokeWidth="1.5" />
      <path
        d="M20 8L23.5 16.5L32 20L23.5 23.5L20 32L16.5 23.5L8 20L16.5 16.5L20 8Z"
        fill="#8aa58c"
        fillOpacity="0.22"
        stroke="#8aa58c"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="20" cy="20" r="2.75" fill="#f1eee6" />
    </svg>
  );
}

export function WelcomePage() {
  return (
    <div className="relative min-h-dvh overflow-x-hidden bg-background text-foreground">
      {/* Atmospheric background layers */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="absolute -top-40 left-1/2 h-[520px] w-[760px] -translate-x-1/2 rounded-full opacity-20 blur-3xl"
          style={{
            background: "radial-gradient(circle, #8aa58c 0%, rgba(138,165,140,0.12) 45%, transparent 72%)",
          }}
        />
        <div
          className="absolute bottom-[-160px] right-[-120px] h-[420px] w-[420px] rounded-full opacity-15 blur-3xl"
          style={{
            background: "radial-gradient(circle, #c9c2b3 0%, transparent 70%)",
          }}
        />
        {/* Subtle topographic contour lines */}
        <svg
          className="absolute inset-0 h-full w-full opacity-[0.04]"
          viewBox="0 0 1200 800"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
        >
          <path
            d="M-100 180 C 220 90, 420 290, 740 190 C 980 115, 1140 210, 1320 140"
            stroke="#f1eee6"
            strokeWidth="1.2"
          />
          <path
            d="M-100 260 C 240 160, 460 360, 780 260 C 1020 185, 1160 280, 1320 220"
            stroke="#8aa58c"
            strokeWidth="1.2"
          />
          <path
            d="M-100 540 C 200 450, 480 620, 790 520 C 1020 445, 1180 540, 1320 490"
            stroke="#f1eee6"
            strokeWidth="1"
          />
        </svg>
      </div>

      {/* Top Navigation Bar */}
      <header className="relative z-10 border-b border-border/70 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <WaymakerEmblem className="size-8" />
            <div>
              <span className="font-display text-xl font-medium tracking-tight italic">Waymaker</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button asChild size="sm" variant="ghost" className="text-xs sm:text-sm">
              <Link to="/login">
                <LogIn className="size-3.5" />
                Sign in
              </Link>
            </Button>
            <Button asChild size="sm" className="text-xs sm:text-sm">
              <Link to="/register">
                <UserPlus className="size-3.5" />
                Get started
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-5xl px-4 pb-16 pt-10 sm:px-6 sm:pt-16 space-y-16 sm:space-y-24">
        {/* Hero Section */}
        <section className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-8">
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-sage/40 bg-sage/10 px-3 py-1 text-xs font-medium text-sage">
              <Sparkles className="size-3.5" />
              <span>Personal Trajectory &amp; Behavioral OS</span>
            </div>

            <h1 className="font-display text-4xl font-medium tracking-tight italic leading-[1.08] sm:text-5xl">
              Mark the path.
              <span className="block text-sage not-italic font-normal mt-1">Walk it with clarity.</span>
            </h1>

            <p className="text-sm sm:text-base leading-relaxed text-muted-foreground max-w-xl">
              Waymaker brings your <strong className="text-foreground font-medium">daily habits</strong>,{" "}
              <strong className="text-foreground font-medium">savings targets</strong>, and{" "}
              <strong className="text-foreground font-medium">multi-step projects</strong> into one calm workspace—paired
              with an infinite visual board, streak freeze shields, and predictive momentum analytics.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <Button asChild size="lg" className="gap-2">
                <Link to="/register">
                  <span>Create your account</span>
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="gap-2">
                <Link to="/login">
                  <KeyRound className="size-4" />
                  <span>Sign in with username</span>
                </Link>
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground pt-1">
              <span className="inline-flex items-center gap-1.5">
                <Shield className="size-3.5 text-sage" />
                Private verified accounts
              </span>
              <span>·</span>
              <span>Cross-device cloud sync</span>
              <span>·</span>
              <Link
                to="/verify"
                search={{ email: undefined }}
                className="text-foreground underline underline-offset-4 hover:text-sage"
              >
                Verify a code
              </Link>
            </div>
          </div>

          {/* Graphic Product Showcase Card */}
          <div className="lg:col-span-6">
            <div className="relative rounded-2xl border border-border bg-card/90 p-4 sm:p-5 shadow-2xl">
              {/* Decorative top bar */}
              <div className="mb-4 flex items-center justify-between border-b border-border/70 pb-3">
                <div className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-border" />
                  <span className="size-2.5 rounded-full bg-border" />
                  <span className="size-2.5 rounded-full bg-sage/70" />
                </div>
                <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Live Workspace Preview
                </span>
              </div>

              <div className="space-y-3">
                {/* Momentum + XP Card */}
                <div className="flex items-center gap-4 rounded-xl border border-sage/40 bg-secondary/40 p-3.5">
                  <div className="relative flex size-16 shrink-0 items-center justify-center">
                    <svg viewBox="0 0 64 64" className="size-16 -rotate-90" aria-hidden="true">
                      <circle cx="32" cy="32" r="26" fill="none" stroke="#2a2a26" strokeWidth="5" />
                      <circle
                        cx="32"
                        cy="32"
                        r="26"
                        fill="none"
                        stroke="#8aa58c"
                        strokeWidth="5"
                        strokeLinecap="round"
                        strokeDasharray="163.36"
                        strokeDashoffset="22.8"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="font-display text-base leading-none tabular-nums">86</span>
                      <span className="text-[9px] font-semibold text-sage mt-0.5">480 XP</span>
                    </div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-sage">
                      <TrendingUp className="size-3.5" />
                      <span>Thriving Velocity</span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground leading-snug">
                      14-day consistency is compounding. Est. project completion: <span className="text-foreground font-medium">Dec 18</span>.
                    </p>
                  </div>
                </div>

                {/* Habit Row with Streak Shield */}
                <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-ink/70 p-3.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Flame className="size-3.5 text-sage shrink-0" />
                      <p className="text-sm font-medium truncate">Morning Deep Work</p>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      14d streak · <span className="text-amber-500">1 shield used</span> · Hard (2.2× XP)
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
                    {[1, 1, 1, 1, 2, 1, 1].map((state, idx) => (
                      <span
                        key={idx}
                        className={
                          state === 2
                            ? "size-2.5 rounded-full bg-amber-500"
                            : "size-2.5 rounded-full bg-sage"
                        }
                      />
                    ))}
                  </div>
                </div>

                {/* Mini Visual Board Graph SVG */}
                <div className="rounded-xl border border-border bg-ink/80 p-3.5">
                  <div className="mb-2 flex items-center justify-between text-[11px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                      <PenLine className="size-3 text-sage" />
                      Infinite Visual Board
                    </span>
                    <span>Pan · Zoom · Focus Timer</span>
                  </div>
                  <svg viewBox="0 0 360 110" className="w-full h-auto" aria-hidden="true">
                    {/* Grid dots */}
                    <defs>
                      <pattern id="welcome-dots" width="16" height="16" patternUnits="userSpaceOnUse">
                        <circle cx="2" cy="2" r="0.8" fill="#2c2c27" />
                      </pattern>
                    </defs>
                    <rect width="360" height="110" rx="8" fill="url(#welcome-dots)" />

                    {/* Bezier connections */}
                    <path
                      d="M 102 54 C 132 54, 132 28, 162 28"
                      stroke="#8aa58c"
                      strokeWidth="1.6"
                      fill="none"
                      strokeDasharray="3 3"
                    />
                    <path
                      d="M 102 54 C 132 54, 132 82, 162 82"
                      stroke="#c9c2b3"
                      strokeOpacity="0.5"
                      strokeWidth="1.5"
                      fill="none"
                    />
                    <path
                      d="M 262 28 C 282 28, 282 54, 302 54"
                      stroke="#8aa58c"
                      strokeWidth="1.6"
                      fill="none"
                    />

                    {/* Node 1: Core Goal */}
                    <rect x="10" y="34" width="92" height="40" rx="10" fill="#171714" stroke="#8aa58c" strokeWidth="1.4" />
                    <text x="56" y="52" textAnchor="middle" fill="#f1eee6" fontSize="9.5" fontWeight="600">
                      Launch V1
                    </text>
                    <text x="56" y="64" textAnchor="middle" fill="#8aa58c" fontSize="8">
                      Core Mark
                    </text>

                    {/* Node 2: Milestone */}
                    <rect x="162" y="10" width="100" height="36" rx="8" fill="#1e1e1a" stroke="#2c2c27" strokeWidth="1.2" />
                    <text x="212" y="26" textAnchor="middle" fill="#f1eee6" fontSize="8.5" fontWeight="500">
                      Ship Beta Build
                    </text>
                    <text x="212" y="38" textAnchor="middle" fill="#8aa58c" fontSize="7.5">
                      ✓ Completed
                    </text>

                    {/* Node 3: Guardrail */}
                    <rect x="162" y="64" width="100" height="36" rx="8" fill="#1e1e1a" stroke="#c45c4a" strokeOpacity="0.55" strokeWidth="1.2" />
                    <text x="212" y="80" textAnchor="middle" fill="#f1eee6" fontSize="8.5" fontWeight="500">
                      If tired → 5m rule
                    </text>
                    <text x="212" y="92" textAnchor="middle" fill="#9c9890" fontSize="7.5">
                      WOOP Guardrail
                    </text>

                    {/* Node 4: Outcome */}
                    <circle cx="326" cy="54" r="24" fill="#8aa58c" fillOpacity="0.16" stroke="#8aa58c" strokeWidth="1.4" />
                    <text x="326" y="52" textAnchor="middle" fill="#f1eee6" fontSize="8.5" fontWeight="600">
                      On
                    </text>
                    <text x="326" y="62" textAnchor="middle" fill="#8aa58c" fontSize="8">
                      Track
                    </text>
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Pillars */}
        <section className="space-y-6">
          <div className="space-y-2 max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-sage">What Waymaker Does</p>
            <h2 className="font-display text-2xl sm:text-3xl font-medium tracking-tight italic">
              Designed for real human momentum, not brittle checklists.
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FeatureCard
              icon={<Layers className="size-5 text-sage" />}
              title="Three Kinds of Marks"
              description="Track Purchases with weekly savings pace, Habits with time-of-day rituals, and Projects with reorderable milestone steps."
            />
            <FeatureCard
              icon={<Shield className="size-5 text-amber-500" />}
              title="Streak Freeze Shields & XP"
              description="Life happens. Streak shields protect your chain on rest days, while difficulty weighting rewards harder commitments with up to 2.2× Momentum XP."
            />
            <FeatureCard
              icon={<PenLine className="size-5 text-sage" />}
              title="Infinite Visual Board & Focus Timer"
              description="Pan and zoom an endless canvas, sketch ideas, connect sticky notes with bezier arrows, and lock into a 25-minute Pomodoro timer."
            />
            <FeatureCard
              icon={<CalendarCheck2 className="size-5 text-sage" />}
              title="Weekly Review & Horizon Forecasts"
              description="See week-over-week trends, domain balance, automated wins, and pace-based estimated completion dates for every active goal."
            />
          </div>
        </section>

        {/* How It Works */}
        <section className="rounded-2xl border border-border bg-card/70 p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sage">
            <Compass className="size-4" />
            <span>How It Works</span>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
            <StepItem
              num="01"
              title="Plant a Mark"
              body="Define your Deep Why, target, difficulty, and If-Then guardrails—or let the built-in planner structure it for you."
            />
            <StepItem
              num="02"
              title="Map & Protect"
              body="Visualize milestones on your board in one click, filter habits by morning or evening, and keep shields ready."
            />
            <StepItem
              num="03"
              title="Review & Compound"
              body="Watch your Momentum Score, 14-day check-in curve, and predicted completion dates update across every device."
            />
          </div>
        </section>

        {/* Final CTA */}
        <section className="rounded-2xl border border-sage/40 bg-secondary/40 p-6 sm:p-10 text-center space-y-4">
          <h2 className="font-display text-2xl sm:text-3xl font-medium italic">
            Ready to walk your path?
          </h2>
          <p className="mx-auto max-w-lg text-sm text-muted-foreground">
            Create a verified account in under a minute to unlock your private workspace, visual board, and cloud sync.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
            <Button asChild size="lg">
              <Link to="/register">
                <UserPlus className="size-4" />
                Create Account
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/login">
                <LogIn className="size-4" />
                Sign In
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-border/60 py-6 text-center text-xs text-muted-foreground">
        <p>Waymaker · Private goal, habit &amp; visual planning workspace</p>
        <p className="mt-1">Created by Sheriff Corp</p>
      </footer>
    </div>
  );
}

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card/85 p-5 shadow-card space-y-2.5">
      <div className="flex size-9 items-center justify-center rounded-lg border border-border bg-ink">
        {icon}
      </div>
      <h3 className="font-display text-lg font-medium">{title}</h3>
      <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground">{description}</p>
    </div>
  );
}

function StepItem({ num, title, body }: { num: string; title: string; body: string }) {
  return (
    <div className="space-y-1.5">
      <span className="font-mono text-xs font-semibold text-sage">{num}</span>
      <h3 className="font-display text-lg font-medium">{title}</h3>
      <p className="text-xs sm:text-sm leading-relaxed text-muted-foreground">{body}</p>
    </div>
  );
}
