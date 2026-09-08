/**
 * Game commands and network messages
 */

import { Vector2, BattleId, PlayerId, CardId, EntityId, ReplayId } from './common.js';
import { BattleState, BattleResult } from './battle.js';
import { Entity } from './entity.js';

/**
 * Game commands from players
 */
export type GameCommand = 
  | { type: 'DEPLOY_CARD'; cardId: CardId; position: Vector2 }
  | { type: 'EMOTE'; emoteId: string }
  | { type: 'FORFEIT' };

/**
 * Command execution result
 */
export interface CommandResult {
  success: boolean;
  error?: string;
  stateUpdate?: Partial<BattleState>;
}

/**
 * Game events that occur during battle
 */
export type GameEvent =
  | { type: 'ENTITY_SPAWNED'; entity: Entity }
  | { type: 'ENTITY_DIED'; entityId: EntityId }
  | { type: 'TOWER_DESTROYED'; towerId: EntityId }
  | { type: 'DAMAGE_DEALT'; targetId: EntityId; damage: number };

/**
 * State update sent to clients
 */
export interface StateUpdate {
  timestamp: number;
  entities: Entity[];
  player1Elixir: number;
  player2Elixir: number;
  player1Hand?: import('./card.js').Card[];
  player2Hand?: import('./card.js').Card[];
  timer: number;
  events: GameEvent[];
}

/**
 * Client to server messages
 */
export type ClientMessage =
  | { type: 'JOIN_MATCHMAKING' }
  | { type: 'LEAVE_MATCHMAKING' }
  | { type: 'GAME_COMMAND'; battleId: BattleId; command: GameCommand }
  | { type: 'LOAD_REPLAY'; replayId: ReplayId };

/**
 * Server to client messages
 */
export type ServerMessage =
  | { type: 'PLAYER_CONNECTED'; playerId: PlayerId }
  | { type: 'MATCHMAKING_STATUS'; status: 'SEARCHING' | 'FOUND' }
  | { type: 'BATTLE_START'; battleState: BattleState }
  | { type: 'STATE_UPDATE'; battleId: BattleId; update: StateUpdate }
  | { type: 'BATTLE_END'; result: BattleResult }
  | { type: 'PLAYER_DISCONNECTED'; playerId: PlayerId; waitingForReconnect: boolean }
  | { type: 'PLAYER_RECONNECTED'; playerId: PlayerId }
  | { type: 'BATTLE_STATE_SYNC'; battleState: BattleState }
  | { type: 'ERROR'; message: string };
