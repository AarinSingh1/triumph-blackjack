import { useEffect, useState } from "react";
import { Column } from "./components/Column";
import { GameOverModal } from "./components/GameOverModal";
import { HintPanel } from "./components/HintPanel";
import { Hud } from "./components/Hud";
import { PlayingCard } from "./components/PlayingCard";
import { useGame } from "./hooks/useGame";
import { useSolver } from "./hooks/useSolver";
import { activeCardValue, toSolverState } from "./solver/adapter";
import "./App.css";

const MAX_BUSTS = 3;

function App() {
  const { state, start, place, stay, restart } = useGame();
  const { hint, requestHint, clearHint } = useSolver();
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (state.lastEvent?.type === "score" && state.lastEvent.streakBonus > 0) {
      setToast(`On a roll! +${state.lastEvent.streakBonus}`);
      const timer = window.setTimeout(() => setToast(null), 1400);
      return () => window.clearTimeout(timer);
    }
  }, [state.lastEvent]);

  // Any change to the active card (or the board it's being placed on) makes
  // a previous recommendation stale.
  useEffect(() => {
    clearHint();
  }, [state.activeCard?.id, clearHint]);

  if (state.status === "idle") {
    return (
      <div className="start-screen">
        <h1>Triumph</h1>
        <p>
          Race a 3-minute clock. Sort cards into four columns, chase 21, and
          cash in streaks. Three busts and you're out.
        </p>
        <button type="button" className="start-btn" onClick={start}>
          Start Game
        </button>
      </div>
    );
  }

  const handleRequestHint = () => {
    const solverState = toSolverState(state);
    const cardValue = activeCardValue(state);
    if (!solverState || cardValue === null) return;
    requestHint(solverState, cardValue);
  };

  const recommendation = hint.status === "ready" ? hint.result?.action : null;
  const recommendedPlaceColumn =
    recommendation?.kind === "place"
      ? recommendation.column
      : recommendation?.kind === "stayThenPlace"
        ? recommendation.placeColumn
        : null;
  const recommendedStayColumn = recommendation?.kind === "stayThenPlace" ? recommendation.stayColumn : null;

  return (
    <div className="app">
      <Hud
        timeRemainingMs={state.timeRemainingMs}
        deckCount={state.deck.length}
        busts={state.busts}
        maxBusts={MAX_BUSTS}
        staysLeft={state.staysLeft}
        score={state.score}
        streak={state.streak}
      />

      {toast && <div className="toast">{toast}</div>}

      <div className="active-card-tray">
        {state.activeCard ? (
          <PlayingCard card={state.activeCard} size="lg" draggable />
        ) : (
          <div className="active-card-tray__empty">Deck empty</div>
        )}
      </div>

      <HintPanel hint={hint} disabled={state.status !== "playing" || !state.activeCard} onRequestHint={handleRequestHint} />

      <div className="board">
        {state.columns.map((cards, i) => (
          <Column
            key={i}
            index={i}
            cards={cards}
            canPlace={state.status === "playing"}
            canStay={state.status === "playing" && state.staysLeft > 0}
            onPlace={place}
            onStay={stay}
            isRecommendedPlace={recommendedPlaceColumn === i}
            isRecommendedStay={recommendedStayColumn === i}
          />
        ))}
      </div>

      {state.status === "ended" && state.endReason && (
        <GameOverModal score={state.score} endReason={state.endReason} onRestart={restart} />
      )}
    </div>
  );
}

export default App;
