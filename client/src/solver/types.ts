/**
 * The solver works on a compressed view of the game: card values (1-10,
 * where 10 stands for the 10/J/Q/K bucket) instead of full Card objects with
 * suits, and remaining-deck counts per value instead of an ordered deck.
 * Suits never affect scoring, and only the *count* of each value left in the
 * deck matters for probability — so this loses no information the rules
 * actually use, while cutting the branching factor from 52 possible next
 * cards to at most 10.
 */

export type SolverColumns = [number[], number[], number[], number[]];

export interface SolverState {
  columns: SolverColumns;
  /** deckCounts[i] = cards of value (i + 1) remaining, unseen. */
  deckCounts: number[];
  staysLeft: number;
  busts: number;
  streak: number;
}

export type SolverAction =
  | { kind: "place"; column: number }
  | { kind: "stayThenPlace"; stayColumn: number; placeColumn: number };

export interface SolverResult {
  action: SolverAction;
  expectedValue: number;
  depthReached: number;
  nodesEvaluated: number;
}
