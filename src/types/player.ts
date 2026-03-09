/**
 * Player profile and progression types
 */

import { Card, OwnedCard } from './card.js';
import { Arena } from './arena.js';
import { Chest } from './chest.js';
import { PlayerId, CardId } from './common.js';

/**
 * Player profile
 */
export interface Player {
  id: PlayerId;
  username: string;
  trophies: number;
  currentArena: Arena;
  
  // Card collection
  ownedCards: Map<CardId, OwnedCard>;
  activeDeck: Card[];
  
  // Progression
  level: number;
  experience: number;
  gold: number;
  
  // Chests
  chestSlots: (Chest | null)[]; // Max 4
  
  // Stats
  wins: number;
  losses: number;
  draws: number;
}

/**
 * Trophy change result
 */
export interface TrophyChange {
  winnerGain: number;
  loserLoss: number;
}
