export interface WaymakerQuote {
  id: string;
  text: string;
  author: string;
  theme: string;
}

export const WAYMAKER_QUOTES: WaymakerQuote[] = [
  { id: "small-steps", text: "A small step taken today is stronger than a perfect plan postponed.", author: "Waymaker", theme: "Momentum" },
  { id: "begin-again", text: "You are allowed to begin again without calling the last attempt a failure.", author: "Waymaker", theme: "Resilience" },
  { id: "quiet-progress", text: "Quiet progress is still progress; it does not need an audience to count.", author: "Waymaker", theme: "Patience" },
  { id: "make-room", text: "Make room for the life you want by giving it a little time today.", author: "Waymaker", theme: "Focus" },
  { id: "keep-promise", text: "Keep one kind promise to yourself, then let that be enough for today.", author: "Waymaker", theme: "Self-trust" },
  { id: "direction", text: "You do not need the whole map to choose the next honest direction.", author: "Waymaker", theme: "Clarity" },
  { id: "rest-is-part", text: "Rest is not a detour from the path; it is part of how you walk it.", author: "Waymaker", theme: "Rest" },
  { id: "practice", text: "A practice becomes yours one ordinary return at a time.", author: "Waymaker", theme: "Consistency" },
  { id: "unfinished", text: "Being unfinished is not the same as being behind.", author: "Waymaker", theme: "Perspective" },
  { id: "start-small", text: "Start where your feet are. The next step will meet you there.", author: "Waymaker", theme: "Beginnings" },
  { id: "notice", text: "Notice what is working; attention is one way we help it grow.", author: "Waymaker", theme: "Gratitude" },
  { id: "one-thing", text: "Give one meaningful thing your full attention, and let the rest wait.", author: "Waymaker", theme: "Focus" },
  { id: "change-shape", text: "A goal can change shape and still lead you somewhere worthwhile.", author: "Waymaker", theme: "Adaptability" },
  { id: "own-pace", text: "Your pace is allowed to be human and your direction can still be true.", author: "Waymaker", theme: "Self-trust" },
];

export function dailyQuote(date = new Date()): WaymakerQuote {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  return WAYMAKER_QUOTES[((day % WAYMAKER_QUOTES.length) + WAYMAKER_QUOTES.length) % WAYMAKER_QUOTES.length];
}
