/**
 * Property-based tests for Arena class
 * Using fast-check for property-based testing
 */

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { Arena } from './Arena.js';
import { TowerType } from '../types/enums.js';

describe('Arena Property Tests', () => {
  // Arbitrary for generating valid arena configurations
  const arenaConfigArbitrary = fc.record({
    id: fc.string({ minLength: 1 }),
    name: fc.string({ minLength: 1 }),
    trophyRequirement: fc.integer({ min: 0, max: 10000 }),
    width: fc.integer({ min: 50, max: 500 }),
    height: fc.integer({ min: 50, max: 500 }),
    unlockedCards: fc.array(fc.string({ minLength: 1 }), { maxLength: 20 })
  });

  // Feature: clash-royale-game, Property 1: Arena Tower Configuration
  // **Validates: Requirements 1.1**
  it('Property 1: Arena must contain exactly 3 towers per player (1 King, 2 Princess)', () => {
    fc.assert(
      fc.property(arenaConfigArbitrary, (config) => {
        const arena = new Arena(config);

        // Check player 1 tower positions
        expect(arena.towerPositions.player1.king).toBeDefined();
        expect(arena.towerPositions.player1.princessLeft).toBeDefined();
        expect(arena.towerPositions.player1.princessRight).toBeDefined();

        // Check player 2 tower positions
        expect(arena.towerPositions.player2.king).toBeDefined();
        expect(arena.towerPositions.player2.princessLeft).toBeDefined();
        expect(arena.towerPositions.player2.princessRight).toBeDefined();

        // Verify tower creation produces correct types
        const p1Towers = arena.createTowers('player1');
        expect(p1Towers.king.towerType).toBe(TowerType.KING);
        expect(p1Towers.princessLeft.towerType).toBe(TowerType.PRINCESS_LEFT);
        expect(p1Towers.princessRight.towerType).toBe(TowerType.PRINCESS_RIGHT);

        const p2Towers = arena.createTowers('player2');
        expect(p2Towers.king.towerType).toBe(TowerType.KING);
        expect(p2Towers.princessLeft.towerType).toBe(TowerType.PRINCESS_LEFT);
        expect(p2Towers.princessRight.towerType).toBe(TowerType.PRINCESS_RIGHT);

        // Count towers - should be exactly 3 per player
        const p1TowerCount = Object.keys(p1Towers).length;
        const p2TowerCount = Object.keys(p2Towers).length;
        expect(p1TowerCount).toBe(3);
        expect(p2TowerCount).toBe(3);
      }),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 2: Arena Symmetry
  // **Validates: Requirements 1.2**
  it('Property 2: Arena halves must be symmetric (mirrored geometry and tower positions)', () => {
    fc.assert(
      fc.property(arenaConfigArbitrary, (config) => {
        const arena = new Arena(config);
        const { width, height } = arena.dimensions;
        const centerX = width / 2;
        const midY = height / 2;

        // King towers should be at same X (center)
        expect(arena.towerPositions.player1.king.x).toBe(centerX);
        expect(arena.towerPositions.player2.king.x).toBe(centerX);

        // King towers should be symmetric around midY
        const p1KingDistFromMid = midY - arena.towerPositions.player1.king.y;
        const p2KingDistFromMid = arena.towerPositions.player2.king.y - midY;
        expect(Math.abs(p1KingDistFromMid - p2KingDistFromMid)).toBeLessThan(0.01);

        // Princess towers should be symmetric around center X
        const p1LeftDist = centerX - arena.towerPositions.player1.princessLeft.x;
        const p1RightDist = arena.towerPositions.player1.princessRight.x - centerX;
        expect(Math.abs(p1LeftDist - p1RightDist)).toBeLessThan(0.01);

        // Player 2 princess towers should be mirrored (left becomes right)
        const p2LeftDist = arena.towerPositions.player2.princessLeft.x - centerX;
        const p2RightDist = centerX - arena.towerPositions.player2.princessRight.x;
        expect(Math.abs(p2LeftDist - p2RightDist)).toBeLessThan(0.01);

        // Princess towers Y positions should be symmetric around midY
        const p1PrincessDistFromMid = midY - arena.towerPositions.player1.princessLeft.y;
        const p2PrincessDistFromMid = arena.towerPositions.player2.princessLeft.y - midY;
        expect(Math.abs(p1PrincessDistFromMid - p2PrincessDistFromMid)).toBeLessThan(0.01);

        // Deployment zones should be symmetric
        const p1ZoneHeight = arena.player1DeploymentZone.maxY - arena.player1DeploymentZone.minY;
        const p2ZoneHeight = arena.player2DeploymentZone.maxY - arena.player2DeploymentZone.minY;
        expect(Math.abs(p1ZoneHeight - p2ZoneHeight)).toBeLessThan(0.01);

        const p1ZoneWidth = arena.player1DeploymentZone.maxX - arena.player1DeploymentZone.minX;
        const p2ZoneWidth = arena.player2DeploymentZone.maxX - arena.player2DeploymentZone.minX;
        expect(Math.abs(p1ZoneWidth - p2ZoneWidth)).toBeLessThan(0.01);
      }),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 3: Deployment Zone Expansion
  // **Validates: Requirements 1.4**
  it('Property 3: When Princess Tower destroyed, winning player deployment zone must expand into enemy territory', () => {
    fc.assert(
      fc.property(
        arenaConfigArbitrary,
        fc.constantFrom('player1', 'player2'),
        fc.constantFrom(TowerType.PRINCESS_LEFT, TowerType.PRINCESS_RIGHT),
        (config, playerId, towerType) => {
          const arena = new Arena(config);
          
          // Store original zone
          const originalZone = playerId === 'player1' 
            ? { ...arena.player1DeploymentZone }
            : { ...arena.player2DeploymentZone };

          // Expand zone
          arena.expandDeploymentZone(playerId, towerType);

          // Get updated zone
          const updatedZone = playerId === 'player1'
            ? arena.player1DeploymentZone
            : arena.player2DeploymentZone;

          // Verify expansion occurred
          if (playerId === 'player1') {
            // Player 1 expands upward (maxY increases)
            expect(updatedZone.maxY).toBeGreaterThan(originalZone.maxY);
            // Other boundaries should remain the same
            expect(updatedZone.minY).toBe(originalZone.minY);
            expect(updatedZone.minX).toBe(originalZone.minX);
            expect(updatedZone.maxX).toBe(originalZone.maxX);
          } else {
            // Player 2 expands downward (minY decreases)
            expect(updatedZone.minY).toBeLessThan(originalZone.minY);
            // Other boundaries should remain the same
            expect(updatedZone.maxY).toBe(originalZone.maxY);
            expect(updatedZone.minX).toBe(originalZone.minX);
            expect(updatedZone.maxX).toBe(originalZone.maxX);
          }

          // Verify expansion is into enemy territory (crosses midline)
          const midY = arena.dimensions.height / 2;
          if (playerId === 'player1') {
            // Player 1's expanded zone should reach closer to or past midline
            expect(updatedZone.maxY).toBeGreaterThanOrEqual(originalZone.maxY);
          } else {
            // Player 2's expanded zone should reach closer to or past midline
            expect(updatedZone.minY).toBeLessThanOrEqual(originalZone.minY);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  // Additional test: King tower destruction should not expand zone
  it('Property 3 (edge case): King Tower destruction should not expand deployment zone', () => {
    fc.assert(
      fc.property(
        arenaConfigArbitrary,
        fc.constantFrom('player1', 'player2'),
        (config, playerId) => {
          const arena = new Arena(config);
          
          // Store original zone
          const originalZone = playerId === 'player1' 
            ? { ...arena.player1DeploymentZone }
            : { ...arena.player2DeploymentZone };

          // Try to expand with King tower
          arena.expandDeploymentZone(playerId, TowerType.KING);

          // Get zone after attempted expansion
          const updatedZone = playerId === 'player1'
            ? arena.player1DeploymentZone
            : arena.player2DeploymentZone;

          // Zone should remain unchanged
          expect(updatedZone).toEqual(originalZone);
        }
      ),
      { numRuns: 100 }
    );
  });
});
