/**
 * Unit tests for CardCollection
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { CardCollection } from './CardCollection.js';
import { Card } from '../types/card.js';
import { CardType, Rarity, TargetType } from '../types/enums.js';

describe('CardCollection', () => {
  let collection: CardCollection;
  
  const knightCard: Card = {
    id: 'knight',
    name: 'Knight',
    type: CardType.TROOP,
    rarity: Rarity.COMMON,
    elixirCost: 3,
    level: 1,
    stats: {
      health: 1400,
      damage: 75,
      attackSpeed: 1.2,
      range: 1,
      movementSpeed: 1,
      targetType: TargetType.GROUND
    }
  };

  const archerCard: Card = {
    id: 'archer',
    name: 'Archer',
    type: CardType.TROOP,
    rarity: Rarity.COMMON,
    elixirCost: 3,
    level: 1,
    stats: {
      health: 252,
      damage: 33,
      attackSpeed: 1.2,
      range: 5,
      movementSpeed: 1,
      targetType: TargetType.BOTH
    }
  };

  const giantCard: Card = {
    id: 'giant',
    name: 'Giant',
    type: CardType.TROOP,
    rarity: Rarity.RARE,
    elixirCost: 5,
    level: 1,
    stats: {
      health: 2000,
      damage: 120,
      attackSpeed: 1.5,
      range: 1,
      movementSpeed: 0.5,
      targetType: TargetType.BUILDINGS
    }
  };

  beforeEach(() => {
    collection = new CardCollection();
    collection.registerCardDefinition(knightCard);
    collection.registerCardDefinition(archerCard);
    collection.registerCardDefinition(giantCard);
  });

  describe('Card Management', () => {
    it('should add cards to player collection', () => {
      collection.addCard('player1', 'knight', 5);
      
      const cards = collection.getPlayerCards('player1');
      expect(cards).toHaveLength(1);
      expect(cards[0].cardId).toBe('knight');
      expect(cards[0].count).toBe(5);
      expect(cards[0].level).toBe(1);
    });

    it('should accumulate card counts when adding same card', () => {
      collection.addCard('player1', 'knight', 3);
      collection.addCard('player1', 'knight', 2);
      
      const cards = collection.getPlayerCards('player1');
      expect(cards).toHaveLength(1);
      expect(cards[0].count).toBe(5);
    });

    it('should remove cards from player collection', () => {
      collection.addCard('player1', 'knight', 5);
      const result = collection.removeCard('player1', 'knight', 2);
      
      expect(result).toBe(true);
      const cards = collection.getPlayerCards('player1');
      expect(cards[0].count).toBe(3);
    });

    it('should remove card entirely when count reaches zero', () => {
      collection.addCard('player1', 'knight', 3);
      collection.removeCard('player1', 'knight', 3);
      
      const cards = collection.getPlayerCards('player1');
      expect(cards).toHaveLength(0);
    });

    it('should return false when removing non-existent card', () => {
      const result = collection.removeCard('player1', 'knight', 1);
      expect(result).toBe(false);
    });

    it('should check if player has a card', () => {
      collection.addCard('player1', 'knight', 1);
      
      expect(collection.hasCard('player1', 'knight')).toBe(true);
      expect(collection.hasCard('player1', 'archer')).toBe(false);
    });

    it('should get card level', () => {
      collection.addCard('player1', 'knight', 1);
      
      expect(collection.getCardLevel('player1', 'knight')).toBe(1);
      expect(collection.getCardLevel('player1', 'archer')).toBe(null);
    });

    it('should get card count', () => {
      collection.addCard('player1', 'knight', 5);
      
      expect(collection.getCardCount('player1', 'knight')).toBe(5);
      expect(collection.getCardCount('player1', 'archer')).toBe(0);
    });
  });

  describe('Deck Management', () => {
    beforeEach(() => {
      // Give player some cards
      collection.addCard('player1', 'knight', 1);
      collection.addCard('player1', 'archer', 1);
      collection.addCard('player1', 'giant', 1);
    });

    it('should validate deck with exactly 8 cards', () => {
      const deck = Array(8).fill(knightCard).map((card, i) => ({
        ...card,
        id: `card${i}`,
        name: `Card ${i}`
      }));
      
      // Add all cards to collection
      deck.forEach(card => collection.addCard('player1', card.id, 1));
      deck.forEach(card => collection.registerCardDefinition(card));
      
      const result = collection.validateDeck('player1', deck);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject deck with less than 8 cards', () => {
      const deck = [knightCard, archerCard];
      
      const result = collection.validateDeck('player1', deck);
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('exactly 8 cards'))).toBe(true);
    });

    it('should reject deck with more than 8 cards', () => {
      const deck = Array(9).fill(knightCard).map((card, i) => ({
        ...card,
        id: `card${i}`,
        name: `Card ${i}`
      }));
      
      const result = collection.validateDeck('player1', deck);
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('exactly 8 cards'))).toBe(true);
    });

    it('should reject deck with duplicate cards', () => {
      const deck = Array(8).fill(knightCard);
      
      const result = collection.validateDeck('player1', deck);
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('duplicate'))).toBe(true);
    });

    it('should reject deck with cards player does not own', () => {
      const unownedCard = {
        ...knightCard,
        id: 'unowned',
        name: 'Unowned'
      };
      collection.registerCardDefinition(unownedCard);
      
      const deck = [unownedCard];
      
      const result = collection.validateDeck('player1', deck);
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('does not own'))).toBe(true);
    });

    it('should update deck when valid', () => {
      const deck = Array(8).fill(knightCard).map((card, i) => ({
        ...card,
        id: `card${i}`,
        name: `Card ${i}`
      }));
      
      // Add all cards to collection
      deck.forEach(card => collection.addCard('player1', card.id, 1));
      deck.forEach(card => collection.registerCardDefinition(card));
      
      const result = collection.updateDeck('player1', deck);
      expect(result.valid).toBe(true);
      
      const savedDeck = collection.getPlayerDeck('player1');
      expect(savedDeck).toHaveLength(8);
      expect(savedDeck[0].id).toBe('card0');
    });

    it('should not update deck when invalid', () => {
      const invalidDeck = [knightCard]; // Only 1 card
      
      const result = collection.updateDeck('player1', invalidDeck);
      expect(result.valid).toBe(false);
      
      const savedDeck = collection.getPlayerDeck('player1');
      expect(savedDeck).toHaveLength(0);
    });

    it('should return empty deck for player with no deck', () => {
      const deck = collection.getPlayerDeck('player2');
      expect(deck).toHaveLength(0);
    });
  });

  describe('Card Instances', () => {
    it('should get card instance with player level', () => {
      collection.addCard('player1', 'knight', 1);
      
      const card = collection.getCardInstance('player1', 'knight');
      expect(card).not.toBeNull();
      expect(card!.id).toBe('knight');
      expect(card!.level).toBe(1);
    });

    it('should return null for card player does not own', () => {
      const card = collection.getCardInstance('player1', 'knight');
      expect(card).toBeNull();
    });

    it('should return null for unregistered card', () => {
      collection.addCard('player1', 'unknown', 1);
      
      const card = collection.getCardInstance('player1', 'unknown');
      expect(card).toBeNull();
    });
  });

  describe('Card Leveling and Upgrades', () => {
    beforeEach(() => {
      collection.initializePlayer('player1', 100000); // Give player gold
      collection.addCard('player1', 'knight', 100); // Give player cards
    });

    it('should calculate scaled stats for higher levels', () => {
      const baseCard = knightCard;
      const level5Card = collection.calculateScaledStats(baseCard, 5);
      
      expect(level5Card.level).toBe(5);
      // Level 5 = 1 + (4 * 0.10) = 1.4x multiplier
      expect(level5Card.stats.health).toBe(Math.floor(1400 * 1.4));
      expect(level5Card.stats.damage).toBe(Math.floor(75 * 1.4));
    });

    it('should not scale non-numeric stats', () => {
      const baseCard = knightCard;
      const level5Card = collection.calculateScaledStats(baseCard, 5);
      
      expect(level5Card.stats.attackSpeed).toBe(baseCard.stats.attackSpeed);
      expect(level5Card.stats.range).toBe(baseCard.stats.range);
      expect(level5Card.stats.movementSpeed).toBe(baseCard.stats.movementSpeed);
    });

    it('should upgrade card when requirements are met', () => {
      const result = collection.upgradeCard('player1', 'knight');
      
      expect(result.success).toBe(true);
      expect(result.newLevel).toBe(2);
      
      const level = collection.getCardLevel('player1', 'knight');
      expect(level).toBe(2);
    });

    it('should consume cards and gold on upgrade', () => {
      const initialGold = collection.getPlayerGold('player1');
      const initialCount = collection.getCardCount('player1', 'knight');
      
      collection.upgradeCard('player1', 'knight');
      
      const finalGold = collection.getPlayerGold('player1');
      const finalCount = collection.getCardCount('player1', 'knight');
      
      expect(finalGold).toBeLessThan(initialGold);
      expect(finalCount).toBeLessThan(initialCount);
    });

    it('should reject upgrade when insufficient cards', () => {
      collection.addCard('player1', 'archer', 1); // Only 1 card
      
      const result = collection.upgradeCard('player1', 'archer');
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Insufficient cards');
    });

    it('should reject upgrade when insufficient gold', () => {
      collection.initializePlayer('player2', 0); // No gold
      collection.addCard('player2', 'knight', 100);
      
      const result = collection.upgradeCard('player2', 'knight');
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Insufficient gold');
    });

    it('should reject upgrade for card at max level', () => {
      const playerCards = collection['ownedCards'].get('player1')!;
      const ownedCard = playerCards.get('knight')!;
      ownedCard.level = 14; // Set to max level
      
      const result = collection.upgradeCard('player1', 'knight');
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('maximum level');
    });

    it('should reject upgrade for card player does not own', () => {
      const result = collection.upgradeCard('player1', 'unknown');
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('does not own');
    });

    it('should add gold to player', () => {
      const initialGold = collection.getPlayerGold('player1');
      collection.addGold('player1', 500);
      
      expect(collection.getPlayerGold('player1')).toBe(initialGold + 500);
    });

    it('should throw error for invalid level in calculateScaledStats', () => {
      expect(() => collection.calculateScaledStats(knightCard, 0)).toThrow('Level must be between 1 and 14');
      expect(() => collection.calculateScaledStats(knightCard, 15)).toThrow('Level must be between 1 and 14');
    });
  });
});
