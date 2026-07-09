import cors from "cors";
import express from "express";
import "./db.js";
import { scoresRouter } from "./routes/scores.js";

const app = express();
const PORT = process.env.PORT ?? 4000;

app.use(cors());
app.use(express.json());

app.use("/api/scores", scoresRouter);

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.listen(PORT, () => {
  console.log(`Triumph API listening on port ${PORT}`);
});
