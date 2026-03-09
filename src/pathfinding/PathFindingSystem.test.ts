/**
 * Unit tests for PathFindingSystem
 */

import { describe, it, expect } from 'vitest';
import { PathFindingSystem } from './PathFindingSystem.js';
import { Entity } from '../types/entity.js';
import { EntityType, TargetType } from '../types/enums.js';

describe('PathFindingSystem', () => {
  const createTestEntity = (x: number, y: number, radius: number = 1): Entity => ({
    id: `entity-${Math.random()}`,
    type: EntityType.BUILDING,
    owner: 'player1',
    position: { x, y },
    health: 100,
    maxHealth: 100,
    radius,
    damage: 0,
    attackSpeed: 0,
    range: 0,
    targetType: TargetType.BOTH,
    currentTarget: null,
    isAlive: true,
    spawnTime: 0
  });

  describe('calculatePath', () => {
    it('should return direct path when no obstacles', () => {
      const system = new PathFindingSystem();
      const start = { x: 0, y: 0 };
      const goal = { x: 10, y: 0 };
      const obstacles: Entity[] = [];

      const path = system.calculatePath(start, goal, obstacles);

      expect(path).toHaveLength(1);
      expect(path[0]).toEqual(goal);
    });

    it('should calculate path around obstacle', () => {
      const system = new PathFindingSystem();
      const start = { x: 0, y: 0 };
      const goal = { x: 10, y: 0 };
      const obstacle = createTestEntity(5, 0, 2);

      const path = system.calculatePath(start, goal, [obstacle]);

      expect(path.length).toBeGreaterThan(1);
      expect(path[path.length - 1]).toEqual(goal);
    });

    it('should return goal when obstacle does not block path', () => {
      const system = new PathFindingSystem();
      const start = { x: 0, y: 0 };
      const goal = { x: 10, y: 0 };
      const obstacle = createTestEntity(5, 10, 2); // Far from path

      const path = system.calculatePath(start, goal, [obstacle]);

      expect(path).toHaveLength(1);
      expect(path[0]).toEqual(goal);
    });
  });

  describe('updatePath', () => {
    it('should keep path when still valid', () => {
      const system = new PathFindingSystem();
      const entity = createTestEntity(0, 0);
      const currentPath = [{ x: 5, y: 0 }, { x: 10, y: 0 }];
      const obstacles: Entity[] = [];

      const newPath = system.updatePath(entity, currentPath, obstacles);

      expect(newPath).toEqual(currentPath);
    });

    it('should recalculate path when blocked', () => {
      const system = new PathFindingSystem();
      const entity = createTestEntity(0, 0);
      const currentPath = [{ x: 5, y: 0 }, { x: 10, y: 0 }];
      const obstacle = createTestEntity(5, 0, 2);

      const newPath = system.updatePath(entity, currentPath, [obstacle]);

      // Path should be different due to obstacle
      expect(newPath).not.toEqual(currentPath);
    });

    it('should return empty path when input is empty', () => {
      const system = new PathFindingSystem();
      const entity = createTestEntity(0, 0);
      const currentPath: any[] = [];
      const obstacles: Entity[] = [];

      const newPath = system.updatePath(entity, currentPath, obstacles);

      expect(newPath).toEqual([]);
    });
  });

  describe('getNextWaypoint', () => {
    it('should return first waypoint in path', () => {
      const system = new PathFindingSystem();
      const entity = createTestEntity(0, 0);
      (entity as any).currentPath = [{ x: 5, y: 0 }, { x: 10, y: 0 }];

      const waypoint = system.getNextWaypoint(entity);

      expect(waypoint).toEqual({ x: 5, y: 0 });
    });

    it('should return null when no path', () => {
      const system = new PathFindingSystem();
      const entity = createTestEntity(0, 0);
      (entity as any).currentPath = [];

      const waypoint = system.getNextWaypoint(entity);

      expect(waypoint).toBeNull();
    });

    it('should return null when path is undefined', () => {
      const system = new PathFindingSystem();
      const entity = createTestEntity(0, 0);

      const waypoint = system.getNextWaypoint(entity);

      expect(waypoint).toBeNull();
    });
  });
});
