/**
 * Server Example
 * 
 * Example of how to set up a game server with WebSocket communication
 * and server-authoritative game logic.
 * 
 * This demonstrates the integration of:
 * - WebSocketServer (task 20.1)
 * - GameCoordinator (task 20.2)
 * - GameEngine
 */

import { WebSocketServer } from './WebSocketServer.js';
import { GameCoordinator } from './GameCoordinator.js';
import { GameEngine } from '../engine/GameEngine.js';
import { MatchmakingSystem } from '../matchmaking/MatchmakingSystem.js';
import { Player } from '../types/player.js';
import { Arena } from '../types/arena.js';
import { ClientMessage } from '../types/commands.js';
import { PlayerId } from '../types/common.js';

/**
 * Game Server
 * 
 * Complete game server that handles:
 * - Client connections
 * - Matchmaking
 * - Battle coordination
 * - State synchronization
 */
export class GameServer {
  private wsServer: WebSocketServer;
  private gameEngine: GameEngine;
  private coordinator: GameCoordinator;
  private matchmaking: MatchmakingSystem;
  private connectedPlayers: Map<PlayerId, Player>;

  constructor(port: number = 8080) {
    // Initialize WebSocket server
    this.wsServer = new WebSocketServer({
      port,
      heartbeatInterval: 30000 // 30 seconds
    });

    // Initialize game engine
    this.gameEngine = new GameEngine();

    // Initialize game coordinator
    this.coordinator = new GameCoordinator(this.wsServer, this.gameEngine, {
      updateRate: 20, // 20Hz
      tickInterval: 50 // 50ms
    });

    // Initialize matchmaking with default arena
    const defaultArena = this.createDefaultArena();
    this.matchmaking = new MatchmakingSystem(this.gameEngine, defaultArena);

    // Track connected players
    this.connectedPlayers = new Map();

    this.setupHandlers();
  }

  /**
   * Set up event handlers
   */
  private setupHandlers(): void {
    // Handle new connections
    this.wsServer.onConnect((playerId: PlayerId) => {
      console.log(`Player connected: ${playerId}`);
      // In a real implementation, would authenticate and load player data
    });

    // Handle disconnections
    this.wsServer.onDisconnect((playerId: PlayerId) => {
      console.log(`Player disconnected: ${playerId}`);
      this.handlePlayerDisconnect(playerId);
    });

    // Handle messages
    this.wsServer.onMessage((playerId: PlayerId, message: ClientMessage) => {
      this.handleClientMessage(playerId, message);
    });
  }

  /**
   * Handle client message
   */
  private handleClientMessage(playerId: PlayerId, message: ClientMessage): void {
    switch (message.type) {
      case 'JOIN_MATCHMAKING':
        this.handleJoinMatchmaking(playerId);
        break;

      case 'LEAVE_MATCHMAKING':
        this.handleLeaveMatchmaking(playerId);
        break;

      case 'GAME_COMMAND':
        // Game commands are handled by coordinator
        break;

      case 'LOAD_REPLAY':
        // Replay loading handled elsewhere
        break;
    }
  }

  /**
   * Handle player joining matchmaking
   */
  private handleJoinMatchmaking(playerId: PlayerId): void {
    const player = this.connectedPlayers.get(playerId);
    if (!player) {
      this.wsServer.sendError(playerId, 'Player not found');
      return;
    }

    // Add to matchmaking queue
    this.matchmaking.joinQueue(player);

    // Notify player
    this.wsServer.sendToClient(playerId, {
      type: 'MATCHMAKING_STATUS',
      status: 'SEARCHING'
    });

    // Try to find a match
    this.tryMatchmaking(player);
  }

  /**
   * Handle player leaving matchmaking
   */
  private handleLeaveMatchmaking(playerId: PlayerId): void {
    this.matchmaking.leaveQueue(playerId);
  }

  /**
   * Try to find a match for a player
   */
  private tryMatchmaking(player: Player): void {
    const opponent = this.matchmaking.findMatch(player, 0);

    if (opponent) {
      // Match found!
      this.wsServer.sendToClient(player.id, {
        type: 'MATCHMAKING_STATUS',
        status: 'FOUND'
      });

      this.wsServer.sendToClient(opponent.id, {
        type: 'MATCHMAKING_STATUS',
        status: 'FOUND'
      });

      // Start battle
      this.startBattle(player, opponent);
    }
  }

  /**
   * Start a battle between two players
   */
  private startBattle(player1: Player, player2: Player): void {
    // Get arena based on trophy count
    const arena = this.getArenaForPlayers(player1, player2);

    // Start battle through coordinator (server-authoritative)
    const session = this.coordinator.startBattle(player1, player2, arena);

    console.log(`Battle started: ${session.battleId} (${player1.username} vs ${player2.username})`);
  }

  /**
   * Get appropriate arena for players
   */
  private getArenaForPlayers(player1: Player, player2: Player): Arena {
    // Use the lower player's arena
    const avgTrophies = (player1.trophies + player2.trophies) / 2;
    
    // Return appropriate arena (simplified)
    return player1.currentArena;
  }

  /**
   * Create default arena for matchmaking
   */
  private createDefaultArena(): Arena {
    return {
      id: 'arena_1',
      name: 'Training Camp',
      trophyRequirement: 0,
      dimensions: { width: 18, height: 32 },
      player1DeploymentZone: {
        minX: 0,
        maxX: 18,
        minY: 0,
        maxY: 16
      },
      player2DeploymentZone: {
        minX: 0,
        maxX: 18,
        minY: 16,
        maxY: 32
      },
      towerPositions: {
        player1: {
          king: { x: 9, y: 4 },
          princessLeft: { x: 3, y: 8 },
          princessRight: { x: 15, y: 8 }
        },
        player2: {
          king: { x: 9, y: 28 },
          princessLeft: { x: 3, y: 24 },
          princessRight: { x: 15, y: 24 }
        }
      },
      unlockedCards: ['knight', 'archer', 'giant']
    };
  }

  /**
   * Handle player disconnect
   */
  private handlePlayerDisconnect(playerId: PlayerId): void {
    // Remove from matchmaking
    this.matchmaking.leaveQueue(playerId);

    // Remove from connected players
    this.connectedPlayers.delete(playerId);

    // Note: Disconnect handling during battle (30s timeout) is in task 20.4
  }

  /**
   * Start the server
   */
  public start(): void {
    this.wsServer.startHeartbeat();
    console.log('Game server started');
    console.log('- WebSocket server listening');
    console.log('- Game coordinator running at 20Hz');
    console.log('- Matchmaking system active');
  }

  /**
   * Stop the server
   */
  public async stop(): Promise<void> {
    console.log('Shutting down game server...');
    this.coordinator.shutdown();
    await this.wsServer.close();
    console.log('Game server stopped');
  }

  /**
   * Get server statistics
   */
  public getStats(): {
    connectedPlayers: number;
    activeBattles: number;
    queuedPlayers: number;
  } {
    return {
      connectedPlayers: this.wsServer.getClientCount(),
      activeBattles: this.coordinator.getActiveBattleCount(),
      queuedPlayers: this.matchmaking.getQueueSize()
    };
  }
}

/**
 * Example usage
 */
if (require.main === module) {
  const server = new GameServer(8080);
  server.start();

  // Handle graceful shutdown
  process.on('SIGINT', async () => {
    console.log('\nReceived SIGINT, shutting down gracefully...');
    await server.stop();
    process.exit(0);
  });

  process.on('SIGTERM', async () => {
    console.log('\nReceived SIGTERM, shutting down gracefully...');
    await server.stop();
    process.exit(0);
  });

  // Log stats every 10 seconds
  setInterval(() => {
    const stats = server.getStats();
    console.log('Server stats:', stats);
  }, 10000);
}
