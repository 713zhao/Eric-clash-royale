/**
 * Unit tests for Arena class
 */

import { describe, it, expect } from 'vitest';
import { Arena } from './Arena.js';
import { TowerType } from '../types/enums.js';

describe('Arena', () => {
  const createTestArena = () => {
    return new Arena({
      id: 'test-arena',
      name: 'Test Arena',
      trophyRequirement: 0,
      width: 100,
      height: 100,
      unlockedCards: ['card1', 'card2']
    });
  };

  describe('initialization', () => {
    it('should create arena with correct dimensions', () => {
      const arena = createTestArena();
      
      expect(arena.dimensions.width).toBe(100);
      expect(arena.dimensions.height).toBe(100);
      expect(arena.id).toBe('test-arena');
      expect(arena.name).toBe('Test Arena');
      expect(arena.trophyRequirement).toBe(0);
    });

    it('should initialize with unlocked cards', () => {
      const arena = createTestArena();
      
      expect(arena.unlockedCards).toEqual(['card1', 'card2']);
    });

    it('should initialize with empty unlocked cards if not provided', () => {
      const arena = new Arena({
        id: 'test',
        name: 'Test',
        trophyRequirement: 0,
        width: 100,
        height: 100
      });
      
      expect(arena.unlockedCards).toEqual([]);
    });
  });

  describe('tower positions', () => {
    it('should create exactly 3 towers per player', () => {
      const arena = createTestArena();
      
      expect(arena.towerPositions.player1.king).toBeDefined();
      expect(arena.towerPositions.player1.princessLeft).toBeDefined();
      expect(arena.towerPositions.player1.princessRight).toBeDefined();
      
      expect(arena.towerPositions.player2.king).toBeDefined();
      expect(arena.towerPositions.player2.princessLeft).toBeDefined();
      expect(arena.towerPositions.player2.princessRight).toBeDefined();
    });

    it('should position king towers at center X', () => {
      const arena = createTestArena();
      const centerX = arena.dimensions.width / 2;
      
      expect(arena.towerPositions.player1.king.x).toBe(centerX);
      expect(arena.towerPositions.player2.king.x).toBe(centerX);
    });

    it('should position player1 towers at bottom and player2 at top', () => {
      const arena = createTestArena();
      
      // Player 1 should be closer to y=0 (bottom)
      expect(arena.towerPositions.player1.king.y).toBeLessThan(arena.dimensions.height / 2);
      expect(arena.towerPositions.player1.princessLeft.y).toBeLessThan(arena.dimensions.height / 2);
      expect(arena.towerPositions.player1.princessRight.y).toBeLessThan(arena.dimensions.height / 2);
      
      // Player 2 should be closer to height (top)
      expect(arena.towerPositions.player2.king.y).toBeGreaterThan(arena.dimensions.height / 2);
      expect(arena.towerPositions.player2.princessLeft.y).toBeGreaterThan(arena.dimensions.height / 2);
      expect(arena.towerPositions.player2.princessRight.y).toBeGreaterThan(arena.dimensions.height / 2);
    });

    it('should position princess towers symmetrically around center', () => {
      const arena = createTestArena();
      const centerX = arena.dimensions.width / 2;
      
      // Player 1 princess towers
      const p1LeftDist = centerX - arena.towerPositions.player1.princessLeft.x;
      const p1RightDist = arena.towerPositions.player1.princessRight.x - centerX;
      expect(p1LeftDist).toBe(p1RightDist);
      
      // Player 2 princess towers (mirrored)
      const p2LeftDist = arena.towerPositions.player2.princessLeft.x - centerX;
      const p2RightDist = centerX - arena.towerPositions.player2.princessRight.x;
      expect(p2LeftDist).toBe(p2RightDist);
    });
  });

  describe('deployment zones', () => {
    it('should initialize deployment zones for both players', () => {
      const arena = createTestArena();
      
      expect(arena.player1DeploymentZone).toBeDefined();
      expect(arena.player2DeploymentZone).toBeDefined();
    });

    it('should create deployment zones in respective halves', () => {
      const arena = createTestArena();
      const midY = arena.dimensions.height / 2;
      
      // Player 1 zone should be in bottom half
      expect(arena.player1DeploymentZone.maxY).toBeLessThan(midY);
      
      // Player 2 zone should be in top half
      expect(arena.player2DeploymentZone.minY).toBeGreaterThan(midY);
    });

    it('should return correct deployment zone for player', () => {
      const arena = createTestArena();
      
      const p1Zone = arena.getDeploymentZone('player1');
      const p2Zone = arena.getDeploymentZone('player2');
      
      expect(p1Zone).toBe(arena.player1DeploymentZone);
      expect(p2Zone).toBe(arena.player2DeploymentZone);
    });
  });

  describe('createTowers', () => {
    it('should create 3 towers for a player', () => {
      const arena = createTestArena();
      const towers = arena.createTowers('player1');
      
      expect(towers.king).toBeDefined();
      expect(towers.princessLeft).toBeDefined();
      expect(towers.princessRight).toBeDefined();
    });

    it('should create towers with correct types', () => {
      const arena = createTestArena();
      const towers = arena.createTowers('player1');
      
      expect(towers.king.towerType).toBe(TowerType.KING);
      expect(towers.princessLeft.towerType).toBe(TowerType.PRINCESS_LEFT);
      expect(towers.princessRight.towerType).toBe(TowerType.PRINCESS_RIGHT);
    });

    it('should create king tower with more health than princess towers', () => {
      const arena = createTestArena();
      const towers = arena.createTowers('player1');
      
      expect(towers.king.health).toBeGreaterThan(towers.princessLeft.health);
      expect(towers.king.health).toBeGreaterThan(towers.princessRight.health);
    });

    it('should position towers at correct locations', () => {
      const arena = createTestArena();
      const towers = arena.createTowers('player1');
      
      expect(towers.king.position).toEqual(arena.towerPositions.player1.king);
      expect(towers.princessLeft.position).toEqual(arena.towerPositions.player1.princessLeft);
      expect(towers.princessRight.position).toEqual(arena.towerPositions.player1.princessRight);
    });

    it('should create towers with correct owner', () => {
      const arena = createTestArena();
      const towers = arena.createTowers('player1');
      
      expect(towers.king.owner).toBe('player1');
      expect(towers.princessLeft.owner).toBe('player1');
      expect(towers.princessRight.owner).toBe('player1');
    });

    it('should create towers that are alive initially', () => {
      const arena = createTestArena();
      const towers = arena.createTowers('player1');
      
      expect(towers.king.isAlive).toBe(true);
      expect(towers.princessLeft.isAlive).toBe(true);
      expect(towers.princessRight.isAlive).toBe(true);
      expect(towers.king.isDestroyed).toBe(false);
    });
  });

  describe('isInDeploymentZone', () => {
    it('should return true for position inside deployment zone', () => {
      const arena = createTestArena();
      const zone = arena.player1DeploymentZone;
      
      const position = {
        x: (zone.minX + zone.maxX) / 2,
        y: (zone.minY + zone.maxY) / 2
      };
      
      expect(arena.isInDeploymentZone(position, 'player1')).toBe(true);
    });

    it('should return false for position outside deployment zone', () => {
      const arena = createTestArena();
      
      const position = {
        x: 0,
        y: arena.dimensions.height - 1 // In player2 territory
      };
      
      expect(arena.isInDeploymentZone(position, 'player1')).toBe(false);
    });

    it('should return false for position at zone boundary (exclusive)', () => {
      const arena = createTestArena();
      const zone = arena.player1DeploymentZone;
      
      const position = {
        x: zone.minX - 0.1,
        y: (zone.minY + zone.maxY) / 2
      };
      
      expect(arena.isInDeploymentZone(position, 'player1')).toBe(false);
    });
  });

  describe('expandDeploymentZone', () => {
    it('should expand player1 zone upward when princess tower destroyed', () => {
      const arena = createTestArena();
      const originalMaxY = arena.player1DeploymentZone.maxY;
      
      arena.expandDeploymentZone('player1', TowerType.PRINCESS_LEFT);
      
      expect(arena.player1DeploymentZone.maxY).toBeGreaterThan(originalMaxY);
    });

    it('should expand player2 zone downward when princess tower destroyed', () => {
      const arena = createTestArena();
      const originalMinY = arena.player2DeploymentZone.minY;
      
      arena.expandDeploymentZone('player2', TowerType.PRINCESS_RIGHT);
      
      expect(arena.player2DeploymentZone.minY).toBeLessThan(originalMinY);
    });

    it('should not expand zone when king tower destroyed', () => {
      const arena = createTestArena();
      const originalP1Zone = { ...arena.player1DeploymentZone };
      
      arena.expandDeploymentZone('player1', TowerType.KING);
      
      expect(arena.player1DeploymentZone).toEqual(originalP1Zone);
    });

    it('should expand zone for both princess tower types', () => {
      const arena1 = createTestArena();
      const arena2 = createTestArena();
      
      const originalMaxY1 = arena1.player1DeploymentZone.maxY;
      const originalMaxY2 = arena2.player1DeploymentZone.maxY;
      
      arena1.expandDeploymentZone('player1', TowerType.PRINCESS_LEFT);
      arena2.expandDeploymentZone('player1', TowerType.PRINCESS_RIGHT);
      
      expect(arena1.player1DeploymentZone.maxY).toBeGreaterThan(originalMaxY1);
      expect(arena2.player1DeploymentZone.maxY).toBeGreaterThan(originalMaxY2);
    });

    it('should allow deployment in expanded zone after expansion', () => {
      const arena = createTestArena();
      const midY = arena.dimensions.height / 2;
      
      // Position just beyond original zone but within expanded zone
      const testPosition = {
        x: arena.dimensions.width / 2,
        y: midY - 1 // Just into enemy territory
      };
      
      // Should not be in zone initially
      expect(arena.isInDeploymentZone(testPosition, 'player1')).toBe(false);
      
      // Expand zone
      arena.expandDeploymentZone('player1', TowerType.PRINCESS_LEFT);
      
      // Should now be in zone
      expect(arena.isInDeploymentZone(testPosition, 'player1')).toBe(true);
    });

    it('should not affect other player zone when expanding', () => {
      const arena = createTestArena();
      const originalP2Zone = { ...arena.player2DeploymentZone };
      
      arena.expandDeploymentZone('player1', TowerType.PRINCESS_LEFT);
      
      expect(arena.player2DeploymentZone).toEqual(originalP2Zone);
    });
  });
});
