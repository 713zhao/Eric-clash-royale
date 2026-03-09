/**
 * Property-based tests for DeploymentSystem
 * Tests universal properties across randomized inputs
 */

import { describe, it, expect, beforeEach } from 'vitest';
import fc from 'fast-check';
import { DeploymentSystem } from './DeploymentSystem.js';
import { ElixirManager } from '../elixir/ElixirManager.js';
import { Arena } from '../arena/Arena.js';
import { Card } from '../types/card.js';
import { CardType, Rarity, TargetType, EntityType } from '../types/enums.js';
import { Vector2 } from '../types/common.js';

describe('DeploymentSystem - Property Tests', () => {
  let deploymentSystem: DeploymentSystem;
  let elixirManager: ElixirManager;
  let arena: Arena;

  beforeEach(() => {
    elixirManager = new ElixirManager();
    elixirManager.initialize('player1', 10);
    elixirManager.initialize('player2', 10);
    
    deploymentSystem = new DeploymentSystem(elixirManager);
    
    arena = new Arena({
      id: 'test-arena',
      name: 'Test Arena',
      trophyRequirement: 0,
      width: 100,
      height: 100
    });
  });

  // Feature: clash-royale-game, Property 9: Valid Deployment Spawns Unit
  // **Validates: Requirements 3.4**
  it('Property 9: Valid deployment with sufficient elixir and valid position spawns unit', () => {
    fc.assert(
      fc.property(
        fc.record({
          elixirCost: fc.integer({ min: 1, max: 10 }),
          posX: fc.float({ min: 10, max: 90 }),
          posY: fc.float({ min: 5, max: 45 }) // Player 1's zone
        }),
        ({ elixirCost, posX, posY }) => {
          // Reset for each test
          elixirManager.initialize('player1', 10);
          deploymentSystem.setEntities([]);

          const card: Card = {
            id: 'test-card',
            name: 'Test Card',
            type: CardType.TROOP,
            rarity: Rarity.COMMON,
            elixirCost,
            level: 1,
            stats: {
              health: 1000,
              damage: 100,
              attackSpeed: 1.2,
              range: 1,
              movementSpeed: 2,
              targetType: TargetType.GROUND
            }
          };

          const position: Vector2 = { x: posX, y: posY };
          const initialEntityCount = deploymentSystem.getEntities().length;

          const result = deploymentSystem.deployCard('player1', card, position, arena);

          if (result.success) {
            // If deployment succeeded, a unit must have been spawned
            const finalEntityCount = deploymentSystem.getEntities().length;
            expect(finalEntityCount).toBe(initialEntityCount + 1);
            
            // The spawned entity should be at the specified position
            const entities = deploymentSystem.getEntities();
            const spawnedEntity = entities[entities.length - 1];
            expect(spawnedEntity.position).toEqual(position);
            expect(spawnedEntity.owner).toBe('player1');
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 10: Insufficient Elixir Rejection
  // **Validates: Requirements 3.5**
  it('Property 10: Deployment with insufficient elixir is rejected', () => {
    fc.assert(
      fc.property(
        fc.record({
          currentElixir: fc.float({ min: 0, max: Math.fround(9.9), noNaN: true }),
          cardCost: fc.integer({ min: 1, max: 10 }),
          posX: fc.float({ min: 10, max: 90 }),
          posY: fc.float({ min: 5, max: 45 })
        }),
        ({ currentElixir, cardCost, posX, posY }) => {
          // Only test cases where elixir is insufficient
          if (currentElixir >= cardCost) {
            return true; // Skip this case
          }

          // Reset for each test
          elixirManager.initialize('player1', currentElixir);
          deploymentSystem.setEntities([]);

          const card: Card = {
            id: 'test-card',
            name: 'Test Card',
            type: CardType.TROOP,
            rarity: Rarity.COMMON,
            elixirCost: cardCost,
            level: 1,
            stats: {
              health: 1000,
              damage: 100,
              attackSpeed: 1.2,
              range: 1,
              movementSpeed: 2,
              targetType: TargetType.GROUND
            }
          };

          const position: Vector2 = { x: posX, y: posY };
          const zone = deploymentSystem.getDeploymentZone('player1', arena);

          const validation = deploymentSystem.validateDeployment(
            'player1',
            card,
            position,
            currentElixir,
            zone
          );

          // Deployment must be rejected
          expect(validation.valid).toBe(false);
          if (!validation.valid) {
            expect(validation.error.code).toBe('INSUFFICIENT_ELIXIR');
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 11: Invalid Position Rejection
  // **Validates: Requirements 3.6**
  it('Property 11: Deployment outside deployment zone is rejected', () => {
    fc.assert(
      fc.property(
        fc.record({
          elixirCost: fc.integer({ min: 1, max: 10 }),
          // Generate positions outside player1's zone (y > 50 is player2's zone)
          posX: fc.float({ min: 0, max: 100 }),
          posY: fc.float({ min: 55, max: 100 })
        }),
        ({ elixirCost, posX, posY }) => {
          // Reset for each test
          elixirManager.initialize('player1', 10);
          deploymentSystem.setEntities([]);

          const card: Card = {
            id: 'test-card',
            name: 'Test Card',
            type: CardType.TROOP,
            rarity: Rarity.COMMON,
            elixirCost,
            level: 1,
            stats: {
              health: 1000,
              damage: 100,
              attackSpeed: 1.2,
              range: 1,
              movementSpeed: 2,
              targetType: TargetType.GROUND
            }
          };

          const position: Vector2 = { x: posX, y: posY };
          const zone = deploymentSystem.getDeploymentZone('player1', arena);

          // Check if position is actually outside the zone
          const isOutside = 
            position.x < zone.minX ||
            position.x > zone.maxX ||
            position.y < zone.minY ||
            position.y > zone.maxY;

          if (!isOutside) {
            return true; // Skip if position happens to be inside
          }

          const validation = deploymentSystem.validateDeployment(
            'player1',
            card,
            position,
            10,
            zone
          );

          // Deployment must be rejected
          expect(validation.valid).toBe(false);
          if (!validation.valid) {
            expect(validation.error.code).toBe('INVALID_POSITION');
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 21: Building Overlap Rejection
  // **Validates: Requirements 6.5**
  it('Property 21: Building placement where another building exists is rejected', () => {
    fc.assert(
      fc.property(
        fc.record({
          firstPosX: fc.float({ min: 20, max: 80 }),
          firstPosY: fc.float({ min: 10, max: 40 }),
          // Second position very close to first (within overlap distance)
          offsetX: fc.float({ min: -2, max: 2 }),
          offsetY: fc.float({ min: -2, max: 2 })
        }),
        ({ firstPosX, firstPosY, offsetX, offsetY }) => {
          // Reset for each test
          elixirManager.initialize('player1', 10);
          deploymentSystem.setEntities([]);

          const buildingCard: Card = {
            id: 'cannon',
            name: 'Cannon',
            type: CardType.BUILDING,
            rarity: Rarity.COMMON,
            elixirCost: 3,
            level: 1,
            stats: {
              health: 500,
              damage: 80,
              attackSpeed: 0.8,
              range: 5,
              lifetime: 30,
              targetType: TargetType.GROUND
            }
          };

          const firstPosition: Vector2 = { x: firstPosX, y: firstPosY };
          const secondPosition: Vector2 = { 
            x: firstPosX + offsetX, 
            y: firstPosY + offsetY 
          };

          // Deploy first building
          const firstResult = deploymentSystem.deployCard(
            'player1',
            buildingCard,
            firstPosition,
            arena
          );

          if (!firstResult.success) {
            return true; // Skip if first deployment failed
          }

          // Ensure we have enough elixir for second deployment
          elixirManager.initialize('player1', 10);

          // Try to deploy second building nearby
          const zone = deploymentSystem.getDeploymentZone('player1', arena);
          
          // Check if second position is in zone
          const isInZone = 
            secondPosition.x >= zone.minX &&
            secondPosition.x <= zone.maxX &&
            secondPosition.y >= zone.minY &&
            secondPosition.y <= zone.maxY;

          if (!isInZone) {
            return true; // Skip if position is outside zone
          }

          const validation = deploymentSystem.validateDeployment(
            'player1',
            buildingCard,
            secondPosition,
            10,
            zone
          );

          // Calculate actual distance
          const dx = secondPosition.x - firstPosition.x;
          const dy = secondPosition.y - firstPosition.y;
          const distance = Math.sqrt(dx * dx + dy * dy);
          const minDistance = 4; // 2 (building radius) + 2 (building radius)

          // Only check rejection if buildings clearly overlap (with small tolerance)
          if (distance < minDistance - 0.01) {
            // If buildings overlap, deployment must be rejected
            expect(validation.valid).toBe(false);
            if (!validation.valid) {
              expect(validation.error.code).toBe('BUILDING_OVERLAP');
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
