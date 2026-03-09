/**
 * Replay system types
 */

import { ReplayId, BattleId } from './common.js';
import { Player } from './player.js';
import { BattleResult } from './battle.js';
import { GameCommand } from './commands.js';

/**
 * Timestamped action for replay
 */
export interface TimestampedAction {
  timestamp: number;
  playerId: string;
  action: GameCommand;
}

/**
 * Replay metadata
 */
export interface ReplayMetadata {
  replayId: ReplayId;
  battleId: BattleId;
  timestamp: number;
  players: [Player, Player];
}

/**
 * Complete replay data
 */
export interface ReplayData {
  battleId: BattleId;
  players: [Player, Player];
  actions: TimestampedAction[];
  result: BattleResult;
  duration: number;
}
