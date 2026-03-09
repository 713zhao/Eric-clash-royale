/**
 * Card system types
 */

import { CardType, Rarity, TargetType } from './enums.js';
import { CardId } from './common.js';

/**
 * Card statistics that vary by card type
 */
export interface CardStats {
  health?: number;
  damage?: number;
  attackSpeed?: number; // attacks per second
  range?: number;
  movementSpeed?: number;
  lifetime?: number; // for buildings
  targetType?: TargetType;
}

/**
 * Card definition
 */
export interface Card {
  id: CardId;
  name: string;
  type: CardType;
  rarity: Rarity;
  elixirCost: number;
  level: number;
  stats: CardStats;
}

/**
 * Player-owned card with level and count
 */
export interface OwnedCard {
  cardId: CardId;
  level: number; // 1-14
  count: number; // duplicates for upgrading
}

/**
 * Card reward from chests
 */
export interface CardReward {
  cardId: CardId;
  count: number;
}
