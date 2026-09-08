/**
 * Client-side prediction and reconciliation system
 * 
 * Applies local actions immediately for responsiveness, then reconciles
 * with authoritative server state updates to maintain consistency.
 * 
 * Validates: Requirements 12.3, 12.4
 */

import { GameCommand, StateUpdate } from '../types/commands.js';
import { BattleState } from '../types/battle.js';
import { Entity } from '../types/entity.js';
import { BattleId, PlayerId } from '../types/common.js';

/**
 * Pending command awaiting server confirmation
 */
interface PendingCommand {
  sequenceNumber: number;
  command: GameCommand;
  timestamp: number;
  predictedState?: Partial<BattleState>;
}

/**
 * Prediction reconciliation configuration
 */
export interface PredictionConfig {
  maxPendingCommands?: number;
  commandTimeout?: number; // milliseconds
  reconciliationThreshold?: number; // max difference before full resync
}

/**
 * Client-side prediction and reconciliation system
 */
export class PredictionReconciliation {
  private config: Required<PredictionConfig>;
  private pendingCommands: Map<number, PendingCommand>;
  private nextSequenceNumber: number;
  private localState: BattleState | null;
  private lastServerState: BattleState | null;
  private lastServerTimestamp: number;

  constructor(config: PredictionConfig = {}) {
    this.config = {
      maxPendingCommands: config.maxPendingCommands ?? 10,
      commandTimeout: config.commandTimeout ?? 5000,
      reconciliationThreshold: config.reconciliationThreshold ?? 0.5
    };

    this.pendingCommands = new Map();
    this.nextSequenceNumber = 0;
    this.localState = null;
    this.lastServerState = null;
    this.lastServerTimestamp = 0;
  }

  /**
   * Initialize with battle state
   */
  public initialize(battleState: BattleState): void {
    this.localState = this.deepClone(battleState);
    this.lastServerState = this.deepClone(battleState);
    this.lastServerTimestamp = Date.now();
    this.pendingCommands.clear();
    this.nextSequenceNumber = 0;
  }

  /**
   * Apply a command locally with prediction
   * Returns the sequence number for tracking
   */
  public predictCommand(
    playerId: PlayerId,
    command: GameCommand
  ): number {
    if (!this.localState) {
      throw new Error('Prediction system not initialized');
    }

    // Clean up timed out commands
    this.cleanupTimedOutCommands();

    // Check if we have too many pending commands
    if (this.pendingCommands.size >= this.config.maxPendingCommands) {
      console.warn('Too many pending commands, dropping oldest');
      const oldestSeq = Math.min(...this.pendingCommands.keys());
      this.pendingCommands.delete(oldestSeq);
    }

    const sequenceNumber = this.nextSequenceNumber++;
    const timestamp = Date.now();

    // Apply prediction to local state
    const predictedState = this.applyCommandPrediction(
      this.localState,
      playerId,
      command
    );

    // Store pending command
    const pendingCommand: PendingCommand = {
      sequenceNumber,
      command,
      timestamp,
      predictedState
    };

    this.pendingCommands.set(sequenceNumber, pendingCommand);

    // Update local state with prediction
    if (predictedState) {
      this.localState = {
        ...this.localState,
        ...predictedState
      };
    }

    return sequenceNumber;
  }

  /**
   * Reconcile local state with server update
   */
  public reconcile(
    battleId: BattleId,
    update: StateUpdate
  ): BattleState | null {
    if (!this.localState || !this.lastServerState) {
      return null;
    }

    // Update server state
    this.lastServerState = this.applyStateUpdate(
      this.lastServerState,
      update
    );
    this.lastServerTimestamp = update.timestamp;

    // Remove confirmed commands (those before this update)
    this.removeConfirmedCommands(update.timestamp);

    // Check if reconciliation is needed
    const divergence = this.calculateStateDivergence(
      this.localState,
      this.lastServerState
    );

    if (divergence > this.config.reconciliationThreshold) {
      // Significant divergence - perform reconciliation
      return this.performReconciliation();
    }

    // Minor divergence - just update local state with server data
    this.localState = this.deepClone(this.lastServerState);

    // Reapply pending commands
    this.reapplyPendingCommands();

    return this.localState;
  }

  /**
   * Get current local state (with predictions applied)
   */
  public getLocalState(): BattleState | null {
    return this.localState ? this.deepClone(this.localState) : null;
  }

  /**
   * Get last confirmed server state
   */
  public getServerState(): BattleState | null {
    return this.lastServerState ? this.deepClone(this.lastServerState) : null;
  }

  /**
   * Get number of pending commands
   */
  public getPendingCommandCount(): number {
    return this.pendingCommands.size;
  }

  /**
   * Clear all pending commands
   */
  public clearPendingCommands(): void {
    this.pendingCommands.clear();
  }

  /**
   * Apply command prediction to state
   */
  private applyCommandPrediction(
    state: BattleState,
    playerId: PlayerId,
    command: GameCommand
  ): Partial<BattleState> | null {
    switch (command.type) {
      case 'DEPLOY_CARD':
        return this.predictCardDeployment(state, playerId, command);
      
      case 'FORFEIT':
        return {
          winner: this.getOpponentId(state, playerId)
        };
      
      case 'EMOTE':
        // Emotes don't affect game state
        return null;
      
      default:
        return null;
    }
  }

  /**
   * Predict card deployment
   */
  private predictCardDeployment(
    state: BattleState,
    playerId: PlayerId,
    command: { type: 'DEPLOY_CARD'; cardId: string; position: { x: number; y: number } }
  ): Partial<BattleState> | null {
    const playerState = state.players.find(p => p.playerId === playerId);
    if (!playerState) {
      return null;
    }

    // Find the card in hand
    const card = playerState.hand.find(c => c.id === command.cardId);
    if (!card) {
      return null;
    }

    // Check if player has enough elixir
    if (playerState.elixir < card.elixirCost) {
      return null;
    }

    // Create predicted state changes
    const newElixir = playerState.elixir - card.elixirCost;
    
    // Update player state
    const updatedPlayers: [any, any] = [...state.players] as [any, any];
    const playerIndex = state.players.findIndex(p => p.playerId === playerId);
    
    if (playerIndex !== -1) {
      updatedPlayers[playerIndex] = {
        ...playerState,
        elixir: newElixir,
        // Cycle the hand (simplified - actual implementation would need full deck logic)
        hand: this.cycleHand(playerState)
      };
    }

    return {
      players: updatedPlayers
    };
  }

  /**
   * Cycle the card hand after deployment
   */
  private cycleHand(playerState: any): any[] {
    // Simplified hand cycling - in real implementation would pull from deck
    const newHand = [...playerState.hand];
    // Remove first card and add next from deck
    if (playerState.deck && playerState.deck.length > 0) {
      newHand.shift();
      const nextIndex = playerState.nextCardIndex % playerState.deck.length;
      newHand.push(playerState.deck[nextIndex]);
    }
    return newHand;
  }

  /**
   * Apply server state update to state
   */
  private applyStateUpdate(
    state: BattleState,
    update: StateUpdate
  ): BattleState {
    // Find player states and update elixir
    const updatedPlayers: [any, any] = [...state.players] as [any, any];
    
    if (updatedPlayers[0]) {
      updatedPlayers[0] = {
        ...updatedPlayers[0],
        elixir: update.player1Elixir
      };
    }
    
    if (updatedPlayers[1]) {
      updatedPlayers[1] = {
        ...updatedPlayers[1],
        elixir: update.player2Elixir
      };
    }

    return {
      ...state,
      players: updatedPlayers,
      entities: update.entities,
      timer: update.timer
    };
  }

  /**
   * Calculate divergence between local and server state
   */
  private calculateStateDivergence(
    localState: BattleState,
    serverState: BattleState
  ): number {
    let divergence = 0;

    // Compare entity counts
    const entityCountDiff = Math.abs(
      localState.entities.length - serverState.entities.length
    );
    divergence += entityCountDiff * 0.1;

    // Compare entity positions
    const positionDivergence = this.compareEntityPositions(
      localState.entities,
      serverState.entities
    );
    divergence += positionDivergence;

    // Compare player elixir
    for (let i = 0; i < 2; i++) {
      const elixirDiff = Math.abs(
        localState.players[i].elixir - serverState.players[i].elixir
      );
      divergence += elixirDiff * 0.05;
    }

    return divergence;
  }

  /**
   * Compare entity positions between states
   */
  private compareEntityPositions(
    localEntities: Entity[],
    serverEntities: Entity[]
  ): number {
    let totalDivergence = 0;
    let matchedEntities = 0;

    for (const localEntity of localEntities) {
      const serverEntity = serverEntities.find(e => e.id === localEntity.id);
      if (serverEntity) {
        const distance = Math.sqrt(
          Math.pow(localEntity.position.x - serverEntity.position.x, 2) +
          Math.pow(localEntity.position.y - serverEntity.position.y, 2)
        );
        totalDivergence += distance;
        matchedEntities++;
      }
    }

    return matchedEntities > 0 ? totalDivergence / matchedEntities : 0;
  }

  /**
   * Perform full reconciliation
   */
  private performReconciliation(): BattleState {
    if (!this.lastServerState) {
      throw new Error('No server state available for reconciliation');
    }

    // Start with server state
    let reconciledState = this.deepClone(this.lastServerState);

    // Reapply all pending commands
    for (const [_, pending] of this.pendingCommands) {
      const prediction = this.applyCommandPrediction(
        reconciledState,
        this.getPlayerIdFromCommand(reconciledState, pending.command),
        pending.command
      );

      if (prediction) {
        reconciledState = {
          ...reconciledState,
          ...prediction
        };
      }
    }

    this.localState = reconciledState;
    return reconciledState;
  }

  /**
   * Reapply pending commands to current state
   */
  private reapplyPendingCommands(): void {
    if (!this.localState) {
      return;
    }

    for (const [_, pending] of this.pendingCommands) {
      const prediction = this.applyCommandPrediction(
        this.localState,
        this.getPlayerIdFromCommand(this.localState, pending.command),
        pending.command
      );

      if (prediction) {
        this.localState = {
          ...this.localState,
          ...prediction
        };
      }
    }
  }

  /**
   * Remove commands that have been confirmed by server
   */
  private removeConfirmedCommands(serverTimestamp: number): void {
    const toRemove: number[] = [];

    for (const [seq, pending] of this.pendingCommands) {
      // If command was sent before or at this server update, consider it confirmed
      if (pending.timestamp <= serverTimestamp) {
        toRemove.push(seq);
      }
    }

    for (const seq of toRemove) {
      this.pendingCommands.delete(seq);
    }
  }

  /**
   * Clean up commands that have timed out
   */
  private cleanupTimedOutCommands(): void {
    const now = Date.now();
    const toRemove: number[] = [];

    for (const [seq, pending] of this.pendingCommands) {
      if (now - pending.timestamp > this.config.commandTimeout) {
        toRemove.push(seq);
      }
    }

    for (const seq of toRemove) {
      this.pendingCommands.delete(seq);
    }
  }

  /**
   * Get opponent player ID
   */
  private getOpponentId(state: BattleState, playerId: PlayerId): PlayerId {
    return state.players[0].playerId === playerId
      ? state.players[1].playerId
      : state.players[0].playerId;
  }

  /**
   * Get player ID from command context
   */
  private getPlayerIdFromCommand(
    state: BattleState,
    command: GameCommand
  ): PlayerId {
    // In a real implementation, this would be tracked separately
    // For now, assume it's the first player
    return state.players[0].playerId;
  }

  /**
   * Deep clone an object
   */
  private deepClone<T>(obj: T): T {
    return JSON.parse(JSON.stringify(obj));
  }
}
