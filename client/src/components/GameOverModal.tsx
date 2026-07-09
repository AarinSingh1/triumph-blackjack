import { useEffect, useState, type FormEvent } from "react";
import { fetchTopScores, submitScore, type ScoreRow } from "../api/scores";
import type { EndReason } from "../game/types";

const REASON_LABEL: Record<EndReason, string> = {
  busts: "Busted out — three strikes!",
  "deck-empty": "Deck exhausted — you played every card!",
  timeout: "Time's up!",
};

interface GameOverModalProps {
  score: number;
  endReason: EndReason;
  onRestart: () => void;
}

export function GameOverModal({ score, endReason, onRestart }: GameOverModalProps) {
  const [name, setName] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [leaderboard, setLeaderboard] = useState<ScoreRow[] | null>(null);

  useEffect(() => {
    fetchTopScores()
      .then(setLeaderboard)
      .catch(() => setLeaderboard([]));
  }, [submitted]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await submitScore(name.trim(), score);
      setSubmitted(true);
    } catch {
      setError("Couldn't reach the leaderboard server — score wasn't saved.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop">
      <div className="modal">
        <h2>Game Over</h2>
        <p className="modal__reason">{REASON_LABEL[endReason]}</p>
        <p className="modal__score">{score.toLocaleString()} pts</p>

        {!submitted ? (
          <form onSubmit={handleSubmit} className="modal__form">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              maxLength={20}
              disabled={submitting}
            />
            <button type="submit" disabled={submitting || !name.trim()}>
              {submitting ? "Saving…" : "Save score"}
            </button>
          </form>
        ) : (
          <p className="modal__saved">Saved!</p>
        )}
        {error && <p className="modal__error">{error}</p>}

        {leaderboard && leaderboard.length > 0 && (
          <ol className="leaderboard">
            {leaderboard.map((row) => (
              <li key={row.id}>
                <span>{row.player_name}</span>
                <span>{row.score.toLocaleString()}</span>
              </li>
            ))}
          </ol>
        )}

        <button type="button" className="modal__restart" onClick={onRestart}>
          Play again
        </button>
      </div>
    </div>
  );
}
