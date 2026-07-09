import { describe, expect, it } from "vitest";
import {
  bestScoreMatch,
  columnTotal,
  createInitialState,
  createShuffledDeck,
  placeCard,
  startGame,
  stayColumn,
  tick,
} from "./engine";
import type { Card, GameState, Rank } from "./types";

function card(rank: Rank, suit: Card["suit"] = "clubs"): Card {
  return { id: `${rank}-${suit}-${Math.random()}`, rank, suit };
}

function playing(overrides: Partial<GameState> = {}): GameState {
  const base = createInitialState(() => 0.42);
  return { ...base, status: "playing", ...overrides };
}

describe("columnTotal", () => {
  it("sums non-ace cards normally", () => {
    expect(columnTotal([card("5"), card("6")]).total).toBe(11);
  });

  it("counts face cards as 10", () => {
    expect(columnTotal([card("K"), card("Q")]).total).toBe(20);
  });

  it("counts a single ace as 11 when it fits", () => {
    const result = columnTotal([card("A"), card("5")]);
    expect(result.total).toBe(16);
    expect(result.isSoft).toBe(true);
  });

  it("drops ace to 1 when 11 would bust", () => {
    const result = columnTotal([card("A"), card("K"), card("5")]);
    expect(result.total).toBe(16);
    expect(result.isSoft).toBe(false);
  });

  it("flags bust when hard total exceeds 21", () => {
    const result = columnTotal([card("K"), card("Q"), card("5")]);
    expect(result.isBust).toBe(true);
    expect(result.total).toBe(25);
  });
});

describe("bestScoreMatch", () => {
  it("awards 400 for exact 21 with fewer than 5 cards", () => {
    const cards = [card("K"), card("A")];
    expect(bestScoreMatch(cards, columnTotal(cards).total)?.category).toBe("twentyOne");
  });

  it("awards 600 for three sevens, overriding the 400 exact-21 match", () => {
    const cards = [card("7"), card("7"), card("7")];
    const match = bestScoreMatch(cards, columnTotal(cards).total);
    expect(match?.category).toBe("threeSevens");
    expect(match?.points).toBe(600);
  });

  it("awards 800 for five cards under 21", () => {
    const cards = [card("2"), card("2"), card("2"), card("2"), card("2")];
    const match = bestScoreMatch(cards, columnTotal(cards).total);
    expect(match?.category).toBe("fiveCard");
    expect(match?.points).toBe(800);
  });

  it("awards 1000 for five cards totaling 21, not 800", () => {
    const cards = [card("4"), card("4"), card("4"), card("4"), card("5")];
    const match = bestScoreMatch(cards, columnTotal(cards).total);
    expect(match?.category).toBe("fiveCardTwentyOne");
    expect(match?.points).toBe(1000);
  });

  it("returns null when nothing matches", () => {
    const cards = [card("2"), card("3")];
    expect(bestScoreMatch(cards, columnTotal(cards).total)).toBeNull();
  });
});

describe("createShuffledDeck", () => {
  it("produces 52 unique cards", () => {
    const deck = createShuffledDeck();
    expect(deck).toHaveLength(52);
    expect(new Set(deck.map((c) => c.id)).size).toBe(52);
  });

  it("aggregates 10/J/Q/K into 16 cards worth 10", () => {
    const deck = createShuffledDeck();
    const tens = deck.filter((c) => ["10", "J", "Q", "K"].includes(c.rank));
    expect(tens).toHaveLength(16);
  });
});

describe("placeCard", () => {
  it("busts and clears the column, consuming a strike and breaking streak", () => {
    const state = playing({
      columns: [[card("K"), card("Q")], [], [], []],
      activeCard: card("5"),
      streak: 3,
    });
    const next = placeCard(state, 0);
    expect(next.columns[0]).toHaveLength(0);
    expect(next.busts).toBe(1);
    expect(next.streak).toBe(0);
    expect(next.score).toBe(0);
    expect(next.lastEvent).toEqual({ type: "bust", columnIndex: 0 });
  });

  it("scores 400 with no bonus on the first streak hit", () => {
    const state = playing({
      columns: [[card("K")], [], [], []],
      activeCard: card("A"),
      streak: 0,
    });
    const next = placeCard(state, 0);
    expect(next.score).toBe(400);
    expect(next.streak).toBe(1);
    expect(next.columns[0]).toHaveLength(0);
  });

  it("adds the 250 streak bonus on consecutive scoring turns", () => {
    const state = playing({
      columns: [[card("K")], [], [], []],
      activeCard: card("A"),
      streak: 2,
      score: 1000,
    });
    const next = placeCard(state, 0);
    expect(next.score).toBe(1000 + 400 + 250);
    expect(next.streak).toBe(3);
  });

  it("leaves the column intact and resets streak when nothing scores", () => {
    const state = playing({
      columns: [[card("2")], [], [], []],
      activeCard: card("3"),
      streak: 4,
    });
    const next = placeCard(state, 0);
    expect(next.columns[0].map((c) => c.rank)).toEqual(["2", "3"]);
    expect(next.streak).toBe(0);
    expect(next.lastEvent?.type).toBe("none");
  });

  it("ends the game once the third bust happens, even with deck/time remaining", () => {
    const state = playing({
      columns: [[card("K"), card("Q")], [], [], []],
      activeCard: card("5"),
      busts: 2,
      deck: [card("2"), card("3")],
      timeRemainingMs: 90_000,
    });
    const next = placeCard(state, 0);
    expect(next.status).toBe("ended");
    expect(next.endReason).toBe("busts");
  });

  it("ends the game when the deck is fully exhausted", () => {
    const state = playing({
      columns: [[card("2")], [], [], []],
      activeCard: card("3"),
      deck: [],
    });
    const next = placeCard(state, 0);
    expect(next.activeCard).toBeNull();
    expect(next.status).toBe("ended");
    expect(next.endReason).toBe("deck-empty");
  });

  it("is a no-op when the game is not in progress", () => {
    const state = createInitialState();
    const next = placeCard(state, 0);
    expect(next).toBe(state);
  });
});

describe("stayColumn", () => {
  it("clears a non-empty column without scoring and consumes a stay", () => {
    const state = playing({
      columns: [[card("9"), card("9")], [], [], []],
      staysLeft: 2,
      streak: 3,
    });
    const next = stayColumn(state, 0);
    expect(next.columns[0]).toHaveLength(0);
    expect(next.staysLeft).toBe(1);
    expect(next.streak).toBe(0);
    expect(next.score).toBe(0);
  });

  it("does nothing on an empty column", () => {
    const state = playing({ staysLeft: 2 });
    const next = stayColumn(state, 0);
    expect(next).toBe(state);
  });

  it("does nothing once stays are exhausted", () => {
    const state = playing({
      columns: [[card("9")], [], [], []],
      staysLeft: 0,
    });
    const next = stayColumn(state, 0);
    expect(next).toBe(state);
  });
});

describe("tick", () => {
  it("counts down and ends the game at zero", () => {
    const state = playing({ timeRemainingMs: 500 });
    const next = tick(state, 500);
    expect(next.timeRemainingMs).toBe(0);
    expect(next.status).toBe("ended");
    expect(next.endReason).toBe("timeout");
  });

  it("never goes negative", () => {
    const state = playing({ timeRemainingMs: 200 });
    const next = tick(state, 900);
    expect(next.timeRemainingMs).toBe(0);
  });
});

describe("startGame", () => {
  it("transitions idle to playing", () => {
    const state = createInitialState();
    expect(startGame(state).status).toBe("playing");
  });
});
