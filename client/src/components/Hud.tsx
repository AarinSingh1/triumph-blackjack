interface HudProps {
  timeRemainingMs: number;
  deckCount: number;
  busts: number;
  maxBusts: number;
  staysLeft: number;
  score: number;
  streak: number;
}

function formatTime(ms: number): string {
  const totalSeconds = Math.ceil(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function Hud({ timeRemainingMs, deckCount, busts, maxBusts, staysLeft, score, streak }: HudProps) {
  return (
    <div className="hud">
      <div className="hud__timer" data-low-time={timeRemainingMs <= 30_000}>
        {formatTime(timeRemainingMs)}
      </div>
      <div className="hud__score">{score.toLocaleString()} pts</div>
      <div className="hud__busts" aria-label={`${busts} of ${maxBusts} busts used`}>
        {Array.from({ length: maxBusts }, (_, i) => (
          <span key={i} className={`bust-dot${i < busts ? " bust-dot--used" : ""}`}>
            {i < busts ? "✕" : ""}
          </span>
        ))}
      </div>
      <div className="hud__deck">{deckCount} left</div>
      <div className="hud__stays">Stays: {staysLeft}</div>
      {streak > 1 && <div className="hud__streak">On a roll x{streak}</div>}
    </div>
  );
}
