import { Router } from "express";
import { db } from "../db.js";

export const scoresRouter = Router();

const MAX_NAME_LENGTH = 20;

interface ScoreRow {
  id: number;
  player_name: string;
  score: number;
  created_at: string;
}

scoresRouter.get("/top", (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 100);
  const rows = db
    .prepare("SELECT id, player_name, score, created_at FROM scores ORDER BY score DESC, created_at ASC LIMIT ?")
    .all(limit) as ScoreRow[];
  res.json(rows);
});

scoresRouter.post("/", (req, res) => {
  const { playerName, score } = req.body ?? {};

  if (typeof playerName !== "string" || playerName.trim().length === 0) {
    return res.status(400).json({ error: "playerName is required" });
  }
  if (!Number.isInteger(score) || score < 0) {
    return res.status(400).json({ error: "score must be a non-negative integer" });
  }

  const trimmedName = playerName.trim().slice(0, MAX_NAME_LENGTH);
  const result = db
    .prepare("INSERT INTO scores (player_name, score) VALUES (?, ?)")
    .run(trimmedName, score);

  const row = db
    .prepare("SELECT id, player_name, score, created_at FROM scores WHERE id = ?")
    .get(result.lastInsertRowid) as ScoreRow;

  res.status(201).json(row);
});
