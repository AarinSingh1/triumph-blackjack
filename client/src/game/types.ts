export type Suit = "clubs" | "diamonds" | "hearts" | "spades";
export type Rank = "A" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "10" | "J" | "Q" | "K";

export interface Card {
  id: string;
  rank: Rank;
  suit: Suit;
}

export type ScoreCategory = "threeSevens" | "fiveCardTwentyOne" | "fiveCard" | "twentyOne";

export interface ScoreEvent {
  type: "score";
  category: ScoreCategory;
  basePoints: number;
  streakBonus: number;
  columnIndex: number;
}

export interface BustEvent {
  type: "bust";
  columnIndex: number;
}

export interface StayEvent {
  type: "stay";
  columnIndex: number;
}

export interface NoScoreEvent {
  type: "none";
  columnIndex: number;
}

export type TurnEvent = ScoreEvent | BustEvent | StayEvent | NoScoreEvent;

export type EndReason = "busts" | "deck-empty" | "timeout";

export type GameStatus = "idle" | "playing" | "ended";

export interface GameState {
  status: GameStatus;
  columns: [Card[], Card[], Card[], Card[]];
  deck: Card[];
  activeCard: Card | null;
  score: number;
  busts: number;
  staysLeft: number;
  streak: number;
  timeRemainingMs: number;
  lastEvent: TurnEvent | null;
  endReason: EndReason | null;
}

export const COLUMN_COUNT = 4;
export const MAX_BUSTS = 3;
export const MAX_STAYS = 2;
export const GAME_DURATION_MS = 180_000;
export const STREAK_BONUS = 250;

export const SCORE_TABLE: Record<ScoreCategory, number> = {
  threeSevens: 600,
  fiveCardTwentyOne: 1000,
  fiveCard: 800,
  twentyOne: 400,
};
