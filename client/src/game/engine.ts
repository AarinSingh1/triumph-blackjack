import {
  type Card,
  type GameState,
  type Rank,
  type ScoreCategory,
  type Suit,
  type TurnEvent,
  COLUMN_COUNT,
  GAME_DURATION_MS,
  MAX_BUSTS,
  MAX_STAYS,
  SCORE_TABLE,
  STREAK_BONUS,
} from "./types";

const RANKS: Rank[] = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const SUITS: Suit[] = ["clubs", "diamonds", "hearts", "spades"];

export function rankValue(rank: Rank): number {
  if (rank === "A") return 1;
  if (rank === "J" || rank === "Q" || rank === "K") return 10;
  return Number(rank);
}

export function createShuffledDeck(rng: () => number = Math.random): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ id: `${rank}-${suit}`, rank, suit });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export interface ColumnTotal {
  total: number;
  isSoft: boolean;
  isBust: boolean;
}

export interface ScoreMatch {
  category: ScoreCategory;
  points: number;
}

/**
 * Value-only core of the ruleset (Ace = 1, faces = 10), independent of Card/suit.
 * The live game and the solver both build on these so the two can never diverge
 * on what counts as a bust or a score.
 */

/** Best total for a column, treating at most one Ace as 11 (blackjack soft-total rule). */
export function valuesTotal(values: number[]): ColumnTotal {
  let hard = 0;
  let hasAce = false;
  for (const v of values) {
    if (v === 1) hasAce = true;
    hard += v;
  }
  if (hard > 21) {
    return { total: hard, isSoft: false, isBust: true };
  }
  if (hasAce && hard + 10 <= 21) {
    return { total: hard + 10, isSoft: true, isBust: false };
  }
  return { total: hard, isSoft: false, isBust: false };
}

/** Every scoring category the column currently satisfies; caller picks the max. */
export function matchingScoreCategoriesForValues(values: number[], total: number): ScoreMatch[] {
  const matches: ScoreMatch[] = [];
  const isThreeSevens = values.length === 3 && values.every((v) => v === 7);
  if (isThreeSevens) matches.push({ category: "threeSevens", points: SCORE_TABLE.threeSevens });
  if (values.length === 5 && total === 21) {
    matches.push({ category: "fiveCardTwentyOne", points: SCORE_TABLE.fiveCardTwentyOne });
  }
  if (values.length === 5 && total <= 21) {
    matches.push({ category: "fiveCard", points: SCORE_TABLE.fiveCard });
  }
  if (total === 21 && values.length < 5) {
    matches.push({ category: "twentyOne", points: SCORE_TABLE.twentyOne });
  }
  return matches;
}

export function bestScoreMatchForValues(values: number[], total: number): ScoreMatch | null {
  const matches = matchingScoreCategoriesForValues(values, total);
  if (matches.length === 0) return null;
  return matches.reduce((best, m) => (m.points > best.points ? m : best));
}

function cardValues(cards: Card[]): number[] {
  return cards.map((c) => rankValue(c.rank));
}

/** Best total for a column, treating at most one Ace as 11 (blackjack soft-total rule). */
export function columnTotal(cards: Card[]): ColumnTotal {
  return valuesTotal(cardValues(cards));
}

/** Column total label, e.g. "1/11" when a single Ace can still count as 11. */
export function describeTotal(cards: Card[]): string {
  const hard = cards.reduce((sum, c) => sum + rankValue(c.rank), 0);
  const hasAce = cards.some((c) => c.rank === "A");
  if (hasAce && hard + 10 <= 21) {
    return `${hard}/${hard + 10}`;
  }
  return String(hard);
}

/** Every scoring category the column currently satisfies; caller picks the max. */
export function matchingScoreCategories(cards: Card[], total: number): ScoreMatch[] {
  return matchingScoreCategoriesForValues(cardValues(cards), total);
}

export function bestScoreMatch(cards: Card[], total: number): ScoreMatch | null {
  return bestScoreMatchForValues(cardValues(cards), total);
}

export function createInitialState(rng: () => number = Math.random): GameState {
  const deck = createShuffledDeck(rng);
  const activeCard = deck.shift() ?? null;
  return {
    status: "idle",
    columns: [[], [], [], []],
    deck,
    activeCard,
    score: 0,
    busts: 0,
    staysLeft: MAX_STAYS,
    streak: 0,
    timeRemainingMs: GAME_DURATION_MS,
    lastEvent: null,
    endReason: null,
  };
}

function checkEnd(state: GameState): GameState {
  if (state.busts >= MAX_BUSTS) {
    return { ...state, status: "ended", endReason: "busts" };
  }
  if (state.activeCard === null) {
    return { ...state, status: "ended", endReason: "deck-empty" };
  }
  if (state.timeRemainingMs <= 0) {
    return { ...state, status: "ended", endReason: "timeout" };
  }
  return state;
}

function replaceColumn(columns: GameState["columns"], index: number, cards: Card[]): GameState["columns"] {
  return columns.map((col, i) => (i === index ? cards : col)) as GameState["columns"];
}

function drawNextCard(deck: Card[]): { deck: Card[]; activeCard: Card | null } {
  const next = [...deck];
  const activeCard = next.shift() ?? null;
  return { deck: next, activeCard };
}

export function placeCard(state: GameState, columnIndex: number): GameState {
  if (state.status !== "playing" || state.activeCard === null) return state;
  if (columnIndex < 0 || columnIndex >= COLUMN_COUNT) return state;

  const card = state.activeCard;
  const updatedColumn = [...state.columns[columnIndex], card];
  const { total, isBust } = columnTotal(updatedColumn);

  let columns: GameState["columns"];
  let event: TurnEvent;
  let scoreDelta = 0;
  let busts = state.busts;
  let streak = state.streak;

  if (isBust) {
    columns = replaceColumn(state.columns, columnIndex, []);
    event = { type: "bust", columnIndex };
    busts += 1;
    streak = 0;
  } else {
    const match = bestScoreMatch(updatedColumn, total);
    if (match) {
      const streakBonus = state.streak > 0 ? STREAK_BONUS : 0;
      columns = replaceColumn(state.columns, columnIndex, []);
      event = {
        type: "score",
        category: match.category,
        basePoints: match.points,
        streakBonus,
        columnIndex,
      };
      scoreDelta = match.points + streakBonus;
      streak += 1;
    } else {
      columns = replaceColumn(state.columns, columnIndex, updatedColumn);
      event = { type: "none", columnIndex };
      streak = 0;
    }
  }

  const { deck, activeCard } = drawNextCard(state.deck);

  return checkEnd({
    ...state,
    columns,
    deck,
    activeCard,
    score: state.score + scoreDelta,
    busts,
    streak,
    lastEvent: event,
  });
}

export function stayColumn(state: GameState, columnIndex: number): GameState {
  if (state.status !== "playing") return state;
  if (columnIndex < 0 || columnIndex >= COLUMN_COUNT) return state;
  if (state.staysLeft <= 0) return state;
  if (state.columns[columnIndex].length === 0) return state;

  const columns = replaceColumn(state.columns, columnIndex, []);
  const event: TurnEvent = { type: "stay", columnIndex };

  return checkEnd({
    ...state,
    columns,
    staysLeft: state.staysLeft - 1,
    streak: 0,
    lastEvent: event,
  });
}

export function startGame(state: GameState): GameState {
  if (state.status !== "idle") return state;
  return { ...state, status: "playing" };
}

export function tick(state: GameState, elapsedMs: number): GameState {
  if (state.status !== "playing") return state;
  const timeRemainingMs = Math.max(0, state.timeRemainingMs - elapsedMs);
  return checkEnd({ ...state, timeRemainingMs });
}
