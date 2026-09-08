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
import { Arena } from '../arena/Arena.js';
import { ClientMessage } from '../types/commands.js';
import { PlayerId } from '../types/common.js';
import { Card } from '../types/card.js';
import { CardType, Rarity } from '../types/enums.js';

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
    // The coordinator already sets onConnect/onDisconnect for battle session management.
    // GameServer wraps those by calling coordinator's public methods alongside its own logic.
    // We set onConnect/onDisconnect AFTER coordinator construction to chain both.
    this.wsServer.onConnect((playerId: PlayerId) => {
      console.log(`Player connected: ${playerId}`);
      const defaultPlayer: Player = {
        id: playerId,
        username: playerId,
        trophies: 0,
        currentArena: this.createDefaultArena(),
        ownedCards: new Map(),
        activeDeck: this.createDefaultDeck(),
        level: 1,
        experience: 0,
        gold: 0,
        chestSlots: [null, null, null, null],
        wins: 0,
        losses: 0,
        draws: 0
      };
      this.connectedPlayers.set(playerId, defaultPlayer);
      // Notify coordinator for reconnection handling
      this.coordinator.handleReconnect(playerId);
    });

    this.wsServer.onDisconnect((playerId: PlayerId) => {
      console.log(`Player disconnected: ${playerId}`);
      this.handlePlayerDisconnect(playerId);
      // Notify coordinator for battle disconnect handling
      this.coordinator.handleDisconnect(playerId);
    });

    // Handle all messages
    this.wsServer.onMessage((playerId: PlayerId, message: ClientMessage) => {
      this.handleClientMessage(playerId, message);
    });
  }

  /**
   * Handle all client messages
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
        this.coordinator.handleCommand(playerId, message.battleId, message.command);
        break;
      case 'LOAD_REPLAY':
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
      this.wsServer.sendToClient(player.id, { type: 'MATCHMAKING_STATUS', status: 'FOUND' });
      this.wsServer.sendToClient(opponent.id, { type: 'MATCHMAKING_STATUS', status: 'FOUND' });
      this.startBattle(player, opponent);
    } else {
      // No opponent yet — try again after 3s, then match against a bot
      setTimeout(() => {
        if (this.matchmaking.getQueueSize() === 0) return; // player left queue
        const opponent2 = this.matchmaking.findMatch(player, 0);
        if (opponent2) {
          this.wsServer.sendToClient(player.id, { type: 'MATCHMAKING_STATUS', status: 'FOUND' });
          this.wsServer.sendToClient(opponent2.id, { type: 'MATCHMAKING_STATUS', status: 'FOUND' });
          this.startBattle(player, opponent2);
        } else {
          // Still no opponent — create a bot and start immediately
          const bot = this.createBotPlayer();
          this.matchmaking.leaveQueue(player.id);
          this.wsServer.sendToClient(player.id, { type: 'MATCHMAKING_STATUS', status: 'FOUND' });
          this.startBattle(player, bot);
        }
      }, 3000);
    }
  }

  /**
   * Create a bot player for solo testing
   */
  private createBotPlayer(): Player {
    const botId = `bot_${Date.now()}`;
    return {
      id: botId,
      username: 'Bot',
      trophies: 0,
      currentArena: this.createDefaultArena(),
      ownedCards: new Map(),
      activeDeck: this.createDefaultDeck(),
      level: 1,
      experience: 0,
      gold: 0,
      chestSlots: [null, null, null, null],
      wins: 0,
      losses: 0,
      draws: 0
    };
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

    // If player2 is a bot, start bot AI
    if (player2.id.startsWith('bot_')) {
      this.startBotAI(player2.id, session.battleId);
    }
  }

  /**
   * Simple bot AI: deploy a random troop card every 5 seconds
   */
  private startBotAI(botId: string, battleId: string): void {
    const arena = this.createDefaultArena();
    const zone = arena.player2DeploymentZone;
    const deck = this.createDefaultDeck();
    let cardIndex = 0;

    const deployNext = () => {
      // Check if battle is still active
      const session = this.coordinator.getBattleSession(battleId);
      if (!session) return;

      const card = deck[cardIndex % deck.length];
      cardIndex++;

      // Skip spells for bot (no targeting logic)
      if (card.type === CardType.SPELL) {
        setTimeout(deployNext, 3000);
        return;
      }

      // Random position within bot's deployment zone
      const x = zone.minX + Math.random() * (zone.maxX - zone.minX);
      const y = zone.minY + Math.random() * (zone.maxY - zone.minY);

      this.coordinator.handleCommand(botId, battleId, {
        type: 'DEPLOY_CARD',
        cardId: card.id,
        position: { x, y }
      });

      setTimeout(deployNext, 4000 + Math.random() * 3000);
    };

    // First deploy after 3s
    setTimeout(deployNext, 3000);
  }

  /**
   * Get appropriate arena for players
   */
  private getArenaForPlayers(player1: Player, player2: Player): Arena {
    return this.createDefaultArena();
  }

  /**
   * Create a default 8-card starter deck for new players
   */
  private createDefaultDeck(): Card[] {
    const base = { level: 1, rarity: Rarity.COMMON, stats: {} };
    return [
      { id: 'c1', name: 'Knight',   type: CardType.TROOP,    elixirCost: 3, ...base },
      { id: 'c2', name: 'Archer',   type: CardType.TROOP,    elixirCost: 3, ...base },
      { id: 'c3', name: 'Giant',    type: CardType.TROOP,    elixirCost: 5, ...base },
      { id: 'c4', name: 'Fireball', type: CardType.SPELL,    elixirCost: 4, ...base },
      { id: 'c5', name: 'Fireball', type: CardType.SPELL,    elixirCost: 4, ...base },
      { id: 'c6', name: 'Goblin',   type: CardType.TROOP,    elixirCost: 2, ...base },
      { id: 'c7', name: 'Minion',   type: CardType.TROOP,    elixirCost: 3, ...base },
      { id: 'c8', name: 'Cannon',   type: CardType.BUILDING, elixirCost: 3, ...base },
    ];
  }

  /**
   * Create default arena for matchmaking
   */
  private createDefaultArena(): Arena {
    return new Arena({
      id: 'arena_1',
      name: 'Training Camp',
      trophyRequirement: 0,
      width: 18,
      height: 32,
      unlockedCards: ['knight', 'archer', 'giant']
    });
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

// Server is started via src/server.ts
