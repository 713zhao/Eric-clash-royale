/**
 * Unit tests for Card validation
 */

import { describe, it, expect } from 'vitest';
import { validateCard, createCard, isValidCard } from './Card.js';
import { Card } from '../types/card.js';
import { CardType, Rarity, TargetType } from '../types/enums.js';

describe('Card Validation', () => {
  const validTroopCard: Card = {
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

  const validBuildingCard: Card = {
    id: 'cannon',
    name: 'Cannon',
    type: CardType.BUILDING,
    rarity: Rarity.COMMON,
    elixirCost: 3,
    level: 1,
    stats: {
      health: 380,
      damage: 60,
      attackSpeed: 0.8,
      range: 5.5,
      lifetime: 30,
      targetType: TargetType.GROUND
    }
  };

  const validSpellCard: Card = {
    id: 'fireball',
    name: 'Fireball',
    type: CardType.SPELL,
    rarity: Rarity.RARE,
    elixirCost: 4,
    level: 1,
    stats: {
      damage: 325,
      range: 2.5
    }
  };

  describe('validateCard', () => {
    it('should validate a correct troop card', () => {
      const result = validateCard(validTroopCard);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should validate a correct building card', () => {
      const result = validateCard(validBuildingCard);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should validate a correct spell card', () => {
      const result = validateCard(validSpellCard);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject card with invalid id', () => {
      const card = { ...validTroopCard, id: '' };
      const result = validateCard(card);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Card must have a valid id');
    });

    it('should reject card with invalid name', () => {
      const card = { ...validTroopCard, name: '' };
      const result = validateCard(card);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Card must have a valid name');
    });

    it('should reject card with invalid type', () => {
      const card = { ...validTroopCard, type: 'INVALID' as CardType };
      const result = validateCard(card);
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('Card type must be one of'))).toBe(true);
    });

    it('should reject card with invalid rarity', () => {
      const card = { ...validTroopCard, rarity: 'INVALID' as Rarity };
      const result = validateCard(card);
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('Card rarity must be one of'))).toBe(true);
    });

    it('should reject card with negative elixir cost', () => {
      const card = { ...validTroopCard, elixirCost: -1 };
      const result = validateCard(card);
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('elixir cost'))).toBe(true);
    });

    it('should reject card with elixir cost > 10', () => {
      const card = { ...validTroopCard, elixirCost: 11 };
      const result = validateCard(card);
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('elixir cost'))).toBe(true);
    });

    it('should reject card with level < 1', () => {
      const card = { ...validTroopCard, level: 0 };
      const result = validateCard(card);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Card level must be between 1 and 14');
    });

    it('should reject card with level > 14', () => {
      const card = { ...validTroopCard, level: 15 };
      const result = validateCard(card);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Card level must be between 1 and 14');
    });

    it('should reject troop card without health', () => {
      const card = { ...validTroopCard, stats: { ...validTroopCard.stats, health: undefined } };
      const result = validateCard(card);
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('health'))).toBe(true);
    });

    it('should reject troop card without movement speed', () => {
      const card = { ...validTroopCard, stats: { ...validTroopCard.stats, movementSpeed: undefined } };
      const result = validateCard(card);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Troop cards must have positive movement speed');
    });

    it('should reject building card without lifetime', () => {
      const card = { ...validBuildingCard, stats: { ...validBuildingCard.stats, lifetime: undefined } };
      const result = validateCard(card);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Building cards must have positive lifetime duration');
    });

    it('should reject building card with movement speed', () => {
      const card = { ...validBuildingCard, stats: { ...validBuildingCard.stats, movementSpeed: 1 } };
      const result = validateCard(card);
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Building cards should not have movement speed');
    });

    it('should reject card without target type when it has damage', () => {
      const card = { ...validTroopCard, stats: { ...validTroopCard.stats, targetType: undefined } };
      const result = validateCard(card);
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('targetType'))).toBe(true);
    });
  });

  describe('createCard', () => {
    it('should create a valid card', () => {
      const card = createCard(validTroopCard);
      expect(card).toEqual(validTroopCard);
    });

    it('should throw error for invalid card', () => {
      const invalidCard = { ...validTroopCard, level: 0 };
      expect(() => createCard(invalidCard)).toThrow('Invalid card');
    });
  });

  describe('isValidCard', () => {
    it('should return true for valid card', () => {
      expect(isValidCard(validTroopCard)).toBe(true);
    });

    it('should return false for invalid card', () => {
      const invalidCard = { ...validTroopCard, level: 0 };
      expect(isValidCard(invalidCard)).toBe(false);
    });
  });
});
