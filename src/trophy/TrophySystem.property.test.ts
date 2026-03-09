/**
 * Property-based tests for TrophySystem
 * 
 * These tests validate universal properties across randomized inputs
 */

import { describe, it, expect, beforeEach } from 'vitest';
import fc from 'fast-check';
import { TrophySystem } from './TrophySystem.js';
import { Arena } from '../types/arena.js';

describe('TrophySystem - Property Tests', () => {
  let trophySystem: TrophySystem;
  let arenas: Arena[];

  beforeEach(() => {
    // Create test arenas with various trophy thresholds
    arenas = [
      {
        id: 'arena-1',
        name: 'Training Camp',
        trophyRequirement: 0,
        dimensions: { width: 18, height: 32 },
        player1DeploymentZone: { minX: 0, maxX: 9, minY: 16, maxY: 32 },
        player2DeploymentZone: { minX: 0, maxX: 9, minY: 0, maxY: 16 },
        towerPositions: {
          player1: {
            king: { x: 9, y: 28 },
            princessLeft: { x: 3, y: 24 },
            princessRight: { x: 15, y: 24 }
          },
          player2: {
            king: { x: 9, y: 4 },
            princessLeft: { x: 3, y: 8 },
            princessRight: { x: 15, y: 8 }
          }
        },
        unlockedCards: ['knight', 'archers']
      },
      {
        id: 'arena-2',
        name: 'Goblin Stadium',
        trophyRequirement: 400,
        dimensions: { width: 18, height: 32 },
        player1DeploymentZone: { minX: 0, maxX: 9, minY: 16, maxY: 32 },
        player2DeploymentZone: { minX: 0, maxX: 9, minY: 0, maxY: 16 },
        towerPositions: {
          player1: {
            king: { x: 9, y: 28 },
            princessLeft: { x: 3, y: 24 },
            princessRight: { x: 15, y: 24 }
          },
          player2: {
            king: { x: 9, y: 4 },
            princessLeft: { x: 3, y: 8 },
            princessRight: { x: 15, y: 8 }
          }
        },
        unlockedCards: ['knight', 'archers', 'goblins']
      },
      {
        id: 'arena-3',
        name: 'Bone Pit',
        trophyRequirement: 800,
        dimensions: { width: 18, height: 32 },
        player1DeploymentZone: { minX: 0, maxX: 9, minY: 16, maxY: 32 },
        player2DeploymentZone: { minX: 0, maxX: 9, minY: 0, maxY: 16 },
        towerPositions: {
          player1: {
            king: { x: 9, y: 28 },
            princessLeft: { x: 3, y: 24 },
            princessRight: { x: 15, y: 24 }
          },
          player2: {
            king: { x: 9, y: 4 },
            princessLeft: { x: 3, y: 8 },
            princessRight: { x: 15, y: 8 }
          }
        },
        unlockedCards: ['knight', 'archers', 'goblins', 'skeleton-army']
      },
      {
        id: 'arena-4',
        name: 'P.E.K.K.A\'s Playhouse',
        trophyRequirement: 1400,
        dimensions: { width: 18, height: 32 },
        player1DeploymentZone: { minX: 0, maxX: 9, minY: 16, maxY: 32 },
        player2DeploymentZone: { minX: 0, maxX: 9, minY: 0, maxY: 16 },
        towerPositions: {
          player1: {
            king: { x: 9, y: 28 },
            princessLeft: { x: 3, y: 24 },
            princessRight: { x: 15, y: 24 }
          },
          player2: {
            king: { x: 9, y: 4 },
            princessLeft: { x: 3, y: 8 },
            princessRight: { x: 15, y: 8 }
          }
        },
        unlockedCards: ['knight', 'archers', 'goblins', 'skeleton-army', 'pekka']
      }
    ];

    trophySystem = new TrophySystem(arenas);
  });

  // Feature: clash-royale-game, Property 33: Trophy Non-Negativity
  // **Validates: Requirements 11.3**
  describe('Property 33: Trophy Non-Negativity', () => {
    it('trophy count must never be negative after applying any trophy change', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 10000 }), // current trophies
          fc.integer({ min: -100, max: 100 }) // trophy change
        , (currentTrophies, change) => {
            const newTrophies = trophySystem.applyTrophyChange(currentTrophies, change);
            
            // Trophy count must never be negative
            expect(newTrophies).toBeGreaterThanOrEqual(0);
          })
        , { numRuns: 100 }
      );
    });

    it('trophy count must be 0 when loss exceeds current trophies', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 100 }), // low trophy count
          fc.integer({ min: 101, max: 1000 }) // large loss
        , (currentTrophies, loss) => {
            const newTrophies = trophySystem.applyTrophyChange(currentTrophies, -loss);
            
            // When loss exceeds current trophies, result must be exactly 0
            expect(newTrophies).toBe(0);
          })
        , { numRuns: 100 }
      );
    });

    it('trophy changes from match results must maintain non-negativity', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 10000 }), // winner trophies
          fc.integer({ min: 0, max: 10000 }), // loser trophies
          fc.integer({ min: 0, max: 100 })    // loser current trophies
        , (winnerTrophies, loserTrophiesForCalc, loserCurrentTrophies) => {
            const changes = trophySystem.awardTrophies(winnerTrophies, loserTrophiesForCalc);
            const newLoserTrophies = trophySystem.applyTrophyChange(loserCurrentTrophies, -changes.loserLoss);
            
            // Even after losing a match, trophies must not be negative
            expect(newLoserTrophies).toBeGreaterThanOrEqual(0);
          })
        , { numRuns: 100 }
      );
    });
  });

  // Feature: clash-royale-game, Property 34: Arena Unlock at Threshold
  // **Validates: Requirements 11.4**
  describe('Property 34: Arena Unlock at Threshold', () => {
    it('reaching an arena threshold must unlock that arena', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...arenas.slice(1)) // Pick any arena except the first
        , (targetArena) => {
            const belowThreshold = targetArena.trophyRequirement - 1;
            const atThreshold = targetArena.trophyRequirement;
            
            // Check arena unlock when crossing threshold
            const unlockedArena = trophySystem.checkArenaUnlock(belowThreshold, atThreshold);
            
            // Must unlock the target arena
            expect(unlockedArena).not.toBeNull();
            expect(unlockedArena?.id).toBe(targetArena.id);
          })
        , { numRuns: 100 }
      );
    });

    it('trophy count at or above threshold must return correct arena', () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...arenas),
          fc.integer({ min: 0, max: 5000 })
        , (arena, extraTrophies) => {
            const trophyCount = arena.trophyRequirement + extraTrophies;
            const currentArena = trophySystem.getArena(trophyCount);
            
            // Must return an arena with requirement <= trophy count
            expect(currentArena.trophyRequirement).toBeLessThanOrEqual(trophyCount);
            
            // Must be the highest qualifying arena
            const nextArena = trophySystem.getNextArena(currentArena);
            if (nextArena) {
              expect(nextArena.trophyRequirement).toBeGreaterThan(trophyCount);
            }
          })
        , { numRuns: 100 }
      );
    });

    it('crossing multiple arena thresholds must unlock the highest arena', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 300 }),    // start below first threshold
          fc.integer({ min: 1500, max: 5000 }) // end well above multiple thresholds
        , (startTrophies, endTrophies) => {
            const unlockedArena = trophySystem.checkArenaUnlock(startTrophies, endTrophies);
            
            if (unlockedArena) {
              // The unlocked arena must be the one corresponding to end trophies
              const expectedArena = trophySystem.getArena(endTrophies);
              expect(unlockedArena.id).toBe(expectedArena.id);
            }
          })
        , { numRuns: 100 }
      );
    });

    it('arena unlocks must be associated with correct card unlocks', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 10000 })
        , (trophyCount) => {
            const arena = trophySystem.getArena(trophyCount);
            
            // Arena must have unlocked cards defined
            expect(arena.unlockedCards).toBeDefined();
            expect(Array.isArray(arena.unlockedCards)).toBe(true);
            
            // Higher arenas should have more or equal cards
            const arenaIndex = arenas.findIndex(a => a.id === arena.id);
            if (arenaIndex > 0) {
              const previousArena = arenas[arenaIndex - 1];
              expect(arena.unlockedCards.length).toBeGreaterThanOrEqual(previousArena.unlockedCards.length);
            }
          })
        , { numRuns: 100 }
      );
    });
  });

  describe('Trophy Award Calculation Properties', () => {
    it('trophy awards must be within valid range', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 10000 }),
          fc.integer({ min: 0, max: 10000 })
        , (winnerTrophies, loserTrophies) => {
            const changes = trophySystem.awardTrophies(winnerTrophies, loserTrophies);
            
            // Trophy gains and losses must be within bounds
            expect(changes.winnerGain).toBeGreaterThanOrEqual(10);
            expect(changes.winnerGain).toBeLessThanOrEqual(40);
            expect(changes.loserLoss).toBeGreaterThanOrEqual(10);
            expect(changes.loserLoss).toBeLessThanOrEqual(40);
          })
        , { numRuns: 100 }
      );
    });

    it('higher opponent trophies should result in higher gains', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 100, max: 5000 }),
          fc.integer({ min: 100, max: 2000 })
        , (baseTrophies, trophyDiff) => {
            const equalMatch = trophySystem.awardTrophies(baseTrophies, baseTrophies);
            const upsideMatch = trophySystem.awardTrophies(baseTrophies, baseTrophies + trophyDiff);
            
            // Beating higher-ranked opponent should give more trophies
            expect(upsideMatch.winnerGain).toBeGreaterThanOrEqual(equalMatch.winnerGain);
          })
        , { numRuns: 100 }
      );
    });

    it('trophy changes must be positive integers', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 10000 }),
          fc.integer({ min: 0, max: 10000 })
        , (winnerTrophies, loserTrophies) => {
            const changes = trophySystem.awardTrophies(winnerTrophies, loserTrophies);
            
            // Trophy changes must be positive integers
            expect(changes.winnerGain).toBeGreaterThan(0);
            expect(changes.loserLoss).toBeGreaterThan(0);
            expect(Number.isInteger(changes.winnerGain)).toBe(true);
            expect(Number.isInteger(changes.loserLoss)).toBe(true);
          })
        , { numRuns: 100 }
      );
    });
  });

  describe('Arena System Properties', () => {
    it('arena lookup must be deterministic', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 10000 })
        , (trophyCount) => {
            const arena1 = trophySystem.getArena(trophyCount);
            const arena2 = trophySystem.getArena(trophyCount);
            
            // Same trophy count must always return same arena
            expect(arena1.id).toBe(arena2.id);
          })
        , { numRuns: 100 }
      );
    });

    it('arena requirements must be monotonically increasing', () => {
      const allArenas = trophySystem.getArenas();
      
      for (let i = 1; i < allArenas.length; i++) {
        expect(allArenas[i].trophyRequirement).toBeGreaterThan(allArenas[i - 1].trophyRequirement);
      }
    });

    it('trophy count must always qualify for returned arena', () => {
      fc.assert(
        fc.property(
          fc.integer({ min: 0, max: 10000 })
        , (trophyCount) => {
            const arena = trophySystem.getArena(trophyCount);
            
            // Trophy count must meet arena requirement
            expect(trophyCount).toBeGreaterThanOrEqual(arena.trophyRequirement);
          })
        , { numRuns: 100 }
      );
    });
  });
});
