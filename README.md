# Triumph

A fast-paced, single-player blackjack variant. Sort a shuffled 52-card deck
into four columns, chase scoring thresholds before you go over 21, and race a
3-minute clock. Three busts and the run is over.

Full-stack rebuild of the game: React/TypeScript client, Express/TypeScript
API with a SQLite-backed leaderboard, and an in-browser expectimax solver
that can recommend the optimal move on demand.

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
- **Tests** — Vitest covers the engine (card totals, soft aces, every
  scoring category and its tie-breaks, busts, the stay mechanic, streak
  bonuses, all three ending conditions) and the solver (action generation,
  applying moves, the heuristic, and end-to-end search decisions).

## Architecture notes

The game engine is written as pure functions (`placeCard`, `stayColumn`,
`tick`, `startGame`) that take a `GameState` and return a new one — no
classes, no mutation, no framework dependency. That keeps the rules
testable in isolation and makes the React layer a thin rendering shell over
a `useReducer` hook (`client/src/hooks/useGame.ts`).

## Move recommender ("Get hint")

An earlier prototype of this game (`Triumph_6_1.py`, not in this repo) used
an expectimax solver with iterative deepening to recommend moves —
described in its own docstring as a "Stockfish-style recommender that
returns the best move found so far and keeps improving with depth until the
time budget is exhausted." `client/src/solver/` is a from-scratch TypeScript
port of that idea, built on the exact same scoring primitives the live game
uses (`valuesTotal`, `bestScoreMatchForValues` in `engine.ts`), so the
advisor can never recommend a move based on a different understanding of
the rules than the game itself enforces.

**Why not just solve the whole game up front?** The rules doc's own
`build_policy.py` prototype tried to precompute an exact policy for every
reachable state via dynamic programming — its own comments estimate tens of
millions of states, and it doesn't model the 3-minute clock at all. That's
a lot of offline compute for a table that goes stale the moment a rule
changes. Instead, `solve()` runs **online**, per turn:

- **State compression** — columns are tracked as raw card values (not
  `Card` objects; suits never affect scoring) and the deck as counts per
  value (1–10) rather than an ordered list, since only *how many* of each
  value remain determines probabilities. This cuts the branching factor per
  draw from up to 52 to at most 10.
- **Expectimax, not minimax** — the next card is chance, not an adversary,
  so each ply alternates a maximizing "pick the best action" node with a
  chance node weighted by `remaining count / total remaining` for each
  possible next card value.
- **Iterative deepening with a time budget** (`search.ts`) — starts at a
  1-card lookahead and deepens until a deadline (default 400ms) is hit,
  always returning the best move found at the deepest *completed* depth.
  This is an anytime algorithm: it degrades gracefully under time pressure
  instead of failing outright.
- **A heuristic cutoff** (`heuristic.ts`) at the depth limit, scoring a
  state by progress toward 21 and the 5-card bonus, how many remaining deck
  values would bust each column, and the resources still in hand (busts
  left, stays left, active streak).
- **Transposition memoization** — the four columns are functionally
  interchangeable, so the search key sorts them before hashing; two
  branches that reach the same set of column totals through different
  column *labels* share one cached value instead of being recomputed.
- **Runs in a Web Worker** (`solver.worker.ts`) — a few hundred milliseconds
  of search would otherwise stall card animations and input, since it'd run
  on the same thread as the UI. `useSolver.ts` posts the current state
  across, tags each request with an id so a stale response from a
  superseded request is ignored, and the main thread just renders whatever
  comes back.

Scope simplification: "stay" is only considered as an option at the search
root, not at deeper plies — whether staying is worth it *right now* is
decidable from known information, but whether it'll be worth it several
unseen cards from now isn't worth the branching-factor cost to model. The
original Python solver made the same call (never modeling two stays before
a placement).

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
- No auto-play. The solver is strictly an advisor (`Get hint`) — it never
  makes moves on the player's behalf.
- The solver doesn't model the 3-minute clock (neither did the original
  Python prototype); it optimizes expected points assuming the game runs to
  a bust-out or an empty deck.
- No persistence beyond SQLite (fine for a portfolio deploy; would move to
  Postgres for anything with concurrent writers).
