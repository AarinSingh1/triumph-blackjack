import { bestScoreMatchForValues, valuesTotal } from "../game/engine";
import { MAX_BUSTS, STREAK_BONUS } from "../game/types";
import type { SolverAction, SolverColumns, SolverState } from "./types";

function replaceColumn(columns: SolverColumns, index: number, values: number[]): SolverColumns {
  return columns.map((c, i) => (i === index ? values : c)) as SolverColumns;
}

/**
 * Legal actions for the current turn. `allowStay` is only true at the search
 * root: whether staying is worth it now depends on cards you can already
 * see the count of, but whether it'll be worth it N turns from now depends
 * on cards nobody can see yet, so modeling "stay" at deeper plies buys
 * little and multiplies the branching factor. The original Python solver
 * this is modeled after made the same simplification (`available_actions`
 * only ever pairs one stay with one placement, never two stays before a
 * placement).
 */
export function availableActions(state: SolverState, allowStay: boolean): SolverAction[] {
  const actions: SolverAction[] = [];
  for (let column = 0; column < 4; column++) {
    actions.push({ kind: "place", column });
  }
  if (allowStay && state.staysLeft > 0) {
    for (let stayColumn = 0; stayColumn < 4; stayColumn++) {
      if (state.columns[stayColumn].length === 0) continue;
      for (let placeColumn = 0; placeColumn < 4; placeColumn++) {
        actions.push({ kind: "stayThenPlace", stayColumn, placeColumn });
      }
    }
  }
  return actions;
}

export interface ApplyResult {
  state: SolverState;
  reward: number;
  isTerminal: boolean;
}

/** Apply `action` given the currently-known active card's value. Mirrors engine.ts's placeCard/stayColumn exactly, just on compressed columns. */
export function applyAction(state: SolverState, action: SolverAction, activeCardValue: number): ApplyResult {
  let columns = state.columns;
  let staysLeft = state.staysLeft;
  let streak = state.streak;
  let placeColumn: number;

  if (action.kind === "stayThenPlace") {
    columns = replaceColumn(columns, action.stayColumn, []);
    staysLeft -= 1;
    streak = 0;
    placeColumn = action.placeColumn;
  } else {
    placeColumn = action.column;
  }

  const updated = [...columns[placeColumn], activeCardValue];
  const { total, isBust } = valuesTotal(updated);

  let busts = state.busts;
  let reward = 0;

  if (isBust) {
    columns = replaceColumn(columns, placeColumn, []);
    busts += 1;
    streak = 0;
  } else {
    const match = bestScoreMatchForValues(updated, total);
    if (match) {
      const streakBonus = streak > 0 ? STREAK_BONUS : 0;
      columns = replaceColumn(columns, placeColumn, []);
      reward = match.points + streakBonus;
      streak += 1;
    } else {
      columns = replaceColumn(columns, placeColumn, updated);
      streak = 0;
    }
  }

  return {
    state: { columns, deckCounts: state.deckCounts, staysLeft, busts, streak },
    reward,
    isTerminal: busts >= MAX_BUSTS,
  };
}

export function totalRemaining(deckCounts: number[]): number {
  return deckCounts.reduce((a, b) => a + b, 0);
}
