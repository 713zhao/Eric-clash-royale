/**
 * Property-based tests for BuildingSystem
 * 
 * **Validates: Requirements 6.1, 6.2, 6.3, 6.4**
 */

import { describe, it, expect, beforeEach } from 'vitest';
import fc from 'fast-check';
import { BuildingSystem } from './BuildingSystem.js';
import { Building } from '../types/entity.js';
import { EntityType, TargetType } from '../types/enums.js';

describe('BuildingSystem - Property Tests', () => {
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

  // Feature: clash-royale-game, Property 18: Building Placement at Specified Location
  it('Property 18: buildings must appear at the exact specified position', () => {
    fc.assert(
      fc.property(
        fc.record({
          x: fc.float({ min: -100, max: 100, noNaN: true }),
          y: fc.float({ min: -100, max: 100, noNaN: true }),
          lifetime: fc.integer({ min: 10, max: 120 }),
          radius: fc.float({ min: 1, max: 5, noNaN: true })
        }),
        ({ x, y, lifetime, radius }) => {
          const building = createTestBuilding('building', 0, 0, lifetime, radius);
          const position = { x, y };

          const result = system.placeBuilding(building, position);

          if (result) {
            expect(building.position.x).toBe(x);
            expect(building.position.y).toBe(y);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 19: Building Position Invariant
  it('Property 19: building position must remain constant throughout its lifetime', () => {
    fc.assert(
      fc.property(
        fc.record({
          x: fc.float({ min: -100, max: 100, noNaN: true }),
          y: fc.float({ min: -100, max: 100, noNaN: true }),
          lifetime: fc.integer({ min: 20, max: 120 }),
          updateCount: fc.integer({ min: 1, max: 10 }),
          deltaTime: fc.float({ min: Math.fround(0.1), max: 5, noNaN: true })
        }),
        ({ x, y, lifetime, updateCount, deltaTime }) => {
          const building = createTestBuilding('building', 0, 0, lifetime);
          const position = { x, y };

          system.placeBuilding(building, position);
          
          // Store original position from the system's building
          const placedBuilding = system.getBuilding('building');
          if (!placedBuilding) return; // Building wasn't placed
          
          const originalX = placedBuilding.position.x;
          const originalY = placedBuilding.position.y;

          // Update multiple times
          for (let i = 0; i < updateCount; i++) {
            system.update(deltaTime);
            
            // Check if building still exists
            const currentBuilding = system.getBuilding('building');
            if (currentBuilding) {
              // Position should not have changed (allow for floating point tolerance)
              expect(Math.abs(currentBuilding.position.x - originalX)).toBeLessThan(0.0001);
              expect(Math.abs(currentBuilding.position.y - originalY)).toBeLessThan(0.0001);
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 20: Building Lifetime Expiration
  it('Property 20: buildings must be removed when lifetime expires or health reaches zero', () => {
    fc.assert(
      fc.property(
        fc.record({
          lifetime: fc.integer({ min: 5, max: 30 }),
          updateTime: fc.float({ min: 1, max: 50, noNaN: true })
        }),
        ({ lifetime, updateTime }) => {
          // Create a fresh system for each property test run to avoid state pollution
          const freshSystem = new BuildingSystem();
          const building = createTestBuilding('building', 0, 0, lifetime);
          freshSystem.placeBuilding(building, { x: 0, y: 0 });

          freshSystem.update(updateTime);

          const stillExists = freshSystem.getBuilding('building') !== undefined;
          
          // Building should exist if update time is less than lifetime
          // Allow tolerance for floating point precision
          const tolerance = 0.1;
          if (updateTime < lifetime - tolerance) {
            expect(stillExists).toBe(true);
          } else if (updateTime > lifetime + tolerance) {
            expect(stillExists).toBe(false);
          }
          // For values very close to lifetime, either outcome is acceptable due to floating point
        }
      ),
      { numRuns: 100 }
    );
  });

  it('building with zero health is removed on next update', () => {
    fc.assert(
      fc.property(
        fc.record({
          lifetime: fc.integer({ min: 30, max: 120 }),
          deltaTime: fc.float({ min: Math.fround(0.1), max: 5, noNaN: true })
        }),
        ({ lifetime, deltaTime }) => {
          const building = createTestBuilding('building', 0, 0, lifetime);
          system.placeBuilding(building, { x: 0, y: 0 });

          // Set health to zero
          building.health = 0;

          system.update(deltaTime);

          expect(system.getBuilding('building')).toBeUndefined();
          expect(building.isAlive).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('remaining lifetime decreases monotonically', () => {
    fc.assert(
      fc.property(
        fc.record({
          lifetime: fc.integer({ min: 20, max: 120 }),
          deltaTime: fc.float({ min: Math.fround(0.1), max: 5, noNaN: true })
        }),
        ({ lifetime, deltaTime }) => {
          const building = createTestBuilding('building', 0, 0, lifetime);
          system.placeBuilding(building, { x: 0, y: 0 });

          // Get initial lifetime from the system's building
          const placedBuilding = system.getBuilding('building');
          if (!placedBuilding) return; // Building wasn't placed
          
          const initialLifetime = placedBuilding.remainingLifetime;

          system.update(deltaTime);

          const currentBuilding = system.getBuilding('building');
          if (currentBuilding) {
            expect(currentBuilding.remainingLifetime).toBeLessThan(initialLifetime);
            // Allow tolerance for floating point precision
            expect(Math.abs(currentBuilding.remainingLifetime - (initialLifetime - deltaTime))).toBeLessThan(0.01);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
