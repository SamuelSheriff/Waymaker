import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Bookmark, BookmarkCheck, Quote, Sparkles } from "lucide-react";
import { dailyQuote, WAYMAKER_QUOTES } from "@/lib/quotes";
import { useGoalStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/quotes")({ component: QuotesPage });

function QuotesPage() {
  const favorites = useGoalStore((state) => state.profile.favoriteQuotes ?? []);
  const toggleFavoriteQuote = useGoalStore((state) => state.toggleFavoriteQuote);
  const [showFavorites, setShowFavorites] = useState(false);
  const featured = dailyQuote();
  const visibleQuotes = useMemo(
    () => WAYMAKER_QUOTES.filter((quote) => !showFavorites || favorites.includes(quote.id)),
    [favorites, showFavorites],
  );

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6 pt-2">
      <header>
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">A little perspective for the path</p>
        <h1 className="mt-1 font-display text-3xl font-medium tracking-tight italic">Daily words</h1>
      </header>

      <section className="relative overflow-hidden rounded-2xl border border-sage/40 bg-secondary/35 p-6 shadow-card sm:p-8">
        <Sparkles className="absolute right-5 top-5 size-5 text-sage/70" />
        <p className="text-[11px] font-semibold tracking-[0.18em] text-sage uppercase">Today · {featured.theme}</p>
        <blockquote className="mt-5 max-w-xl font-display text-2xl leading-snug italic sm:text-3xl">“{featured.text}”</blockquote>
        <p className="mt-4 text-xs text-muted-foreground">— {featured.author}</p>
        <Button type="button" variant="outline" size="sm" className="mt-5" onClick={() => toggleFavoriteQuote(featured.id)}>
          {favorites.includes(featured.id) ? <BookmarkCheck className="size-4" /> : <Bookmark className="size-4" />}
          {favorites.includes(featured.id) ? "Saved to favorites" : "Save this quote"}
        </Button>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2"><Quote className="size-4 text-sage" /><h2 className="text-sm font-medium">{showFavorites ? "Your favorites" : "A collection for the journey"}</h2></div>
          <button type="button" onClick={() => setShowFavorites((show) => !show)} className="text-xs font-medium text-sage hover:underline">
            {showFavorites ? "Show all" : `Favorites (${favorites.length})`}
          </button>
        </div>
        <div className="space-y-2">
          {visibleQuotes.map((quote) => {
            const saved = favorites.includes(quote.id);
            return (
              <article key={quote.id} className="flex items-start gap-3 rounded-xl border border-border bg-card p-4 shadow-card">
                <div className="min-w-0 flex-1">
                  <p className="font-display text-base leading-relaxed italic">“{quote.text}”</p>
                  <p className="mt-2 text-xs text-muted-foreground">{quote.author} <span className="mx-1">·</span>{quote.theme}</p>
                </div>
                <button type="button" onClick={() => toggleFavoriteQuote(quote.id)} aria-label={saved ? "Remove from favorites" : "Save to favorites"} className={cn("rounded-md p-2 text-muted-foreground transition-colors hover:bg-secondary", saved && "text-sage")}>
                  {saved ? <BookmarkCheck className="size-4" /> : <Bookmark className="size-4" />}
                </button>
              </article>
            );
          })}
          {visibleQuotes.length === 0 ? <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">Save a few lines that resonate and they’ll appear here.</p> : null}
        </div>
      </section>

      <Link to="/tasks" className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3 text-sm transition hover:bg-secondary/40">
        <span>Turn a thought into a next step</span><ArrowRight className="size-4 text-sage" />
      </Link>
    </div>
  );
}
