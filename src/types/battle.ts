/**
 * Battle state and related types
 */

import { Entity, Tower } from './entity.js';
import { Card } from './card.js';
import { Arena } from './arena.js';
import { BattleId, PlayerId } from './common.js';

/**
 * Player state during a battle
 */
export interface PlayerBattleState {
  playerId: PlayerId;
  elixir: number;
  deck: Card[];
  hand: Card[]; // 4 cards
  nextCardIndex: number;
  towers: {
    king: Tower;
    princessLeft: Tower;
    princessRight: Tower;
  };
  trophies: number;
}

/**
 * Complete battle state
 */
export interface BattleState {
  battleId: BattleId;
  players: [PlayerBattleState, PlayerBattleState];
  entities: Entity[];
  timer: number; // seconds remaining
  isOvertime: boolean;
  winner: PlayerId | null;
  arena: Arena;
}

/**
 * Battle result
 */
export interface BattleResult {
  battleId: BattleId;
  winner: PlayerId | null; // null for draw
  loser: PlayerId | null; // null for draw
  duration: number;
  towersDestroyed: {
    [playerId: PlayerId]: number;
  };
}

/**
 * Battle session
 */
export interface BattleSession {
  battleId: BattleId;
  state: BattleState;
  startTime: number;
}
