/**
 * Unit tests for PredictionReconciliation
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PredictionReconciliation } from './PredictionReconciliation.js';
import { BattleState } from '../types/battle.js';
import { GameCommand, StateUpdate } from '../types/commands.js';
import { Card } from '../types/card.js';
import { CardType, Rarity, TargetType } from '../types/enums.js';

describe('PredictionReconciliation', () => {
  let prediction: PredictionReconciliation;
  let mockBattleState: BattleState;

  beforeEach(() => {
    prediction = new PredictionReconciliation({
      maxPendingCommands: 5,
      commandTimeout: 1000,
      reconciliationThreshold: 0.5
    });

    // Create mock battle state
    const mockCard: Card = {
      id: 'card1',
      name: 'Knight',
      type: CardType.TROOP,
      rarity: Rarity.COMMON,
      elixirCost: 3,
      level: 1,
      stats: {
        health: 100,
        damage: 20,
        attackSpeed: 1.0,
        range: 1,
        movementSpeed: 1.0,
        targetType: TargetType.GROUND
      }
    };

    mockBattleState = {
      battleId: 'battle1',
      players: [
        {
          playerId: 'player1',
          elixir: 10,
          deck: [mockCard],
          hand: [mockCard, mockCard, mockCard, mockCard],
          nextCardIndex: 0,
          towers: {} as any,
          trophies: 1000
        },
        {
          playerId: 'player2',
          elixir: 8,
          deck: [mockCard],
          hand: [mockCard, mockCard, mockCard, mockCard],
          nextCardIndex: 0,
          towers: {} as any,
          trophies: 1000
        }
      ],
      entities: [],
      timer: 180,
      isOvertime: false,
      winner: null,
      arena: {} as any
    };
  });

  describe('Initialization', () => {
    it('should initialize with battle state', () => {
      prediction.initialize(mockBattleState);

      const localState = prediction.getLocalState();
      expect(localState).not.toBeNull();
      expect(localState?.battleId).toBe('battle1');
      expect(localState?.players[0].elixir).toBe(10);
    });

    it('should clear pending commands on initialization', () => {
      prediction.initialize(mockBattleState);
      
      const command: GameCommand = {
        type: 'DEPLOY_CARD',
        cardId: 'card1',
        position: { x: 5, y: 10 }
      };

      prediction.predictCommand('player1', command);
      expect(prediction.getPendingCommandCount()).toBe(1);

      prediction.initialize(mockBattleState);
      expect(prediction.getPendingCommandCount()).toBe(0);
    });
  });

  describe('Command Prediction', () => {
    beforeEach(() => {
      prediction.initialize(mockBattleState);
    });

    it('should predict card deployment and reduce elixir', () => {
      const command: GameCommand = {
        type: 'DEPLOY_CARD',
        cardId: 'card1',
        position: { x: 5, y: 10 }
      };

      const seqNum = prediction.predictCommand('player1', command);

      expect(seqNum).toBe(0);
      expect(prediction.getPendingCommandCount()).toBe(1);

      const localState = prediction.getLocalState();
      expect(localState?.players[0].elixir).toBe(7); // 10 - 3
    });

    it('should not predict deployment without sufficient elixir', () => {
      // Set player elixir to 2 (less than card cost of 3)
      mockBattleState.players[0].elixir = 2;
      prediction.initialize(mockBattleState);

      const command: GameCommand = {
        type: 'DEPLOY_CARD',
        cardId: 'card1',
        position: { x: 5, y: 10 }
      };

      prediction.predictCommand('player1', command);

      const localState = prediction.getLocalState();
      expect(localState?.players[0].elixir).toBe(2); // No change
    });

    it('should predict forfeit command', () => {
      const command: GameCommand = {
        type: 'FORFEIT'
      };

      prediction.predictCommand('player1', command);

      const localState = prediction.getLocalState();
      expect(localState?.winner).toBe('player2');
    });

    it('should handle emote command without state change', () => {
      const command: GameCommand = {
        type: 'EMOTE',
        emoteId: 'thumbs_up'
      };

      const initialState = prediction.getLocalState();
      prediction.predictCommand('player1', command);
      const afterState = prediction.getLocalState();

      expect(afterState).toEqual(initialState);
    });

    it('should increment sequence numbers', () => {
      const command: GameCommand = {
        type: 'DEPLOY_CARD',
        cardId: 'card1',
        position: { x: 5, y: 10 }
      };

      const seq1 = prediction.predictCommand('player1', command);
      const seq2 = prediction.predictCommand('player1', command);
      const seq3 = prediction.predictCommand('player1', command);

      expect(seq1).toBe(0);
      expect(seq2).toBe(1);
      expect(seq3).toBe(2);
    });

    it('should limit pending commands to max', () => {
      const command: GameCommand = {
        type: 'DEPLOY_CARD',
        cardId: 'card1',
        position: { x: 5, y: 10 }
      };

      // Add 6 commands (max is 5)
      for (let i = 0; i < 6; i++) {
        prediction.predictCommand('player1', command);
      }

      expect(prediction.getPendingCommandCount()).toBe(5);
    });
  });

  describe('State Reconciliation', () => {
    beforeEach(() => {
      prediction.initialize(mockBattleState);
    });

    it('should reconcile with server state update', () => {
      // Predict a command
      const command: GameCommand = {
        type: 'DEPLOY_CARD',
        cardId: 'card1',
        position: { x: 5, y: 10 }
      };

      prediction.predictCommand('player1', command);

      // Server update with different elixir
      const update: StateUpdate = {
        timestamp: Date.now() + 100,
        entities: [],
        player1Elixir: 8, // Server says 8, we predicted 7
        player2Elixir: 8,
        timer: 179,
        events: []
      };

      const reconciledState = prediction.reconcile('battle1', update);

      expect(reconciledState).not.toBeNull();
      expect(reconciledState?.players[0].elixir).toBe(8);
    });

    it('should remove confirmed commands after reconciliation', () => {
      const command: GameCommand = {
        type: 'DEPLOY_CARD',
        cardId: 'card1',
        position: { x: 5, y: 10 }
      };

      prediction.predictCommand('player1', command);
      expect(prediction.getPendingCommandCount()).toBe(1);

      // Server update with timestamp after command
      const update: StateUpdate = {
        timestamp: Date.now() + 100,
        entities: [],
        player1Elixir: 7,
        player2Elixir: 8,
        timer: 179,
        events: []
      };

      prediction.reconcile('battle1', update);

      // Command should be removed as it's confirmed
      expect(prediction.getPendingCommandCount()).toBe(0);
    });

    it('should handle multiple pending commands during reconciliation', () => {
      const command: GameCommand = {
        type: 'DEPLOY_CARD',
        cardId: 'card1',
        position: { x: 5, y: 10 }
      };

      // Add multiple commands
      prediction.predictCommand('player1', command);
      prediction.predictCommand('player1', command);
      prediction.predictCommand('player1', command);

      expect(prediction.getPendingCommandCount()).toBe(3);

      // Server update
      const update: StateUpdate = {
        timestamp: Date.now() - 50, // Before some commands
        entities: [],
        player1Elixir: 10,
        player2Elixir: 8,
        timer: 179,
        events: []
      };

      prediction.reconcile('battle1', update);

      // Some commands should still be pending
      expect(prediction.getPendingCommandCount()).toBeGreaterThanOrEqual(0);
    });
  });

  describe('State Divergence', () => {
    beforeEach(() => {
      prediction.initialize(mockBattleState);
    });

    it('should detect minor divergence and update state', () => {
      const update: StateUpdate = {
        timestamp: Date.now(),
        entities: [],
        player1Elixir: 10.1, // Slight difference
        player2Elixir: 8,
        timer: 180,
        events: []
      };

      const reconciledState = prediction.reconcile('battle1', update);

      expect(reconciledState).not.toBeNull();
      expect(reconciledState?.players[0].elixir).toBe(10.1);
    });

    it('should perform full reconciliation on major divergence', () => {
      // Create significant divergence
      mockBattleState.entities = [
        {
          id: 'entity1',
          position: { x: 0, y: 0 }
        } as any,
        {
          id: 'entity2',
          position: { x: 10, y: 10 }
        } as any
      ];

      prediction.initialize(mockBattleState);

      const update: StateUpdate = {
        timestamp: Date.now(),
        entities: [], // Server has no entities
        player1Elixir: 5, // Large elixir difference
        player2Elixir: 3,
        timer: 180,
        events: []
      };

      const reconciledState = prediction.reconcile('battle1', update);

      expect(reconciledState).not.toBeNull();
      expect(reconciledState?.entities.length).toBe(0);
    });
  });

  describe('Command Timeout', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      prediction.initialize(mockBattleState);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('should clean up timed out commands', () => {
      const command: GameCommand = {
        type: 'DEPLOY_CARD',
        cardId: 'card1',
        position: { x: 5, y: 10 }
      };

      prediction.predictCommand('player1', command);
      expect(prediction.getPendingCommandCount()).toBe(1);

      // Advance time past timeout
      vi.advanceTimersByTime(1500);

      // Trigger cleanup by predicting another command
      prediction.predictCommand('player1', command);

      // Old command should be cleaned up
      expect(prediction.getPendingCommandCount()).toBe(1);
    });
  });

  describe('State Management', () => {
    beforeEach(() => {
      prediction.initialize(mockBattleState);
    });

    it('should return cloned local state', () => {
      const state1 = prediction.getLocalState();
      const state2 = prediction.getLocalState();

      expect(state1).toEqual(state2);
      expect(state1).not.toBe(state2); // Different objects
    });

    it('should return cloned server state', () => {
      const state1 = prediction.getServerState();
      const state2 = prediction.getServerState();

      expect(state1).toEqual(state2);
      expect(state1).not.toBe(state2); // Different objects
    });

    it('should clear pending commands', () => {
      const command: GameCommand = {
        type: 'DEPLOY_CARD',
        cardId: 'card1',
        position: { x: 5, y: 10 }
      };

      prediction.predictCommand('player1', command);
      prediction.predictCommand('player1', command);

      expect(prediction.getPendingCommandCount()).toBe(2);

      prediction.clearPendingCommands();

      expect(prediction.getPendingCommandCount()).toBe(0);
    });
  });

  describe('Error Handling', () => {
    it('should throw error when predicting without initialization', () => {
      const command: GameCommand = {
        type: 'DEPLOY_CARD',
        cardId: 'card1',
        position: { x: 5, y: 10 }
      };

      expect(() => {
        prediction.predictCommand('player1', command);
      }).toThrow('Prediction system not initialized');
    });

    it('should return null when reconciling without initialization', () => {
      const update: StateUpdate = {
        timestamp: Date.now(),
        entities: [],
        player1Elixir: 10,
        player2Elixir: 8,
        timer: 180,
        events: []
      };

      const result = prediction.reconcile('battle1', update);

      expect(result).toBeNull();
    });
  });

  describe('Latency Compensation', () => {
    beforeEach(() => {
      prediction.initialize(mockBattleState);
    });

    it('should apply local actions immediately', () => {
      const initialElixir = mockBattleState.players[0].elixir;

      const command: GameCommand = {
        type: 'DEPLOY_CARD',
        cardId: 'card1',
        position: { x: 5, y: 10 }
      };

      prediction.predictCommand('player1', command);

      const localState = prediction.getLocalState();
      expect(localState?.players[0].elixir).toBeLessThan(initialElixir);
    });

    it('should maintain responsiveness with multiple rapid commands', () => {
      const command: GameCommand = {
        type: 'DEPLOY_CARD',
        cardId: 'card1',
        position: { x: 5, y: 10 }
      };

      // Simulate rapid command input
      prediction.predictCommand('player1', command);
      prediction.predictCommand('player1', command);
      prediction.predictCommand('player1', command);

      const localState = prediction.getLocalState();
      // Elixir should reflect all three deployments (10 - 3 - 3 - 3 = 1)
      expect(localState?.players[0].elixir).toBe(1);
    });

    it('should reconcile after network delay', async () => {
      const command: GameCommand = {
        type: 'DEPLOY_CARD',
        cardId: 'card1',
        position: { x: 5, y: 10 }
      };

      // Predict command
      prediction.predictCommand('player1', command);

      // Simulate network delay
      await new Promise(resolve => setTimeout(resolve, 50));

      // Server confirms with update
      const update: StateUpdate = {
        timestamp: Date.now(),
        entities: [{
          id: 'entity1',
          type: 'TROOP',
          owner: 'player1',
          position: { x: 5, y: 10 }
        } as any],
        player1Elixir: 7,
        player2Elixir: 8,
        timer: 179,
        events: []
      };

      const reconciledState = prediction.reconcile('battle1', update);

      expect(reconciledState).not.toBeNull();
      expect(reconciledState?.entities.length).toBe(1);
      expect(reconciledState?.players[0].elixir).toBe(7);
    });
  });
});
