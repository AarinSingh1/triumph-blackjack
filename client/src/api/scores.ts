export interface ScoreRow {
  id: number;
  player_name: string;
  score: number;
  created_at: string;
}

export async function submitScore(playerName: string, score: number): Promise<ScoreRow> {
  const res = await fetch("/api/scores", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ playerName, score }),
  });
  if (!res.ok) throw new Error("Failed to submit score");
  return res.json();
}

export async function fetchTopScores(limit = 10): Promise<ScoreRow[]> {
  const res = await fetch(`/api/scores/top?limit=${limit}`);
  if (!res.ok) throw new Error("Failed to fetch leaderboard");
  return res.json();
}
