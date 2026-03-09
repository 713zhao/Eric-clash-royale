/**
 * Property-based tests for PathFindingSystem
 * 
 * **Validates: Requirements 4.1, 4.2**
 */

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { PathFindingSystem } from './PathFindingSystem.js';
import { Entity } from '../types/entity.js';
import { EntityType, TargetType } from '../types/enums.js';

describe('PathFindingSystem - Property Tests', () => {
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

  // Feature: clash-royale-game, Property 12: Troop Pathfinding Initialization
  it('Property 12: deployed troops must have a path calculated toward nearest enemy', () => {
    fc.assert(
      fc.property(
        fc.record({
          startX: fc.float({ min: -50, max: 50, noNaN: true }),
          startY: fc.float({ min: -50, max: 50, noNaN: true }),
          goalX: fc.float({ min: -50, max: 50, noNaN: true }),
          goalY: fc.float({ min: -50, max: 50, noNaN: true }),
          obstacleCount: fc.integer({ min: 0, max: 3 })
        }),
        ({ startX, startY, goalX, goalY, obstacleCount }) => {
          const system = new PathFindingSystem();
          const start = { x: startX, y: startY };
          const goal = { x: goalX, y: goalY };

          // Create random obstacles
          const obstacles: Entity[] = [];
          for (let i = 0; i < obstacleCount; i++) {
            const obstacleX = startX + (goalX - startX) * (i + 1) / (obstacleCount + 1);
            const obstacleY = startY + (goalY - startY) * (i + 1) / (obstacleCount + 1);
            obstacles.push(createTestEntity(obstacleX, obstacleY, 1));
          }

          const path = system.calculatePath(start, goal, obstacles);

          // Path must exist
          expect(path).toBeDefined();
          expect(path.length).toBeGreaterThan(0);

          // Last waypoint should be the goal
          expect(path[path.length - 1]).toEqual(goal);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('path calculation is deterministic', () => {
    fc.assert(
      fc.property(
        fc.record({
          startX: fc.float({ min: -50, max: 50, noNaN: true }),
          startY: fc.float({ min: -50, max: 50, noNaN: true }),
          goalX: fc.float({ min: -50, max: 50, noNaN: true }),
          goalY: fc.float({ min: -50, max: 50, noNaN: true })
        }),
        ({ startX, startY, goalX, goalY }) => {
          const system = new PathFindingSystem();
          const start = { x: startX, y: startY };
          const goal = { x: goalX, y: goalY };
          const obstacles: Entity[] = [];

          const path1 = system.calculatePath(start, goal, obstacles);
          const path2 = system.calculatePath(start, goal, obstacles);

          // Same inputs should produce same path
          expect(path1).toEqual(path2);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('path update maintains goal', () => {
    fc.assert(
      fc.property(
        fc.record({
          entityX: fc.float({ min: -50, max: 50, noNaN: true }),
          entityY: fc.float({ min: -50, max: 50, noNaN: true }),
          goalX: fc.float({ min: -50, max: 50, noNaN: true }),
          goalY: fc.float({ min: -50, max: 50, noNaN: true })
        }),
        ({ entityX, entityY, goalX, goalY }) => {
          const system = new PathFindingSystem();
          const entity = createTestEntity(entityX, entityY);
          const currentPath = [{ x: goalX, y: goalY }];
          const obstacles: Entity[] = [];

          const newPath = system.updatePath(entity, currentPath, obstacles);

          // Goal should remain the same
          expect(newPath[newPath.length - 1]).toEqual({ x: goalX, y: goalY });
        }
      ),
      { numRuns: 100 }
    );
  });
});
