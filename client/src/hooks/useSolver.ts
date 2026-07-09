import { useCallback, useEffect, useRef, useState } from "react";
import type { SolveRequest, SolveResponse } from "../solver/solver.worker";
import type { SolverResult, SolverState } from "../solver/types";

export interface HintState {
  status: "idle" | "thinking" | "ready";
  result: SolverResult | null;
}

const IDLE: HintState = { status: "idle", result: null };

export function useSolver() {
  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef(0);
  const [hint, setHint] = useState<HintState>(IDLE);

  useEffect(() => {
    const worker = new Worker(new URL("../solver/solver.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (event: MessageEvent<SolveResponse>) => {
      const { requestId, result } = event.data;
      // Ignore responses to requests superseded by a newer one (e.g. the
      // player moved on before a slow search finished).
      if (requestId !== requestIdRef.current) return;
      setHint({ status: "ready", result });
    };
    workerRef.current = worker;
    return () => worker.terminate();
  }, []);

  const requestHint = useCallback((state: SolverState, activeCardValue: number, timeBudgetMs = 400) => {
    const worker = workerRef.current;
    if (!worker) return;
    requestIdRef.current += 1;
    setHint({ status: "thinking", result: null });
    const message: SolveRequest = {
      type: "solve",
      requestId: requestIdRef.current,
      state,
      activeCardValue,
      timeBudgetMs,
    };
    worker.postMessage(message);
  }, []);

  const clearHint = useCallback(() => {
    requestIdRef.current += 1; // invalidate any in-flight response
    setHint(IDLE);
  }, []);

  return { hint, requestHint, clearHint };
}
