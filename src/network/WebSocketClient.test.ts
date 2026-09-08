/**
 * Unit tests for WebSocketClient
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { WebSocketClient, ConnectionState, NetworkError } from './WebSocketClient.js';
import { ServerMessage, StateUpdate, GameCommand } from '../types/commands.js';
import { BattleState, BattleResult } from '../types/battle.js';
import { Card } from '../types/card.js';
import { CardType, Rarity, TargetType } from '../types/enums.js';

// Mock CloseEvent for Node.js environment
class MockCloseEvent {
  constructor(public type: string, public code?: number, public reason?: string) {}
}

// Mock WebSocket
class MockWebSocket {
  public readyState: number = WebSocket.CONNECTING;
  public onopen: ((event: any) => void) | null = null;
  public onmessage: ((event: any) => void) | null = null;
  public onerror: ((event: any) => void) | null = null;
  public onclose: ((event: any) => void) | null = null;

  private sentMessages: string[] = [];

  constructor(public url: string) {
    // Simulate async connection
    setTimeout(() => {
      this.readyState = WebSocket.OPEN;
      if (this.onopen) {
        this.onopen({ type: 'open' });
      }
    }, 0);
  }

  send(data: string): void {
    if (this.readyState !== WebSocket.OPEN) {
      throw new Error('WebSocket is not open');
    }
    this.sentMessages.push(data);
  }

  close(): void {
    this.readyState = WebSocket.CLOSED;
    if (this.onclose) {
      this.onclose(new MockCloseEvent('close'));
    }
  }

  // Test helper methods
  getSentMessages(): string[] {
    return this.sentMessages;
  }

  simulateMessage(message: ServerMessage): void {
    if (this.onmessage) {
      const event = {
        type: 'message',
        data: JSON.stringify(message)
      };
      this.onmessage(event);
    }
  }

  simulateError(): void {
    if (this.onerror) {
      this.onerror({ type: 'error' });
    }
  }

  simulateClose(): void {
    this.readyState = WebSocket.CLOSED;
    if (this.onclose) {
      this.onclose(new MockCloseEvent('close'));
    }
  }
}

// Setup global WebSocket mock
(global as any).WebSocket = MockWebSocket;
(global as any).WebSocket.CONNECTING = 0;
(global as any).WebSocket.OPEN = 1;
(global as any).WebSocket.CLOSING = 2;
(global as any).WebSocket.CLOSED = 3;

describe('WebSocketClient', () => {
  let client: WebSocketClient;
  let mockSocket: MockWebSocket | null = null;

  beforeEach(() => {
    mockSocket = null;

    // Setup WebSocket mock to capture instance
    const OriginalMockWebSocket = MockWebSocket;
    (global as any).WebSocket = function(url: string) {
      mockSocket = new OriginalMockWebSocket(url);
      return mockSocket;
    };
    (global as any).WebSocket.CONNECTING = 0;
    (global as any).WebSocket.OPEN = 1;
    (global as any).WebSocket.CLOSING = 2;
    (global as any).WebSocket.CLOSED = 3;

    client = new WebSocketClient({
      url: 'ws://localhost:8080',
      reconnectAttempts: 3,
      reconnectDelay: 100
    });
  });

  afterEach(() => {
    if (client) {
      client.disconnect();
    }
    vi.clearAllTimers();
  });

  describe('Connection Management', () => {
    it('should start in disconnected state', () => {
      expect(client.getConnectionState()).toBe(ConnectionState.DISCONNECTED);
      expect(client.isConnected()).toBe(false);
    });

    it('should connect to server', async () => {
      const stateChanges: ConnectionState[] = [];
      client.onConnectionStateChange((state) => {
        stateChanges.push(state);
      });

      client.connect();

      // Wait for connection
      await new Promise(resolve => setTimeout(resolve, 10));

      expect(stateChanges).toContain(ConnectionState.CONNECTING);
      expect(stateChanges).toContain(ConnectionState.CONNECTED);
      expect(client.isConnected()).toBe(true);
    });

    it('should disconnect from server', async () => {
      client.connect();
      await new Promise(resolve => setTimeout(resolve, 10));

      expect(client.isConnected()).toBe(true);

      client.disconnect();

      expect(client.isConnected()).toBe(false);
      expect(client.getConnectionState()).toBe(ConnectionState.DISCONNECTED);
    });

    it('should not connect if already connecting', async () => {
      client.connect();
      const state1 = client.getConnectionState();
      
      client.connect(); // Try to connect again
      const state2 = client.getConnectionState();

      expect(state1).toBe(ConnectionState.CONNECTING);
      expect(state2).toBe(ConnectionState.CONNECTING);
    });

    it('should not connect if already connected', async () => {
      client.connect();
      await new Promise(resolve => setTimeout(resolve, 10));

      expect(client.isConnected()).toBe(true);

      client.connect(); // Try to connect again

      expect(client.isConnected()).toBe(true);
    });
  });

  describe('Message Sending', () => {
    beforeEach(async () => {
      client.connect();
      await new Promise(resolve => setTimeout(resolve, 10));
    });

    it('should send game command', () => {
      const command: GameCommand = {
        type: 'DEPLOY_CARD',
        cardId: 'card1',
        position: { x: 5, y: 10 }
      };

      const result = client.sendCommand('battle1', command);

      expect(result).toBe(true);
      const sent = mockSocket.getSentMessages();
      expect(sent).toHaveLength(1);
      
      const message = JSON.parse(sent[0]);
      expect(message.type).toBe('GAME_COMMAND');
      expect(message.battleId).toBe('battle1');
      expect(message.command).toEqual(command);
    });

    it('should send join matchmaking message', () => {
      const result = client.joinMatchmaking();

      expect(result).toBe(true);
      const sent = mockSocket.getSentMessages();
      expect(sent).toHaveLength(1);
      
      const message = JSON.parse(sent[0]);
      expect(message.type).toBe('JOIN_MATCHMAKING');
    });

    it('should send leave matchmaking message', () => {
      const result = client.leaveMatchmaking();

      expect(result).toBe(true);
      const sent = mockSocket.getSentMessages();
      expect(sent).toHaveLength(1);
      
      const message = JSON.parse(sent[0]);
      expect(message.type).toBe('LEAVE_MATCHMAKING');
    });

    it('should send load replay message', () => {
      const result = client.loadReplay('replay123');

      expect(result).toBe(true);
      expect(mockSocket).not.toBeNull();
      const sent = mockSocket!.getSentMessages();
      expect(sent).toHaveLength(1);
      
      const message = JSON.parse(sent[0]);
      expect(message.type).toBe('LOAD_REPLAY');
      expect(message.replayId).toBe('replay123');
    });

    it('should not send message when disconnected', () => {
      client.disconnect();

      const command: GameCommand = {
        type: 'FORFEIT'
      };

      const result = client.sendCommand('battle1', command);

      expect(result).toBe(false);
      expect(mockSocket).not.toBeNull();
      expect(mockSocket!.getSentMessages()).toHaveLength(0);
    });
  });

  describe('Message Receiving', () => {
    beforeEach(async () => {
      client.connect();
      await new Promise(resolve => setTimeout(resolve, 10));
    });

    it('should receive state update', () => {
      const updates: StateUpdate[] = [];
      client.onStateUpdate((battleId, update) => {
        updates.push(update);
      });

      const stateUpdate: StateUpdate = {
        timestamp: 1000,
        entities: [],
        player1Elixir: 5,
        player2Elixir: 6,
        timer: 180,
        events: []
      };

      expect(mockSocket).not.toBeNull();
      mockSocket!.simulateMessage({
        type: 'STATE_UPDATE',
        battleId: 'battle1',
        update: stateUpdate
      });

      expect(updates).toHaveLength(1);
      expect(updates[0]).toEqual(stateUpdate);
    });

    it('should receive battle start', () => {
      const battleStates: BattleState[] = [];
      client.onBattleStart((state) => {
        battleStates.push(state);
      });

      const battleState: BattleState = {
        battleId: 'battle1',
        players: [] as any,
        entities: [],
        timer: 180,
        isOvertime: false,
        winner: null,
        arena: {} as any
      };

      expect(mockSocket).not.toBeNull();
      mockSocket!.simulateMessage({
        type: 'BATTLE_START',
        battleState
      });

      expect(battleStates).toHaveLength(1);
      expect(battleStates[0]).toEqual(battleState);
    });

    it('should receive battle end', () => {
      const results: BattleResult[] = [];
      client.onBattleEnd((result) => {
        results.push(result);
      });

      const battleResult: BattleResult = {
        battleId: 'battle1',
        winner: 'player1',
        loser: 'player2',
        isDraw: false,
        duration: 180,
        trophyChange: {
          winnerGain: 30,
          loserLoss: 20
        }
      };

      expect(mockSocket).not.toBeNull();
      mockSocket!.simulateMessage({
        type: 'BATTLE_END',
        result: battleResult
      });

      expect(results).toHaveLength(1);
      expect(results[0]).toEqual(battleResult);
    });

    it('should receive error message', () => {
      const errors: string[] = [];
      client.onError((message) => {
        errors.push(message);
      });

      expect(mockSocket).not.toBeNull();
      mockSocket!.simulateMessage({
        type: 'ERROR',
        message: 'Test error'
      });

      expect(errors).toHaveLength(1);
      expect(errors[0]).toBe('Test error');
    });

    it('should receive player disconnected message', () => {
      const disconnects: Array<{ playerId: string; waiting: boolean }> = [];
      client.onPlayerDisconnect((playerId, waiting) => {
        disconnects.push({ playerId, waiting });
      });

      expect(mockSocket).not.toBeNull();
      mockSocket!.simulateMessage({
        type: 'PLAYER_DISCONNECTED',
        playerId: 'player2',
        waitingForReconnect: true
      });

      expect(disconnects).toHaveLength(1);
      expect(disconnects[0]).toEqual({ playerId: 'player2', waiting: true });
    });

    it('should receive player reconnected message', () => {
      const reconnects: string[] = [];
      client.onPlayerReconnect((playerId) => {
        reconnects.push(playerId);
      });

      mockSocket.simulateMessage({
        type: 'PLAYER_RECONNECTED',
        playerId: 'player2'
      });

      expect(reconnects).toHaveLength(1);
      expect(reconnects[0]).toBe('player2');
    });

    it('should receive battle state sync message', () => {
      const syncs: BattleState[] = [];
      client.onBattleStateSync((state) => {
        syncs.push(state);
      });

      const battleState: BattleState = {
        battleId: 'battle1',
        players: [] as any,
        entities: [],
        timer: 180,
        isOvertime: false,
        winner: null,
        arena: {} as any
      };

      expect(mockSocket).not.toBeNull();
      mockSocket!.simulateMessage({
        type: 'BATTLE_STATE_SYNC',
        battleState
      });

      expect(syncs).toHaveLength(1);
      expect(syncs[0]).toEqual(battleState);
    });
  });

  describe('Reconnection', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('should attempt reconnection on connection loss', async () => {
      const stateChanges: ConnectionState[] = [];
      client.onConnectionStateChange((state) => {
        stateChanges.push(state);
      });

      client.connect();
      await vi.advanceTimersByTimeAsync(10);

      expect(client.isConnected()).toBe(true);

      // Simulate connection loss
      expect(mockSocket).not.toBeNull();
      mockSocket!.simulateClose();

      // Wait for reconnection state change
      await vi.advanceTimersByTimeAsync(10);

      expect(stateChanges).toContain(ConnectionState.RECONNECTING);
    });

    it('should give up after max reconnection attempts', async () => {
      const errors: (NetworkError | string)[] = [];
      client.onError((message) => {
        errors.push(message);
      });

      client.connect();
      await vi.advanceTimersByTimeAsync(10);

      // Simulate connection loss - triggers first reconnect attempt
      expect(mockSocket).not.toBeNull();
      mockSocket!.simulateClose();

      // Simulate 3 reconnect cycles (reconnectAttempts = 3)
      // Each cycle: reconnect fires, socket connects, then disconnects again
      for (let i = 0; i < 3; i++) {
        await vi.advanceTimersByTimeAsync(100); // reconnect delay fires
        await vi.advanceTimersByTimeAsync(10);  // onopen fires
        if (mockSocket) {
          mockSocket.simulateClose(); // disconnect again
        }
      }

      // After 3 reconnect attempts all failed, next attempt should give up
      await vi.advanceTimersByTimeAsync(200);

      expect(client.getConnectionState()).toBe(ConnectionState.DISCONNECTED);
      expect(errors.length).toBeGreaterThan(0);
    });
  });

  describe('Event Handlers', () => {
    it('should allow setting multiple event handlers', async () => {
      client.connect();
      await new Promise(resolve => setTimeout(resolve, 20));

      // Ensure socket is connected
      if (!mockSocket || !client.isConnected()) {
        throw new Error('Socket not connected');
      }

      const updates1: StateUpdate[] = [];
      const updates2: StateUpdate[] = [];

      client.onStateUpdate((battleId, update) => {
        updates1.push(update);
      });

      client.onStateUpdate((battleId, update) => {
        updates2.push(update);
      });

      const stateUpdate: StateUpdate = {
        timestamp: 1000,
        entities: [],
        player1Elixir: 5,
        player2Elixir: 6,
        timer: 180,
        events: []
      };

      mockSocket.simulateMessage({
        type: 'STATE_UPDATE',
        battleId: 'battle1',
        update: stateUpdate
      });

      // Only the last handler should be called
      expect(updates1).toHaveLength(0);
      expect(updates2).toHaveLength(1);
    });
  });

  describe('Client-Side Prediction', () => {
    let mockBattleState: BattleState;

    beforeEach(async () => {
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

      client = new WebSocketClient({
        url: 'ws://localhost:8080',
        enablePrediction: true
      });

      client.connect();
      await new Promise(resolve => setTimeout(resolve, 10));
    });

    it('should apply prediction immediately on command', () => {
      const updates: StateUpdate[] = [];
      client.onStateUpdate((battleId, update) => {
        updates.push(update);
      });

      // Initialize with battle state
      expect(mockSocket).not.toBeNull();
      mockSocket!.simulateMessage({
        type: 'BATTLE_START',
        battleState: mockBattleState
      });

      client.setPlayerId('player1');

      const command: GameCommand = {
        type: 'DEPLOY_CARD',
        cardId: 'card1',
        position: { x: 5, y: 10 }
      };

      client.sendCommand('battle1', command, 'player1');

      // Should have immediate predicted update
      expect(updates.length).toBeGreaterThan(0);
      const predictedUpdate = updates[updates.length - 1];
      expect(predictedUpdate.player1Elixir).toBe(7); // 10 - 3
    });

    it('should reconcile with server state', async () => {
      const updates: StateUpdate[] = [];
      client.onStateUpdate((battleId, update) => {
        updates.push(update);
      });

      // Initialize with battle state
      expect(mockSocket).not.toBeNull();
      mockSocket!.simulateMessage({
        type: 'BATTLE_START',
        battleState: mockBattleState
      });

      client.setPlayerId('player1');

      const command: GameCommand = {
        type: 'DEPLOY_CARD',
        cardId: 'card1',
        position: { x: 5, y: 10 }
      };

      client.sendCommand('battle1', command, 'player1');

      // Server confirms with update
      const serverUpdate: StateUpdate = {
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

      mockSocket!.simulateMessage({
        type: 'STATE_UPDATE',
        battleId: 'battle1',
        update: serverUpdate
      });

      // Should have reconciled update
      const reconciledUpdate = updates[updates.length - 1];
      expect(reconciledUpdate.entities.length).toBe(1);
      expect(reconciledUpdate.player1Elixir).toBe(7);
    });

    it('should handle prediction without player ID gracefully', () => {
      expect(mockSocket).not.toBeNull();
      mockSocket!.simulateMessage({
        type: 'BATTLE_START',
        battleState: mockBattleState
      });

      const command: GameCommand = {
        type: 'DEPLOY_CARD',
        cardId: 'card1',
        position: { x: 5, y: 10 }
      };

      // Should not throw error
      expect(() => {
        client.sendCommand('battle1', command);
      }).not.toThrow();
    });

    it('should provide access to local and server states', () => {
      expect(mockSocket).not.toBeNull();
      mockSocket!.simulateMessage({
        type: 'BATTLE_START',
        battleState: mockBattleState
      });

      const localState = client.getLocalState();
      const serverState = client.getServerState();

      expect(localState).not.toBeNull();
      expect(serverState).not.toBeNull();
      expect(localState?.battleId).toBe('battle1');
      expect(serverState?.battleId).toBe('battle1');
    });

    it('should clear predictions on battle end', () => {
      expect(mockSocket).not.toBeNull();
      mockSocket!.simulateMessage({
        type: 'BATTLE_START',
        battleState: mockBattleState
      });

      client.setPlayerId('player1');

      const command: GameCommand = {
        type: 'DEPLOY_CARD',
        cardId: 'card1',
        position: { x: 5, y: 10 }
      };

      client.sendCommand('battle1', command, 'player1');

      const predictionSystem = client.getPredictionSystem();
      expect(predictionSystem?.getPendingCommandCount()).toBeGreaterThan(0);

      // End battle
      const battleResult: BattleResult = {
        battleId: 'battle1',
        winner: 'player1',
        loser: 'player2',
        duration: 180,
        towersDestroyed: {
          player1: 1,
          player2: 0
        }
      };

      mockSocket!.simulateMessage({
        type: 'BATTLE_END',
        result: battleResult
      });

      expect(predictionSystem?.getPendingCommandCount()).toBe(0);
    });

    it('should resync on BATTLE_STATE_SYNC message', () => {
      expect(mockSocket).not.toBeNull();
      mockSocket!.simulateMessage({
        type: 'BATTLE_START',
        battleState: mockBattleState
      });

      client.setPlayerId('player1');

      const command: GameCommand = {
        type: 'DEPLOY_CARD',
        cardId: 'card1',
        position: { x: 5, y: 10 }
      };

      client.sendCommand('battle1', command, 'player1');

      const predictionSystem = client.getPredictionSystem();
      expect(predictionSystem?.getPendingCommandCount()).toBeGreaterThan(0);

      // Server forces resync
      const newBattleState = { ...mockBattleState };
      newBattleState.players[0].elixir = 5;

      mockSocket!.simulateMessage({
        type: 'BATTLE_STATE_SYNC',
        battleState: newBattleState
      });

      // Predictions should be cleared and state resynced
      expect(predictionSystem?.getPendingCommandCount()).toBe(0);
      const localState = client.getLocalState();
      expect(localState?.players[0].elixir).toBe(5);
    });
  });

  describe('Prediction Disabled', () => {
    beforeEach(async () => {
      client = new WebSocketClient({
        url: 'ws://localhost:8080',
        enablePrediction: false
      });

      client.connect();
      await new Promise(resolve => setTimeout(resolve, 10));
    });

    it('should not use prediction when disabled', () => {
      const predictionSystem = client.getPredictionSystem();
      expect(predictionSystem).toBeNull();
    });

    it('should return null for local/server states when disabled', () => {
      const localState = client.getLocalState();
      const serverState = client.getServerState();

      expect(localState).toBeNull();
      expect(serverState).toBeNull();
    });
  });
});
