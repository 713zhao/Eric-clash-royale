/**
 * Unit tests for MatchmakingSystem
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { MatchmakingSystem } from './MatchmakingSystem.js';
import { GameEngine } from '../engine/GameEngine.js';
import { Player } from '../types/player.js';
import { Arena } from '../types/arena.js';
import { CardType, Rarity, TargetType } from '../types/enums.js';

describe('MatchmakingSystem', () => {
  let matchmaking: MatchmakingSystem;
  let gameEngine: GameEngine;
  let defaultArena: Arena;

  // Helper to create a test player
  const createPlayer = (id: string, username: string, trophies: number): Player => ({
    id,
    username,
    trophies,
    currentArena: defaultArena,
    ownedCards: new Map(),
    activeDeck: [],
    level: 1,
    experience: 0,
    gold: 1000,
    chestSlots: [null, null, null, null],
    wins: 0,
    losses: 0,
    draws: 0
  });

  beforeEach(() => {
    gameEngine = new GameEngine();
    
    defaultArena = {
      id: 'arena-1',
      name: 'Training Camp',
      trophyRequirement: 0,
      dimensions: { width: 18, height: 32 },
      player1DeploymentZone: { minX: 0, maxX: 18, minY: 16, maxY: 32 },
      player2DeploymentZone: { minX: 0, maxX: 18, minY: 0, maxY: 16 },
      towerPositions: {
        player1: {
          king: { x: 9, y: 28 },
          princessLeft: { x: 3, y: 24 },
          princessRight: { x: 15, y: 24 }
        },
        player2: {
          king: { x: 9, y: 4 },
          princessLeft: { x: 3, y: 8 },
          princessRight: { x: 15, y: 8 }
        }
      },
      unlockedCards: []
    };

    matchmaking = new MatchmakingSystem(gameEngine, defaultArena);
  });

  describe('Queue Management', () => {
    it('should add player to queue', () => {
      const player = createPlayer('p1', 'Player1', 1000);
      
      matchmaking.joinQueue(player);
      
      expect(matchmaking.isInQueue('p1')).toBe(true);
      expect(matchmaking.getQueueSize()).toBe(1);
    });

    it('should not add same player twice', () => {
      const player = createPlayer('p1', 'Player1', 1000);
      
      matchmaking.joinQueue(player);
      matchmaking.joinQueue(player);
      
      expect(matchmaking.getQueueSize()).toBe(1);
    });

    it('should remove player from queue', () => {
      const player = createPlayer('p1', 'Player1', 1000);
      
      matchmaking.joinQueue(player);
      matchmaking.leaveQueue('p1');
      
      expect(matchmaking.isInQueue('p1')).toBe(false);
      expect(matchmaking.getQueueSize()).toBe(0);
    });

    it('should track search duration', () => {
      const player = createPlayer('p1', 'Player1', 1000);
      
      matchmaking.joinQueue(player);
      const duration = matchmaking.getSearchDuration('p1');
      
      expect(duration).toBeGreaterThanOrEqual(0);
    });

    it('should return queued players', () => {
      const player1 = createPlayer('p1', 'Player1', 1000);
      const player2 = createPlayer('p2', 'Player2', 1050);
      
      matchmaking.joinQueue(player1);
      matchmaking.joinQueue(player2);
      
      const queued = matchmaking.getQueuedPlayers();
      expect(queued).toHaveLength(2);
      expect(queued.map(p => p.id)).toContain('p1');
      expect(queued.map(p => p.id)).toContain('p2');
    });
  });

  describe('Opponent Search - Trophy Range', () => {
    it('should find opponent within ±50 trophy range initially', () => {
      const player1 = createPlayer('p1', 'Player1', 1000);
      const player2 = createPlayer('p2', 'Player2', 1030); // Within ±50
      
      matchmaking.joinQueue(player1);
      matchmaking.joinQueue(player2);
      
      const opponent = matchmaking.findMatch(player1, 0);
      
      expect(opponent).not.toBeNull();
      expect(opponent?.id).toBe('p2');
    });

    it('should not find opponent outside ±50 trophy range initially', () => {
      const player1 = createPlayer('p1', 'Player1', 1000);
      const player2 = createPlayer('p2', 'Player2', 1200); // Outside ±50
      
      matchmaking.joinQueue(player1);
      matchmaking.joinQueue(player2);
      
      const opponent = matchmaking.findMatch(player1, 0);
      
      expect(opponent).toBeNull();
    });

    it('should find opponent at exact ±50 trophy boundary', () => {
      const player1 = createPlayer('p1', 'Player1', 1000);
      const player2 = createPlayer('p2', 'Player2', 1050); // Exactly +50
      const player3 = createPlayer('p3', 'Player3', 950);  // Exactly -50
      
      matchmaking.joinQueue(player1);
      matchmaking.joinQueue(player2);
      matchmaking.joinQueue(player3);
      
      const opponent1 = matchmaking.findMatch(player1, 0);
      expect(opponent1).not.toBeNull();
      expect([player2.id, player3.id]).toContain(opponent1?.id);
    });
  });

  describe('Search Range Expansion', () => {
    it('should expand range by 50 after 5 seconds', () => {
      const player1 = createPlayer('p1', 'Player1', 1000);
      const player2 = createPlayer('p2', 'Player2', 1090); // Within ±100 but not ±50
      
      matchmaking.joinQueue(player1);
      matchmaking.joinQueue(player2);
      
      // Initially should not find
      let opponent = matchmaking.findMatch(player1, 0);
      expect(opponent).toBeNull();
      
      // After 5 seconds, range expands to ±100
      opponent = matchmaking.findMatch(player1, 5000);
      expect(opponent).not.toBeNull();
      expect(opponent?.id).toBe('p2');
    });

    it('should continue expanding range every 5 seconds', () => {
      const player1 = createPlayer('p1', 'Player1', 1000);
      const player2 = createPlayer('p2', 'Player2', 1140); // Within ±150 but not ±100
      
      matchmaking.joinQueue(player1);
      matchmaking.joinQueue(player2);
      
      // At 5 seconds: ±100 range
      let opponent = matchmaking.findMatch(player1, 5000);
      expect(opponent).toBeNull();
      
      // At 10 seconds: ±150 range
      opponent = matchmaking.findMatch(player1, 10000);
      expect(opponent).not.toBeNull();
      expect(opponent?.id).toBe('p2');
    });
  });

  describe('Consecutive Rematch Prevention', () => {
    it('should prevent matching same opponent consecutively', () => {
      const player1 = createPlayer('p1', 'Player1', 1000);
      const player2 = createPlayer('p2', 'Player2', 1020);
      const player3 = createPlayer('p3', 'Player3', 1030);
      
      // First match: p1 vs p2
      matchmaking.joinQueue(player1);
      matchmaking.joinQueue(player2);
      const battle1 = matchmaking.createBattle(player1, player2);
      expect(battle1).toBeDefined();
      
      // Both rejoin queue
      matchmaking.joinQueue(player1);
      matchmaking.joinQueue(player2);
      matchmaking.joinQueue(player3);
      
      // p1 should match with p3, not p2
      const opponent = matchmaking.findMatch(player1, 0);
      expect(opponent).not.toBeNull();
      expect(opponent?.id).toBe('p3');
      expect(opponent?.id).not.toBe('p2');
    });

    it('should allow rematch after clearing recent match history', () => {
      const player1 = createPlayer('p1', 'Player1', 1000);
      const player2 = createPlayer('p2', 'Player2', 1020);
      
      // First match
      matchmaking.joinQueue(player1);
      matchmaking.joinQueue(player2);
      matchmaking.createBattle(player1, player2);
      
      // Clear history
      matchmaking.clearRecentMatch(player1.id);
      matchmaking.clearRecentMatch(player2.id);
      
      // Should be able to match again
      matchmaking.joinQueue(player1);
      matchmaking.joinQueue(player2);
      const opponent = matchmaking.findMatch(player1, 0);
      expect(opponent?.id).toBe('p2');
    });
  });

  describe('Battle Creation', () => {
    it('should create battle session when match found', () => {
      const player1 = createPlayer('p1', 'Player1', 1000);
      const player2 = createPlayer('p2', 'Player2', 1020);
      
      // Add decks to players
      player1.activeDeck = createTestDeck();
      player2.activeDeck = createTestDeck();
      
      matchmaking.joinQueue(player1);
      matchmaking.joinQueue(player2);
      
      const battleSession = matchmaking.createBattle(player1, player2);
      
      expect(battleSession).toBeDefined();
      expect(battleSession.battleId).toBeDefined();
      expect(battleSession.state).toBeDefined();
      expect(battleSession.state.players).toHaveLength(2);
    });

    it('should remove both players from queue after battle creation', () => {
      const player1 = createPlayer('p1', 'Player1', 1000);
      const player2 = createPlayer('p2', 'Player2', 1020);
      
      player1.activeDeck = createTestDeck();
      player2.activeDeck = createTestDeck();
      
      matchmaking.joinQueue(player1);
      matchmaking.joinQueue(player2);
      
      matchmaking.createBattle(player1, player2);
      
      expect(matchmaking.isInQueue('p1')).toBe(false);
      expect(matchmaking.isInQueue('p2')).toBe(false);
      expect(matchmaking.getQueueSize()).toBe(0);
    });

    it('should use higher trophy player arena', () => {
      const arena2: Arena = {
        ...defaultArena,
        id: 'arena-2',
        name: 'Arena 2',
        trophyRequirement: 400
      };

      const player1 = createPlayer('p1', 'Player1', 300);
      const player2 = createPlayer('p2', 'Player2', 500);
      player2.currentArena = arena2;
      
      player1.activeDeck = createTestDeck();
      player2.activeDeck = createTestDeck();
      
      matchmaking.joinQueue(player1);
      matchmaking.joinQueue(player2);
      
      const battleSession = matchmaking.createBattle(player1, player2);
      
      expect(battleSession.state.arena.id).toBe('arena-2');
    });
  });

  describe('Edge Cases', () => {
    it('should not match player with themselves', () => {
      const player1 = createPlayer('p1', 'Player1', 1000);
      
      matchmaking.joinQueue(player1);
      
      const opponent = matchmaking.findMatch(player1, 0);
      expect(opponent).toBeNull();
    });

    it('should return null when finding match for player not in queue', () => {
      const player1 = createPlayer('p1', 'Player1', 1000);
      
      const opponent = matchmaking.findMatch(player1, 0);
      expect(opponent).toBeNull();
    });

    it('should return 0 search duration for player not in queue', () => {
      const duration = matchmaking.getSearchDuration('nonexistent');
      expect(duration).toBe(0);
    });

    it('should handle empty queue', () => {
      expect(matchmaking.getQueueSize()).toBe(0);
      expect(matchmaking.getQueuedPlayers()).toHaveLength(0);
    });
  });
});

// Helper function to create a test deck
function createTestDeck() {
  return Array.from({ length: 8 }, (_, i) => ({
    id: `card-${i}`,
    name: `Card ${i}`,
    type: CardType.TROOP,
    rarity: Rarity.COMMON,
    elixirCost: 3,
    level: 1,
    stats: {
      health: 100,
      damage: 50,
      attackSpeed: 1.0,
      range: 5,
      movementSpeed: 2,
      targetType: TargetType.GROUND
    }
  }));
}
