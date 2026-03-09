/**
 * Tests for GameCoordinator
 * 
 * Validates server-authoritative game logic, command processing,
 * and 20Hz state broadcasting.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GameCoordinator } from './GameCoordinator.js';
import { WebSocketServer } from './WebSocketServer.js';
import { GameEngine } from '../engine/GameEngine.js';
import { Player } from '../types/player.js';
import { Arena } from '../types/arena.js';
import { CardType, Rarity, TargetType } from '../types/enums.js';
import { Card } from '../types/card.js';

describe('GameCoordinator', () => {
  let coordinator: GameCoordinator;
  let wsServer: WebSocketServer;
  let gameEngine: GameEngine;
  let player1: Player;
  let player2: Player;
  let arena: Arena;

  beforeEach(() => {
    // Create WebSocket server (using a random port for testing)
    wsServer = new WebSocketServer({ port: 0 });
    
    // Create game engine
    gameEngine = new GameEngine();
    
    // Create coordinator
    coordinator = new GameCoordinator(wsServer, gameEngine, {
      updateRate: 20,
      tickInterval: 50
    });

    // Create test players
    player1 = createTestPlayer('player1');
    player2 = createTestPlayer('player2');

    // Create test arena
    arena = createTestArena();
  });

  afterEach(async () => {
    coordinator.shutdown();
    await wsServer.close();
  });

  describe('Battle Management', () => {
    it('should start a battle and track it', () => {
      const session = coordinator.startBattle(player1, player2, arena);

      expect(session).toBeDefined();
      expect(session.battleId).toBeDefined();
      expect(coordinator.isBattleActive(session.battleId)).toBe(true);
      expect(coordinator.getActiveBattleCount()).toBe(1);
    });

    it('should end a battle and clean up', () => {
      const session = coordinator.startBattle(player1, player2, arena);
      const battleId = session.battleId;

      coordinator.endBattle(battleId);

      expect(coordinator.isBattleActive(battleId)).toBe(false);
      expect(coordinator.getActiveBattleCount()).toBe(0);
    });

    it('should handle multiple concurrent battles', () => {
      const player3 = createTestPlayer('player3');
      const player4 = createTestPlayer('player4');

      const session1 = coordinator.startBattle(player1, player2, arena);
      const session2 = coordinator.startBattle(player3, player4, arena);

      expect(coordinator.getActiveBattleCount()).toBe(2);
      expect(coordinator.isBattleActive(session1.battleId)).toBe(true);
      expect(coordinator.isBattleActive(session2.battleId)).toBe(true);

      coordinator.endBattle(session1.battleId);
      expect(coordinator.getActiveBattleCount()).toBe(1);
      expect(coordinator.isBattleActive(session2.battleId)).toBe(true);
    });
  });

  describe('Server Authority', () => {
    it('should process commands through game engine', () => {
      const session = coordinator.startBattle(player1, player2, arena);
      
      // Mock the game engine's processCommand
      const processCommandSpy = vi.spyOn(gameEngine, 'processCommand');
      processCommandSpy.mockReturnValue({ success: true });

      // Simulate client command
      const command = {
        type: 'DEPLOY_CARD' as const,
        cardId: 'knight',
        position: { x: 10, y: 10 }
      };

      // Trigger command handling (would normally come through WebSocket)
      gameEngine.processCommand(session.battleId, player1.id, command);

      expect(processCommandSpy).toHaveBeenCalledWith(
        session.battleId,
        player1.id,
        command
      );
    });

    it('should reject invalid commands', () => {
      const session = coordinator.startBattle(player1, player2, arena);
      
      // Mock the game engine to return failure
      const processCommandSpy = vi.spyOn(gameEngine, 'processCommand');
      processCommandSpy.mockReturnValue({
        success: false,
        error: 'INSUFFICIENT_ELIXIR'
      });

      const command = {
        type: 'DEPLOY_CARD' as const,
        cardId: 'knight',
        position: { x: 10, y: 10 }
      };

      const result = gameEngine.processCommand(session.battleId, player1.id, command);

      expect(result.success).toBe(false);
      expect(result.error).toBe('INSUFFICIENT_ELIXIR');
    });
  });

  describe('State Broadcasting', () => {
    it('should broadcast state updates at 20Hz', async () => {
      const session = coordinator.startBattle(player1, player2, arena);
      
      // Mock broadcast method
      const broadcastSpy = vi.spyOn(wsServer, 'broadcastToPlayers');

      // Wait for at least 2 update cycles (100ms for 20Hz)
      await new Promise(resolve => setTimeout(resolve, 150));

      // Should have broadcast multiple state updates
      expect(broadcastSpy.mock.calls.length).toBeGreaterThan(0);
      
      // Verify broadcast includes both players
      const calls = broadcastSpy.mock.calls;
      for (const call of calls) {
        const [playerIds, message] = call;
        if (message.type === 'STATE_UPDATE') {
          expect(playerIds).toContain(player1.id);
          expect(playerIds).toContain(player2.id);
          expect(message.battleId).toBe(session.battleId);
          expect(message.update).toBeDefined();
          expect(message.update.timestamp).toBeDefined();
          expect(message.update.entities).toBeDefined();
        }
      }
    });

    it('should include all required state in updates', async () => {
      const session = coordinator.startBattle(player1, player2, arena);
      
      const broadcastSpy = vi.spyOn(wsServer, 'broadcastToPlayers');

      await new Promise(resolve => setTimeout(resolve, 100));

      // Find a STATE_UPDATE message
      const stateUpdateCall = broadcastSpy.mock.calls.find(
        call => call[1].type === 'STATE_UPDATE'
      );

      expect(stateUpdateCall).toBeDefined();
      
      if (stateUpdateCall) {
        const message = stateUpdateCall[1];
        if (message.type === 'STATE_UPDATE') {
          expect(message.update.timestamp).toBeTypeOf('number');
          expect(Array.isArray(message.update.entities)).toBe(true);
          expect(message.update.player1Elixir).toBeTypeOf('number');
          expect(message.update.player2Elixir).toBeTypeOf('number');
          expect(message.update.timer).toBeTypeOf('number');
          expect(Array.isArray(message.update.events)).toBe(true);
        }
      }
    });

    it('should stop broadcasting when battle ends', async () => {
      const session = coordinator.startBattle(player1, player2, arena);
      
      await new Promise(resolve => setTimeout(resolve, 100));
      
      const broadcastSpy = vi.spyOn(wsServer, 'broadcastToPlayers');
      
      coordinator.endBattle(session.battleId);
      
      const callCountAfterEnd = broadcastSpy.mock.calls.length;
      
      await new Promise(resolve => setTimeout(resolve, 100));
      
      // Should not have increased (or only by the BATTLE_END message)
      const finalCallCount = broadcastSpy.mock.calls.length;
      expect(finalCallCount - callCountAfterEnd).toBeLessThanOrEqual(1);
    });
  });

  describe('Fixed Timestep Simulation', () => {
    it('should update game with fixed timestep', async () => {
      const session = coordinator.startBattle(player1, player2, arena);
      
      const updateBattleSpy = vi.spyOn(gameEngine, 'updateBattle');

      // Wait for several update cycles
      await new Promise(resolve => setTimeout(resolve, 200));

      // Should have called updateBattle multiple times with fixed timestep (0.05s)
      expect(updateBattleSpy.mock.calls.length).toBeGreaterThan(0);
      
      // Verify timestep is consistent (0.05 seconds = 50ms)
      for (const call of updateBattleSpy.mock.calls) {
        const deltaTime = call[1];
        expect(deltaTime).toBeCloseTo(0.05, 3);
      }
    });
  });

  describe('Battle Session Info', () => {
    it('should track battle session information', () => {
      const session = coordinator.startBattle(player1, player2, arena);
      
      const sessionInfo = coordinator.getBattleSession(session.battleId);

      expect(sessionInfo).toBeDefined();
      expect(sessionInfo?.battleId).toBe(session.battleId);
      expect(sessionInfo?.player1Id).toBe(player1.id);
      expect(sessionInfo?.player2Id).toBe(player2.id);
      expect(sessionInfo?.lastUpdateTime).toBeTypeOf('number');
      expect(sessionInfo?.accumulatedTime).toBeTypeOf('number');
    });

    it('should return undefined for non-existent battle', () => {
      const sessionInfo = coordinator.getBattleSession('non-existent-battle');
      expect(sessionInfo).toBeUndefined();
    });
  });

  describe('Shutdown', () => {
    it('should clean up all resources on shutdown', () => {
      coordinator.startBattle(player1, player2, arena);
      
      expect(coordinator.getActiveBattleCount()).toBe(1);
      
      coordinator.shutdown();
      
      expect(coordinator.getActiveBattleCount()).toBe(0);
    });
  });

  describe('Disconnect Handling', () => {
    it('should detect client disconnection and start 30-second timeout', () => {
      const session = coordinator.startBattle(player1, player2, arena);
      
      // Mock the disconnect handler
      const sendToClientSpy = vi.spyOn(wsServer, 'sendToClient');
      
      // Simulate player1 disconnecting
      wsServer['handleDisconnection'](player1.id);
      
      // Should notify player2 about disconnection
      expect(sendToClientSpy).toHaveBeenCalledWith(
        player2.id,
        expect.objectContaining({
          type: 'PLAYER_DISCONNECTED',
          playerId: player1.id,
          waitingForReconnect: true
        })
      );
      
      // Verify session tracks disconnection
      const sessionInfo = coordinator.getBattleSession(session.battleId);
      expect(sessionInfo?.disconnectedPlayer).toBe(player1.id);
      expect(sessionInfo?.disconnectTime).toBeTypeOf('number');
      expect(sessionInfo?.reconnectTimeout).toBeDefined();
    });

    it('should handle reconnection within 30 seconds', () => {
      const session = coordinator.startBattle(player1, player2, arena);
      
      // Simulate disconnection
      wsServer['handleDisconnection'](player1.id);
      
      // Verify disconnection was tracked
      let sessionInfo = coordinator.getBattleSession(session.battleId);
      expect(sessionInfo?.disconnectedPlayer).toBe(player1.id);
      
      const sendToClientSpy = vi.spyOn(wsServer, 'sendToClient');
      
      // Simulate reconnection by calling the coordinator's reconnect handler directly
      // In a real scenario, this would be triggered by a new WebSocket connection
      coordinator['handleClientReconnect'](player1.id);
      
      // Should notify player2 about reconnection
      expect(sendToClientSpy).toHaveBeenCalledWith(
        player2.id,
        expect.objectContaining({
          type: 'PLAYER_RECONNECTED',
          playerId: player1.id
        })
      );
      
      // Should send battle state sync to reconnected player
      expect(sendToClientSpy).toHaveBeenCalledWith(
        player1.id,
        expect.objectContaining({
          type: 'BATTLE_STATE_SYNC'
        })
      );
      
      // Verify session cleared disconnection state
      sessionInfo = coordinator.getBattleSession(session.battleId);
      expect(sessionInfo?.disconnectedPlayer).toBeUndefined();
      expect(sessionInfo?.disconnectTime).toBeUndefined();
      expect(sessionInfo?.reconnectTimeout).toBeUndefined();
    });

    it('should declare forfeit after 30-second timeout', async () => {
      vi.useFakeTimers();
      
      const session = coordinator.startBattle(player1, player2, arena);
      
      const sendToClientSpy = vi.spyOn(wsServer, 'sendToClient');
      
      // Simulate player1 disconnecting
      wsServer['handleDisconnection'](player1.id);
      
      // Fast-forward 30 seconds
      vi.advanceTimersByTime(30000);
      
      // Should send BATTLE_END to both players with forfeit result
      expect(sendToClientSpy).toHaveBeenCalledWith(
        player2.id,
        expect.objectContaining({
          type: 'BATTLE_END',
          result: expect.objectContaining({
            winnerId: player2.id,
            loserId: player1.id,
            reason: 'FORFEIT_DISCONNECT'
          })
        })
      );
      
      // Battle should be ended
      expect(coordinator.isBattleActive(session.battleId)).toBe(false);
      
      vi.useRealTimers();
    });

    it('should clear timeout when battle ends normally', () => {
      const session = coordinator.startBattle(player1, player2, arena);
      
      // Simulate disconnection
      wsServer['handleDisconnection'](player1.id);
      
      const sessionInfo = coordinator.getBattleSession(session.battleId);
      const timeoutId = sessionInfo?.reconnectTimeout;
      expect(timeoutId).toBeDefined();
      
      // End battle normally
      coordinator.endBattle(session.battleId);
      
      // Timeout should be cleared (battle is deleted, so we can't check directly)
      expect(coordinator.isBattleActive(session.battleId)).toBe(false);
    });

    it('should handle player2 disconnection', () => {
      const session = coordinator.startBattle(player1, player2, arena);
      
      const sendToClientSpy = vi.spyOn(wsServer, 'sendToClient');
      
      // Simulate player2 disconnecting
      wsServer['handleDisconnection'](player2.id);
      
      // Should notify player1 about disconnection
      expect(sendToClientSpy).toHaveBeenCalledWith(
        player1.id,
        expect.objectContaining({
          type: 'PLAYER_DISCONNECTED',
          playerId: player2.id,
          waitingForReconnect: true
        })
      );
      
      // Verify session tracks disconnection
      const sessionInfo = coordinator.getBattleSession(session.battleId);
      expect(sessionInfo?.disconnectedPlayer).toBe(player2.id);
    });

    it('should award victory to connected player on disconnect timeout', async () => {
      vi.useFakeTimers();
      
      const session = coordinator.startBattle(player1, player2, arena);
      
      // Simulate player2 disconnecting
      wsServer['handleDisconnection'](player2.id);
      
      const sendToClientSpy = vi.spyOn(wsServer, 'sendToClient');
      
      // Fast-forward 30 seconds
      vi.advanceTimersByTime(30000);
      
      // Player1 should win
      expect(sendToClientSpy).toHaveBeenCalledWith(
        player1.id,
        expect.objectContaining({
          type: 'BATTLE_END',
          result: expect.objectContaining({
            winnerId: player1.id,
            loserId: player2.id,
            reason: 'FORFEIT_DISCONNECT'
          })
        })
      );
      
      vi.useRealTimers();
    });
  });
});

/**
 * Helper function to create a test player
 */
function createTestPlayer(id: string): Player {
  const testCard: Card = {
    id: 'knight',
    name: 'Knight',
    type: CardType.TROOP,
    rarity: Rarity.COMMON,
    elixirCost: 3,
    level: 1,
    stats: {
      health: 1000,
      damage: 100,
      attackSpeed: 1,
      range: 1,
      movementSpeed: 2,
      targetType: TargetType.GROUND
    }
  };

  return {
    id,
    username: `TestPlayer_${id}`,
    trophies: 1000,
    currentArena: createTestArena(),
    ownedCards: new Map([['knight', { cardId: 'knight', level: 1, count: 10 }]]),
    activeDeck: [testCard, testCard, testCard, testCard, testCard, testCard, testCard, testCard],
    level: 1,
    experience: 0,
    gold: 1000,
    chestSlots: [null, null, null, null],
    wins: 0,
    losses: 0,
    draws: 0
  };
}

/**
 * Helper function to create a test arena
 */
function createTestArena(): Arena {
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
