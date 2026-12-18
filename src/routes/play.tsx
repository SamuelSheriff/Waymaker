import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Brain, RotateCcw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useGoalStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/play")({ component: PlayPage });

const SYMBOLS = ["🌿", "☀️", "🌙", "🌊", "🔥", "🌱", "⭐", "🍀"];
type Tile = { id: number; symbol: string };

function createDeck(randomize = false): Tile[] {
  return [...SYMBOLS, ...SYMBOLS]
    .map((symbol, index) => ({ id: index, symbol, order: randomize ? Math.random() : (index * 73 + 19) % 17 }))
    .sort((a, b) => a.order - b.order)
    .map(({ id, symbol }) => ({ id, symbol }));
}

function PlayPage() {
  const best = useGoalStore((state) => state.bestMemorySeconds);
  const recordBest = useGoalStore((state) => state.recordMemoryGameBest);
  const [deck, setDeck] = useState(() => createDeck());
  const [revealed, setRevealed] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [elapsed, setElapsed] = useState(0);
  const [playing, setPlaying] = useState(false);
  const lock = useRef(false);
  const startedAt = useRef<number | null>(null);
  const timeout = useRef<number | null>(null);
  const complete = matched.length === deck.length;

  const newGame = useCallback(() => {
    if (timeout.current !== null) window.clearTimeout(timeout.current);
    timeout.current = null;
    lock.current = false;
    startedAt.current = null;
    setDeck(createDeck(true));
    setRevealed([]);
    setMatched([]);
    setElapsed(0);
    setPlaying(false);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const interval = window.setInterval(() => {
      if (startedAt.current !== null) setElapsed(Math.floor((Date.now() - startedAt.current) / 1000));
    }, 250);
    return () => window.clearInterval(interval);
  }, [playing]);

  useEffect(() => () => {
    if (timeout.current !== null) window.clearTimeout(timeout.current);
  }, []);

  const handleTile = (id: number) => {
    if (lock.current || matched.includes(id) || revealed.includes(id)) return;
    if (startedAt.current === null) {
      startedAt.current = Date.now();
      setPlaying(true);
    }
    const next = [...revealed, id];
    setRevealed(next);
    if (next.length < 2) return;
    const [first, second] = next;
    const firstTile = deck.find((tile) => tile.id === first);
    const secondTile = deck.find((tile) => tile.id === second);
    if (firstTile?.symbol === secondTile?.symbol) {
      const nextMatched = [...matched, first, second];
      setMatched(nextMatched);
      setRevealed([]);
      if (nextMatched.length === deck.length) {
        const seconds = Math.max(1, Math.floor((Date.now() - startedAt.current) / 1000));
        setElapsed(seconds);
        setPlaying(false);
        recordBest(seconds);
      }
    } else {
      lock.current = true;
      timeout.current = window.setTimeout(() => {
        setRevealed([]);
        lock.current = false;
        timeout.current = null;
      }, 700);
    }
  };

  const formattedBest = useMemo(() => best ? `${best}s` : "—", [best]);

  return (
    <div className="mx-auto w-full max-w-xl space-y-6 pt-2">
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">A short reset for your attention</p>
          <h1 className="mt-1 flex items-center gap-2 font-display text-3xl font-medium tracking-tight italic"><Brain className="size-6 text-sage" />Memory match</h1>
        </div>
        <Link to="/explore" aria-label="Back to explore" className="rounded-md p-2 text-muted-foreground hover:bg-secondary"><ArrowLeft className="size-4" /></Link>
      </header>

      <section className="rounded-2xl border border-border bg-card p-4 shadow-card sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium">{complete ? "Lovely focus." : playing ? "Find the matching pairs." : "Flip two cards and find each pair."}</p>
            <p className="mt-1 text-xs text-muted-foreground">Match all eight pairs. Your best time stays on this device.</p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="rounded-lg border border-border px-2.5 py-1.5 tabular-nums">Time <strong className="ml-1">{elapsed}s</strong></span>
            <span className="rounded-lg border border-border px-2.5 py-1.5 tabular-nums">Best <strong className="ml-1">{formattedBest}</strong></span>
          </div>
        </div>
        <div className="grid grid-cols-4 gap-2.5 sm:gap-3">
          {deck.map((tile) => {
            const open = revealed.includes(tile.id) || matched.includes(tile.id);
            return (
              <button key={tile.id} type="button" onClick={() => handleTile(tile.id)} aria-label={open ? `Card ${tile.symbol}` : `Reveal card ${tile.id + 1}`} aria-pressed={open} className={cn("flex aspect-square items-center justify-center rounded-xl border text-3xl transition duration-200 sm:text-4xl", open ? "border-sage/50 bg-secondary/60" : "border-border bg-background text-sage hover:border-sage/50 hover:bg-secondary/30", matched.includes(tile.id) && "border-sage bg-sage/15")}>
                {open ? tile.symbol : <Sparkles className="size-6 text-sage/60" />}
              </button>
            );
          })}
        </div>
        <Button type="button" variant="outline" className="mt-4 w-full" onClick={newGame}><RotateCcw className="size-4" />{complete ? "Play again" : "Start over"}</Button>
      </section>
    </div>
  );
}
