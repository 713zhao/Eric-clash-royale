/**
 * Unit tests for Visual Feedback Effects System
 * 
 * Requirements: 14.1, 14.2, 14.5
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  VisualEffects,
  EffectContext,
  DamageNumberEffect,
  SpawnEffect,
  TowerDestructionEffect,
  DEFAULT_EFFECT_CONFIG,
} from './VisualEffects.js';
import { Entity } from '../types/entity.js';
import { Card } from '../types/card.js';
import { EntityType, CardType, Rarity, TargetType } from '../types/enums.js';

/**
 * Mock EffectContext for testing
 */
class MockEffectContext implements EffectContext {
  damageNumbers: DamageNumberEffect[] = [];
  spawnEffects: SpawnEffect[] = [];
  destructionEffects: TowerDestructionEffect[] = [];
  clearCalled = false;

  showDamageNumber(effect: DamageNumberEffect): void {
    this.damageNumbers.push(effect);
  }

  playSpawnEffect(effect: SpawnEffect): void {
    this.spawnEffects.push(effect);
  }

  playTowerDestructionEffect(effect: TowerDestructionEffect): void {
    this.destructionEffects.push(effect);
  }

  clear(): void {
    this.clearCalled = true;
    this.damageNumbers = [];
    this.spawnEffects = [];
    this.destructionEffects = [];
  }
}

describe('VisualEffects', () => {
  let mockContext: MockEffectContext;
  let visualEffects: VisualEffects;
  let mockEntity: Entity;
  let mockCard: Card;

  beforeEach(() => {
    mockContext = new MockEffectContext();
    visualEffects = new VisualEffects(mockContext);

    mockEntity = {
      id: 'entity1',
      type: EntityType.TROOP,
      owner: 'player1',
      position: { x: 100, y: 200 },
      health: 100,
      maxHealth: 100,
      radius: 10,
      damage: 50,
      attackSpeed: 1,
      range: 5,
      targetType: TargetType.GROUND,
      currentTarget: null,
      isAlive: true,
      spawnTime: 0,
    };

    mockCard = {
      id: 'card1',
      name: 'Knight',
      type: CardType.TROOP,
      rarity: Rarity.COMMON,
      elixirCost: 3,
      level: 1,
      stats: {
        health: 100,
        damage: 50,
        attackSpeed: 1,
        range: 1,
        movementSpeed: 1,
        targetType: TargetType.GROUND,
      },
    };
  });

  describe('Constructor', () => {
    it('should initialize with default config', () => {
      const config = visualEffects.getConfig();
      expect(config).toEqual(DEFAULT_EFFECT_CONFIG);
    });

    it('should initialize with custom config', () => {
      const customConfig = {
        ...DEFAULT_EFFECT_CONFIG,
        damageNumbers: {
          ...DEFAULT_EFFECT_CONFIG.damageNumbers,
          duration: 2000,
        },
      };
      const customEffects = new VisualEffects(mockContext, customConfig);
      expect(customEffects.getConfig().damageNumbers.duration).toBe(2000);
    });

    it('should initialize with empty active effects', () => {
      expect(visualEffects.getActiveEffects()).toHaveLength(0);
    });
  });

  describe('showDamage', () => {
    it('should display damage number above entity (Requirement 14.1)', () => {
      visualEffects.showDamage(mockEntity, 50);

      expect(mockContext.damageNumbers).toHaveLength(1);
      expect(mockContext.damageNumbers[0].damage).toBe(50);
      expect(mockContext.damageNumbers[0].position).toEqual({ x: 100, y: 200 });
    });

    it('should round damage to nearest integer', () => {
      visualEffects.showDamage(mockEntity, 50.7);

      expect(mockContext.damageNumbers[0].damage).toBe(51);
    });

    it('should create unique effect IDs', () => {
      visualEffects.showDamage(mockEntity, 50);
      visualEffects.showDamage(mockEntity, 30);

      expect(mockContext.damageNumbers[0].id).not.toBe(mockContext.damageNumbers[1].id);
    });

    it('should add effect to active effects', () => {
      visualEffects.showDamage(mockEntity, 50);

      expect(visualEffects.getActiveEffects()).toHaveLength(1);
    });

    it('should use configured duration', () => {
      visualEffects.showDamage(mockEntity, 50);

      expect(mockContext.damageNumbers[0].duration).toBe(DEFAULT_EFFECT_CONFIG.damageNumbers.duration);
    });

    it('should not show damage when disabled', () => {
      visualEffects.updateConfig({
        damageNumbers: { enabled: false },
      });

      visualEffects.showDamage(mockEntity, 50);

      expect(mockContext.damageNumbers).toHaveLength(0);
    });

    it('should copy entity position (not reference)', () => {
      visualEffects.showDamage(mockEntity, 50);
      const originalPosition = mockContext.damageNumbers[0].position;

      mockEntity.position.x = 999;

      expect(originalPosition.x).toBe(100);
    });
  });

  describe('playSpawnEffect', () => {
    it('should play spawn effect when card is deployed (Requirement 14.2)', () => {
      const position = { x: 150, y: 250 };
      visualEffects.playSpawnEffect(mockCard, position);

      expect(mockContext.spawnEffects).toHaveLength(1);
      expect(mockContext.spawnEffects[0].card).toBe(mockCard);
      expect(mockContext.spawnEffects[0].position).toEqual(position);
    });

    it('should create unique effect IDs', () => {
      visualEffects.playSpawnEffect(mockCard, { x: 100, y: 100 });
      visualEffects.playSpawnEffect(mockCard, { x: 200, y: 200 });

      expect(mockContext.spawnEffects[0].id).not.toBe(mockContext.spawnEffects[1].id);
    });

    it('should add effect to active effects', () => {
      visualEffects.playSpawnEffect(mockCard, { x: 100, y: 100 });

      expect(visualEffects.getActiveEffects()).toHaveLength(1);
    });

    it('should use configured duration', () => {
      visualEffects.playSpawnEffect(mockCard, { x: 100, y: 100 });

      expect(mockContext.spawnEffects[0].duration).toBe(DEFAULT_EFFECT_CONFIG.spawnEffects.duration);
    });

    it('should not play spawn effect when disabled', () => {
      visualEffects.updateConfig({
        spawnEffects: { enabled: false },
      });

      visualEffects.playSpawnEffect(mockCard, { x: 100, y: 100 });

      expect(mockContext.spawnEffects).toHaveLength(0);
    });

    it('should copy position (not reference)', () => {
      const position = { x: 150, y: 250 };
      visualEffects.playSpawnEffect(mockCard, position);
      const originalPosition = mockContext.spawnEffects[0].position;

      position.x = 999;

      expect(originalPosition.x).toBe(150);
    });
  });

  describe('playTowerDestruction', () => {
    it('should show tower destruction animation (Requirement 14.5)', () => {
      const position = { x: 300, y: 400 };
      visualEffects.playTowerDestruction(position, 'KING');

      expect(mockContext.destructionEffects).toHaveLength(1);
      expect(mockContext.destructionEffects[0].towerType).toBe('KING');
      expect(mockContext.destructionEffects[0].position).toEqual(position);
    });

    it('should handle different tower types', () => {
      visualEffects.playTowerDestruction({ x: 100, y: 100 }, 'PRINCESS_LEFT');
      visualEffects.playTowerDestruction({ x: 200, y: 200 }, 'PRINCESS_RIGHT');

      expect(mockContext.destructionEffects[0].towerType).toBe('PRINCESS_LEFT');
      expect(mockContext.destructionEffects[1].towerType).toBe('PRINCESS_RIGHT');
    });

    it('should create unique effect IDs', () => {
      visualEffects.playTowerDestruction({ x: 100, y: 100 }, 'KING');
      visualEffects.playTowerDestruction({ x: 200, y: 200 }, 'PRINCESS_LEFT');

      expect(mockContext.destructionEffects[0].id).not.toBe(mockContext.destructionEffects[1].id);
    });

    it('should add effect to active effects', () => {
      visualEffects.playTowerDestruction({ x: 100, y: 100 }, 'KING');

      expect(visualEffects.getActiveEffects()).toHaveLength(1);
    });

    it('should use configured duration', () => {
      visualEffects.playTowerDestruction({ x: 100, y: 100 }, 'KING');

      expect(mockContext.destructionEffects[0].duration).toBe(DEFAULT_EFFECT_CONFIG.towerDestruction.duration);
    });

    it('should not play destruction effect when disabled', () => {
      visualEffects.updateConfig({
        towerDestruction: { enabled: false },
      });

      visualEffects.playTowerDestruction({ x: 100, y: 100 }, 'KING');

      expect(mockContext.destructionEffects).toHaveLength(0);
    });

    it('should copy position (not reference)', () => {
      const position = { x: 300, y: 400 };
      visualEffects.playTowerDestruction(position, 'KING');
      const originalPosition = mockContext.destructionEffects[0].position;

      position.x = 999;

      expect(originalPosition.x).toBe(300);
    });
  });

  describe('update', () => {
    it('should remove expired effects', () => {
      const startTime = 1000;
      vi.spyOn(Date, 'now').mockReturnValue(startTime);

      visualEffects.showDamage(mockEntity, 50);
      expect(visualEffects.getActiveEffects()).toHaveLength(1);

      // Advance time past effect duration
      vi.spyOn(Date, 'now').mockReturnValue(startTime + DEFAULT_EFFECT_CONFIG.damageNumbers.duration + 1);
      visualEffects.update(Date.now());

      expect(visualEffects.getActiveEffects()).toHaveLength(0);
    });

    it('should keep active effects that have not expired', () => {
      const startTime = 1000;
      vi.spyOn(Date, 'now').mockReturnValue(startTime);

      visualEffects.showDamage(mockEntity, 50);

      // Advance time but not past duration
      vi.spyOn(Date, 'now').mockReturnValue(startTime + DEFAULT_EFFECT_CONFIG.damageNumbers.duration - 100);
      visualEffects.update(Date.now());

      expect(visualEffects.getActiveEffects()).toHaveLength(1);
    });

    it('should handle multiple effects with different durations', () => {
      const startTime = 1000;
      vi.spyOn(Date, 'now').mockReturnValue(startTime);

      visualEffects.showDamage(mockEntity, 50); // 1000ms duration
      visualEffects.playSpawnEffect(mockCard, { x: 100, y: 100 }); // 500ms duration

      expect(visualEffects.getActiveEffects()).toHaveLength(2);

      // Advance time past spawn effect but not damage number
      vi.spyOn(Date, 'now').mockReturnValue(startTime + 600);
      visualEffects.update(Date.now());

      expect(visualEffects.getActiveEffects()).toHaveLength(1);
      expect(visualEffects.getActiveEffects()[0]).toHaveProperty('damage');
    });
  });

  describe('getActiveEffects', () => {
    it('should return all active effects', () => {
      visualEffects.showDamage(mockEntity, 50);
      visualEffects.playSpawnEffect(mockCard, { x: 100, y: 100 });
      visualEffects.playTowerDestruction({ x: 200, y: 200 }, 'KING');

      expect(visualEffects.getActiveEffects()).toHaveLength(3);
    });

    it('should return empty array when no effects', () => {
      expect(visualEffects.getActiveEffects()).toHaveLength(0);
    });
  });

  describe('clearAllEffects', () => {
    it('should clear all active effects', () => {
      visualEffects.showDamage(mockEntity, 50);
      visualEffects.playSpawnEffect(mockCard, { x: 100, y: 100 });

      visualEffects.clearAllEffects();

      expect(visualEffects.getActiveEffects()).toHaveLength(0);
    });

    it('should call context clear method', () => {
      visualEffects.clearAllEffects();

      expect(mockContext.clearCalled).toBe(true);
    });
  });

  describe('updateConfig', () => {
    it('should update damage numbers config', () => {
      visualEffects.updateConfig({
        damageNumbers: { duration: 2000 },
      });

      expect(visualEffects.getConfig().damageNumbers.duration).toBe(2000);
    });

    it('should update spawn effects config', () => {
      visualEffects.updateConfig({
        spawnEffects: { duration: 800 },
      });

      expect(visualEffects.getConfig().spawnEffects.duration).toBe(800);
    });

    it('should update tower destruction config', () => {
      visualEffects.updateConfig({
        towerDestruction: { duration: 3000 },
      });

      expect(visualEffects.getConfig().towerDestruction.duration).toBe(3000);
    });

    it('should preserve other config values', () => {
      visualEffects.updateConfig({
        damageNumbers: { duration: 2000 },
      });

      expect(visualEffects.getConfig().damageNumbers.fontSize).toBe(DEFAULT_EFFECT_CONFIG.damageNumbers.fontSize);
    });

    it('should handle partial updates', () => {
      visualEffects.updateConfig({
        damageNumbers: { enabled: false },
      });

      expect(visualEffects.getConfig().damageNumbers.enabled).toBe(false);
      expect(visualEffects.getConfig().damageNumbers.duration).toBe(DEFAULT_EFFECT_CONFIG.damageNumbers.duration);
    });
  });

  describe('getConfig', () => {
    it('should return current configuration', () => {
      const config = visualEffects.getConfig();

      expect(config).toEqual(DEFAULT_EFFECT_CONFIG);
    });

    it('should return a copy of config (not reference)', () => {
      const config = visualEffects.getConfig();
      config.damageNumbers.duration = 9999;

      expect(visualEffects.getConfig().damageNumbers.duration).toBe(DEFAULT_EFFECT_CONFIG.damageNumbers.duration);
    });
  });

  describe('Integration scenarios', () => {
    it('should handle rapid damage numbers', () => {
      for (let i = 0; i < 10; i++) {
        visualEffects.showDamage(mockEntity, i * 10);
      }

      expect(visualEffects.getActiveEffects()).toHaveLength(10);
      expect(mockContext.damageNumbers).toHaveLength(10);
    });

    it('should handle mixed effect types', () => {
      visualEffects.showDamage(mockEntity, 50);
      visualEffects.playSpawnEffect(mockCard, { x: 100, y: 100 });
      visualEffects.playTowerDestruction({ x: 200, y: 200 }, 'KING');

      expect(mockContext.damageNumbers).toHaveLength(1);
      expect(mockContext.spawnEffects).toHaveLength(1);
      expect(mockContext.destructionEffects).toHaveLength(1);
    });

    it('should handle effect lifecycle correctly', () => {
      const startTime = 1000;
      vi.spyOn(Date, 'now').mockReturnValue(startTime);

      // Add effects
      visualEffects.showDamage(mockEntity, 50);
      visualEffects.playSpawnEffect(mockCard, { x: 100, y: 100 });

      expect(visualEffects.getActiveEffects()).toHaveLength(2);

      // Update at half duration
      vi.spyOn(Date, 'now').mockReturnValue(startTime + 500);
      visualEffects.update(Date.now());
      expect(visualEffects.getActiveEffects()).toHaveLength(1); // Spawn effect expired

      // Update past all durations
      vi.spyOn(Date, 'now').mockReturnValue(startTime + 2000);
      visualEffects.update(Date.now());
      expect(visualEffects.getActiveEffects()).toHaveLength(0);
    });
  });
});
