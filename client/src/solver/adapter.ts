import { rankValue } from "../game/engine";
import type { Card, GameState } from "../game/types";
import type { SolverColumns, SolverState } from "./types";

const VALUE_BUCKET_COUNT = 10;

export function deckValueCounts(cards: Card[]): number[] {
  const counts = new Array(VALUE_BUCKET_COUNT).fill(0);
  for (const card of cards) {
    counts[rankValue(card.rank) - 1] += 1;
  }
  return counts;
}

/** null when there's no active card to advise on (idle/ended, or deck just ran out). */
export function toSolverState(state: GameState): SolverState | null {
  if (!state.activeCard) return null;
  const columns = state.columns.map((col) => col.map((c) => rankValue(c.rank))) as SolverColumns;
  return {
    columns,
    deckCounts: deckValueCounts(state.deck),
    staysLeft: state.staysLeft,
    busts: state.busts,
    streak: state.streak,
  };
}

export function activeCardValue(state: GameState): number | null {
  return state.activeCard ? rankValue(state.activeCard.rank) : null;
}
