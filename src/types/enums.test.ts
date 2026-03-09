/**
 * Basic tests for enum definitions
 */

import { describe, it, expect } from 'vitest';
import {
  EntityType,
  CardType,
  Rarity,
  TargetType,
  TargetingPriority,
  TowerType,
  ChestType
} from './enums.js';

describe('Enums', () => {
  describe('EntityType', () => {
    it('should have all required entity types', () => {
      expect(EntityType.TROOP).toBe('TROOP');
      expect(EntityType.BUILDING).toBe('BUILDING');
      expect(EntityType.TOWER).toBe('TOWER');
      expect(EntityType.PROJECTILE).toBe('PROJECTILE');
    });
  });

  describe('CardType', () => {
    it('should have all required card types', () => {
      expect(CardType.TROOP).toBe('TROOP');
      expect(CardType.SPELL).toBe('SPELL');
      expect(CardType.BUILDING).toBe('BUILDING');
    });
  });

  describe('Rarity', () => {
    it('should have all rarity levels', () => {
      expect(Rarity.COMMON).toBe('COMMON');
      expect(Rarity.RARE).toBe('RARE');
      expect(Rarity.EPIC).toBe('EPIC');
      expect(Rarity.LEGENDARY).toBe('LEGENDARY');
    });
  });

  describe('TargetType', () => {
    it('should have all target types', () => {
      expect(TargetType.GROUND).toBe('GROUND');
      expect(TargetType.AIR).toBe('AIR');
      expect(TargetType.BOTH).toBe('BOTH');
      expect(TargetType.BUILDINGS).toBe('BUILDINGS');
    });
  });

  describe('TargetingPriority', () => {
    it('should have all targeting priorities', () => {
      expect(TargetingPriority.NEAREST).toBe('NEAREST');
      expect(TargetingPriority.BUILDINGS_FIRST).toBe('BUILDINGS_FIRST');
      expect(TargetingPriority.AIR_ONLY).toBe('AIR_ONLY');
      expect(TargetingPriority.GROUND_ONLY).toBe('GROUND_ONLY');
      expect(TargetingPriority.LOWEST_HEALTH).toBe('LOWEST_HEALTH');
    });
  });

  describe('TowerType', () => {
    it('should have all tower types', () => {
      expect(TowerType.KING).toBe('KING');
      expect(TowerType.PRINCESS_LEFT).toBe('PRINCESS_LEFT');
      expect(TowerType.PRINCESS_RIGHT).toBe('PRINCESS_RIGHT');
    });
  });

  describe('ChestType', () => {
    it('should have all chest types', () => {
      expect(ChestType.WOODEN).toBe('WOODEN');
      expect(ChestType.SILVER).toBe('SILVER');
      expect(ChestType.GOLDEN).toBe('GOLDEN');
      expect(ChestType.MAGICAL).toBe('MAGICAL');
      expect(ChestType.LEGENDARY).toBe('LEGENDARY');
    });
  });
});
