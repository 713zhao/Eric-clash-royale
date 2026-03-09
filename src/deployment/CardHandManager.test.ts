/**
 * Unit tests for CardHandManager
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { CardHandManager } from './CardHandManager.js';
import { Card } from '../types/card.js';
import { CardType, Rarity, TargetType } from '../types/enums.js';

describe('CardHandManager', () => {
  let handManager: CardHandManager;
  let testDeck: Card[];

  beforeEach(() => {
    handManager = new CardHandManager();
    
    // Create a test deck with 8 unique cards
    testDeck = [
      createTestCard('knight', 'Knight', 3),
      createTestCard('archer', 'Archer', 3),
      createTestCard('giant', 'Giant', 5),
      createTestCard('fireball', 'Fireball', 4),
      createTestCard('goblin', 'Goblin', 2),
      createTestCard('wizard', 'Wizard', 5),
      createTestCard('cannon', 'Cannon', 3),
      createTestCard('arrows', 'Arrows', 3)
    ];
  });

  describe('initializeHand', () => {
    it('should initialize hand with 4 cards from deck', () => {
      handManager.initializeHand('player1', testDeck);
      
      const hand = handManager.getHand('player1');
      expect(hand.length).toBe(4);
    });

    it('should throw error if deck does not have 8 cards', () => {
      const invalidDeck = testDeck.slice(0, 6);
      
      expect(() => {
        handManager.initializeHand('player1', invalidDeck);
      }).toThrow('Deck must contain exactly 8 cards');
    });

    it('should initialize hand with cards from the deck', () => {
      handManager.initializeHand('player1', testDeck);
      
      const hand = handManager.getHand('player1');
      const deckIds = testDeck.map(c => c.id);
      
      // All cards in hand should be from the deck
      hand.forEach(card => {
        expect(deckIds).toContain(card.id);
      });
    });

    it('should set nextCardIndex to 4 after initialization', () => {
      handManager.initializeHand('player1', testDeck);
      
      const state = handManager.getHandState('player1');
      expect(state?.nextCardIndex).toBe(4);
    });
  });

  describe('getHand', () => {
    it('should return current hand', () => {
      handManager.initializeHand('player1', testDeck);
      
      const hand = handManager.getHand('player1');
      expect(hand.length).toBe(4);
    });

    it('should throw error if player not initialized', () => {
      expect(() => {
        handManager.getHand('player1');
      }).toThrow('Player player1 hand not initialized');
    });

    it('should return a copy of the hand', () => {
      handManager.initializeHand('player1', testDeck);
      
      const hand1 = handManager.getHand('player1');
      const hand2 = handManager.getHand('player1');
      
      expect(hand1).not.toBe(hand2); // Different array instances
      expect(hand1).toEqual(hand2); // Same content
    });
  });

  describe('cycleCard', () => {
    it('should replace deployed card with next card in cycle', () => {
      handManager.initializeHand('player1', testDeck);
      
      const initialHand = handManager.getHand('player1');
      const deployedCard = initialHand[0];
      
      const newCard = handManager.cycleCard('player1', deployedCard);
      
      const updatedHand = handManager.getHand('player1');
      expect(updatedHand.length).toBe(4);
      expect(updatedHand).not.toContain(deployedCard);
      expect(updatedHand).toContain(newCard);
    });

    it('should maintain hand size of 4 after cycling', () => {
      handManager.initializeHand('player1', testDeck);
      
      const hand = handManager.getHand('player1');
      handManager.cycleCard('player1', hand[0]);
      
      const updatedHand = handManager.getHand('player1');
      expect(updatedHand.length).toBe(4);
    });

    it('should advance nextCardIndex after cycling', () => {
      handManager.initializeHand('player1', testDeck);
      
      const initialState = handManager.getHandState('player1');
      const initialIndex = initialState?.nextCardIndex || 0;
      
      const hand = handManager.getHand('player1');
      handManager.cycleCard('player1', hand[0]);
      
      const updatedState = handManager.getHandState('player1');
      expect(updatedState?.nextCardIndex).toBe(initialIndex + 1);
    });

    it('should cycle through entire deck', () => {
      handManager.initializeHand('player1', testDeck);
      
      const seenCards = new Set<string>();
      
      // Get initial hand cards
      const initialHand = handManager.getHand('player1');
      initialHand.forEach(card => seenCards.add(card.id));
      
      // Cycle through 8 more cards to see all cards in deck
      for (let i = 0; i < 8; i++) {
        const hand = handManager.getHand('player1');
        const card = hand[0];
        seenCards.add(card.id);
        handManager.cycleCard('player1', card);
      }
      
      // Should have seen all 8 unique cards
      expect(seenCards.size).toBe(8);
    });

    it('should wrap around to beginning of deck after cycling through all cards', () => {
      handManager.initializeHand('player1', testDeck);
      
      const state = handManager.getHandState('player1');
      const firstCycleCard = state?.deck[4]; // Card at index 4
      
      // Cycle through 4 cards to get back to index 0 (4 + 4 = 8, 8 % 8 = 0)
      for (let i = 0; i < 4; i++) {
        const hand = handManager.getHand('player1');
        handManager.cycleCard('player1', hand[0]);
      }
      
      const updatedState = handManager.getHandState('player1');
      expect(updatedState?.nextCardIndex % 8).toBe(0);
    });

    it('should throw error if card not in hand', () => {
      handManager.initializeHand('player1', testDeck);
      
      const cardNotInHand = createTestCard('fake', 'Fake Card', 1);
      
      expect(() => {
        handManager.cycleCard('player1', cardNotInHand);
      }).toThrow('Card fake not found in player\'s hand');
    });

    it('should throw error if player not initialized', () => {
      const card = testDeck[0];
      
      expect(() => {
        handManager.cycleCard('player1', card);
      }).toThrow('Player player1 hand not initialized');
    });
  });

  describe('getNextCard', () => {
    it('should return the next card in cycle', () => {
      handManager.initializeHand('player1', testDeck);
      
      const state = handManager.getHandState('player1');
      const expectedNextCard = state?.deck[state.nextCardIndex];
      
      const nextCard = handManager.getNextCard('player1');
      expect(nextCard).toEqual(expectedNextCard);
    });

    it('should throw error if player not initialized', () => {
      expect(() => {
        handManager.getNextCard('player1');
      }).toThrow('Player player1 hand not initialized');
    });
  });

  describe('hasCardInHand', () => {
    it('should return true if card is in hand', () => {
      handManager.initializeHand('player1', testDeck);
      
      const hand = handManager.getHand('player1');
      const cardInHand = hand[0];
      
      expect(handManager.hasCardInHand('player1', cardInHand.id)).toBe(true);
    });

    it('should return false if card is not in hand', () => {
      handManager.initializeHand('player1', testDeck);
      
      expect(handManager.hasCardInHand('player1', 'nonexistent')).toBe(false);
    });

    it('should return false if player not initialized', () => {
      expect(handManager.hasCardInHand('player1', 'knight')).toBe(false);
    });
  });
});

/**
 * Helper function to create test cards
 */
function createTestCard(id: string, name: string, elixirCost: number): Card {
  return {
    id,
    name,
    type: CardType.TROOP,
    rarity: Rarity.COMMON,
    elixirCost,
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
}
