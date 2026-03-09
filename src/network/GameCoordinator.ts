/**
 * Game Coordinator
 * 
 * Server-authoritative game coordinator that processes client commands,
 * runs game simulation, and broadcasts state updates at 20Hz.
 * 
 * Acts as the bridge between WebSocket server and GameEngine,
 * ensuring server is the authority for all game state.
 * 
 * Requirements: 12.2, 12.4
 */

import { WebSocketServer } from './WebSocketServer.js';
import { GameEngine } from '../engine/GameEngine.js';
import { ClientMessage, ServerMessage, StateUpdate, GameEvent } from '../types/commands.js';
import { BattleId, PlayerId } from '../types/common.js';
import { Player } from '../types/player.js';
import { Arena } from '../types/arena.js';
import { BattleSession } from '../types/battle.js';

/**
 * Configuration for game coordinator
 */
export interface GameCoordinatorConfig {
  updateRate?: number; // Hz, default 20
  tickInterval?: number; // ms, default 50 (20Hz)
}

/**
 * Battle session tracking
 */
interface BattleSessionInfo {
  battleId: BattleId;
  player1Id: PlayerId;
  player2Id: PlayerId;
  lastUpdateTime: number;
  accumulatedTime: number;
  disconnectedPlayer?: PlayerId;
  disconnectTime?: number;
  reconnectTimeout?: NodeJS.Timeout;
}

/**
 * GameCoordinator manages server-authoritative game logic
 * 
 * Responsibilities:
 * - Process client commands through GameEngine
 * - Run game simulation at fixed timestep
 * - Broadcast state updates to clients at 20Hz
 * - Act as authority for desync resolution
 */
export class GameCoordinator {
  private wsServer: WebSocketServer;
  private gameEngine: GameEngine;
  private battles: Map<BattleId, BattleSessionInfo>;
  private updateInterval: NodeJS.Timeout | null;
  private config: Required<GameCoordinatorConfig>;
  private readonly FIXED_TIMESTEP = 0.05; // 50ms in seconds
  private readonly DISCONNECT_TIMEOUT = 30000; // 30 seconds in milliseconds

  constructor(
    wsServer: WebSocketServer,
    gameEngine: GameEngine,
    config: GameCoordinatorConfig = {}
  ) {
    this.wsServer = wsServer;
    this.gameEngine = gameEngine;
    this.battles = new Map();
    this.updateInterval = null;
    
    // Set default configuration
    this.config = {
      updateRate: config.updateRate || 20, // 20Hz
      tickInterval: config.tickInterval || 50 // 50ms
    };

    this.setupMessageHandlers();
  }

  /**
   * Set up WebSocket message handlers
   */
  private setupMessageHandlers(): void {
    this.wsServer.onMessage((playerId: PlayerId, message: ClientMessage) => {
      this.handleClientMessage(playerId, message);
    });

    this.wsServer.onConnect((playerId: PlayerId) => {
      this.handleClientReconnect(playerId);
    });

    this.wsServer.onDisconnect((playerId: PlayerId) => {
      this.handleClientDisconnect(playerId);
    });
  }

  /**
   * Handle incoming client message
   */
  private handleClientMessage(playerId: PlayerId, message: ClientMessage): void {
    switch (message.type) {
      case 'GAME_COMMAND':
        this.handleGameCommand(playerId, message.battleId, message.command);
        break;
      
      case 'JOIN_MATCHMAKING':
        // Matchmaking handled elsewhere
        break;
      
      case 'LEAVE_MATCHMAKING':
        // Matchmaking handled elsewhere
        break;
      
      case 'LOAD_REPLAY':
        // Replay handled elsewhere
        break;
      
      default:
        console.warn(`Unknown message type from player ${playerId}`);
    }
  }

  /**
   * Handle game command from client
   * Requirements: 12.2, 12.4
   */
  private handleGameCommand(
    playerId: PlayerId,
    battleId: BattleId,
    command: any
  ): void {
    // Verify battle exists
    if (!this.battles.has(battleId)) {
      this.wsServer.sendError(playerId, 'Battle not found');
      return;
    }

    // Process command through game engine (server authority)
    const result = this.gameEngine.processCommand(battleId, playerId, command);

    if (!result.success) {
      // Send error to client
      this.wsServer.sendError(playerId, result.error || 'Command failed');
      return;
    }

    // Command succeeded - state update will be broadcast in next tick
  }

  /**
   * Handle client disconnection
   * Requirements: 12.5
   */
  private handleClientDisconnect(playerId: PlayerId): void {
    // Find battle for this player
    for (const [battleId, session] of this.battles.entries()) {
      if (session.player1Id === playerId || session.player2Id === playerId) {
        console.log(`Player ${playerId} disconnected from battle ${battleId}`);
        
        // Mark player as disconnected
        session.disconnectedPlayer = playerId;
        session.disconnectTime = Date.now();
        
        // Set 30-second timeout for reconnection
        session.reconnectTimeout = setTimeout(() => {
          this.handleDisconnectTimeout(battleId, playerId);
        }, this.DISCONNECT_TIMEOUT);
        
        // Notify the other player about disconnection
        const otherPlayerId = session.player1Id === playerId 
          ? session.player2Id 
          : session.player1Id;
        
        this.wsServer.sendToClient(otherPlayerId, {
          type: 'PLAYER_DISCONNECTED',
          playerId,
          waitingForReconnect: true
        });
        
        break;
      }
    }
  }

  /**
   * Handle client reconnection
   * Requirements: 12.5
   */
  private handleClientReconnect(playerId: PlayerId): void {
    // Find battle where this player was disconnected
    for (const [battleId, session] of this.battles.entries()) {
      if (session.disconnectedPlayer === playerId) {
        console.log(`Player ${playerId} reconnected to battle ${battleId}`);
        
        // Clear disconnect timeout
        if (session.reconnectTimeout) {
          clearTimeout(session.reconnectTimeout);
          session.reconnectTimeout = undefined;
        }
        
        // Clear disconnect state
        session.disconnectedPlayer = undefined;
        session.disconnectTime = undefined;
        
        // Notify both players about reconnection
        const otherPlayerId = session.player1Id === playerId 
          ? session.player2Id 
          : session.player1Id;
        
        this.wsServer.sendToClient(otherPlayerId, {
          type: 'PLAYER_RECONNECTED',
          playerId
        });
        
        // Send current battle state to reconnected player
        const battleState = this.gameEngine.getBattleState(battleId);
        this.wsServer.sendToClient(playerId, {
          type: 'BATTLE_STATE_SYNC',
          battleState
        });
        
        break;
      }
    }
  }

  /**
   * Handle disconnect timeout (30 seconds expired)
   * Requirements: 12.5
   */
  private handleDisconnectTimeout(battleId: BattleId, playerId: PlayerId): void {
    const session = this.battles.get(battleId);
    if (!session) {
      return;
    }

    console.log(`Player ${playerId} failed to reconnect within 30 seconds. Declaring forfeit.`);
    
    // Determine winner (the player who didn't disconnect)
    const winnerId = session.player1Id === playerId 
      ? session.player2Id 
      : session.player1Id;
    
    // Get battle state and declare forfeit
    const battleState = this.gameEngine.getBattleState(battleId);
    battleState.winner = winnerId;
    
    // Create battle result
    const result = {
      winnerId,
      loserId: playerId,
      reason: 'FORFEIT_DISCONNECT' as const,
      duration: battleState.timer,
      towerCounts: {
        [winnerId]: this.countTowers(battleState, winnerId),
        [playerId]: this.countTowers(battleState, playerId)
      }
    };
    
    // End the battle
    this.gameEngine.endBattle(battleId, result);
    
    // Notify both players
    this.wsServer.sendToClient(winnerId, {
      type: 'BATTLE_END',
      result
    });
    
    // Try to notify disconnected player if they reconnect later
    this.wsServer.sendToClient(playerId, {
      type: 'BATTLE_END',
      result
    });
    
    // Clean up battle session
    this.battles.delete(battleId);
    
    // Stop update loop if no more battles
    if (this.battles.size === 0 && this.updateInterval) {
      this.stopUpdateLoop();
    }
  }

  /**
   * Count remaining towers for a player
   */
  private countTowers(battleState: any, playerId: PlayerId): number {
    const playerIndex = battleState.players.findIndex((p: any) => p.playerId === playerId);
    if (playerIndex === -1) return 0;
    
    const playerState = battleState.players[playerIndex];
    let count = 0;
    
    if (playerState.towers.king && !playerState.towers.king.isDestroyed) {
      count++;
    }
    if (playerState.towers.princessLeft && !playerState.towers.princessLeft.isDestroyed) {
      count++;
    }
    if (playerState.towers.princessRight && !playerState.towers.princessRight.isDestroyed) {
      count++;
    }
    
    return count;
  }

  /**
   * Start a new battle and begin broadcasting updates
   * Requirements: 12.2
   */
  public startBattle(player1: Player, player2: Player, arena: Arena): BattleSession {
    // Initialize battle in game engine
    const session = this.gameEngine.initializeBattle(player1, player2, arena);

    // Track battle session
    this.battles.set(session.battleId, {
      battleId: session.battleId,
      player1Id: player1.id,
      player2Id: player2.id,
      lastUpdateTime: Date.now(),
      accumulatedTime: 0
    });

    // Send battle start message to both players
    const startMessage: ServerMessage = {
      type: 'BATTLE_START',
      battleState: session.state
    };

    this.wsServer.broadcastToPlayers([player1.id, player2.id], startMessage);

    // Start update loop if not already running
    if (!this.updateInterval) {
      this.startUpdateLoop();
    }

    return session;
  }

  /**
   * End a battle and stop broadcasting updates
   */
  public endBattle(battleId: BattleId): void {
    const session = this.battles.get(battleId);
    if (!session) {
      return;
    }

    // Clear any pending reconnect timeout
    if (session.reconnectTimeout) {
      clearTimeout(session.reconnectTimeout);
      session.reconnectTimeout = undefined;
    }

    // Get final battle state
    const battleState = this.gameEngine.getBattleState(battleId);
    
    // Get replay data
    const replayData = this.gameEngine.getReplayData(battleId);

    // Send battle end message to both players
    const endMessage: ServerMessage = {
      type: 'BATTLE_END',
      result: replayData.result
    };

    this.wsServer.broadcastToPlayers(
      [session.player1Id, session.player2Id],
      endMessage
    );

    // Clean up battle
    this.battles.delete(battleId);
    this.gameEngine.endBattle(battleId, replayData.result);

    // Stop update loop if no more battles
    if (this.battles.size === 0 && this.updateInterval) {
      this.stopUpdateLoop();
    }
  }

  /**
   * Start the game update loop at 20Hz
   * Requirements: 12.2
   */
  private startUpdateLoop(): void {
    this.updateInterval = setInterval(() => {
      this.updateAllBattles();
    }, this.config.tickInterval);
  }

  /**
   * Stop the game update loop
   */
  private stopUpdateLoop(): void {
    if (this.updateInterval) {
      clearInterval(this.updateInterval);
      this.updateInterval = null;
    }
  }

  /**
   * Update all active battles and broadcast state
   * Requirements: 12.2, 12.4
   */
  private updateAllBattles(): void {
    const currentTime = Date.now();

    for (const [battleId, session] of this.battles.entries()) {
      // Calculate delta time
      const deltaTime = (currentTime - session.lastUpdateTime) / 1000; // Convert to seconds
      session.lastUpdateTime = currentTime;
      session.accumulatedTime += deltaTime;

      // Update battle simulation with fixed timestep
      // This ensures deterministic simulation
      while (session.accumulatedTime >= this.FIXED_TIMESTEP) {
        this.gameEngine.updateBattle(battleId, this.FIXED_TIMESTEP);
        session.accumulatedTime -= this.FIXED_TIMESTEP;
      }

      // Get current battle state (server is authority)
      const battleState = this.gameEngine.getBattleState(battleId);

      // Check for win condition
      if (battleState.winner) {
        this.endBattle(battleId);
        continue;
      }

      // Broadcast state update to both clients at 20Hz
      this.broadcastStateUpdate(battleId, session, battleState);
    }
  }

  /**
   * Broadcast state update to battle participants
   * Requirements: 12.2, 12.4
   */
  private broadcastStateUpdate(
    battleId: BattleId,
    session: BattleSessionInfo,
    battleState: any
  ): void {
    // Create state update message
    const stateUpdate: StateUpdate = {
      timestamp: Date.now(),
      entities: battleState.entities,
      player1Elixir: battleState.players[0].elixir,
      player2Elixir: battleState.players[1].elixir,
      timer: battleState.timer,
      events: this.collectGameEvents(battleState)
    };

    const updateMessage: ServerMessage = {
      type: 'STATE_UPDATE',
      battleId,
      update: stateUpdate
    };

    // Broadcast to both players (server authority)
    this.wsServer.broadcastToPlayers(
      [session.player1Id, session.player2Id],
      updateMessage
    );
  }

  /**
   * Collect game events from battle state
   */
  private collectGameEvents(battleState: any): GameEvent[] {
    // In a full implementation, this would track events since last update
    // For now, return empty array (events would be tracked in GameEngine)
    return [];
  }

  /**
   * Get active battle count
   */
  public getActiveBattleCount(): number {
    return this.battles.size;
  }

  /**
   * Check if a battle is active
   */
  public isBattleActive(battleId: BattleId): boolean {
    return this.battles.has(battleId);
  }

  /**
   * Get battle session info
   */
  public getBattleSession(battleId: BattleId): BattleSessionInfo | undefined {
    return this.battles.get(battleId);
  }

  /**
   * Shutdown the coordinator
   */
  public shutdown(): void {
    this.stopUpdateLoop();
    this.battles.clear();
  }
}
