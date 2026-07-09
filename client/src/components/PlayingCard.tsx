import type { Card } from "../game/types";

const SUIT_SYMBOLS: Record<Card["suit"], string> = {
  clubs: "♣",
  diamonds: "♦",
  hearts: "♥",
  spades: "♠",
};

const RED_SUITS = new Set<Card["suit"]>(["diamonds", "hearts"]);

interface PlayingCardProps {
  card: Card;
  size?: "sm" | "lg";
  draggable?: boolean;
}

export function PlayingCard({ card, size = "sm", draggable = false }: PlayingCardProps) {
  const isRed = RED_SUITS.has(card.suit);
  return (
    <div
      className={`playing-card playing-card--${size}${isRed ? " playing-card--red" : ""}`}
      draggable={draggable}
      onDragStart={(e) => e.dataTransfer.setData("text/plain", card.id)}
    >
      <span className="playing-card__rank">{card.rank}</span>
      <span className="playing-card__suit">{SUIT_SYMBOLS[card.suit]}</span>
    </div>
  );
}
