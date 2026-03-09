/**
 * Chest and reward system types
 */

import { ChestType } from './enums.js';
import { CardReward } from './card.js';

/**
 * Chest reward contents
 */
export interface ChestReward {
  cards: CardReward[];
  gold: number;
}

/**
 * Chest instance
 */
export interface Chest {
  type: ChestType;
  unlockTime: number | null; // null if not started
  rewards: ChestReward;
}
