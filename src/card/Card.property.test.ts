/**
 * Property-based tests for Card validation
 * Using fast-check for property-based testing
 */

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { validateCard } from './Card.js';
import { Card } from '../types/card.js';
import { CardType, Rarity, TargetType } from '../types/enums.js';

describe('Card Property Tests', () => {
  // Arbitraries for generating card data
  const cardIdArbitrary = fc.stringMatching(/^[a-z][a-z0-9_]{0,19}$/);
  const cardNameArbitrary = fc.stringMatching(/^[A-Z][a-zA-Z ]{0,49}$/);
  const cardTypeArbitrary = fc.constantFrom(...Object.values(CardType));
  const rarityArbitrary = fc.constantFrom(...Object.values(Rarity));
  const targetTypeArbitrary = fc.constantFrom(...Object.values(TargetType));
  const elixirCostArbitrary = fc.integer({ min: 0, max: 10 });
  const levelArbitrary = fc.integer({ min: 1, max: 14 });
  const positiveNumberArbitrary = fc.float({ min: Math.fround(0.1), max: Math.fround(10000) }).filter(n => !isNaN(n) && isFinite(n));
  const positiveIntegerArbitrary = fc.integer({ min: 1, max: 10000 });

  // Arbitrary for generating valid troop cards
  const validTroopCardArbitrary = fc.record({
    id: cardIdArbitrary,
    name: cardNameArbitrary,
    type: fc.constant(CardType.TROOP),
    rarity: rarityArbitrary,
    elixirCost: elixirCostArbitrary,
    level: levelArbitrary,
    stats: fc.record({
      health: positiveNumberArbitrary,
      damage: positiveNumberArbitrary,
      attackSpeed: positiveNumberArbitrary,
      range: positiveNumberArbitrary,
      movementSpeed: positiveNumberArbitrary,
      targetType: targetTypeArbitrary
    })
  });

  // Arbitrary for generating valid building cards
  const validBuildingCardArbitrary = fc.record({
    id: cardIdArbitrary,
    name: cardNameArbitrary,
    type: fc.constant(CardType.BUILDING),
    rarity: rarityArbitrary,
    elixirCost: elixirCostArbitrary,
    level: levelArbitrary,
    stats: fc.record({
      health: positiveNumberArbitrary,
      damage: positiveNumberArbitrary,
      attackSpeed: positiveNumberArbitrary,
      range: positiveNumberArbitrary,
      lifetime: positiveNumberArbitrary,
      targetType: targetTypeArbitrary
    })
  });

  // Arbitrary for generating valid spell cards
  const validSpellCardArbitrary = fc.record({
    id: cardIdArbitrary,
    name: cardNameArbitrary,
    type: fc.constant(CardType.SPELL),
    rarity: rarityArbitrary,
    elixirCost: elixirCostArbitrary,
    level: levelArbitrary,
    stats: fc.record({
      damage: fc.option(positiveNumberArbitrary, { nil: undefined }),
      range: fc.option(positiveNumberArbitrary, { nil: undefined })
    })
  });

  // Feature: clash-royale-game, Property 36: Card Statistics Completeness
  // **Validates: Requirements 13.1**
  it('Property 36: All cards must define required base statistics', () => {
    fc.assert(
      fc.property(
        fc.oneof(validTroopCardArbitrary, validBuildingCardArbitrary),
        (card) => {
          const result = validateCard(card);
          
          // Valid cards should pass validation
          expect(result.valid).toBe(true);
          
          // Verify all required stats are present
          expect(card.stats.health).toBeDefined();
          expect(card.stats.damage).toBeDefined();
          expect(card.stats.attackSpeed).toBeDefined();
          expect(card.stats.range).toBeDefined();
          expect(card.stats.targetType).toBeDefined();
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 37: Card Rarity Validity
  // **Validates: Requirements 13.2**
  it('Property 37: Card rarity must be one of: Common, Rare, Epic, or Legendary', () => {
    fc.assert(
      fc.property(
        fc.oneof(validTroopCardArbitrary, validBuildingCardArbitrary, validSpellCardArbitrary),
        (card) => {
          const result = validateCard(card);
          
          // Valid cards should pass validation
          expect(result.valid).toBe(true);
          
          // Rarity must be one of the valid values
          expect(Object.values(Rarity)).toContain(card.rarity);
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 37 (extended): Invalid rarity is rejected
  it('Property 37 (extended): Cards with invalid rarity must be rejected', () => {
    fc.assert(
      fc.property(
        validTroopCardArbitrary,
        fc.string().filter(s => !Object.values(Rarity).includes(s as Rarity)),
        (card, invalidRarity) => {
          const invalidCard = { ...card, rarity: invalidRarity as Rarity };
          const result = validateCard(invalidCard);
          
          // Should fail validation
          expect(result.valid).toBe(false);
          expect(result.errors.some(e => e.includes('rarity'))).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 38: Card Type Validity
  // **Validates: Requirements 13.3**
  it('Property 38: Card type must be one of: Troop, Spell, or Building', () => {
    fc.assert(
      fc.property(
        fc.oneof(validTroopCardArbitrary, validBuildingCardArbitrary, validSpellCardArbitrary),
        (card) => {
          const result = validateCard(card);
          
          // Valid cards should pass validation
          expect(result.valid).toBe(true);
          
          // Type must be one of the valid values
          expect(Object.values(CardType)).toContain(card.type);
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 38 (extended): Invalid type is rejected
  it('Property 38 (extended): Cards with invalid type must be rejected', () => {
    fc.assert(
      fc.property(
        validTroopCardArbitrary,
        fc.string().filter(s => !Object.values(CardType).includes(s as CardType)),
        (card, invalidType) => {
          const invalidCard = { ...card, type: invalidType as CardType };
          const result = validateCard(invalidCard);
          
          // Should fail validation
          expect(result.valid).toBe(false);
          expect(result.errors.some(e => e.includes('type'))).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 39: Troop-Specific Properties
  // **Validates: Requirements 13.4**
  it('Property 39: Troop cards must specify movement speed and targeting priority', () => {
    fc.assert(
      fc.property(
        validTroopCardArbitrary,
        (card) => {
          const result = validateCard(card);
          
          // Valid troop cards should pass validation
          expect(result.valid).toBe(true);
          
          // Must have movement speed
          expect(card.stats.movementSpeed).toBeDefined();
          expect(card.stats.movementSpeed).toBeGreaterThan(0);
          
          // Must have targeting type
          expect(card.stats.targetType).toBeDefined();
          expect(Object.values(TargetType)).toContain(card.stats.targetType);
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 39 (extended): Troop without movement speed is rejected
  it('Property 39 (extended): Troop cards without movement speed must be rejected', () => {
    fc.assert(
      fc.property(
        validTroopCardArbitrary,
        (card) => {
          const invalidCard = {
            ...card,
            stats: { ...card.stats, movementSpeed: undefined }
          };
          const result = validateCard(invalidCard);
          
          // Should fail validation
          expect(result.valid).toBe(false);
          expect(result.errors.some(e => e.includes('movement speed'))).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 40: Building-Specific Properties
  // **Validates: Requirements 13.5**
  it('Property 40: Building cards must specify lifetime duration', () => {
    fc.assert(
      fc.property(
        validBuildingCardArbitrary,
        (card) => {
          const result = validateCard(card);
          
          // Valid building cards should pass validation
          expect(result.valid).toBe(true);
          
          // Must have lifetime
          expect(card.stats.lifetime).toBeDefined();
          expect(card.stats.lifetime).toBeGreaterThan(0);
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 40 (extended): Building without lifetime is rejected
  it('Property 40 (extended): Building cards without lifetime must be rejected', () => {
    fc.assert(
      fc.property(
        validBuildingCardArbitrary,
        (card) => {
          const invalidCard = {
            ...card,
            stats: { ...card.stats, lifetime: undefined }
          };
          const result = validateCard(invalidCard);
          
          // Should fail validation
          expect(result.valid).toBe(false);
          expect(result.errors.some(e => e.includes('lifetime'))).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 40 (extended): Buildings should not have movement speed
  it('Property 40 (extended): Building cards with movement speed must be rejected', () => {
    fc.assert(
      fc.property(
        validBuildingCardArbitrary,
        positiveNumberArbitrary,
        (card, movementSpeed) => {
          const invalidCard = {
            ...card,
            stats: { ...card.stats, movementSpeed }
          };
          const result = validateCard(invalidCard);
          
          // Should fail validation
          expect(result.valid).toBe(false);
          expect(result.errors.some(e => e.includes('movement speed'))).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 27: Card Level Range
  // **Validates: Requirements 9.1**
  it('Property 27: Card level must be between 1 and 14 inclusive', () => {
    fc.assert(
      fc.property(
        fc.oneof(validTroopCardArbitrary, validBuildingCardArbitrary, validSpellCardArbitrary),
        (card) => {
          const result = validateCard(card);
          
          // Valid cards should pass validation
          expect(result.valid).toBe(true);
          
          // Level must be in valid range
          expect(card.level).toBeGreaterThanOrEqual(1);
          expect(card.level).toBeLessThanOrEqual(14);
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 27 (extended): Invalid levels are rejected
  it('Property 27 (extended): Cards with level outside 1-14 range must be rejected', () => {
    fc.assert(
      fc.property(
        validTroopCardArbitrary,
        fc.integer().filter(n => n < 1 || n > 14),
        (card, invalidLevel) => {
          const invalidCard = { ...card, level: invalidLevel };
          const result = validateCard(invalidCard);
          
          // Should fail validation
          expect(result.valid).toBe(false);
          expect(result.errors.some(e => e.includes('level'))).toBe(true);
        }
      ),
      { numRuns: 100 }
    );
  });
});
