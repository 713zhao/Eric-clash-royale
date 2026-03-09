/**
 * Unit tests for GameEngine
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { GameEngine } from './GameEngine.js';
import { Player } from '../types/player.js';
import { Arena } from '../types/arena.js';
import { Card } from '../types/card.js';
import { CardType, Rarity, TargetType } from '../types/enums.js';

describe('GameEngine', () => {
  let engine: GameEngine;
  let player1: Player;
  let player2: Player;
  let arena: Arena;
  let testCard: Card;

  beforeEach(() => {
    engine = new GameEngine();

    // Create test card
    testCard = {
      id: 'card_knight',
      name: 'Knight',
      type: CardType.TROOP,
      rarity: Rarity.COMMON,
      elixirCost: 3,
      level: 1,
      stats: {
        health: 1000,
        damage: 100,
        attackSpeed: 1.2,
        range: 1,
        movementSpeed: 2,
        targetType: TargetType.GROUND
      }
    };

    // Create test players
    player1 = {
      id: 'player1',
      username: 'Player 1',
      trophies: 1000,
      currentArena: {} as Arena,
      ownedCards: new Map(),
      activeDeck: [testCard, testCard, testCard, testCard, testCard, testCard, testCard, testCard],
      level: 10,
      experience: 5000,
      gold: 10000,
      chestSlots: [null, null, null, null],
      wins: 50,
      losses: 30,
      draws: 5
    };

    player2 = {
      id: 'player2',
      username: 'Player 2',
      trophies: 1050,
      currentArena: {} as Arena,
      ownedCards: new Map(),
      activeDeck: [testCard, testCard, testCard, testCard, testCard, testCard, testCard, testCard],
      level: 10,
      experience: 5000,
      gold: 10000,
      chestSlots: [null, null, null, null],
      wins: 45,
      losses: 35,
      draws: 3
    };

    // Create test arena
    arena = {
      id: 'arena1',
      name: 'Training Camp',
      trophyRequirement: 0,
      dimensions: { width: 18, height: 32 },
      player1DeploymentZone: { minX: 0, maxX: 18, minY: 0, maxY: 16 },
      player2DeploymentZone: { minX: 0, maxX: 18, minY: 16, maxY: 32 },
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
      unlockedCards: ['card_knight']
    };
  });

  describe('Battle Lifecycle', () => {
    it('should initialize a battle between two players', () => {
      const session = engine.initializeBattle(player1, player2, arena);

      expect(session).toBeDefined();
      expect(session.battleId).toBeDefined();
      expect(session.state).toBeDefined();
      expect(session.state.players).toHaveLength(2);
      expect(session.state.arena).toBe(arena);
      expect(session.startTime).toBeGreaterThan(0);
    });

    it('should initialize battle with correct player states', () => {
      const session = engine.initializeBattle(player1, player2, arena);

      const [p1State, p2State] = session.state.players;
      expect(p1State.playerId).toBe(player1.id);
      expect(p2State.playerId).toBe(player2.id);
      expect(p1State.elixir).toBe(5); // Starting elixir
      expect(p2State.elixir).toBe(5);
    });

    it('should initialize battle with towers for both players', () => {
      const session = engine.initializeBattle(player1, player2, arena);

      const player1Towers = session.state.entities.filter(
        e => e.type === 'TOWER' && e.owner === player1.id
      );
      const player2Towers = session.state.entities.filter(
        e => e.type === 'TOWER' && e.owner === player2.id
      );

      expect(player1Towers).toHaveLength(3); // King + 2 Princess
      expect(player2Towers).toHaveLength(3);
    });

    it('should update battle state over time', () => {
      const session = engine.initializeBattle(player1, player2, arena);
      const initialTimer = session.state.timer;

      engine.updateBattle(session.battleId, 1.0); // 1 second

      const updatedState = engine.getBattleState(session.battleId);
      expect(updatedState.timer).toBeLessThan(initialTimer);
    });

    it('should end a battle and clean up', () => {
      const session = engine.initializeBattle(player1, player2, arena);

      expect(engine.hasBattle(session.battleId)).toBe(true);

      engine.endBattle(session.battleId, {
        battleId: session.battleId,
        winner: player1.id,
        loser: player2.id,
        duration: 180000,
        towersDestroyed: {
          [player1.id]: 0,
          [player2.id]: 1
        }
      });

      expect(engine.hasBattle(session.battleId)).toBe(false);
    });
  });

  describe('Command Processing', () => {
    it('should reject commands for non-existent battles', () => {
      const result = engine.processCommand('invalid_battle', player1.id, {
        type: 'EMOTE',
        emoteId: 'thumbs_up'
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('Battle not found');
    });

    it('should process emote commands successfully', () => {
      const session = engine.initializeBattle(player1, player2, arena);

      const result = engine.processCommand(session.battleId, player1.id, {
        type: 'EMOTE',
        emoteId: 'thumbs_up'
      });

      expect(result.success).toBe(true);
    });

    it('should process forfeit command and set opponent as winner', () => {
      const session = engine.initializeBattle(player1, player2, arena);

      const result = engine.processCommand(session.battleId, player1.id, {
        type: 'FORFEIT'
      });

      expect(result.success).toBe(true);
      expect(result.stateUpdate?.winner).toBe(player2.id);
    });

    it('should reject card deployment with insufficient elixir', () => {
      const session = engine.initializeBattle(player1, player2, arena);

      // Try to deploy a card that costs more than starting elixir
      const expensiveCard: Card = {
        ...testCard,
        id: 'card_expensive',
        elixirCost: 10
      };
      player1.activeDeck[0] = expensiveCard;

      const result = engine.processCommand(session.battleId, player1.id, {
        type: 'DEPLOY_CARD',
        cardId: expensiveCard.id,
        position: { x: 9, y: 8 }
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('INSUFFICIENT_ELIXIR');
    });

    it('should reject card deployment outside deployment zone', () => {
      const session = engine.initializeBattle(player1, player2, arena);

      const result = engine.processCommand(session.battleId, player1.id, {
        type: 'DEPLOY_CARD',
        cardId: testCard.id,
        position: { x: 9, y: 25 } // In player 2's zone
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('INVALID_POSITION');
    });

    it('should reject deployment of card not in deck', () => {
      const session = engine.initializeBattle(player1, player2, arena);

      const result = engine.processCommand(session.battleId, player1.id, {
        type: 'DEPLOY_CARD',
        cardId: 'non_existent_card',
        position: { x: 9, y: 8 }
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('Card not found in deck');
    });
  });

  describe('State Queries', () => {
    it('should return current battle state', () => {
      const session = engine.initializeBattle(player1, player2, arena);

      const state = engine.getBattleState(session.battleId);

      expect(state.battleId).toBe(session.battleId);
      expect(state.players).toHaveLength(2);
      expect(state.entities.length).toBeGreaterThan(0);
    });

    it('should throw error when getting state for non-existent battle', () => {
      expect(() => engine.getBattleState('invalid_battle')).toThrow('Battle invalid_battle not found');
    });

    it('should return replay data for a battle', () => {
      const session = engine.initializeBattle(player1, player2, arena);

      // Process some commands
      engine.processCommand(session.battleId, player1.id, {
        type: 'EMOTE',
        emoteId: 'thumbs_up'
      });

      const replayData = engine.getReplayData(session.battleId);

      expect(replayData.battleId).toBe(session.battleId);
      expect(replayData.players).toHaveLength(2);
      expect(replayData.actions).toHaveLength(1);
      expect(replayData.actions[0].action.type).toBe('EMOTE');
    });

    it('should return list of active battles', () => {
      expect(engine.getActiveBattles()).toHaveLength(0);

      const session1 = engine.initializeBattle(player1, player2, arena);
      expect(engine.getActiveBattles()).toHaveLength(1);
      expect(engine.getActiveBattles()).toContain(session1.battleId);

      const player3: Player = { ...player1, id: 'player3' };
      const session2 = engine.initializeBattle(player1, player3, arena);
      expect(engine.getActiveBattles()).toHaveLength(2);
      expect(engine.getActiveBattles()).toContain(session2.battleId);
    });

    it('should check if battle exists', () => {
      const session = engine.initializeBattle(player1, player2, arena);

      expect(engine.hasBattle(session.battleId)).toBe(true);
      expect(engine.hasBattle('non_existent')).toBe(false);
    });
  });

  describe('Multiple Concurrent Battles', () => {
    it('should manage multiple battles simultaneously', () => {
      const player3: Player = { ...player1, id: 'player3' };
      const player4: Player = { ...player2, id: 'player4' };

      const session1 = engine.initializeBattle(player1, player2, arena);
      const session2 = engine.initializeBattle(player3, player4, arena);

      expect(engine.getActiveBattles()).toHaveLength(2);
      expect(engine.hasBattle(session1.battleId)).toBe(true);
      expect(engine.hasBattle(session2.battleId)).toBe(true);
    });

    it('should update multiple battles independently', () => {
      const player3: Player = { ...player1, id: 'player3' };
      const player4: Player = { ...player2, id: 'player4' };

      const session1 = engine.initializeBattle(player1, player2, arena);
      const session2 = engine.initializeBattle(player3, player4, arena);

      const initialTimer1 = engine.getBattleState(session1.battleId).timer;
      const initialTimer2 = engine.getBattleState(session2.battleId).timer;

      engine.updateBattle(session1.battleId, 1.0);

      const updatedTimer1 = engine.getBattleState(session1.battleId).timer;
      const updatedTimer2 = engine.getBattleState(session2.battleId).timer;

      expect(updatedTimer1).toBeLessThan(initialTimer1);
      expect(updatedTimer2).toBe(initialTimer2); // Should not change
    });

    it('should process commands for correct battle', () => {
      const player3: Player = { ...player1, id: 'player3' };
      const player4: Player = { ...player2, id: 'player4' };

      const session1 = engine.initializeBattle(player1, player2, arena);
      const session2 = engine.initializeBattle(player3, player4, arena);

      const result1 = engine.processCommand(session1.battleId, player1.id, {
        type: 'FORFEIT'
      });

      const result2 = engine.processCommand(session2.battleId, player3.id, {
        type: 'EMOTE',
        emoteId: 'cry'
      });

      expect(result1.success).toBe(true);
      expect(result1.stateUpdate?.winner).toBe(player2.id);
      expect(result2.success).toBe(true);

      // Session 2 should not have a winner
      const state2 = engine.getBattleState(session2.battleId);
      expect(state2.winner).toBeNull();
    });
  });
});
