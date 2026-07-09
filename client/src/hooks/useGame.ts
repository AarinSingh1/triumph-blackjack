import { useCallback, useEffect, useReducer, useRef } from "react";
import { createInitialState, placeCard, startGame, stayColumn, tick } from "../game/engine";
import type { GameState } from "../game/types";

type Action =
  | { type: "START" }
  | { type: "PLACE"; columnIndex: number }
  | { type: "STAY"; columnIndex: number }
  | { type: "TICK"; elapsedMs: number }
  | { type: "RESTART" };

function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case "START":
      return startGame(state);
    case "PLACE":
      return placeCard(state, action.columnIndex);
    case "STAY":
      return stayColumn(state, action.columnIndex);
    case "TICK":
      return tick(state, action.elapsedMs);
    case "RESTART":
      return createInitialState();
    default:
      return state;
  }
}

const TICK_INTERVAL_MS = 250;

export function useGame() {
  const [state, dispatch] = useReducer(reducer, undefined, () => createInitialState());
  const lastTickAtRef = useRef<number | null>(null);

  useEffect(() => {
    if (state.status !== "playing") {
      lastTickAtRef.current = null;
      return;
    }
    const id = window.setInterval(() => {
      const now = Date.now();
      const elapsedMs = lastTickAtRef.current ? now - lastTickAtRef.current : TICK_INTERVAL_MS;
      lastTickAtRef.current = now;
      dispatch({ type: "TICK", elapsedMs });
    }, TICK_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [state.status]);

  const start = useCallback(() => dispatch({ type: "START" }), []);
  const place = useCallback((columnIndex: number) => dispatch({ type: "PLACE", columnIndex }), []);
  const stay = useCallback((columnIndex: number) => dispatch({ type: "STAY", columnIndex }), []);
  const restart = useCallback(() => dispatch({ type: "RESTART" }), []);

  return { state, start, place, stay, restart };
}
