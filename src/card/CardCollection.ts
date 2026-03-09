/**
 * CardCollection manages player-owned cards and deck building
 */

import { Card, OwnedCard } from '../types/card.js';
import { CardId, PlayerId } from '../types/common.js';
import { Rarity } from '../types/enums.js';

/**
 * Result of deck validation
 */
export interface DeckValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Result of card upgrade attempt
 */
export interface UpgradeResult {
  success: boolean;
  error?: string;
  newLevel?: number;
}

/**
 * Player resources (gold)
 */
interface PlayerResources {
  gold: number;
}

/**
 * Upgrade requirements for each level
 */
const UPGRADE_REQUIREMENTS: Record<Rarity, { cardsRequired: number[], goldRequired: number[] }> = {
  [Rarity.COMMON]: {
    cardsRequired: [2, 4, 10, 20, 50, 100, 200, 400, 800, 1000, 2000, 4000, 5000],
    goldRequired: [5, 20, 50, 150, 400, 1000, 2000, 4000, 8000, 10000, 20000, 50000, 100000]
  },
  [Rarity.RARE]: {
    cardsRequired: [2, 4, 10, 20, 50, 100, 200, 400, 800, 1000, 2000, 4000],
    goldRequired: [50, 150, 400, 1000, 2000, 4000, 8000, 10000, 20000, 50000, 100000, 200000]
  },
  [Rarity.EPIC]: {
    cardsRequired: [2, 4, 10, 20, 50, 100, 200, 400, 800, 1000, 2000],
    goldRequired: [400, 1000, 2000, 4000, 8000, 10000, 20000, 50000, 100000, 200000, 400000]
  },
  [Rarity.LEGENDARY]: {
    cardsRequired: [2, 4, 10, 20, 50, 100, 200, 400, 800, 1000],
    goldRequired: [5000, 10000, 20000, 50000, 100000, 200000, 400000, 800000, 1000000, 2000000]
  }
};

/**
 * Stat scaling percentage per level (10% increase per level)
 */
const STAT_SCALING_PERCENTAGE = 0.10;

/**
 * CardCollection manages a player's card collection and decks
 */
export class CardCollection {
  private ownedCards: Map<PlayerId, Map<CardId, OwnedCard>>;
  private decks: Map<PlayerId, Card[]>;
  private cardDefinitions: Map<CardId, Card>;
  private playerResources: Map<PlayerId, PlayerResources>;

  constructor() {
    this.ownedCards = new Map();
    this.decks = new Map();
    this.cardDefinitions = new Map();
    this.playerResources = new Map();
  }

  /**
   * Register a card definition (template)
   */
  registerCardDefinition(card: Card): void {
    this.cardDefinitions.set(card.id, card);
  }

  /**
   * Initialize player resources
   */
  initializePlayer(playerId: PlayerId, gold: number = 0): void {
    if (!this.playerResources.has(playerId)) {
      this.playerResources.set(playerId, { gold });
    }
  }

  /**
   * Get player's gold
   */
  getPlayerGold(playerId: PlayerId): number {
    return this.playerResources.get(playerId)?.gold || 0;
  }

  /**
   * Add gold to player
   */
  addGold(playerId: PlayerId, amount: number): void {
    this.initializePlayer(playerId);
    const resources = this.playerResources.get(playerId)!;
    resources.gold += amount;
  }

  /**
   * Calculate scaled stats for a card at a given level
   */
  calculateScaledStats(baseCard: Card, level: number): Card {
    if (level < 1 || level > 14) {
      throw new Error('Level must be between 1 and 14');
    }

    // Base card is at level 1, so we scale from there
    const levelDifference = level - 1;
    const scalingFactor = 1 + (levelDifference * STAT_SCALING_PERCENTAGE);

    const scaledStats = { ...baseCard.stats };
    
    // Scale numeric stats
    if (scaledStats.health !== undefined) {
      scaledStats.health = Math.floor(scaledStats.health * scalingFactor);
    }
    if (scaledStats.damage !== undefined) {
      scaledStats.damage = Math.floor(scaledStats.damage * scalingFactor);
    }

    return {
      ...baseCard,
      level,
      stats: scaledStats
    };
  }

  /**
   * Upgrade a card to the next level
   */
  upgradeCard(playerId: PlayerId, cardId: CardId): UpgradeResult {
    // Check if player exists
    const playerCards = this.ownedCards.get(playerId);
    if (!playerCards) {
      return { success: false, error: 'Player has no cards' };
    }

    // Check if player owns the card
    const ownedCard = playerCards.get(cardId);
    if (!ownedCard) {
      return { success: false, error: 'Player does not own this card' };
    }

    // Check if card is already max level
    if (ownedCard.level >= 14) {
      return { success: false, error: 'Card is already at maximum level' };
    }

    // Get card definition to check rarity
    const cardDef = this.cardDefinitions.get(cardId);
    if (!cardDef) {
      return { success: false, error: 'Card definition not found' };
    }

    // Get upgrade requirements for this rarity and level
    const requirements = UPGRADE_REQUIREMENTS[cardDef.rarity];
    const levelIndex = ownedCard.level - 1; // Array is 0-indexed
    
    if (levelIndex >= requirements.cardsRequired.length) {
      return { success: false, error: 'Invalid level for upgrade' };
    }

    const cardsRequired = requirements.cardsRequired[levelIndex];
    const goldRequired = requirements.goldRequired[levelIndex];

    // Check if player has enough duplicate cards
    if (ownedCard.count < cardsRequired) {
      return { 
        success: false, 
        error: `Insufficient cards: need ${cardsRequired}, have ${ownedCard.count}` 
      };
    }

    // Check if player has enough gold
    const playerGold = this.getPlayerGold(playerId);
    if (playerGold < goldRequired) {
      return { 
        success: false, 
        error: `Insufficient gold: need ${goldRequired}, have ${playerGold}` 
      };
    }

    // Perform upgrade
    ownedCard.level += 1;
    ownedCard.count -= cardsRequired;
    
    const resources = this.playerResources.get(playerId)!;
    resources.gold -= goldRequired;

    return { 
      success: true, 
      newLevel: ownedCard.level 
    };
  }

  /**
   * Get all cards owned by a player
   */
  getPlayerCards(playerId: PlayerId): OwnedCard[] {
    const playerCards = this.ownedCards.get(playerId);
    if (!playerCards) {
      return [];
    }
    return Array.from(playerCards.values());
  }

  /**
   * Get a player's current deck
   */
  getPlayerDeck(playerId: PlayerId): Card[] {
    return this.decks.get(playerId) || [];
  }

  /**
   * Add a card to a player's collection
   */
  addCard(playerId: PlayerId, cardId: CardId, count: number = 1): void {
    if (!this.ownedCards.has(playerId)) {
      this.ownedCards.set(playerId, new Map());
    }

    const playerCards = this.ownedCards.get(playerId)!;
    const existingCard = playerCards.get(cardId);

    if (existingCard) {
      // Add to existing card count
      existingCard.count += count;
    } else {
      // Add new card at level 1
      playerCards.set(cardId, {
        cardId,
        level: 1,
        count
      });
    }
  }

  /**
   * Remove a card from a player's collection
   */
  removeCard(playerId: PlayerId, cardId: CardId, count: number = 1): boolean {
    const playerCards = this.ownedCards.get(playerId);
    if (!playerCards) {
      return false;
    }

    const card = playerCards.get(cardId);
    if (!card) {
      return false;
    }

    if (card.count <= count) {
      // Remove card entirely
      playerCards.delete(cardId);
    } else {
      // Decrease count
      card.count -= count;
    }

    return true;
  }

  /**
   * Validate a deck configuration
   */
  validateDeck(playerId: PlayerId, cards: Card[]): DeckValidationResult {
    const errors: string[] = [];

    // Check deck size
    if (cards.length !== 8) {
      errors.push(`Deck must contain exactly 8 cards, got ${cards.length}`);
    }

    // Check for duplicate cards
    const cardIds = new Set<CardId>();
    for (const card of cards) {
      if (cardIds.has(card.id)) {
        errors.push(`Deck contains duplicate card: ${card.name}`);
      }
      cardIds.add(card.id);
    }

    // Check that player owns all cards
    const playerCards = this.ownedCards.get(playerId);
    if (playerCards) {
      for (const card of cards) {
        if (!playerCards.has(card.id)) {
          errors.push(`Player does not own card: ${card.name}`);
        }
      }
    } else if (cards.length > 0) {
      errors.push('Player has no cards in collection');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Update a player's deck
   */
  updateDeck(playerId: PlayerId, cards: Card[]): DeckValidationResult {
    const validation = this.validateDeck(playerId, cards);
    
    if (!validation.valid) {
      return validation;
    }

    // Save the deck
    this.decks.set(playerId, [...cards]);

    return { valid: true, errors: [] };
  }

  /**
   * Get a card instance with the player's level
   */
  getCardInstance(playerId: PlayerId, cardId: CardId): Card | null {
    const playerCards = this.ownedCards.get(playerId);
    if (!playerCards) {
      return null;
    }

    const ownedCard = playerCards.get(cardId);
    if (!ownedCard) {
      return null;
    }

    const cardDef = this.cardDefinitions.get(cardId);
    if (!cardDef) {
      return null;
    }

    // Return card with player's level
    return {
      ...cardDef,
      level: ownedCard.level
    };
  }

  /**
   * Check if a player owns a card
   */
  hasCard(playerId: PlayerId, cardId: CardId): boolean {
    const playerCards = this.ownedCards.get(playerId);
    return playerCards?.has(cardId) || false;
  }

  /**
   * Get the level of a card owned by a player
   */
  getCardLevel(playerId: PlayerId, cardId: CardId): number | null {
    const playerCards = this.ownedCards.get(playerId);
    if (!playerCards) {
      return null;
    }

    const card = playerCards.get(cardId);
    return card?.level || null;
  }

  /**
   * Get the count of a card owned by a player
   */
  getCardCount(playerId: PlayerId, cardId: CardId): number {
    const playerCards = this.ownedCards.get(playerId);
    if (!playerCards) {
      return 0;
    }

    const card = playerCards.get(cardId);
    return card?.count || 0;
  }
}
