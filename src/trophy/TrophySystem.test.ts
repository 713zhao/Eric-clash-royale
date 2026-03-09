/**
 * Unit tests for TrophySystem
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { TrophySystem } from './TrophySystem.js';
import { Arena } from '../types/arena.js';

describe('TrophySystem', () => {
  let trophySystem: TrophySystem;
  let arenas: Arena[];

  beforeEach(() => {
    // Create test arenas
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
        unlockedCards: ['knight', 'archers', 'arrows']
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
        unlockedCards: ['knight', 'archers', 'arrows', 'goblins']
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
        unlockedCards: ['knight', 'archers', 'arrows', 'goblins', 'skeleton-army']
      }
    ];

    trophySystem = new TrophySystem(arenas);
  });

  describe('awardTrophies', () => {
    it('should award trophies based on opponent trophy count', () => {
      const result = trophySystem.awardTrophies(1000, 1000);
      
      expect(result.winnerGain).toBeGreaterThan(0);
      expect(result.loserLoss).toBeGreaterThan(0);
    });

    it('should award more trophies when beating higher-ranked opponent', () => {
      const equalMatch = trophySystem.awardTrophies(1000, 1000);
      const upsideWin = trophySystem.awardTrophies(1000, 1500);
      
      expect(upsideWin.winnerGain).toBeGreaterThan(equalMatch.winnerGain);
    });

    it('should award fewer trophies when beating lower-ranked opponent', () => {
      const equalMatch = trophySystem.awardTrophies(1000, 1000);
      const downsideWin = trophySystem.awardTrophies(1500, 1000);
      
      expect(downsideWin.winnerGain).toBeLessThan(equalMatch.winnerGain);
    });

    it('should lose fewer trophies when losing to higher-ranked opponent', () => {
      const equalMatch = trophySystem.awardTrophies(1000, 1000);
      const upsideLoss = trophySystem.awardTrophies(1500, 1000);
      
      expect(upsideLoss.loserLoss).toBeLessThan(equalMatch.loserLoss);
    });

    it('should lose more trophies when losing to lower-ranked opponent', () => {
      const equalMatch = trophySystem.awardTrophies(1000, 1000);
      const downsideLoss = trophySystem.awardTrophies(1000, 1500);
      
      expect(downsideLoss.loserLoss).toBeGreaterThan(equalMatch.loserLoss);
    });

    it('should enforce minimum trophy gain of 10', () => {
      // Winner has much higher trophies than loser
      const result = trophySystem.awardTrophies(5000, 100);
      
      expect(result.winnerGain).toBeGreaterThanOrEqual(10);
    });

    it('should enforce maximum trophy gain of 40', () => {
      // Winner has much lower trophies than loser
      const result = trophySystem.awardTrophies(100, 5000);
      
      expect(result.winnerGain).toBeLessThanOrEqual(40);
    });

    it('should enforce minimum trophy loss of 10', () => {
      // Loser has much higher trophies than winner
      const result = trophySystem.awardTrophies(5000, 100);
      
      expect(result.loserLoss).toBeGreaterThanOrEqual(10);
    });

    it('should enforce maximum trophy loss of 40', () => {
      // Loser has much lower trophies than winner
      const result = trophySystem.awardTrophies(100, 5000);
      
      expect(result.loserLoss).toBeLessThanOrEqual(40);
    });
  });

  describe('applyTrophyChange', () => {
    it('should add positive trophy change', () => {
      const result = trophySystem.applyTrophyChange(1000, 30);
      expect(result).toBe(1030);
    });

    it('should subtract negative trophy change', () => {
      const result = trophySystem.applyTrophyChange(1000, -30);
      expect(result).toBe(970);
    });

    it('should enforce non-negativity (minimum 0)', () => {
      const result = trophySystem.applyTrophyChange(20, -30);
      expect(result).toBe(0);
    });

    it('should return 0 when trophies would go negative', () => {
      const result = trophySystem.applyTrophyChange(10, -100);
      expect(result).toBe(0);
    });

    it('should handle zero change', () => {
      const result = trophySystem.applyTrophyChange(1000, 0);
      expect(result).toBe(1000);
    });
  });

  describe('getArena', () => {
    it('should return Training Camp for 0 trophies', () => {
      const arena = trophySystem.getArena(0);
      expect(arena.name).toBe('Training Camp');
    });

    it('should return Training Camp for trophies below 400', () => {
      const arena = trophySystem.getArena(399);
      expect(arena.name).toBe('Training Camp');
    });

    it('should return Goblin Stadium for 400 trophies', () => {
      const arena = trophySystem.getArena(400);
      expect(arena.name).toBe('Goblin Stadium');
    });

    it('should return Goblin Stadium for trophies between 400 and 799', () => {
      const arena = trophySystem.getArena(600);
      expect(arena.name).toBe('Goblin Stadium');
    });

    it('should return Bone Pit for 800 trophies', () => {
      const arena = trophySystem.getArena(800);
      expect(arena.name).toBe('Bone Pit');
    });

    it('should return Bone Pit for trophies above 800', () => {
      const arena = trophySystem.getArena(5000);
      expect(arena.name).toBe('Bone Pit');
    });
  });

  describe('checkArenaUnlock', () => {
    it('should return null when arena does not change', () => {
      const result = trophySystem.checkArenaUnlock(100, 200);
      expect(result).toBeNull();
    });

    it('should return new arena when crossing threshold', () => {
      const result = trophySystem.checkArenaUnlock(350, 450);
      expect(result).not.toBeNull();
      expect(result?.name).toBe('Goblin Stadium');
    });

    it('should return new arena when reaching exact threshold', () => {
      const result = trophySystem.checkArenaUnlock(399, 400);
      expect(result).not.toBeNull();
      expect(result?.name).toBe('Goblin Stadium');
    });

    it('should return null when losing trophies within same arena', () => {
      const result = trophySystem.checkArenaUnlock(500, 450);
      expect(result).toBeNull();
    });

    it('should detect arena change when dropping below threshold', () => {
      // In this implementation, arena changes are detected in both directions
      const result = trophySystem.checkArenaUnlock(450, 350);
      expect(result).not.toBeNull();
      expect(result?.name).toBe('Training Camp');
    });

    it('should handle multiple arena jumps', () => {
      const result = trophySystem.checkArenaUnlock(0, 1000);
      expect(result).not.toBeNull();
      expect(result?.name).toBe('Bone Pit');
    });
  });

  describe('getArenas', () => {
    it('should return all arenas', () => {
      const result = trophySystem.getArenas();
      expect(result).toHaveLength(3);
    });

    it('should return arenas sorted by trophy requirement', () => {
      const result = trophySystem.getArenas();
      expect(result[0].trophyRequirement).toBe(0);
      expect(result[1].trophyRequirement).toBe(400);
      expect(result[2].trophyRequirement).toBe(800);
    });

    it('should return a copy of arenas array', () => {
      const result = trophySystem.getArenas();
      result.pop();
      expect(trophySystem.getArenas()).toHaveLength(3);
    });
  });

  describe('getNextArena', () => {
    it('should return next arena', () => {
      const currentArena = arenas[0];
      const nextArena = trophySystem.getNextArena(currentArena);
      expect(nextArena?.name).toBe('Goblin Stadium');
    });

    it('should return null for highest arena', () => {
      const currentArena = arenas[2];
      const nextArena = trophySystem.getNextArena(currentArena);
      expect(nextArena).toBeNull();
    });

    it('should return null for unknown arena', () => {
      const unknownArena: Arena = {
        id: 'unknown',
        name: 'Unknown',
        trophyRequirement: 9999,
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
        unlockedCards: []
      };
      const nextArena = trophySystem.getNextArena(unknownArena);
      expect(nextArena).toBeNull();
    });
  });

  describe('integration scenarios', () => {
    it('should handle complete win scenario', () => {
      const winnerTrophies = 1000;
      const loserTrophies = 1050;
      
      // Calculate trophy changes
      const changes = trophySystem.awardTrophies(winnerTrophies, loserTrophies);
      
      // Apply changes
      const newWinnerTrophies = trophySystem.applyTrophyChange(winnerTrophies, changes.winnerGain);
      const newLoserTrophies = trophySystem.applyTrophyChange(loserTrophies, -changes.loserLoss);
      
      // Check results
      expect(newWinnerTrophies).toBeGreaterThan(winnerTrophies);
      expect(newLoserTrophies).toBeLessThan(loserTrophies);
      expect(newLoserTrophies).toBeGreaterThanOrEqual(0);
    });

    it('should handle arena unlock on win', () => {
      const winnerTrophies = 380;
      const loserTrophies = 400;
      
      const changes = trophySystem.awardTrophies(winnerTrophies, loserTrophies);
      const newWinnerTrophies = trophySystem.applyTrophyChange(winnerTrophies, changes.winnerGain);
      
      const unlockedArena = trophySystem.checkArenaUnlock(winnerTrophies, newWinnerTrophies);
      
      expect(unlockedArena).not.toBeNull();
      expect(unlockedArena?.name).toBe('Goblin Stadium');
    });

    it('should handle low trophy player losing', () => {
      const winnerTrophies = 500;
      const loserTrophies = 15;
      
      const changes = trophySystem.awardTrophies(winnerTrophies, loserTrophies);
      const newLoserTrophies = trophySystem.applyTrophyChange(loserTrophies, -changes.loserLoss);
      
      // Should not go below 0
      expect(newLoserTrophies).toBe(0);
    });
  });
});
