/**
 * Property-based tests for CardCollection
 * Using fast-check for property-based testing
 */

import { describe, it, expect, beforeEach } from 'vitest';
import fc from 'fast-check';
import { CardCollection } from './CardCollection.js';
import { Card } from '../types/card.js';
import { CardType, Rarity, TargetType } from '../types/enums.js';

describe('CardCollection Property Tests', () => {
  // Arbitrary for generating card IDs
  const cardIdArbitrary = fc.stringMatching(/^[a-z][a-z0-9_]{0,19}$/);
  
  // Arbitrary for generating player IDs
  const playerIdArbitrary = fc.constantFrom('player1', 'player2', 'player3');

  // Arbitrary for generating a simple valid card
  const simpleCardArbitrary = fc.record({
    id: cardIdArbitrary,
    name: fc.stringMatching(/^[A-Z][a-zA-Z ]{0,49}$/),
    type: fc.constant(CardType.TROOP),
    rarity: fc.constantFrom(...Object.values(Rarity)),
    elixirCost: fc.integer({ min: 1, max: 10 }),
    level: fc.constant(1),
    stats: fc.constant({
      health: 1000,
      damage: 100,
      attackSpeed: 1.0,
      range: 1,
      movementSpeed: 1,
      targetType: TargetType.GROUND
    })
  });

  // Arbitrary for generating an array of unique cards
  const uniqueCardsArbitrary = (count: number) => 
    fc.uniqueArray(simpleCardArbitrary, {
      minLength: count,
      maxLength: count,
      selector: (card) => card.id
    });

  // Feature: clash-royale-game, Property 25: Deck Size Constraint
  // **Validates: Requirements 8.3, 8.4**
  it('Property 25: Valid deck must contain exactly 8 cards', () => {
    fc.assert(
      fc.property(
        playerIdArbitrary,
        fc.integer({ min: 0, max: 20 }),
        (playerId, deckSize) => {
          const collection = new CardCollection();
          
          // Generate cards
          const cards = Array.from({ length: deckSize }, (_, i) => ({
            id: `card${i}`,
            name: `Card ${i}`,
            type: CardType.TROOP,
            rarity: Rarity.COMMON,
            elixirCost: 3,
            level: 1,
            stats: {
              health: 1000,
              damage: 100,
              attackSpeed: 1.0,
              range: 1,
              movementSpeed: 1,
              targetType: TargetType.GROUND
            }
          } as Card));

          // Register and add cards to collection
          cards.forEach(card => {
            collection.registerCardDefinition(card);
            collection.addCard(playerId, card.id, 1);
          });

          const result = collection.validateDeck(playerId, cards);

          if (deckSize === 8) {
            // Exactly 8 cards should be valid
            expect(result.valid).toBe(true);
          } else {
            // Any other size should be invalid
            expect(result.valid).toBe(false);
            expect(result.errors.some(e => e.includes('exactly 8 cards'))).toBe(true);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 25 (extended): Deck with duplicates is invalid
  it('Property 25 (extended): Deck with duplicate cards must be rejected', () => {
    fc.assert(
      fc.property(
        playerIdArbitrary,
        simpleCardArbitrary,
        fc.integer({ min: 2, max: 8 }),
        (playerId, card, duplicateCount) => {
          const collection = new CardCollection();
          collection.registerCardDefinition(card);
          collection.addCard(playerId, card.id, 1);

          // Create deck with duplicates
          const deck = Array(duplicateCount).fill(card);

          const result = collection.validateDeck(playerId, deck);
          
          // Should be invalid due to duplicates (and possibly size)
          expect(result.valid).toBe(false);
          if (duplicateCount > 1) {
            expect(result.errors.some(e => e.includes('duplicate'))).toBe(true);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 25 (extended): Deck with unowned cards is invalid
  it('Property 25 (extended): Deck with cards player does not own must be rejected', () => {
    fc.assert(
      fc.property(
        playerIdArbitrary,
        uniqueCardsArbitrary(8),
        fc.integer({ min: 1, max: 7 }), // At least 1 owned, at most 7 unowned
        (playerId, cards, unownedCount) => {
          const collection = new CardCollection();

          // Register all cards
          cards.forEach(card => collection.registerCardDefinition(card));

          // Only add some cards to player's collection
          const ownedCount = cards.length - unownedCount;
          for (let i = 0; i < ownedCount; i++) {
            collection.addCard(playerId, cards[i].id, 1);
          }

          const result = collection.validateDeck(playerId, cards);

          // Should be invalid if player doesn't own all cards
          expect(result.valid).toBe(false);
          expect(result.errors.some(e => e.includes('does not own'))).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 26: Deck Persistence Round Trip
  // **Validates: Requirements 8.5**
  it('Property 26: Saving and loading deck must produce equivalent deck', () => {
    fc.assert(
      fc.property(
        playerIdArbitrary,
        uniqueCardsArbitrary(8),
        (playerId, cards) => {
          const collection = new CardCollection();

          // Register and add all cards
          cards.forEach(card => {
            collection.registerCardDefinition(card);
            collection.addCard(playerId, card.id, 1);
          });

          // Save deck
          const saveResult = collection.updateDeck(playerId, cards);
          expect(saveResult.valid).toBe(true);

          // Load deck
          const loadedDeck = collection.getPlayerDeck(playerId);

          // Verify round trip
          expect(loadedDeck).toHaveLength(cards.length);
          
          // Check all cards are present with same IDs
          const originalIds = cards.map(c => c.id).sort();
          const loadedIds = loadedDeck.map(c => c.id).sort();
          expect(loadedIds).toEqual(originalIds);

          // Verify order is preserved
          for (let i = 0; i < cards.length; i++) {
            expect(loadedDeck[i].id).toBe(cards[i].id);
            expect(loadedDeck[i].name).toBe(cards[i].name);
            expect(loadedDeck[i].elixirCost).toBe(cards[i].elixirCost);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 26 (extended): Invalid deck is not saved
  it('Property 26 (extended): Invalid deck must not be saved', () => {
    fc.assert(
      fc.property(
        playerIdArbitrary,
        fc.integer({ min: 0, max: 20 }).filter(n => n !== 8),
        (playerId, invalidSize) => {
          const collection = new CardCollection();

          // Generate cards
          const cards = Array.from({ length: invalidSize }, (_, i) => ({
            id: `card${i}`,
            name: `Card ${i}`,
            type: CardType.TROOP,
            rarity: Rarity.COMMON,
            elixirCost: 3,
            level: 1,
            stats: {
              health: 1000,
              damage: 100,
              attackSpeed: 1.0,
              range: 1,
              movementSpeed: 1,
              targetType: TargetType.GROUND
            }
          } as Card));

          // Register and add cards
          cards.forEach(card => {
            collection.registerCardDefinition(card);
            collection.addCard(playerId, card.id, 1);
          });

          // Try to save invalid deck
          const result = collection.updateDeck(playerId, cards);
          expect(result.valid).toBe(false);

          // Verify deck was not saved
          const loadedDeck = collection.getPlayerDeck(playerId);
          expect(loadedDeck).toHaveLength(0);
        }
      ),
      { numRuns: 100 }
    );
  });

  // Additional property: Multiple deck updates maintain consistency
  it('Property (combined): Multiple deck updates maintain all invariants', () => {
    fc.assert(
      fc.property(
        playerIdArbitrary,
        fc.array(uniqueCardsArbitrary(8), { minLength: 1, maxLength: 5 }),
        (playerId, deckSequence) => {
          const collection = new CardCollection();

          // Register all unique cards from all decks
          const allCards = new Map<string, Card>();
          deckSequence.forEach(deck => {
            deck.forEach(card => {
              if (!allCards.has(card.id)) {
                allCards.set(card.id, card);
                collection.registerCardDefinition(card);
                collection.addCard(playerId, card.id, 1);
              }
            });
          });

          // Update deck multiple times
          let lastValidDeck: Card[] = [];
          for (const deck of deckSequence) {
            const result = collection.updateDeck(playerId, deck);
            expect(result.valid).toBe(true);
            
            const loadedDeck = collection.getPlayerDeck(playerId);
            expect(loadedDeck).toHaveLength(8);
            
            lastValidDeck = deck;
          }

          // Final deck should match last update
          const finalDeck = collection.getPlayerDeck(playerId);
          expect(finalDeck.map(c => c.id)).toEqual(lastValidDeck.map(c => c.id));
        }
      ),
      { numRuns: 50 }
    );
  });

  // Feature: clash-royale-game, Property 27: Card Level Range
  // **Validates: Requirements 9.1**
  it('Property 27: Card level must be between 1 and 14 inclusive', () => {
    fc.assert(
      fc.property(
        playerIdArbitrary,
        simpleCardArbitrary,
        fc.integer({ min: 1, max: 14 }),
        (playerId, card, level) => {
          const collection = new CardCollection();
          collection.registerCardDefinition(card);

          // Calculate scaled stats for the level
          const scaledCard = collection.calculateScaledStats(card, level);

          // Level must be in valid range
          expect(scaledCard.level).toBeGreaterThanOrEqual(1);
          expect(scaledCard.level).toBeLessThanOrEqual(14);
          expect(scaledCard.level).toBe(level);
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 27 (extended): Invalid levels throw error
  it('Property 27 (extended): Calculating stats for invalid level must throw error', () => {
    fc.assert(
      fc.property(
        simpleCardArbitrary,
        fc.integer().filter(n => n < 1 || n > 14),
        (card, invalidLevel) => {
          const collection = new CardCollection();
          collection.registerCardDefinition(card);

          // Should throw error for invalid level
          expect(() => collection.calculateScaledStats(card, invalidLevel)).toThrow();
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 28: Card Level Stat Scaling
  // **Validates: Requirements 9.2**
  it('Property 28: Card stats must scale by 10% per level', () => {
    fc.assert(
      fc.property(
        simpleCardArbitrary,
        fc.integer({ min: 1, max: 14 }),
        (card, level) => {
          const collection = new CardCollection();
          collection.registerCardDefinition(card);

          const scaledCard = collection.calculateScaledStats(card, level);

          // Calculate expected scaling factor
          const levelDifference = level - 1;
          const expectedScalingFactor = 1 + (levelDifference * 0.10);

          // Check health scaling
          if (card.stats.health !== undefined) {
            const expectedHealth = Math.floor(card.stats.health * expectedScalingFactor);
            expect(scaledCard.stats.health).toBe(expectedHealth);
          }

          // Check damage scaling
          if (card.stats.damage !== undefined) {
            const expectedDamage = Math.floor(card.stats.damage * expectedScalingFactor);
            expect(scaledCard.stats.damage).toBe(expectedDamage);
          }

          // Non-scaled stats should remain unchanged
          expect(scaledCard.stats.attackSpeed).toBe(card.stats.attackSpeed);
          expect(scaledCard.stats.range).toBe(card.stats.range);
          expect(scaledCard.stats.movementSpeed).toBe(card.stats.movementSpeed);
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 28 (extended): Stat scaling is monotonic
  it('Property 28 (extended): Higher level cards must have higher or equal stats', () => {
    fc.assert(
      fc.property(
        simpleCardArbitrary,
        fc.integer({ min: 1, max: 13 }),
        (card, level) => {
          const collection = new CardCollection();
          collection.registerCardDefinition(card);

          const currentLevelCard = collection.calculateScaledStats(card, level);
          const nextLevelCard = collection.calculateScaledStats(card, level + 1);

          // Stats should increase or stay the same
          if (currentLevelCard.stats.health !== undefined && nextLevelCard.stats.health !== undefined) {
            expect(nextLevelCard.stats.health).toBeGreaterThanOrEqual(currentLevelCard.stats.health);
          }

          if (currentLevelCard.stats.damage !== undefined && nextLevelCard.stats.damage !== undefined) {
            expect(nextLevelCard.stats.damage).toBeGreaterThanOrEqual(currentLevelCard.stats.damage);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 29: Upgrade Requires Sufficient Resources
  // **Validates: Requirements 9.3, 9.4**
  it('Property 29: Card upgrade must only succeed with sufficient cards and gold', () => {
    fc.assert(
      fc.property(
        playerIdArbitrary,
        fc.record({
          id: cardIdArbitrary,
          name: fc.stringMatching(/^[A-Z][a-zA-Z ]{0,49}$/),
          type: fc.constant(CardType.TROOP),
          rarity: fc.constant(Rarity.COMMON), // Use COMMON for predictable requirements
          elixirCost: fc.integer({ min: 1, max: 10 }),
          level: fc.constant(1),
          stats: fc.constant({
            health: 1000,
            damage: 100,
            attackSpeed: 1.0,
            range: 1,
            movementSpeed: 1,
            targetType: TargetType.GROUND
          })
        }),
        fc.integer({ min: 0, max: 100 }),
        fc.integer({ min: 0, max: 100000 }),
        (playerId, card, cardCount, gold) => {
          const collection = new CardCollection();
          collection.registerCardDefinition(card);
          collection.initializePlayer(playerId, gold);
          collection.addCard(playerId, card.id, cardCount);

          const result = collection.upgradeCard(playerId, card.id);

          // Get requirements for common card level 1->2
          const cardsRequired = 2;
          const goldRequired = 5;

          if (cardCount >= cardsRequired && gold >= goldRequired) {
            // Should succeed if resources are sufficient
            expect(result.success).toBe(true);
            expect(result.newLevel).toBe(2);
          } else {
            // Should fail if resources are insufficient
            expect(result.success).toBe(false);
            if (cardCount < cardsRequired) {
              expect(result.error).toContain('Insufficient cards');
            } else {
              expect(result.error).toContain('Insufficient gold');
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 29 (extended): Upgrade consumes exact resources
  it('Property 29 (extended): Successful upgrade must consume exact required resources', () => {
    fc.assert(
      fc.property(
        playerIdArbitrary,
        fc.record({
          id: cardIdArbitrary,
          name: fc.stringMatching(/^[A-Z][a-zA-Z ]{0,49}$/),
          type: fc.constant(CardType.TROOP),
          rarity: fc.constant(Rarity.COMMON), // Use COMMON for predictable requirements
          elixirCost: fc.integer({ min: 1, max: 10 }),
          level: fc.constant(1),
          stats: fc.constant({
            health: 1000,
            damage: 100,
            attackSpeed: 1.0,
            range: 1,
            movementSpeed: 1,
            targetType: TargetType.GROUND
          })
        }),
        fc.integer({ min: 10, max: 100 }),
        fc.integer({ min: 1000, max: 100000 }),
        (playerId, card, cardCount, gold) => {
          const collection = new CardCollection();
          collection.registerCardDefinition(card);
          collection.initializePlayer(playerId, gold);
          collection.addCard(playerId, card.id, cardCount);

          const initialGold = collection.getPlayerGold(playerId);
          const initialCards = collection.getCardCount(playerId, card.id);

          const result = collection.upgradeCard(playerId, card.id);

          if (result.success) {
            const finalGold = collection.getPlayerGold(playerId);
            const finalCards = collection.getCardCount(playerId, card.id);

            // Resources should be consumed
            expect(finalGold).toBeLessThan(initialGold);
            expect(finalCards).toBeLessThan(initialCards);

            // Exact amounts consumed (for level 1->2 common card)
            const cardsRequired = 2;
            const goldRequired = 5;
            expect(finalCards).toBe(initialCards - cardsRequired);
            expect(finalGold).toBe(initialGold - goldRequired);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 29 (extended): Max level cards cannot be upgraded
  it('Property 29 (extended): Cards at level 14 must not be upgradeable', () => {
    fc.assert(
      fc.property(
        playerIdArbitrary,
        simpleCardArbitrary,
        (playerId, card) => {
          const collection = new CardCollection();
          collection.registerCardDefinition(card);
          collection.initializePlayer(playerId, 1000000);
          collection.addCard(playerId, card.id, 10000);

          // Set card to max level
          const playerCards = collection['ownedCards'].get(playerId)!;
          const ownedCard = playerCards.get(card.id)!;
          ownedCard.level = 14;

          const result = collection.upgradeCard(playerId, card.id);

          // Should fail
          expect(result.success).toBe(false);
          expect(result.error).toContain('maximum level');
        }
      ),
      { numRuns: 100 }
    );
  });
});
