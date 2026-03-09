/**
 * Unit tests for CollisionSystem
 */

import { describe, it, expect } from 'vitest';
import { CollisionSystem } from './CollisionSystem.js';
import { Entity } from '../types/entity.js';
import { EntityType, TargetType, TargetingPriority } from '../types/enums.js';

describe('CollisionSystem', () => {
  const createTestEntity = (x: number, y: number, radius: number): Entity => ({
    id: `entity-${Math.random()}`,
    type: EntityType.TROOP,
    owner: 'player1',
    position: { x, y },
    health: 100,
    maxHealth: 100,
    radius,
    damage: 10,
    attackSpeed: 1,
    range: 5,
    targetType: TargetType.GROUND,
    currentTarget: null,
    isAlive: true,
    spawnTime: 0
  });

  describe('checkCollision', () => {
    it('should detect collision when entities overlap', () => {
      const system = new CollisionSystem();
      const entity1 = createTestEntity(0, 0, 1);
      const entity2 = createTestEntity(1, 0, 1);
      
      expect(system.checkCollision(entity1, entity2)).toBe(true);
    });

    it('should not detect collision when entities are apart', () => {
      const system = new CollisionSystem();
      const entity1 = createTestEntity(0, 0, 1);
      const entity2 = createTestEntity(5, 0, 1);
      
      expect(system.checkCollision(entity1, entity2)).toBe(false);
    });

    it('should detect collision when entities touch exactly', () => {
      const system = new CollisionSystem();
      const entity1 = createTestEntity(0, 0, 1);
      const entity2 = createTestEntity(2, 0, 1);
      
      // At exactly radius1 + radius2 distance, should not collide
      expect(system.checkCollision(entity1, entity2)).toBe(false);
    });

    it('should detect collision with different radii', () => {
      const system = new CollisionSystem();
      const entity1 = createTestEntity(0, 0, 2);
      const entity2 = createTestEntity(3, 0, 1.5);
      
      expect(system.checkCollision(entity1, entity2)).toBe(true);
    });
  });

  describe('canPlaceAt', () => {
    it('should allow placement when no entities nearby', () => {
      const system = new CollisionSystem();
      const entities = [createTestEntity(10, 10, 1)];
      
      expect(system.canPlaceAt({ x: 0, y: 0 }, 1, entities)).toBe(true);
    });

    it('should reject placement when overlapping with existing entity', () => {
      const system = new CollisionSystem();
      const entities = [createTestEntity(0, 0, 1)];
      
      expect(system.canPlaceAt({ x: 1, y: 0 }, 1, entities)).toBe(false);
    });

    it('should allow placement when just outside collision range', () => {
      const system = new CollisionSystem();
      const entities = [createTestEntity(0, 0, 1)];
      
      expect(system.canPlaceAt({ x: 2.1, y: 0 }, 1, entities)).toBe(true);
    });

    it('should check against multiple entities', () => {
      const system = new CollisionSystem();
      const entities = [
        createTestEntity(0, 0, 1),
        createTestEntity(5, 5, 1),
        createTestEntity(10, 10, 1)
      ];
      
      expect(system.canPlaceAt({ x: 5, y: 5 }, 1, entities)).toBe(false);
    });
  });

  describe('resolveCollisions', () => {
    it('should separate colliding entities', () => {
      const system = new CollisionSystem();
      const entity1 = createTestEntity(0, 0, 1);
      const entity2 = createTestEntity(0.5, 0, 1);
      const entities = [entity1, entity2];
      
      system.resolveCollisions(entities);
      
      // Entities should be pushed apart
      expect(system.checkCollision(entity1, entity2)).toBe(false);
    });

    it('should not move entities that are not colliding', () => {
      const system = new CollisionSystem();
      const entity1 = createTestEntity(0, 0, 1);
      const entity2 = createTestEntity(5, 0, 1);
      const entities = [entity1, entity2];
      
      const originalPos1 = { ...entity1.position };
      const originalPos2 = { ...entity2.position };
      
      system.resolveCollisions(entities);
      
      expect(entity1.position).toEqual(originalPos1);
      expect(entity2.position).toEqual(originalPos2);
    });

    it('should handle multiple colliding entities', () => {
      const system = new CollisionSystem();
      const entity1 = createTestEntity(0, 0, 1);
      const entity2 = createTestEntity(0.5, 0, 1);
      const entity3 = createTestEntity(1, 0, 1);
      const entities = [entity1, entity2, entity3];
      
      system.resolveCollisions(entities);
      
      // All entities should be separated
      expect(system.checkCollision(entity1, entity2)).toBe(false);
      expect(system.checkCollision(entity2, entity3)).toBe(false);
    });
  });
});
