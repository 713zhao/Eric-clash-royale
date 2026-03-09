/**
 * Property-based tests for CardHandManager
 * Tests universal properties across randomized inputs
 */

import { describe, it, expect, beforeEach } from 'vitest';
import fc from 'fast-check';
import { CardHandManager } from './CardHandManager.js';
import { Card } from '../types/card.js';
import { CardType, Rarity, TargetType } from '../types/enums.js';

describe('CardHandManager - Property Tests', () => {
  let handManager: CardHandManager;

  beforeEach(() => {
    handManager = new CardHandManager();
  });

  // Feature: clash-royale-game, Property 7: Card Hand Size Invariant
  // **Validates: Requirements 3.1, 3.2**
  it('Property 7: Card hand always contains exactly 4 cards after initialization and cycling', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 20 }), { minLength: 1, maxLength: 20 }),
        (cycleIndices) => {
          // Create a test deck with 8 unique cards
          const deck = createTestDeck(8);
          
          // Initialize hand
          handManager.initializeHand('player1', deck);
          
          // Check initial hand size
          let hand = handManager.getHand('player1');
          expect(hand.length).toBe(4);
          
          // Cycle through cards multiple times
          for (const index of cycleIndices) {
            hand = handManager.getHand('player1');
            const cardIndex = index % hand.length;
            const cardToDeploy = hand[cardIndex];
            
            handManager.cycleCard('player1', cardToDeploy);
            
            // After each cycle, hand must still have exactly 4 cards
            const updatedHand = handManager.getHand('player1');
            expect(updatedHand.length).toBe(4);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 8: Card Cycle Progression
  // **Validates: Requirements 3.2**
  it('Property 8: Deployed card is replaced by next card in deck cycle', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 3 }), // Index of card to deploy from hand
        (handIndex) => {
          // Create a test deck with 8 unique cards
          const deck = createTestDeck(8);
          
          // Initialize hand
          handManager.initializeHand('player1', deck);
          
          // Get initial state
          const initialState = handManager.getHandState('player1');
          if (!initialState) {
            throw new Error('Hand state not initialized');
          }
          
          const initialHand = [...initialState.hand];
          const initialNextCardIndex = initialState.nextCardIndex;
          const expectedNextCard = initialState.deck[initialNextCardIndex % 8];
          
          // Deploy a card from hand
          const cardToDeploy = initialHand[handIndex];
          const newCard = handManager.cycleCard('player1', cardToDeploy);
          
          // The new card should be the expected next card from the cycle
          expect(newCard.id).toBe(expectedNextCard.id);
          
          // The deployed card should no longer be in hand
          const updatedHand = handManager.getHand('player1');
          const deployedCardStillInHand = updatedHand.some(c => c.id === cardToDeploy.id);
          expect(deployedCardStillInHand).toBe(false);
          
          // The new card should now be in hand
          const newCardInHand = updatedHand.some(c => c.id === newCard.id);
          expect(newCardInHand).toBe(true);
          
          // Next card index should have advanced
          const updatedState = handManager.getHandState('player1');
          expect(updatedState?.nextCardIndex).toBe((initialNextCardIndex + 1) % 8);
        }
      ),
      { numRuns: 100 }
    );
  });

  // Additional property: Deck cycle wraps around correctly
  it('Property: Deck cycle wraps around after going through all 8 cards', () => {
    fc.assert(
      fc.property(
        fc.constant(null), // No random input needed
        () => {
          // Create a test deck with 8 unique cards
          const deck = createTestDeck(8);
          
          // Initialize hand
          handManager.initializeHand('player1', deck);
          
          const initialState = handManager.getHandState('player1');
          if (!initialState) {
            throw new Error('Hand state not initialized');
          }
          
          // Track all cards seen in order
          const seenCards: string[] = [];
          
          // Cycle through 12 cards (more than deck size)
          for (let i = 0; i < 12; i++) {
            const hand = handManager.getHand('player1');
            const cardToDeploy = hand[0];
            const newCard = handManager.cycleCard('player1', cardToDeploy);
            seenCards.push(newCard.id);
          }
          
          // After cycling through 8 cards, we should start seeing the same cards again
          // Cards at index 0 and 8 should be the same (wrap around)
          const state = handManager.getHandState('player1');
          if (!state) {
            throw new Error('Hand state not found');
          }
          
          // The deck should cycle: after 8 cycles, nextCardIndex should wrap to 4 (initial + 8 % 8)
          // We cycled 12 times, so nextCardIndex should be (4 + 12) % 8 = 0
          expect(state.nextCardIndex % 8).toBe((4 + 12) % 8);
        }
      ),
      { numRuns: 50 }
    );
  });

  // Additional property: All cards in hand are from the deck
  it('Property: All cards in hand are always from the original deck', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 3 }), { minLength: 1, maxLength: 10 }),
        (deployIndices) => {
          // Create a test deck with 8 unique cards
          const deck = createTestDeck(8);
          const deckIds = new Set(deck.map(c => c.id));
          
          // Initialize hand
          handManager.initializeHand('player1', deck);
          
          // Cycle through cards
          for (const index of deployIndices) {
            const hand = handManager.getHand('player1');
            const cardToDeploy = hand[index % hand.length];
            handManager.cycleCard('player1', cardToDeploy);
          }
          
          // All cards in hand must be from the original deck
          const finalHand = handManager.getHand('player1');
          for (const card of finalHand) {
            expect(deckIds.has(card.id)).toBe(true);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * Helper function to create a test deck with unique cards
 */
function createTestDeck(size: number): Card[] {
  const cardNames = [
    'Knight', 'Archer', 'Giant', 'Fireball', 
    'Goblin', 'Wizard', 'Cannon', 'Arrows',
    'Barbarian', 'Musketeer', 'Hog Rider', 'Valkyrie'
  ];
  
  const deck: Card[] = [];
  for (let i = 0; i < size; i++) {
    deck.push({
      id: `card-${i}`,
      name: cardNames[i] || `Card ${i}`,
      type: CardType.TROOP,
      rarity: Rarity.COMMON,
      elixirCost: 3,
      level: 1,
      stats: {
        health: 1000,
        damage: 100,
        attackSpeed: 1.2,
        range: 1,
        movementSpeed: 2,
        targetType: TargetType.GROUND
      }
    });
  }
  
  return deck;
}
