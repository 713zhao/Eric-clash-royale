/**
 * WebSocket client for real-time game communication
 * 
 * Connects to the game server via WebSocket, sends player commands,
 * and receives state updates for client-side rendering.
 * 
 * Includes client-side prediction and reconciliation for responsive gameplay.
 * 
 * Validates: Requirements 12.1, 12.2, 12.3, 12.4
 */

import { ClientMessage, ServerMessage, GameCommand, StateUpdate } from '../types/commands.js';
import { BattleId, PlayerId } from '../types/common.js';
import { BattleState, BattleResult } from '../types/battle.js';
import { PredictionReconciliation, PredictionConfig } from './PredictionReconciliation.js';

/**
 * Network error codes
 */
export enum NetworkErrorCode {
  CONNECTION_FAILED = 'CONNECTION_FAILED',
  CONNECTION_LOST = 'CONNECTION_LOST',
  RECONNECT_FAILED = 'RECONNECT_FAILED',
  MESSAGE_SEND_FAILED = 'MESSAGE_SEND_FAILED',
  MESSAGE_PARSE_FAILED = 'MESSAGE_PARSE_FAILED',
  DESYNC_DETECTED = 'DESYNC_DETECTED',
  TIMEOUT = 'TIMEOUT'
}

/**
 * Network error with detailed information
 */
export interface NetworkError {
  code: NetworkErrorCode;
  message: string;
  details?: {
    attemptNumber?: number;
    maxAttempts?: number;
    lastError?: string;
  };
}

/**
 * WebSocket client configuration
 */
export interface WebSocketClientConfig {
  url: string;
  reconnectAttempts?: number;
  reconnectDelay?: number; // milliseconds
  predictionConfig?: PredictionConfig;
  enablePrediction?: boolean;
  connectionTimeout?: number; // milliseconds
}

/**
 * Connection state
 */
export enum ConnectionState {
  DISCONNECTED = 'DISCONNECTED',
  CONNECTING = 'CONNECTING',
  CONNECTED = 'CONNECTED',
  RECONNECTING = 'RECONNECTING'
}

/**
 * State update handler callback
 */
export type StateUpdateHandler = (battleId: BattleId, update: StateUpdate) => void;

/**
 * Battle start handler callback
 */
export type BattleStartHandler = (battleState: BattleState) => void;

/**
 * Battle end handler callback
 */
export type BattleEndHandler = (result: BattleResult) => void;

/**
 * Error handler callback - receives either a plain string message or a NetworkError object
 */
export type ErrorHandler = (error: NetworkError | string) => void;

/**
 * Connection state change handler callback
 */
export type ConnectionStateHandler = (state: ConnectionState) => void;

/**
 * Player disconnection handler callback
 */
export type PlayerDisconnectHandler = (playerId: PlayerId, waitingForReconnect: boolean) => void;

/**
 * Player reconnection handler callback
 */
export type PlayerReconnectHandler = (playerId: PlayerId) => void;

/**
 * Battle state sync handler callback
 */
export type BattleStateSyncHandler = (battleState: BattleState) => void;

/**
 * WebSocket client for game communication
 */
export class WebSocketClient {
  private config: WebSocketClientConfig;
  private socket: WebSocket | null;
  private connectionState: ConnectionState;
  private reconnectAttempt: number;
  private reconnectTimeout: NodeJS.Timeout | null;
  private predictionSystem: PredictionReconciliation | null;
  private currentPlayerId: PlayerId | null;
  private enablePrediction: boolean;

  // Event handlers
  private stateUpdateHandler?: StateUpdateHandler;
  private battleStartHandler?: BattleStartHandler;
  private battleEndHandler?: BattleEndHandler;
  private errorHandler?: ErrorHandler;
  private connectionStateHandler?: ConnectionStateHandler;
  private playerDisconnectHandler?: PlayerDisconnectHandler;
  private playerReconnectHandler?: PlayerReconnectHandler;
  private battleStateSyncHandler?: BattleStateSyncHandler;
  private playerConnectedHandler?: (playerId: PlayerId) => void;

  constructor(config: WebSocketClientConfig) {
    this.config = {
      reconnectAttempts: 3,
      reconnectDelay: 2000,
      enablePrediction: true,
      connectionTimeout: 10000,
      ...config
    };
    this.socket = null;
    this.connectionState = ConnectionState.DISCONNECTED;
    this.reconnectAttempt = 0;
    this.reconnectTimeout = null;
    this.predictionSystem = null;
    this.currentPlayerId = null;
    this.enablePrediction = this.config.enablePrediction ?? true;

    // Initialize prediction system if enabled
    if (this.enablePrediction) {
      this.predictionSystem = new PredictionReconciliation(
        this.config.predictionConfig
      );
    }
  }

  /**
   * Connect to the WebSocket server
   */
  public connect(): void {
    if (this.connectionState === ConnectionState.CONNECTED || 
        this.connectionState === ConnectionState.CONNECTING) {
      return;
    }

    this.setConnectionState(ConnectionState.CONNECTING);

    try {
      this.socket = new WebSocket(this.config.url);
      this.setupSocketHandlers();
    } catch (error) {
      this.handleConnectionError(error);
    }
  }

  /**
   * Disconnect from the WebSocket server
   */
  public disconnect(): void {
    this.clearReconnectTimeout();
    
    // Set state to DISCONNECTED first to prevent handleClose from triggering reconnect
    this.setConnectionState(ConnectionState.DISCONNECTED);

    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
  }

  /**
   * Send a command to the server with client-side prediction
   */
  public sendCommand(battleId: BattleId, command: GameCommand, playerId?: PlayerId): boolean {
    if (!this.isConnected()) {
      console.warn('Cannot send command: not connected');
      if (this.errorHandler) {
        this.errorHandler({
          code: NetworkErrorCode.CONNECTION_LOST,
          message: 'Cannot send command: not connected to server'
        });
      }
      return false;
    }

    // Apply client-side prediction if enabled
    if (this.enablePrediction && this.predictionSystem && playerId) {
      try {
        this.predictionSystem.predictCommand(playerId, command);
        
        // Notify handler with predicted state
        const predictedState = this.predictionSystem.getLocalState();
        if (predictedState && this.stateUpdateHandler) {
          // Create a synthetic state update for immediate feedback
          const syntheticUpdate: StateUpdate = {
            timestamp: Date.now(),
            entities: predictedState.entities,
            player1Elixir: predictedState.players[0].elixir,
            player2Elixir: predictedState.players[1].elixir,
            timer: predictedState.timer,
            events: []
          };
          this.stateUpdateHandler(battleId, syntheticUpdate);
        }
      } catch (error) {
        console.error('Prediction error:', error);
        if (this.errorHandler) {
          this.errorHandler({
            code: NetworkErrorCode.DESYNC_DETECTED,
            message: 'Client-side prediction failed',
            details: {
              lastError: error instanceof Error ? error.message : 'Unknown error'
            }
          });
        }
        // Continue to send command even if prediction fails
      }
    }

    const message: ClientMessage = {
      type: 'GAME_COMMAND',
      battleId,
      command
    };

    const sent = this.sendMessage(message);
    if (!sent && this.errorHandler) {
      this.errorHandler({
        code: NetworkErrorCode.MESSAGE_SEND_FAILED,
        message: 'Failed to send command to server'
      });
    }
    return sent;
  }

  /**
   * Join matchmaking queue
   */
  public joinMatchmaking(): boolean {
    if (!this.isConnected()) {
      console.warn('Cannot join matchmaking: not connected');
      return false;
    }

    const message: ClientMessage = {
      type: 'JOIN_MATCHMAKING'
    };

    return this.sendMessage(message);
  }

  /**
   * Leave matchmaking queue
   */
  public leaveMatchmaking(): boolean {
    if (!this.isConnected()) {
      console.warn('Cannot leave matchmaking: not connected');
      return false;
    }

    const message: ClientMessage = {
      type: 'LEAVE_MATCHMAKING'
    };

    return this.sendMessage(message);
  }

  /**
   * Load a replay
   */
  public loadReplay(replayId: string): boolean {
    if (!this.isConnected()) {
      console.warn('Cannot load replay: not connected');
      return false;
    }

    const message: ClientMessage = {
      type: 'LOAD_REPLAY',
      replayId
    };

    return this.sendMessage(message);
  }

  /**
   * Check if client is connected
   */
  public isConnected(): boolean {
    return this.connectionState === ConnectionState.CONNECTED &&
           this.socket !== null &&
           this.socket.readyState === WebSocket.OPEN;
  }

  /**
   * Get current connection state
   */
  public getConnectionState(): ConnectionState {
    return this.connectionState;
  }

  /**
   * Set state update handler
   */
  public onStateUpdate(handler: StateUpdateHandler): void {
    this.stateUpdateHandler = handler;
  }

  /**
   * Set battle start handler
   */
  public onBattleStart(handler: BattleStartHandler): void {
    this.battleStartHandler = handler;
  }

  /**
   * Set battle end handler
   */
  public onBattleEnd(handler: BattleEndHandler): void {
    this.battleEndHandler = handler;
  }

  /**
   * Set error handler
   */
  public onError(handler: ErrorHandler): void {
    this.errorHandler = handler;
  }

  /**
   * Set connection state change handler
   */
  public onConnectionStateChange(handler: ConnectionStateHandler): void {
    this.connectionStateHandler = handler;
  }

  /**
   * Set player disconnect handler
   */
  public onPlayerDisconnect(handler: PlayerDisconnectHandler): void {
    this.playerDisconnectHandler = handler;
  }

  /**
   * Set player reconnect handler
   */
  public onPlayerReconnect(handler: PlayerReconnectHandler): void {
    this.playerReconnectHandler = handler;
  }

  /**
   * Set battle state sync handler
   */
  public onBattleStateSync(handler: BattleStateSyncHandler): void {
    this.battleStateSyncHandler = handler;
  }

  public onPlayerConnected(handler: (playerId: PlayerId) => void): void {
    this.playerConnectedHandler = handler;
  }

  /**
   * Set current player ID for prediction system
   */
  public setPlayerId(playerId: PlayerId): void {
    this.currentPlayerId = playerId;
  }

  /**
   * Get current player ID
   */
  public getPlayerId(): PlayerId | null {
    return this.currentPlayerId;
  }

  /**
   * Get prediction system (for advanced usage)
   */
  public getPredictionSystem(): PredictionReconciliation | null {
    return this.predictionSystem;
  }

  /**
   * Get predicted local state
   */
  public getLocalState(): BattleState | null {
    return this.predictionSystem?.getLocalState() ?? null;
  }

  /**
   * Get last confirmed server state
   */
  public getServerState(): BattleState | null {
    return this.predictionSystem?.getServerState() ?? null;
  }

  /**
   * Set up WebSocket event handlers
   */
  private setupSocketHandlers(): void {
    if (!this.socket) return;

    this.socket.onopen = () => {
      this.handleOpen();
    };

    this.socket.onmessage = (event: MessageEvent) => {
      this.handleMessage(event);
    };

    this.socket.onerror = (event: Event) => {
      this.handleError(event);
    };

    this.socket.onclose = (event: CloseEvent) => {
      this.handleClose(event);
    };
  }

  /**
   * Handle WebSocket open event
   */
  private handleOpen(): void {
    this.setConnectionState(ConnectionState.CONNECTED);
    this.clearReconnectTimeout();
  }

  /**
   * Handle incoming message from server
   */
  private handleMessage(event: any): void {
    try {
      const message = this.deserializeMessage(event.data);
      this.processServerMessage(message);
    } catch (error) {
      console.error('Failed to process server message:', error);
      if (this.errorHandler) {
        this.errorHandler({
          code: NetworkErrorCode.MESSAGE_PARSE_FAILED,
          message: 'Failed to parse server message',
          details: {
            lastError: error instanceof Error ? error.message : 'Unknown error'
          }
        });
      }
    }
  }

  /**
   * Handle WebSocket error event
   */
  private handleError(event: any): void {
    console.error('WebSocket error:', event);
  }

  /**
   * Handle WebSocket close event
   */
  private handleClose(event: any): void {
    this.socket = null;
    
    if (this.connectionState === ConnectionState.CONNECTED ||
        this.connectionState === ConnectionState.RECONNECTING) {
      this.attemptReconnect();
    } else {
      this.setConnectionState(ConnectionState.DISCONNECTED);
    }
  }

  /**
   * Handle connection error
   */
  private handleConnectionError(error: unknown): void {
    console.error('Connection error:', error);
    if (this.errorHandler) {
      this.errorHandler({
        code: NetworkErrorCode.CONNECTION_FAILED,
        message: 'Failed to connect to server',
        details: {
          lastError: error instanceof Error ? error.message : 'Unknown error'
        }
      });
    }
    this.attemptReconnect();
  }

  /**
   * Attempt to reconnect to the server
   */
  private attemptReconnect(): void {
    const maxAttempts = this.config.reconnectAttempts || 3;
    
    if (this.reconnectAttempt >= maxAttempts) {
      this.setConnectionState(ConnectionState.DISCONNECTED);
      if (this.errorHandler) {
        this.errorHandler({
          code: NetworkErrorCode.RECONNECT_FAILED,
          message: 'Failed to reconnect after maximum attempts',
          details: {
            attemptNumber: this.reconnectAttempt,
            maxAttempts
          }
        });
      }
      return;
    }

    this.reconnectAttempt++;
    this.setConnectionState(ConnectionState.RECONNECTING);

    const delay = this.config.reconnectDelay || 2000;
    this.reconnectTimeout = setTimeout(() => {
      console.log(`Reconnection attempt ${this.reconnectAttempt}/${maxAttempts}`);
      this.connect();
    }, delay);
  }

  /**
   * Clear reconnect timeout
   */
  private clearReconnectTimeout(): void {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
  }

  /**
   * Set connection state and notify handler
   */
  private setConnectionState(state: ConnectionState): void {
    this.connectionState = state;
    
    if (this.connectionStateHandler) {
      this.connectionStateHandler(state);
    }
  }

  /**
   * Send message to server
   */
  private sendMessage(message: ClientMessage): boolean {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      return false;
    }

    try {
      const serialized = this.serializeMessage(message);
      this.socket.send(serialized);
      return true;
    } catch (error) {
      console.error('Failed to send message:', error);
      if (this.errorHandler) {
        this.errorHandler({
          code: NetworkErrorCode.MESSAGE_SEND_FAILED,
          message: 'Failed to send message to server',
          details: {
            lastError: error instanceof Error ? error.message : 'Unknown error'
          }
        });
      }
      return false;
    }
  }

  /**
   * Serialize outgoing message
   */
  private serializeMessage(message: ClientMessage): string {
    return JSON.stringify(message);
  }

  /**
   * Deserialize incoming message
   */
  private deserializeMessage(data: string): ServerMessage {
    const parsed = JSON.parse(data);
    
    if (!parsed || typeof parsed.type !== 'string') {
      throw new Error('Invalid message structure');
    }

    return parsed as ServerMessage;
  }

  /**
   * Process server message and route to appropriate handler
   */
  private processServerMessage(message: ServerMessage): void {
    switch (message.type) {
      case 'STATE_UPDATE':
        // Reconcile with prediction system if enabled and initialized
        if (this.enablePrediction && this.predictionSystem && this.predictionSystem.getLocalState()) {
          try {
            const reconciledState = this.predictionSystem.reconcile(
              message.battleId,
              message.update
            );

            if (reconciledState && this.stateUpdateHandler) {
              // Send reconciled state to handler
              const reconciledUpdate: StateUpdate = {
                timestamp: message.update.timestamp,
                entities: reconciledState.entities,
                player1Elixir: reconciledState.players[0].elixir,
                player2Elixir: reconciledState.players[1].elixir,
                timer: reconciledState.timer,
                events: message.update.events
              };
              this.stateUpdateHandler(message.battleId, reconciledUpdate);
            }
          } catch (error) {
            console.error('Reconciliation error:', error);
            if (this.errorHandler) {
              this.errorHandler({
                code: NetworkErrorCode.DESYNC_DETECTED,
                message: 'State reconciliation failed, using server state',
                details: {
                  lastError: error instanceof Error ? error.message : 'Unknown error'
                }
              });
            }
            // Fall back to server state
            if (this.stateUpdateHandler) {
              this.stateUpdateHandler(message.battleId, message.update);
            }
          }
        } else {
          // No prediction or not initialized - use server state directly
          if (this.stateUpdateHandler) {
            this.stateUpdateHandler(message.battleId, message.update);
          }
        }
        break;

      case 'BATTLE_START':
        // Initialize prediction system with battle state
        if (this.enablePrediction && this.predictionSystem) {
          this.predictionSystem.initialize(message.battleState);
        }

        if (this.battleStartHandler) {
          this.battleStartHandler(message.battleState);
        }
        break;

      case 'BATTLE_END':
        // Clear prediction system
        if (this.enablePrediction && this.predictionSystem) {
          this.predictionSystem.clearPendingCommands();
        }

        if (this.battleEndHandler) {
          this.battleEndHandler(message.result);
        }
        break;

      case 'ERROR':
        if (this.errorHandler) {
          // Pass the plain message string for server-sent errors
          this.errorHandler(message.message);
        }
        break;

      case 'PLAYER_DISCONNECTED':
        if (this.playerDisconnectHandler) {
          this.playerDisconnectHandler(message.playerId, message.waitingForReconnect);
        }
        break;

      case 'PLAYER_RECONNECTED':
        if (this.playerReconnectHandler) {
          this.playerReconnectHandler(message.playerId);
        }
        break;

      case 'BATTLE_STATE_SYNC':
        // Resync prediction system with authoritative server state
        if (this.enablePrediction && this.predictionSystem) {
          this.predictionSystem.initialize(message.battleState);
        }

        if (this.battleStateSyncHandler) {
          this.battleStateSyncHandler(message.battleState);
        }
        break;

      case 'PLAYER_CONNECTED':
        // Server assigned us this ID — update our local player ID
        this.currentPlayerId = message.playerId;
        if (this.playerConnectedHandler) {
          this.playerConnectedHandler(message.playerId);
        }
        break;

      case 'MATCHMAKING_STATUS':
        // Handle matchmaking status if needed
        break;

      default:
        console.warn('Unknown message type:', (message as any).type);
    }
  }
}
