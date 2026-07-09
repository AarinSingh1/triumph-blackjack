import { describe, expect, it } from "vitest";
import { availableActions, applyAction } from "./simulate";
import { solve } from "./search";
import { heuristic } from "./heuristic";
import type { SolverState } from "./types";

const EMPTY_COLUMNS: SolverState["columns"] = [[], [], [], []];

function freshDeckCounts(): number[] {
  // A:4, 2-9: 4 each, 10-bucket: 16
  return [4, 4, 4, 4, 4, 4, 4, 4, 4, 16];
}

function state(overrides: Partial<SolverState> = {}): SolverState {
  return {
    columns: EMPTY_COLUMNS,
    deckCounts: freshDeckCounts(),
    staysLeft: 2,
    busts: 0,
    streak: 0,
    ...overrides,
  };
}

describe("availableActions", () => {
  it("always offers a place action per column", () => {
    const actions = availableActions(state(), false);
    expect(actions).toHaveLength(4);
    expect(actions.every((a) => a.kind === "place")).toBe(true);
  });

  it("adds stay-then-place actions only for non-empty columns when allowed", () => {
    const s = state({ columns: [[5, 5], [], [], []] });
    const actions = availableActions(s, true);
    const stayActions = actions.filter((a) => a.kind === "stayThenPlace");
    // one non-empty stay column x four place columns
    expect(stayActions).toHaveLength(4);
  });

  it("omits stay actions entirely when staysLeft is 0", () => {
    const s = state({ columns: [[5, 5], [], [], []], staysLeft: 0 });
    const actions = availableActions(s, true);
    expect(actions.every((a) => a.kind === "place")).toBe(true);
  });
});

describe("applyAction", () => {
  it("scores exact 21 and clears the column", () => {
    const s = state({ columns: [[10], [], [], []] });
    const result = applyAction(s, { kind: "place", column: 0 }, 1); // Ace completes 10+11=21
    expect(result.reward).toBe(400);
    expect(result.state.columns[0]).toEqual([]);
  });

  it("busts and consumes a strike", () => {
    const s = state({ columns: [[10, 9], [], [], []] });
    const result = applyAction(s, { kind: "place", column: 0 }, 5);
    expect(result.reward).toBe(0);
    expect(result.state.busts).toBe(1);
    expect(result.state.columns[0]).toEqual([]);
  });

  it("marks terminal once the third bust is reached", () => {
    const s = state({ columns: [[10, 9], [], [], []], busts: 2 });
    const result = applyAction(s, { kind: "place", column: 0 }, 5);
    expect(result.isTerminal).toBe(true);
  });

  it("stayThenPlace clears the stayed column and resets streak before scoring the placement", () => {
    const s = state({ columns: [[9, 9], [10], [], []], staysLeft: 2, streak: 3 });
    const result = applyAction(s, { kind: "stayThenPlace", stayColumn: 0, placeColumn: 1 }, 1);
    expect(result.state.staysLeft).toBe(1);
    expect(result.state.columns[0]).toEqual([]);
    // placement scores 21 (10 + Ace), but streak was broken by the stay first, so no +250 bonus
    expect(result.reward).toBe(400);
    expect(result.state.streak).toBe(1);
  });
});

describe("heuristic", () => {
  it("values a fuller column with more safe outs over an empty board", () => {
    const empty = state();
    const promising = state({ columns: [[9, 9], [], [], []] });
    expect(heuristic(promising)).toBeGreaterThan(heuristic(empty));
  });

  it("rewards remaining busts, stays, and streak", () => {
    const worn = state({ busts: 2, staysLeft: 0, streak: 0 });
    const fresh = state({ busts: 0, staysLeft: 2, streak: 3 });
    expect(heuristic(fresh)).toBeGreaterThan(heuristic(worn));
  });
});

describe("solve", () => {
  it("takes the obvious immediate score over a neutral placement", () => {
    const s = state({ columns: [[10], [2], [], []] });
    // Ace on column 0 scores 400 immediately; column 1 or empty columns don't.
    const result = solve(s, 1, 50);
    expect(result.action).toEqual({ kind: "place", column: 0 });
    expect(result.expectedValue).toBeGreaterThanOrEqual(400);
  });

  it("avoids an immediate bust when a safe column is available", () => {
    const s = state({ columns: [[10, 9], [], [], []] });
    // Placing a 5 on column 0 (19) would bust; column 1 is empty and safe.
    const result = solve(s, 5, 50);
    expect(result.action).not.toEqual({ kind: "place", column: 0 });
  });

  it("recommends completing three sevens over leaving it at two", () => {
    const s = state({ columns: [[7, 7], [], [], []] });
    const result = solve(s, 7, 50);
    expect(result.action).toEqual({ kind: "place", column: 0 });
    expect(result.expectedValue).toBeGreaterThanOrEqual(600);
  });

  it("returns a result even with a near-zero time budget", () => {
    const s = state({ columns: [[10], [], [], []] });
    const result = solve(s, 1, 0);
    expect(result.action).toBeDefined();
    expect(result.depthReached).toBeGreaterThanOrEqual(0);
  });

  it("stays within its time budget", () => {
    const s = state();
    const budget = 150;
    const start = performance.now();
    solve(s, 5, budget);
    const elapsed = performance.now() - start;
    // generous slack: the deadline is checked between root actions/depths, not mid-action
    expect(elapsed).toBeLessThan(budget + 250);
  });
});
