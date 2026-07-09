import { solve } from "./search";
import type { SolverResult, SolverState } from "./types";

export interface SolveRequest {
  type: "solve";
  requestId: number;
  state: SolverState;
  activeCardValue: number;
  timeBudgetMs: number;
}

export interface SolveResponse {
  type: "result";
  requestId: number;
  result: SolverResult;
}

/**
 * Expectimax search can run for hundreds of milliseconds; doing that on the
 * main thread would freeze card animations and input while it runs. A
 * dedicated worker keeps it off the UI thread entirely.
 */
const ctx = self as unknown as {
  onmessage: ((event: MessageEvent<SolveRequest>) => void) | null;
  postMessage: (message: SolveResponse) => void;
};

ctx.onmessage = (event) => {
  const { requestId, state, activeCardValue, timeBudgetMs } = event.data;
  const result = solve(state, activeCardValue, timeBudgetMs);
  ctx.postMessage({ type: "result", requestId, result });
};
