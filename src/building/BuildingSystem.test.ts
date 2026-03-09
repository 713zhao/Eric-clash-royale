/**
 * Unit tests for BuildingSystem
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { BuildingSystem } from './BuildingSystem.js';
import { Building } from '../types/entity.js';
import { EntityType, TargetType } from '../types/enums.js';

describe('BuildingSystem', () => {
  let system: BuildingSystem;

  beforeEach(() => {
    system = new BuildingSystem();
  });

  const createTestBuilding = (
    id: string,
    x: number = 0,
    y: number = 0,
    lifetime: number = 60,
    radius: number = 2
  ): Building => ({
    id,
    type: EntityType.BUILDING,
    owner: 'player1',
    position: { x, y },
    health: 500,
    maxHealth: 500,
    radius,
    damage: 0,
    attackSpeed: 0,
    range: 0,
    targetType: TargetType.BOTH,
    currentTarget: null,
    isAlive: true,
    spawnTime: 0,
    lifetime,
    remainingLifetime: lifetime,
    spawnInterval: undefined
  });

  describe('placeBuilding', () => {
    it('should place building at specified position', () => {
      const building = createTestBuilding('building1');
      const position = { x: 10, y: 20 };

      const result = system.placeBuilding(building, position);

      expect(result).toBe(true);
      expect(building.position).toEqual(position);
    });

    it('should reject placement when overlapping with existing building', () => {
      const building1 = createTestBuilding('building1');
      const building2 = createTestBuilding('building2');

      system.placeBuilding(building1, { x: 0, y: 0 });
      const result = system.placeBuilding(building2, { x: 1, y: 0 });

      expect(result).toBe(false);
    });

    it('should allow placement when not overlapping', () => {
      const building1 = createTestBuilding('building1');
      const building2 = createTestBuilding('building2');

      system.placeBuilding(building1, { x: 0, y: 0 });
      const result = system.placeBuilding(building2, { x: 10, y: 0 });

      expect(result).toBe(true);
    });

    it('should initialize remaining lifetime', () => {
      const building = createTestBuilding('building1', 0, 0, 60);
      
      system.placeBuilding(building, { x: 0, y: 0 });

      expect(building.remainingLifetime).toBe(60);
    });
  });

  describe('update', () => {
    it('should countdown building lifetime', () => {
      const building = createTestBuilding('building1', 0, 0, 60);
      system.placeBuilding(building, { x: 0, y: 0 });

      system.update(10);

      expect(building.remainingLifetime).toBe(50);
    });

    it('should remove building when lifetime expires', () => {
      const building = createTestBuilding('building1', 0, 0, 10);
      system.placeBuilding(building, { x: 0, y: 0 });

      system.update(15);

      expect(system.getBuilding('building1')).toBeUndefined();
      expect(building.isAlive).toBe(false);
    });

    it('should remove building when health reaches zero', () => {
      const building = createTestBuilding('building1', 0, 0, 60);
      system.placeBuilding(building, { x: 0, y: 0 });
      building.health = 0;

      system.update(1);

      expect(system.getBuilding('building1')).toBeUndefined();
    });

    it('should not remove building with remaining lifetime and health', () => {
      const building = createTestBuilding('building1', 0, 0, 60);
      system.placeBuilding(building, { x: 0, y: 0 });

      system.update(10);

      expect(system.getBuilding('building1')).toBeDefined();
    });
  });

  describe('removeBuilding', () => {
    it('should remove building from system', () => {
      const building = createTestBuilding('building1');
      system.placeBuilding(building, { x: 0, y: 0 });

      system.removeBuilding('building1');

      expect(system.getBuilding('building1')).toBeUndefined();
    });

    it('should mark building as not alive', () => {
      const building = createTestBuilding('building1');
      system.placeBuilding(building, { x: 0, y: 0 });

      system.removeBuilding('building1');

      expect(building.isAlive).toBe(false);
    });
  });

  describe('canPlaceAt', () => {
    it('should return true when no buildings nearby', () => {
      const result = system.canPlaceAt({ x: 0, y: 0 }, 2);

      expect(result).toBe(true);
    });

    it('should return false when overlapping with existing building', () => {
      const building = createTestBuilding('building1');
      system.placeBuilding(building, { x: 0, y: 0 });

      const result = system.canPlaceAt({ x: 1, y: 0 }, 2);

      expect(result).toBe(false);
    });

    it('should return true when far enough from existing building', () => {
      const building = createTestBuilding('building1');
      system.placeBuilding(building, { x: 0, y: 0 });

      const result = system.canPlaceAt({ x: 10, y: 0 }, 2);

      expect(result).toBe(true);
    });
  });

  describe('verifyBuildingStationary', () => {
    it('should return true when building position unchanged', () => {
      const building = createTestBuilding('building1');
      const position = { x: 5, y: 10 };
      system.placeBuilding(building, position);

      const result = system.verifyBuildingStationary('building1', position);

      expect(result).toBe(true);
    });

    it('should return false when building not found', () => {
      const result = system.verifyBuildingStationary('nonexistent', { x: 0, y: 0 });

      expect(result).toBe(false);
    });
  });

  describe('getAllBuildings', () => {
    it('should return all active buildings', () => {
      const building1 = createTestBuilding('building1');
      const building2 = createTestBuilding('building2');

      system.placeBuilding(building1, { x: 0, y: 0 });
      system.placeBuilding(building2, { x: 10, y: 0 });

      const buildings = system.getAllBuildings();

      expect(buildings).toHaveLength(2);
      expect(buildings).toContain(building1);
      expect(buildings).toContain(building2);
    });
  });
});
