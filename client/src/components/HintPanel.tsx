import type { HintState } from "../hooks/useSolver";
import type { SolverAction } from "../solver/types";

function describeAction(action: SolverAction): string {
  if (action.kind === "place") return `Place in column ${action.column + 1}`;
  return `Stay column ${action.stayColumn + 1}, then place in column ${action.placeColumn + 1}`;
}

interface HintPanelProps {
  hint: HintState;
  disabled: boolean;
  onRequestHint: () => void;
}

export function HintPanel({ hint, disabled, onRequestHint }: HintPanelProps) {
  return (
    <div className="hint-panel">
      <button
        type="button"
        className="hint-panel__btn"
        onClick={onRequestHint}
        disabled={disabled || hint.status === "thinking"}
      >
        {hint.status === "thinking" ? "Thinking…" : "Get hint"}
      </button>

      {hint.status === "ready" && hint.result && (
        <div className="hint-panel__result">
          <div className="hint-panel__action">{describeAction(hint.result.action)}</div>
          <div className="hint-panel__meta">
            ~{Math.round(hint.result.expectedValue)} pts expected · searched {hint.result.depthReached} card
            {hint.result.depthReached === 1 ? "" : "s"} ahead
          </div>
        </div>
      )}
    </div>
  );
}
