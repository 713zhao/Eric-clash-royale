/**
 * Card system implementation with validation
 */

import { Card, CardStats } from '../types/card.js';
import { CardType, Rarity, TargetType } from '../types/enums.js';

/**
 * Validation result for card statistics
 */
export interface CardValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Validates that a card has all required statistics
 */
export function validateCard(card: Card): CardValidationResult {
  const errors: string[] = [];

  // Validate basic properties
  if (!card.id || card.id.trim() === '') {
    errors.push('Card must have a valid id');
  }

  if (!card.name || card.name.trim() === '') {
    errors.push('Card must have a valid name');
  }

  // Validate type
  if (!Object.values(CardType).includes(card.type)) {
    errors.push(`Card type must be one of: ${Object.values(CardType).join(', ')}`);
  }

  // Validate rarity
  if (!Object.values(Rarity).includes(card.rarity)) {
    errors.push(`Card rarity must be one of: ${Object.values(Rarity).join(', ')}`);
  }

  // Validate elixir cost
  if (typeof card.elixirCost !== 'number' || card.elixirCost < 0 || card.elixirCost > 10) {
    errors.push('Card elixir cost must be a number between 0 and 10');
  }

  // Validate level
  if (typeof card.level !== 'number' || card.level < 1 || card.level > 14) {
    errors.push('Card level must be between 1 and 14');
  }

  // Validate stats object exists
  if (!card.stats || typeof card.stats !== 'object') {
    errors.push('Card must have a stats object');
    return { valid: false, errors };
  }

  // Validate base statistics completeness
  validateBaseStats(card, errors);

  // Validate type-specific properties
  validateTypeSpecificProperties(card, errors);

  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Validates base statistics that all cards should have
 */
function validateBaseStats(card: Card, errors: string[]): void {
  const stats = card.stats;

  // All cards need elixir cost (already validated above)
  
  // Cards that can take damage need health
  if (card.type === CardType.TROOP || card.type === CardType.BUILDING) {
    if (typeof stats.health !== 'number' || stats.health <= 0) {
      errors.push('Troop and Building cards must have positive health');
    }
  }

  // Cards that deal damage need damage stat
  if (card.type === CardType.TROOP || card.type === CardType.BUILDING) {
    if (typeof stats.damage !== 'number' || stats.damage < 0) {
      errors.push('Troop and Building cards must have damage stat (can be 0 for non-attacking buildings)');
    }
  }

  // Cards that attack need attack speed
  if (card.type === CardType.TROOP || card.type === CardType.BUILDING) {
    if (stats.damage && stats.damage > 0) {
      if (typeof stats.attackSpeed !== 'number' || stats.attackSpeed <= 0) {
        errors.push('Cards with damage must have positive attack speed');
      }
    }
  }

  // Cards that attack need range
  if (card.type === CardType.TROOP || card.type === CardType.BUILDING) {
    if (stats.damage && stats.damage > 0) {
      if (typeof stats.range !== 'number' || stats.range <= 0) {
        errors.push('Cards with damage must have positive range');
      }
    }
  }

  // Cards that attack need target type
  if (card.type === CardType.TROOP || card.type === CardType.BUILDING) {
    if (stats.damage && stats.damage > 0) {
      if (!stats.targetType || !Object.values(TargetType).includes(stats.targetType)) {
        errors.push(`Cards with damage must have valid targetType: ${Object.values(TargetType).join(', ')}`);
      }
    }
  }
}

/**
 * Validates type-specific properties
 */
function validateTypeSpecificProperties(card: Card, errors: string[]): void {
  const stats = card.stats;

  switch (card.type) {
    case CardType.TROOP:
      // Troops must have movement speed
      if (typeof stats.movementSpeed !== 'number' || stats.movementSpeed <= 0) {
        errors.push('Troop cards must have positive movement speed');
      }
      // Troops must have targeting type (already validated in base stats if they have damage)
      break;

    case CardType.BUILDING:
      // Buildings must have lifetime
      if (typeof stats.lifetime !== 'number' || stats.lifetime <= 0) {
        errors.push('Building cards must have positive lifetime duration');
      }
      // Buildings should not have movement speed
      if (stats.movementSpeed !== undefined) {
        errors.push('Building cards should not have movement speed');
      }
      break;

    case CardType.SPELL:
      // Spells typically don't have health, attack speed, or movement
      // They have instant effects, so validation is minimal
      break;
  }
}

/**
 * Creates a validated card
 */
export function createCard(cardData: Card): Card {
  const validation = validateCard(cardData);
  
  if (!validation.valid) {
    throw new Error(`Invalid card: ${validation.errors.join(', ')}`);
  }

  return cardData;
}

/**
 * Checks if a card is valid without throwing
 */
export function isValidCard(card: Card): boolean {
  return validateCard(card).valid;
}
