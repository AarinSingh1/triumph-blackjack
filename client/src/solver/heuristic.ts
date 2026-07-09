import { valuesTotal } from "../game/engine";
import { MAX_BUSTS } from "../game/types";
import { totalRemaining } from "./simulate";
import type { SolverState } from "./types";

const PROGRESS_WEIGHT = 20;
const SAFETY_WEIGHT = 50;
const BUST_BUFFER_WEIGHT = 60;
const STAY_WEIGHT = 70;
const STREAK_WEIGHT = 110;

/** How many of the remaining cards would NOT bust this column if drawn next. */
function safeOutCount(values: number[], deckCounts: number[]): number {
  let safe = 0;
  for (let i = 0; i < 10; i++) {
    const count = deckCounts[i];
    if (count === 0) continue;
    if (!valuesTotal([...values, i + 1]).isBust) safe += count;
  }
  return safe;
}

/**
 * Static estimate of future value from a state, used when the search runs
 * out of lookahead depth or time budget. Not meant to be exact — just a
 * cheap, explainable proxy: reward progress toward 21 and the 5-card bonus,
 * penalize columns that are one bad draw from busting, and credit the
 * resources (busts, stays, streak) the player still has to work with.
 */
export function heuristic(state: SolverState): number {
  let value = 0;
  const remaining = totalRemaining(state.deckCounts);

  for (const values of state.columns) {
    if (values.length === 0) continue;
    const { total, isBust } = valuesTotal(values);
    if (isBust) continue; // unreachable in practice: columns clear on bust

    value += (total / 21) * PROGRESS_WEIGHT;
    value += (values.length / 5) * PROGRESS_WEIGHT;

    if (remaining > 0) {
      const safeFraction = safeOutCount(values, state.deckCounts) / remaining;
      value += safeFraction * SAFETY_WEIGHT;
    }
  }

  value += (MAX_BUSTS - state.busts) * BUST_BUFFER_WEIGHT;
  value += state.staysLeft * STAY_WEIGHT;
  value += state.streak * STREAK_WEIGHT;

  return value;
}
