import { heuristic } from "./heuristic";
import { applyAction, availableActions, totalRemaining } from "./simulate";
import type { SolverAction, SolverResult, SolverState } from "./types";

export const DEFAULT_TIME_BUDGET_MS = 400;
const MAX_SEARCH_DEPTH = 6;

interface SearchContext {
  deadline: number;
  memo: Map<string, number>;
  nodesEvaluated: number;
}

/**
 * Canonical key for the expected-value memo. Columns are sorted so that two
 * states differing only in *which* column holds which stack (e.g. an empty
 * column at index 0 vs index 1) collapse to the same entry — the four
 * columns are functionally interchangeable, so the achievable value from a
 * state doesn't depend on that labeling, only the action that reaches it does.
 */
function stateKey(state: SolverState, depth: number): string {
  const columns = state.columns
    .map((c) => [...c].sort((a, b) => a - b).join(","))
    .sort()
    .join(";");
  return `${depth}|${state.busts}|${state.staysLeft}|${state.streak}|${state.deckCounts.join(",")}|${columns}`;
}

interface BestAction {
  value: number;
  action: SolverAction;
}

/** Best action (and its expected value) for the current, known active card. */
function bestActionValue(
  state: SolverState,
  activeCardValue: number,
  depth: number,
  allowStay: boolean,
  ctx: SearchContext,
): BestAction {
  ctx.nodesEvaluated += 1;
  const actions = availableActions(state, allowStay);

  let best: BestAction = { value: -Infinity, action: actions[0] };
  for (const action of actions) {
    const { state: nextState, reward, isTerminal } = applyAction(state, action, activeCardValue);

    let continuation: number;
    if (isTerminal || totalRemaining(nextState.deckCounts) === 0) {
      continuation = 0;
    } else if (depth <= 1 || performance.now() > ctx.deadline) {
      continuation = heuristic(nextState);
    } else {
      continuation = chanceValue(nextState, depth - 1, ctx);
    }

    const value = reward + continuation;
    if (value > best.value) best = { value, action };
  }
  return best;
}

/** Expected value of a state *before* the next card is revealed, weighted by remaining deck composition. */
function chanceValue(state: SolverState, depth: number, ctx: SearchContext): number {
  const key = stateKey(state, depth);
  const cached = ctx.memo.get(key);
  if (cached !== undefined) return cached;
  if (performance.now() > ctx.deadline) return heuristic(state);

  const remaining = totalRemaining(state.deckCounts);
  if (remaining === 0) return 0;

  let expected = 0;
  for (let i = 0; i < 10; i++) {
    const count = state.deckCounts[i];
    if (count === 0) continue;
    const cardValue = i + 1;
    const probability = count / remaining;

    const deckCounts = state.deckCounts.slice();
    deckCounts[i] -= 1;
    const branchState: SolverState = { ...state, deckCounts };

    expected += probability * bestActionValue(branchState, cardValue, depth, false, ctx).value;
  }

  ctx.memo.set(key, expected);
  return expected;
}

/**
 * Anytime expectimax search: iterative deepening from 1 card of lookahead
 * upward, stopping when `timeBudgetMs` runs out and returning the best move
 * found at the deepest depth that finished. The next card is a chance node
 * (weighted by how many of each value remain in the deck) rather than an
 * adversary — this isn't a two-player minimax, it's optimizing against
 * randomness, closer to backgammon or solitaire solvers than chess engines.
 */
export function solve(
  rootState: SolverState,
  activeCardValue: number,
  timeBudgetMs: number = DEFAULT_TIME_BUDGET_MS,
): SolverResult {
  const deadline = performance.now() + timeBudgetMs;
  const ctx: SearchContext = { deadline, memo: new Map(), nodesEvaluated: 0 };

  let best: SolverResult = {
    action: availableActions(rootState, true)[0],
    expectedValue: heuristic(rootState),
    depthReached: 0,
    nodesEvaluated: 0,
  };

  for (let depth = 1; depth <= MAX_SEARCH_DEPTH; depth++) {
    const { value, action } = bestActionValue(rootState, activeCardValue, depth, true, ctx);
    best = { action, expectedValue: value, depthReached: depth, nodesEvaluated: ctx.nodesEvaluated };
    if (performance.now() > deadline) break;
  }

  return best;
}
