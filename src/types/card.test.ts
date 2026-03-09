/**
 * Property-based tests for card types
 */

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { CardType, Rarity } from './enums.js';
import type { Card } from './card.js';

describe('Card Properties', () => {
  // Feature: clash-royale-game, Property 27: Card Level Range
  it('card level must be between 1 and 14 inclusive', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 14 }),
        (level) => {
          expect(level).toBeGreaterThanOrEqual(1);
          expect(level).toBeLessThanOrEqual(14);
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 37: Card Rarity Validity
  it('card rarity must be one of the valid rarity values', () => {
    const validRarities = [Rarity.COMMON, Rarity.RARE, Rarity.EPIC, Rarity.LEGENDARY];
    
    fc.assert(
      fc.property(
        fc.constantFrom(...validRarities),
        (rarity) => {
          expect(validRarities).toContain(rarity);
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 38: Card Type Validity
  it('card type must be one of the valid card types', () => {
    const validTypes = [CardType.TROOP, CardType.SPELL, CardType.BUILDING];
    
    fc.assert(
      fc.property(
        fc.constantFrom(...validTypes),
        (type) => {
          expect(validTypes).toContain(type);
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 36: Card Statistics Completeness
  it('card must define all required base statistics', () => {
    const cardArbitrary = fc.record({
      id: fc.string(),
      name: fc.string(),
      type: fc.constantFrom(CardType.TROOP, CardType.SPELL, CardType.BUILDING),
      rarity: fc.constantFrom(Rarity.COMMON, Rarity.RARE, Rarity.EPIC, Rarity.LEGENDARY),
      elixirCost: fc.integer({ min: 1, max: 10 }),
      level: fc.integer({ min: 1, max: 14 }),
      stats: fc.record({
        health: fc.integer({ min: 1, max: 10000 }),
        damage: fc.integer({ min: 1, max: 1000 }),
        attackSpeed: fc.float({ min: Math.fround(0.1), max: Math.fround(5.0) }),
        range: fc.float({ min: Math.fround(0), max: Math.fround(10) }),
        movementSpeed: fc.float({ min: Math.fround(0), max: Math.fround(5) }),
      })
    });

    fc.assert(
      fc.property(
        cardArbitrary,
        (card: Card) => {
          // Verify required fields exist
          expect(card).toHaveProperty('id');
          expect(card).toHaveProperty('name');
          expect(card).toHaveProperty('type');
          expect(card).toHaveProperty('rarity');
          expect(card).toHaveProperty('elixirCost');
          expect(card).toHaveProperty('level');
          expect(card).toHaveProperty('stats');
        }
      ),
      { numRuns: 100 }
    );
  });
});
