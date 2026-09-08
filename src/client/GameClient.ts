/**
 * Game Client
 * 
 * Client-side application that integrates:
 * - WebSocketClient for network communication
 * - BattlefieldRenderer for visualization
 * - UIComponents for user interface
 * - VisualEffects for animations
 * - AudioSystem for sound
 * 
 * This is the main client entry point that wires all client systems together.
 */

import { WebSocketClient, NetworkError } from '../network/WebSocketClient.js';
import { PredictionReconciliation } from '../network/PredictionReconciliation.js';
import { BattlefieldRenderer, RenderContext } from '../rendering/BattlefieldRenderer.js';
import { UIComponents, UIContext } from '../ui/UIComponents.js';
import { VisualEffects, EffectContext } from '../effects/VisualEffects.js';
import { AudioSystem, AudioContext } from '../audio/AudioSystem.js';
import { BattleState, BattleResult } from '../types/battle.js';
import { GameCommand } from '../types/commands.js';
import { PlayerId, BattleId } from '../types/common.js';
import { Card } from '../types/card.js';
import { Vector2 } from '../types/common.js';

/**
 * User-facing error message handler
 */
export type UserErrorHandler = (title: string, message: string, severity: 'error' | 'warning' | 'info') => void;

/**
 * Client configuration
 */
export interface GameClientConfig {
  serverUrl: string;
  playerId: PlayerId;
  renderContext: RenderContext;
  uiContext: UIContext;
  effectContext: EffectContext;
  audioContext: AudioContext;
  enablePrediction?: boolean;
  onUserError?: UserErrorHandler;
}

/**
 * Client state
 */
enum ClientState {
  DISCONNECTED = 'DISCONNECTED',
  CONNECTING = 'CONNECTING',
  CONNECTED = 'CONNECTED',
  IN_MATCHMAKING = 'IN_MATCHMAKING',
  IN_BATTLE = 'IN_BATTLE'
}

/**
 * Game Client
 * 
 * Manages the complete client-side game experience
 */
export class GameClient {
  private config: GameClientConfig;
  private wsClient: WebSocketClient;
  private renderer: BattlefieldRenderer;
  private ui: UIComponents;
  private effects: VisualEffects;
  private audio: AudioSystem;
  
  private state: ClientState = ClientState.DISCONNECTED;
  private currentBattleId: BattleId | null = null;
  private currentBattleState: BattleState | null = null;
  private playerDeck: Card[] = [];
  private userErrorHandler?: UserErrorHandler;
  
  private renderLoopId: number | null = null;
  private lastRenderTime: number = 0;

  constructor(config: GameClientConfig) {
    this.config = config;
    this.userErrorHandler = config.onUserError;

    // Initialize network client
    this.wsClient = new WebSocketClient({
      url: config.serverUrl,
      enablePrediction: config.enablePrediction ?? true,
      reconnectAttempts: 5,
      reconnectDelay: 2000
    });

    // Initialize rendering systems
    this.renderer = new BattlefieldRenderer(config.renderContext);
    this.ui = new UIComponents(config.uiContext);
    this.effects = new VisualEffects(config.effectContext);
    this.audio = new AudioSystem(config.audioContext);

    // Set player ID
    this.wsClient.setPlayerId(config.playerId);

    this.setupNetworkHandlers();
    this.setupUIHandlers();
  }

  /**
   * Set up network event handlers
   */
  private setupNetworkHandlers(): void {
    // Server tells us our assigned player ID on connect
    this.wsClient.onPlayerConnected((assignedId) => {
      this.config.playerId = assignedId;
      this.wsClient.setPlayerId(assignedId);
      console.log(`Server assigned player ID: ${assignedId}`);
    });

    // Connection state changes
    this.wsClient.onConnectionStateChange((state) => {
      console.log(`Connection state: ${state}`);
      
      if (state === 'CONNECTED') {
        this.state = ClientState.CONNECTED;
        console.log('Connected to server');
        this.showUserMessage('Connected', 'Successfully connected to game server', 'info');
      } else if (state === 'DISCONNECTED') {
        this.state = ClientState.DISCONNECTED;
        console.log('Disconnected from server');
        this.showUserMessage('Disconnected', 'Connection to server lost', 'warning');
      } else if (state === 'RECONNECTING') {
        console.log('Reconnecting...');
        this.showUserMessage('Reconnecting', 'Attempting to reconnect to server...', 'info');
      }
    });

    // Battle start
    this.wsClient.onBattleStart((battleState) => {
      console.log(`Battle started: ${battleState.battleId}`);
      this.handleBattleStart(battleState);
    });

    // State updates
    this.wsClient.onStateUpdate((_battleId, update) => {
      this.handleStateUpdate(update);
    });

    // Battle end
    this.wsClient.onBattleEnd((result) => {
      console.log(`Battle ended:`, result);
      this.handleBattleEnd(result);
    });

    // Errors
    this.wsClient.onError((error) => {
      if (typeof error === 'string') {
        this.showUserMessage('Server Error', error, 'error');
      } else {
        console.error('Network error:', error);
        this.handleNetworkError(error);
      }
    });

    // Player disconnect/reconnect
    this.wsClient.onPlayerDisconnect((playerId) => {
      console.log(`Player ${playerId} disconnected`);
      this.showUserMessage('Opponent Disconnected', 'Your opponent has disconnected. Waiting for reconnection...', 'warning');
    });

    this.wsClient.onPlayerReconnect((playerId) => {
      console.log(`Player ${playerId} reconnected`);
      this.showUserMessage('Opponent Reconnected', 'Your opponent has reconnected. Battle continues!', 'info');
    });
  }

  /**
   * Set up UI event handlers
   */
  private setupUIHandlers(): void {
    // UI event handlers would be set up here
    // For now, these are placeholders as the UI system is still being developed
    
    // Card deployment would be handled through direct method calls
    // this.ui.onCardDeploy((cardIndex: number, position: Vector2) => {
    //   this.handleCardDeploy(cardIndex, position);
    // });
  }

  /**
   * Connect to server
   */
  public async connect(): Promise<void> {
    this.state = ClientState.CONNECTING;
    this.wsClient.connect();
    
    // Wait for connection
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Connection timeout'));
      }, 10000);

      const checkConnection = () => {
        if (this.wsClient.isConnected()) {
          clearTimeout(timeout);
          resolve();
        } else {
          setTimeout(checkConnection, 100);
        }
      };

      checkConnection();
    });
  }

  /**
   * Disconnect from server
   */
  public disconnect(): void {
    this.wsClient.disconnect();
    this.stopRenderLoop();
    this.state = ClientState.DISCONNECTED;
  }

  /**
   * Join matchmaking queue
   */
  public joinMatchmaking(): void {
    if (this.state !== ClientState.CONNECTED) {
      console.log('Not connected to server');
      return;
    }

    if (this.wsClient.joinMatchmaking()) {
      this.state = ClientState.IN_MATCHMAKING;
      console.log('Searching for opponent...');
    }
  }

  /**
   * Leave matchmaking queue
   */
  public leaveMatchmaking(): void {
    if (this.state === ClientState.IN_MATCHMAKING) {
      this.wsClient.leaveMatchmaking();
      this.state = ClientState.CONNECTED;
    }
  }

  /**
   * Set player deck
   */
  public setDeck(deck: Card[]): void {
    if (deck.length !== 8) {
      throw new Error('Deck must contain exactly 8 cards');
    }
    this.playerDeck = deck;
  }

  /**
   * Handle battle start
   */
  private handleBattleStart(battleState: BattleState): void {
    this.state = ClientState.IN_BATTLE;
    this.currentBattleId = battleState.battleId;
    this.currentBattleState = battleState;

    console.log('Battle initialized on client');

    // Start render loop
    this.startRenderLoop();
  }

  /**
   * Handle state update from server
   */
  private handleStateUpdate(update: any): void {
    if (!this.currentBattleState) {
      return;
    }

    // Update battle state
    this.currentBattleState.entities = update.entities;
    this.currentBattleState.timer = update.timer;

    // Update elixir and hand for each player by matching player ID
    const p0 = this.currentBattleState.players[0];
    const p1 = this.currentBattleState.players[1];

    p0.elixir = update.player1Elixir;
    if (update.player1Hand) p0.hand = update.player1Hand;
    p1.elixir = update.player2Elixir;
    if (update.player2Hand) p1.hand = update.player2Hand;

    // Process game events for effects and audio
    if (update.events) {
      this.processGameEvents(update.events);
    }
  }

  /**
   * Process game events for visual and audio feedback
   */
  private processGameEvents(events: any[]): void {
    for (const event of events) {
      switch (event.type) {
        case 'ENTITY_SPAWNED':
          console.log('Entity spawned:', event.entity.type);
          break;

        case 'ENTITY_DIED':
          console.log('Entity died:', event.entityId);
          break;

        case 'TOWER_DESTROYED':
          console.log('Tower destroyed:', event.towerId);
          break;

        case 'DAMAGE_DEALT':
          console.log('Damage dealt:', event.damage);
          break;
      }
    }
  }

  /**
   * Handle battle end
   */
  private handleBattleEnd(result: BattleResult): void {
    this.state = ClientState.CONNECTED;
    this.currentBattleId = null;

    // Stop render loop
    this.stopRenderLoop();

    // Log result
    const isWinner = result.winner === this.config.playerId;
    console.log('Battle ended:', isWinner ? 'Victory!' : 'Defeat', result);
  }

  /**
   * Deploy a card from hand at a position
   */
  public deployCard(cardIndex: number, position: Vector2): void {
    this.handleCardDeploy(cardIndex, position);
  }

  /**
   * Forfeit current battle
   */
  public forfeitBattle(): void {
    this.forfeit();
  }

  /**
   * Handle card deployment
   */
  private handleCardDeploy(cardIndex: number, position: Vector2): void {
    if (!this.currentBattleId || !this.currentBattleState) {
      this.showUserMessage('Cannot Deploy', 'No active battle', 'warning');
      return;
    }

    // Get player state
    const playerState = this.currentBattleState.players.find(
      p => p.playerId === this.config.playerId
    );

    if (!playerState) {
      this.showUserMessage('Cannot Deploy', 'Player state not found', 'error');
      return;
    }

    // Get card from hand
    const card = playerState.hand[cardIndex];
    if (!card) {
      this.showUserMessage('Cannot Deploy', 'Invalid card selection', 'warning');
      return;
    }

    // Check elixir
    if (playerState.elixir < card.elixirCost) {
      this.showUserMessage(
        'Insufficient Elixir',
        `Need ${card.elixirCost} elixir, have ${playerState.elixir}`,
        'warning'
      );
      return;
    }

    // Send deployment command
    const command: GameCommand = {
      type: 'DEPLOY_CARD',
      cardId: card.id,
      position
    };

    const success = this.wsClient.sendCommand(
      this.currentBattleId,
      command,
      this.config.playerId
    );

    if (!success) {
      this.showUserMessage(
        'Deployment Failed',
        'Failed to send deployment command to server',
        'error'
      );
    }
  }

  /**
   * Forfeit current battle
   */
  private forfeit(): void {
    if (!this.currentBattleId) {
      return;
    }

    const command: GameCommand = {
      type: 'FORFEIT'
    };

    this.wsClient.sendCommand(
      this.currentBattleId,
      command,
      this.config.playerId
    );
  }

  /**
   * Start render loop
   */
  private startRenderLoop(): void {
    if (this.renderLoopId !== null) {
      return;
    }

    this.lastRenderTime = performance.now();

    const renderFrame = (timestamp: number) => {
      const deltaTime = (timestamp - this.lastRenderTime) / 1000;
      this.lastRenderTime = timestamp;

      this.render(deltaTime);

      this.renderLoopId = requestAnimationFrame(renderFrame);
    };

    this.renderLoopId = requestAnimationFrame(renderFrame);
  }

  /**
   * Stop render loop
   */
  private stopRenderLoop(): void {
    if (this.renderLoopId !== null) {
      cancelAnimationFrame(this.renderLoopId);
      this.renderLoopId = null;
    }
  }

  /**
   * Render frame
   */
  private render(deltaTime: number): void {
    if (!this.currentBattleState) {
      return;
    }

    // Render battlefield
    this.renderer.render(this.currentBattleState);

    // Draw HUD overlay (elixir + timer)
    const ctx = this.config.renderContext as any;
    if (typeof ctx.drawHUD === 'function') {
      const p = this.currentBattleState.players;
      const myIdx = p[0].playerId === this.config.playerId ? 0 : 1;
      ctx.drawHUD(p[myIdx].elixir, p[1 - myIdx].elixir, this.currentBattleState.timer);
    }

    // Update effects
    this.effects.update(deltaTime);
  }

  /**
   * Get current state
   */
  public getState(): ClientState {
    return this.state;
  }

  public getPlayerId(): PlayerId {
    return this.config.playerId;
  }

  /**
   * Check if in battle
   */
  public isInBattle(): boolean {
    return this.state === ClientState.IN_BATTLE;
  }

  /**
   * Get current battle state
   */
  public getBattleState(): BattleState | null {
    return this.currentBattleState;
  }

  /**
   * Handle network errors and display user-friendly messages
   */
  private handleNetworkError(error: NetworkError): void {
    switch (error.code) {
      case 'CONNECTION_FAILED':
        this.showUserMessage(
          'Connection Failed',
          'Unable to connect to game server. Please check your internet connection.',
          'error'
        );
        break;

      case 'CONNECTION_LOST':
        this.showUserMessage(
          'Connection Lost',
          'Lost connection to server. Attempting to reconnect...',
          'warning'
        );
        break;

      case 'RECONNECT_FAILED':
        this.showUserMessage(
          'Reconnection Failed',
          `Failed to reconnect after ${error.details?.maxAttempts || 3} attempts. Please restart the game.`,
          'error'
        );
        break;

      case 'MESSAGE_SEND_FAILED':
        this.showUserMessage(
          'Action Failed',
          'Failed to send action to server. Please try again.',
          'warning'
        );
        break;

      case 'MESSAGE_PARSE_FAILED':
        this.showUserMessage(
          'Communication Error',
          'Received invalid data from server. Connection may be unstable.',
          'warning'
        );
        break;

      case 'DESYNC_DETECTED':
        this.showUserMessage(
          'Synchronization Issue',
          'Game state mismatch detected. Synchronizing with server...',
          'info'
        );
        break;

      case 'TIMEOUT':
        this.showUserMessage(
          'Connection Timeout',
          'Server is not responding. Please check your connection.',
          'error'
        );
        break;

      default:
        this.showUserMessage(
          'Network Error',
          error.message || 'An unknown network error occurred.',
          'error'
        );
    }
  }

  /**
   * Show user-facing error message
   */
  private showUserMessage(title: string, message: string, severity: 'error' | 'warning' | 'info'): void {
    if (this.userErrorHandler) {
      this.userErrorHandler(title, message, severity);
    } else {
      // Fallback to console if no handler provided
      const logMethod = severity === 'error' ? console.error : severity === 'warning' ? console.warn : console.log;
      logMethod(`[${title}] ${message}`);
    }
  }
}
