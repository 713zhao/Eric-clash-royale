/**
 * UI Components System
 * 
 * Provides framework-agnostic UI component abstractions for the game interface.
 * This can be implemented with any frontend framework (React, Vue, Canvas, etc.)
 * 
 * Requirements: 3.3, 14.3
 */

import { Card } from '../types/card.js';
import { Vector2, Zone } from '../types/common.js';

/**
 * Elixir bar state
 */
export interface ElixirBarState {
  current: number;
  max: number;
  regenerationProgress: number; // 0-1, progress to next elixir
}

/**
 * Card hand state
 */
export interface CardHandState {
  cards: Card[]; // Always 4 cards
  selectedCardIndex: number | null;
}

/**
 * Deployment zone state
 */
export interface DeploymentZoneState {
  zone: Zone;
  isHighlighted: boolean;
}

/**
 * Battle timer state
 */
export interface BattleTimerState {
  timeRemaining: number; // seconds
  isOvertime: boolean;
}

/**
 * Audio controls state
 * Requirement 19.5: Independent volume controls for SFX and music
 */
export interface AudioControlsState {
  sfxVolume: number; // 0-1
  musicVolume: number; // 0-1
  enabled: boolean;
}

/**
 * Card drag interaction data
 */
export interface CardDragData {
  cardIndex: number;
  card: Card;
  startPosition: Vector2;
  currentPosition: Vector2;
}

/**
 * UI Context interface - implement this for your chosen UI framework
 */
export interface UIContext {
  // Elixir bar
  renderElixirBar(state: ElixirBarState): void;
  
  // Card hand
  renderCardHand(state: CardHandState): void;
  onCardSelected(cardIndex: number): void;
  onCardDeselected(): void;
  onCardDragStart(cardIndex: number, position: Vector2): void;
  onCardDragMove(position: Vector2): void;
  onCardDragEnd(position: Vector2): void;
  
  // Deployment zone
  renderDeploymentZone(state: DeploymentZoneState): void;
  
  // Battle timer
  renderBattleTimer(state: BattleTimerState): void;
  
  // Audio controls
  // Requirement 19.5: Render volume controls for SFX and music
  renderAudioControls(state: AudioControlsState): void;
  onSFXVolumeChange(volume: number): void;
  onMusicVolumeChange(volume: number): void;
  onAudioToggle(enabled: boolean): void;
  
  // Utility
  clear(): void;
}

/**
 * UI configuration
 */
export interface UIConfig {
  elixirBar: {
    showRegenerationProgress: boolean;
    position: 'top' | 'bottom';
  };
  cardHand: {
    cardSpacing: number;
    enableDragToDeploy: boolean;
  };
  deploymentZone: {
    highlightColor: string;
    showWhenCardSelected: boolean;
  };
  battleTimer: {
    showMilliseconds: boolean;
    overtimeIndicatorColor: string;
  };
  audioControls: {
    showInBattle: boolean;
    position: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
  };
}

/**
 * Default UI configuration
 */
export const DEFAULT_UI_CONFIG: UIConfig = {
  elixirBar: {
    showRegenerationProgress: true,
    position: 'bottom',
  },
  cardHand: {
    cardSpacing: 10,
    enableDragToDeploy: true,
  },
  deploymentZone: {
    highlightColor: '#00FF00',
    showWhenCardSelected: true,
  },
  battleTimer: {
    showMilliseconds: false,
    overtimeIndicatorColor: '#FF0000',
  },
  audioControls: {
    showInBattle: true,
    position: 'top-right',
  },
};

/**
 * UI Components Manager
 * 
 * Orchestrates the rendering of UI components including:
 * - Elixir bar with current count and regeneration progress
 * - Card hand (4 cards) with drag-to-deploy interaction
 * - Deployment zone highlighting when card is selected
 * - Battle timer and overtime indicator
 */
export class UIComponents {
  private context: UIContext;
  private config: UIConfig;
  private currentDrag: CardDragData | null = null;
  private selectedCardIndex: number | null = null;

  constructor(context: UIContext, config: UIConfig = DEFAULT_UI_CONFIG) {
    this.context = context;
    this.config = config;
  }

  /**
   * Render all UI components
   */
  render(
    elixirState: ElixirBarState,
    cardHandState: CardHandState,
    deploymentZoneState: DeploymentZoneState,
    timerState: BattleTimerState,
    audioControlsState?: AudioControlsState
  ): void {
    // Clear previous frame
    this.context.clear();

    // Render elixir bar
    // Requirement 14.3: Display current elixir count and regeneration progress
    this.context.renderElixirBar(elixirState);

    // Render card hand
    // Requirement 3.3: Display 4 cards from player's hand
    this.context.renderCardHand(cardHandState);

    // Render deployment zone if card is selected
    // Requirement 3.3: Highlight valid placement locations when card is selected
    if (this.config.deploymentZone.showWhenCardSelected && cardHandState.selectedCardIndex !== null) {
      this.context.renderDeploymentZone({
        ...deploymentZoneState,
        isHighlighted: true,
      });
    } else {
      this.context.renderDeploymentZone({
        ...deploymentZoneState,
        isHighlighted: false,
      });
    }

    // Render battle timer
    // Requirement 14.3: Display battle timer and overtime indicator
    this.context.renderBattleTimer(timerState);

    // Render audio controls if enabled and state provided
    // Requirement 19.5: Display volume controls for SFX and music
    if (this.config.audioControls.showInBattle && audioControlsState) {
      this.context.renderAudioControls(audioControlsState);
    }
  }

  /**
   * Handle card selection
   * Requirement 3.3: Card selection for deployment
   */
  selectCard(cardIndex: number): void {
    if (cardIndex < 0 || cardIndex >= 4) {
      throw new Error('Card index must be between 0 and 3');
    }

    this.selectedCardIndex = cardIndex;
    this.context.onCardSelected(cardIndex);
  }

  /**
   * Handle card deselection
   */
  deselectCard(): void {
    this.selectedCardIndex = null;
    this.context.onCardDeselected();
  }

  /**
   * Get currently selected card index
   */
  getSelectedCardIndex(): number | null {
    return this.selectedCardIndex;
  }

  /**
   * Start card drag interaction
   * Requirement 3.3: Drag-to-deploy interaction
   */
  startCardDrag(cardIndex: number, card: Card, position: Vector2): void {
    if (cardIndex < 0 || cardIndex >= 4) {
      throw new Error('Card index must be between 0 and 3');
    }

    this.currentDrag = {
      cardIndex,
      card,
      startPosition: position,
      currentPosition: position,
    };

    this.selectedCardIndex = cardIndex;
    this.context.onCardDragStart(cardIndex, position);
  }

  /**
   * Update card drag position
   */
  updateCardDrag(position: Vector2): void {
    if (!this.currentDrag) {
      return;
    }

    this.currentDrag.currentPosition = position;
    this.context.onCardDragMove(position);
  }

  /**
   * End card drag interaction
   * Returns the final position where the card was dropped
   */
  endCardDrag(): Vector2 | null {
    if (!this.currentDrag) {
      return null;
    }

    const finalPosition = this.currentDrag.currentPosition;
    this.context.onCardDragEnd(finalPosition);

    this.currentDrag = null;
    this.selectedCardIndex = null;

    return finalPosition;
  }

  /**
   * Get current drag data
   */
  getCurrentDrag(): CardDragData | null {
    return this.currentDrag ? { ...this.currentDrag } : null;
  }

  /**
   * Check if a card is currently being dragged
   */
  isDragging(): boolean {
    return this.currentDrag !== null;
  }

  /**
   * Handle SFX volume change
   * Requirement 19.5: Allow independent adjustment of SFX volume
   */
  setSFXVolume(volume: number): void {
    if (volume < 0 || volume > 1) {
      throw new Error('Volume must be between 0 and 1');
    }
    this.context.onSFXVolumeChange(volume);
  }

  /**
   * Handle music volume change
   * Requirement 19.5: Allow independent adjustment of music volume
   */
  setMusicVolume(volume: number): void {
    if (volume < 0 || volume > 1) {
      throw new Error('Volume must be between 0 and 1');
    }
    this.context.onMusicVolumeChange(volume);
  }

  /**
   * Handle audio enable/disable toggle
   * Requirement 19.5: Allow enabling/disabling audio
   */
  toggleAudio(enabled: boolean): void {
    this.context.onAudioToggle(enabled);
  }

  /**
   * Update UI configuration
   */
  updateConfig(config: Partial<UIConfig>): void {
    this.config = {
      ...this.config,
      ...config,
      elixirBar: { ...this.config.elixirBar, ...config.elixirBar },
      cardHand: { ...this.config.cardHand, ...config.cardHand },
      deploymentZone: { ...this.config.deploymentZone, ...config.deploymentZone },
      battleTimer: { ...this.config.battleTimer, ...config.battleTimer },
      audioControls: { ...this.config.audioControls, ...config.audioControls },
    };
  }

  /**
   * Get current UI configuration
   */
  getConfig(): UIConfig {
    return JSON.parse(JSON.stringify(this.config));
  }
}
