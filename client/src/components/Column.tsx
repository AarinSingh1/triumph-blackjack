import { useState } from "react";
import { columnTotal, describeTotal } from "../game/engine";
import type { Card } from "../game/types";
import { PlayingCard } from "./PlayingCard";

interface ColumnProps {
  index: number;
  cards: Card[];
  canPlace: boolean;
  canStay: boolean;
  onPlace: (index: number) => void;
  onStay: (index: number) => void;
  isRecommendedPlace?: boolean;
  isRecommendedStay?: boolean;
}

export function Column({
  index,
  cards,
  canPlace,
  canStay,
  onPlace,
  onStay,
  isRecommendedPlace = false,
  isRecommendedStay = false,
}: ColumnProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const { isBust } = columnTotal(cards);

  const classNames = [
    "column",
    isDragOver && "column--drag-over",
    isRecommendedPlace && "column--recommended-place",
    isRecommendedStay && "column--recommended-stay",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={classNames}
      onDragOver={(e) => {
        if (!canPlace) return;
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        if (canPlace) onPlace(index);
      }}
      onClick={() => canPlace && onPlace(index)}
    >
      <div className="column__total" data-bust={isBust}>
        {cards.length > 0 ? describeTotal(cards) : " "}
      </div>
      <div className="column__cards">
        {cards.map((card) => (
          <PlayingCard key={card.id} card={card} size="sm" />
        ))}
        {cards.length === 0 && <div className="column__placeholder">Tap or drop a card</div>}
      </div>
      <button
        type="button"
        className="column__stay-btn"
        disabled={!canStay || cards.length === 0}
        onClick={(e) => {
          e.stopPropagation();
          onStay(index);
        }}
      >
        Stay
      </button>
    </div>
  );
}
