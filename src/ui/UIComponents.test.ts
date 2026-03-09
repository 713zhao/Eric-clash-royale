/**
 * Unit tests for UI Components System
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  UIComponents,
  UIContext,
  ElixirBarState,
  CardHandState,
  DeploymentZoneState,
  BattleTimerState,
  DEFAULT_UI_CONFIG,
} from './UIComponents.js';
import { Card } from '../types/card.js';
import { CardType, Rarity, TargetType } from '../types/enums.js';
import { Vector2 } from '../types/common.js';

// Mock UI Context
class MockUIContext implements UIContext {
  renderElixirBar = vi.fn();
  renderCardHand = vi.fn();
  onCardSelected = vi.fn();
  onCardDeselected = vi.fn();
  onCardDragStart = vi.fn();
  onCardDragMove = vi.fn();
  onCardDragEnd = vi.fn();
  renderDeploymentZone = vi.fn();
  renderBattleTimer = vi.fn();
  renderAudioControls = vi.fn();
  onSFXVolumeChange = vi.fn();
  onMusicVolumeChange = vi.fn();
  onAudioToggle = vi.fn();
  clear = vi.fn();
}

// Helper function to create test cards
function createTestCard(id: string, name: string, elixirCost: number): Card {
  return {
    id,
    name,
    type: CardType.TROOP,
    rarity: Rarity.COMMON,
    elixirCost,
    level: 1,
    stats: {
      health: 100,
      damage: 10,
      attackSpeed: 1,
      range: 5,
      movementSpeed: 2,
      targetType: TargetType.GROUND,
    },
  };
}

describe('UIComponents', () => {
  let mockContext: MockUIContext;
  let uiComponents: UIComponents;
  let testCards: Card[];

  beforeEach(() => {
    mockContext = new MockUIContext();
    uiComponents = new UIComponents(mockContext);
    testCards = [
      createTestCard('card1', 'Knight', 3),
      createTestCard('card2', 'Archer', 3),
      createTestCard('card3', 'Giant', 5),
      createTestCard('card4', 'Fireball', 4),
    ];
  });

  describe('render', () => {
    it('should render all UI components', () => {
      const elixirState: ElixirBarState = {
        current: 7,
        max: 10,
        regenerationProgress: 0.5,
      };

      const cardHandState: CardHandState = {
        cards: testCards,
        selectedCardIndex: null,
      };

      const deploymentZoneState: DeploymentZoneState = {
        zone: { minX: 0, maxX: 100, minY: 0, maxY: 50 },
        isHighlighted: false,
      };

      const timerState: BattleTimerState = {
        timeRemaining: 180,
        isOvertime: false,
      };

      uiComponents.render(elixirState, cardHandState, deploymentZoneState, timerState);

      expect(mockContext.clear).toHaveBeenCalledTimes(1);
      expect(mockContext.renderElixirBar).toHaveBeenCalledWith(elixirState);
      expect(mockContext.renderCardHand).toHaveBeenCalledWith(cardHandState);
      expect(mockContext.renderDeploymentZone).toHaveBeenCalled();
      expect(mockContext.renderBattleTimer).toHaveBeenCalledWith(timerState);
    });

    it('should highlight deployment zone when card is selected', () => {
      const cardHandState: CardHandState = {
        cards: testCards,
        selectedCardIndex: 0,
      };

      const deploymentZoneState: DeploymentZoneState = {
        zone: { minX: 0, maxX: 100, minY: 0, maxY: 50 },
        isHighlighted: false,
      };

      uiComponents.render(
        { current: 5, max: 10, regenerationProgress: 0 },
        cardHandState,
        deploymentZoneState,
        { timeRemaining: 180, isOvertime: false }
      );

      expect(mockContext.renderDeploymentZone).toHaveBeenCalledWith({
        ...deploymentZoneState,
        isHighlighted: true,
      });
    });

    it('should not highlight deployment zone when no card is selected', () => {
      const cardHandState: CardHandState = {
        cards: testCards,
        selectedCardIndex: null,
      };

      const deploymentZoneState: DeploymentZoneState = {
        zone: { minX: 0, maxX: 100, minY: 0, maxY: 50 },
        isHighlighted: false,
      };

      uiComponents.render(
        { current: 5, max: 10, regenerationProgress: 0 },
        cardHandState,
        deploymentZoneState,
        { timeRemaining: 180, isOvertime: false }
      );

      expect(mockContext.renderDeploymentZone).toHaveBeenCalledWith({
        ...deploymentZoneState,
        isHighlighted: false,
      });
    });
  });

  describe('selectCard', () => {
    it('should select a card by index', () => {
      uiComponents.selectCard(2);

      expect(mockContext.onCardSelected).toHaveBeenCalledWith(2);
      expect(uiComponents.getSelectedCardIndex()).toBe(2);
    });

    it('should throw error for invalid card index (negative)', () => {
      expect(() => uiComponents.selectCard(-1)).toThrow('Card index must be between 0 and 3');
    });

    it('should throw error for invalid card index (too large)', () => {
      expect(() => uiComponents.selectCard(4)).toThrow('Card index must be between 0 and 3');
    });
  });

  describe('deselectCard', () => {
    it('should deselect the currently selected card', () => {
      uiComponents.selectCard(1);
      uiComponents.deselectCard();

      expect(mockContext.onCardDeselected).toHaveBeenCalled();
      expect(uiComponents.getSelectedCardIndex()).toBeNull();
    });
  });

  describe('card drag interaction', () => {
    it('should start card drag', () => {
      const position: Vector2 = { x: 100, y: 200 };
      const card = testCards[0];

      uiComponents.startCardDrag(0, card, position);

      expect(mockContext.onCardDragStart).toHaveBeenCalledWith(0, position);
      expect(uiComponents.isDragging()).toBe(true);
      expect(uiComponents.getSelectedCardIndex()).toBe(0);

      const dragData = uiComponents.getCurrentDrag();
      expect(dragData).not.toBeNull();
      expect(dragData?.cardIndex).toBe(0);
      expect(dragData?.card).toEqual(card);
      expect(dragData?.startPosition).toEqual(position);
      expect(dragData?.currentPosition).toEqual(position);
    });

    it('should throw error for invalid card index when starting drag', () => {
      const position: Vector2 = { x: 100, y: 200 };
      const card = testCards[0];

      expect(() => uiComponents.startCardDrag(-1, card, position)).toThrow(
        'Card index must be between 0 and 3'
      );
      expect(() => uiComponents.startCardDrag(4, card, position)).toThrow(
        'Card index must be between 0 and 3'
      );
    });

    it('should update card drag position', () => {
      const startPosition: Vector2 = { x: 100, y: 200 };
      const newPosition: Vector2 = { x: 150, y: 250 };
      const card = testCards[0];

      uiComponents.startCardDrag(0, card, startPosition);
      uiComponents.updateCardDrag(newPosition);

      expect(mockContext.onCardDragMove).toHaveBeenCalledWith(newPosition);

      const dragData = uiComponents.getCurrentDrag();
      expect(dragData?.currentPosition).toEqual(newPosition);
      expect(dragData?.startPosition).toEqual(startPosition); // Start position unchanged
    });

    it('should do nothing when updating drag without active drag', () => {
      const position: Vector2 = { x: 150, y: 250 };

      uiComponents.updateCardDrag(position);

      expect(mockContext.onCardDragMove).not.toHaveBeenCalled();
    });

    it('should end card drag and return final position', () => {
      const startPosition: Vector2 = { x: 100, y: 200 };
      const finalPosition: Vector2 = { x: 300, y: 400 };
      const card = testCards[0];

      uiComponents.startCardDrag(0, card, startPosition);
      uiComponents.updateCardDrag(finalPosition);
      const result = uiComponents.endCardDrag();

      expect(mockContext.onCardDragEnd).toHaveBeenCalledWith(finalPosition);
      expect(result).toEqual(finalPosition);
      expect(uiComponents.isDragging()).toBe(false);
      expect(uiComponents.getSelectedCardIndex()).toBeNull();
      expect(uiComponents.getCurrentDrag()).toBeNull();
    });

    it('should return null when ending drag without active drag', () => {
      const result = uiComponents.endCardDrag();

      expect(result).toBeNull();
      expect(mockContext.onCardDragEnd).not.toHaveBeenCalled();
    });
  });

  describe('configuration', () => {
    it('should use default configuration', () => {
      const config = uiComponents.getConfig();

      expect(config).toEqual(DEFAULT_UI_CONFIG);
    });

    it('should accept custom configuration', () => {
      const customConfig = {
        elixirBar: {
          showRegenerationProgress: false,
          position: 'top' as const,
        },
        cardHand: {
          cardSpacing: 20,
          enableDragToDeploy: false,
        },
        deploymentZone: {
          highlightColor: '#FF0000',
          showWhenCardSelected: false,
        },
        battleTimer: {
          showMilliseconds: true,
          overtimeIndicatorColor: '#00FF00',
        },
      };

      const customUI = new UIComponents(mockContext, customConfig);
      const config = customUI.getConfig();

      expect(config).toEqual(customConfig);
    });

    it('should update configuration', () => {
      uiComponents.updateConfig({
        elixirBar: {
          showRegenerationProgress: false,
        },
      });

      const config = uiComponents.getConfig();

      expect(config.elixirBar.showRegenerationProgress).toBe(false);
      expect(config.elixirBar.position).toBe(DEFAULT_UI_CONFIG.elixirBar.position);
    });

    it('should not affect deployment zone highlighting when showWhenCardSelected is false', () => {
      uiComponents.updateConfig({
        deploymentZone: {
          showWhenCardSelected: false,
        },
      });

      const cardHandState: CardHandState = {
        cards: testCards,
        selectedCardIndex: 0,
      };

      const deploymentZoneState: DeploymentZoneState = {
        zone: { minX: 0, maxX: 100, minY: 0, maxY: 50 },
        isHighlighted: false,
      };

      uiComponents.render(
        { current: 5, max: 10, regenerationProgress: 0 },
        cardHandState,
        deploymentZoneState,
        { timeRemaining: 180, isOvertime: false }
      );

      expect(mockContext.renderDeploymentZone).toHaveBeenCalledWith({
        ...deploymentZoneState,
        isHighlighted: false,
      });
    });
  });

  describe('Requirements validation', () => {
    it('should satisfy Requirement 3.3: Display 4 cards from hand', () => {
      const cardHandState: CardHandState = {
        cards: testCards,
        selectedCardIndex: null,
      };

      expect(cardHandState.cards.length).toBe(4);

      uiComponents.render(
        { current: 5, max: 10, regenerationProgress: 0 },
        cardHandState,
        { zone: { minX: 0, maxX: 100, minY: 0, maxY: 50 }, isHighlighted: false },
        { timeRemaining: 180, isOvertime: false }
      );

      expect(mockContext.renderCardHand).toHaveBeenCalledWith(cardHandState);
    });

    it('should satisfy Requirement 3.3: Highlight deployment zone when card selected', () => {
      uiComponents.selectCard(0);

      const cardHandState: CardHandState = {
        cards: testCards,
        selectedCardIndex: 0,
      };

      uiComponents.render(
        { current: 5, max: 10, regenerationProgress: 0 },
        cardHandState,
        { zone: { minX: 0, maxX: 100, minY: 0, maxY: 50 }, isHighlighted: false },
        { timeRemaining: 180, isOvertime: false }
      );

      expect(mockContext.renderDeploymentZone).toHaveBeenCalledWith(
        expect.objectContaining({ isHighlighted: true })
      );
    });

    it('should satisfy Requirement 14.3: Display elixir count and regeneration progress', () => {
      const elixirState: ElixirBarState = {
        current: 7.5,
        max: 10,
        regenerationProgress: 0.3,
      };

      uiComponents.render(
        elixirState,
        { cards: testCards, selectedCardIndex: null },
        { zone: { minX: 0, maxX: 100, minY: 0, maxY: 50 }, isHighlighted: false },
        { timeRemaining: 180, isOvertime: false }
      );

      expect(mockContext.renderElixirBar).toHaveBeenCalledWith(elixirState);
      expect(elixirState.current).toBe(7.5);
      expect(elixirState.regenerationProgress).toBe(0.3);
    });

    it('should satisfy Requirement 14.3: Display battle timer and overtime indicator', () => {
      const normalTimerState: BattleTimerState = {
        timeRemaining: 120,
        isOvertime: false,
      };

      uiComponents.render(
        { current: 5, max: 10, regenerationProgress: 0 },
        { cards: testCards, selectedCardIndex: null },
        { zone: { minX: 0, maxX: 100, minY: 0, maxY: 50 }, isHighlighted: false },
        normalTimerState
      );

      expect(mockContext.renderBattleTimer).toHaveBeenCalledWith(normalTimerState);

      // Test overtime
      const overtimeState: BattleTimerState = {
        timeRemaining: 30,
        isOvertime: true,
      };

      uiComponents.render(
        { current: 5, max: 10, regenerationProgress: 0 },
        { cards: testCards, selectedCardIndex: null },
        { zone: { minX: 0, maxX: 100, minY: 0, maxY: 50 }, isHighlighted: false },
        overtimeState
      );

      expect(mockContext.renderBattleTimer).toHaveBeenCalledWith(overtimeState);
    });
  });

  describe('Audio Controls', () => {
    it('should render audio controls when enabled and state provided', () => {
      const audioControlsState = {
        sfxVolume: 0.8,
        musicVolume: 0.6,
        enabled: true,
      };

      uiComponents.render(
        { current: 5, max: 10, regenerationProgress: 0 },
        { cards: testCards, selectedCardIndex: null },
        { zone: { minX: 0, maxX: 100, minY: 0, maxY: 50 }, isHighlighted: false },
        { timeRemaining: 180, isOvertime: false },
        audioControlsState
      );

      expect(mockContext.renderAudioControls).toHaveBeenCalledWith(audioControlsState);
    });

    it('should not render audio controls when state not provided', () => {
      uiComponents.render(
        { current: 5, max: 10, regenerationProgress: 0 },
        { cards: testCards, selectedCardIndex: null },
        { zone: { minX: 0, maxX: 100, minY: 0, maxY: 50 }, isHighlighted: false },
        { timeRemaining: 180, isOvertime: false }
      );

      expect(mockContext.renderAudioControls).not.toHaveBeenCalled();
    });

    it('should not render audio controls when disabled in config', () => {
      uiComponents.updateConfig({
        audioControls: {
          showInBattle: false,
        },
      });

      const audioControlsState = {
        sfxVolume: 0.8,
        musicVolume: 0.6,
        enabled: true,
      };

      uiComponents.render(
        { current: 5, max: 10, regenerationProgress: 0 },
        { cards: testCards, selectedCardIndex: null },
        { zone: { minX: 0, maxX: 100, minY: 0, maxY: 50 }, isHighlighted: false },
        { timeRemaining: 180, isOvertime: false },
        audioControlsState
      );

      expect(mockContext.renderAudioControls).not.toHaveBeenCalled();
    });

    it('should handle SFX volume change', () => {
      uiComponents.setSFXVolume(0.7);

      expect(mockContext.onSFXVolumeChange).toHaveBeenCalledWith(0.7);
    });

    it('should handle music volume change', () => {
      uiComponents.setMusicVolume(0.5);

      expect(mockContext.onMusicVolumeChange).toHaveBeenCalledWith(0.5);
    });

    it('should handle audio toggle', () => {
      uiComponents.toggleAudio(false);

      expect(mockContext.onAudioToggle).toHaveBeenCalledWith(false);
    });

    it('should throw error for invalid SFX volume (negative)', () => {
      expect(() => uiComponents.setSFXVolume(-0.1)).toThrow('Volume must be between 0 and 1');
    });

    it('should throw error for invalid SFX volume (too high)', () => {
      expect(() => uiComponents.setSFXVolume(1.1)).toThrow('Volume must be between 0 and 1');
    });

    it('should throw error for invalid music volume (negative)', () => {
      expect(() => uiComponents.setMusicVolume(-0.1)).toThrow('Volume must be between 0 and 1');
    });

    it('should throw error for invalid music volume (too high)', () => {
      expect(() => uiComponents.setMusicVolume(1.1)).toThrow('Volume must be between 0 and 1');
    });

    it('should accept valid volume values at boundaries', () => {
      expect(() => uiComponents.setSFXVolume(0)).not.toThrow();
      expect(() => uiComponents.setSFXVolume(1)).not.toThrow();
      expect(() => uiComponents.setMusicVolume(0)).not.toThrow();
      expect(() => uiComponents.setMusicVolume(1)).not.toThrow();
    });

    it('should satisfy Requirement 19.5: Independent volume controls for SFX and music', () => {
      // Set different volumes for SFX and music
      uiComponents.setSFXVolume(0.8);
      uiComponents.setMusicVolume(0.3);

      expect(mockContext.onSFXVolumeChange).toHaveBeenCalledWith(0.8);
      expect(mockContext.onMusicVolumeChange).toHaveBeenCalledWith(0.3);

      // Verify they are independent
      expect(mockContext.onSFXVolumeChange).toHaveBeenCalledTimes(1);
      expect(mockContext.onMusicVolumeChange).toHaveBeenCalledTimes(1);
    });
  });
});
