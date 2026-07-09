# Triumph

A fast-paced, single-player blackjack variant. Sort a shuffled 52-card deck
into four columns, chase scoring thresholds before you go over 21, and race a
3-minute clock. Three busts and the run is over.

Full-stack rebuild of the game: React/TypeScript client, Express/TypeScript
API, SQLite-backed leaderboard.

## Rules

- One card is drawn at a time from a 52-card deck (no reshuffling — 3
  minutes to clear as much of the deck as possible).
- Every card must be placed into one of four columns (drag or click/tap).
- Aces count as 1 or 11, whichever keeps the column at or under 21.
- A column busts (and clears, costing one of three strikes) if its best total
  exceeds 21.
- Scoring clears a column and adds points. If more than one condition
  applies at once, the highest-value one wins:

  | Condition                          | Points |
  | ----------------------------------- | -----: |
  | Column totals exactly 21 (<5 cards) |    400 |
  | Three 7s in one column              |    600 |
  | Five cards, total ≤ 21              |    800 |
  | Five cards, total exactly 21        |   1000 |

- Scoring on consecutive turns ("streak") adds a **+250** bonus starting on
  the second consecutive scoring turn.
- **Stay** instantly empties a chosen column with no score — usable twice per
  game. Using it breaks any active streak.
- The game ends on the third bust, when the deck runs out, or when the timer
  hits zero.

## Stack

- **`client/`** — React 19 + TypeScript, built with Vite. Game logic lives in
  a dependency-free reducer (`src/game/engine.ts`) so the rules can be unit
  tested without touching the DOM. UI state is driven by a `useGame` hook
  wrapping that reducer.
- **`server/`** — Express + TypeScript, backed by `better-sqlite3`. Exposes a
  small REST API for the leaderboard.
- **Tests** — Vitest covers the engine: card totals, soft aces, every
  scoring category (including the overlapping-condition tie-break), busts,
  the stay mechanic, streak bonuses, and all three ending conditions.

## Architecture notes

The game engine is written as pure functions (`placeCard`, `stayColumn`,
`tick`, `startGame`) that take a `GameState` and return a new one — no
classes, no mutation, no framework dependency. That keeps the rules
testable in isolation and makes the React layer a thin rendering shell over
a `useReducer` hook (`client/src/hooks/useGame.ts`).

## API

| Method | Route             | Body                          | Description                    |
| ------ | ----------------- | ------------------------------ | ------------------------------- |
| GET    | `/api/scores/top`  | —                              | Top scores (`?limit=`, default 10) |
| POST   | `/api/scores`      | `{ playerName, score }`        | Submit a completed run          |

## Running locally

Requires Node 20+.

```bash
npm install

# terminal 1 — API on :4000
npm run dev:server

# terminal 2 — client on :5173 (proxies /api to the server)
npm run dev:client
```

Run the engine test suite:

```bash
npm test
```

## What was intentionally not done

- No accounts/auth — leaderboard entries are just a name + score.
- No AI move recommender. An earlier prototype explored an expectimax/DP
  solver for optimal play; this rebuild focuses on the playable game itself.
- No persistence beyond SQLite (fine for a portfolio deploy; would move to
  Postgres for anything with concurrent writers).
