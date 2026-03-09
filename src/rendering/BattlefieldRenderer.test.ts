/**
 * Unit tests for BattlefieldRenderer
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BattlefieldRenderer, RenderContext, DEFAULT_RENDER_CONFIG } from './BattlefieldRenderer.js';
import { BattleState } from '../types/battle.js';
import { Arena } from '../types/arena.js';
import { Entity, Tower, Troop, Building } from '../types/entity.js';
import { EntityType, TargetType, TargetingPriority, TowerType } from '../types/enums.js';

describe('BattlefieldRenderer', () => {
  let mockContext: RenderContext;
  let renderer: BattlefieldRenderer;

  beforeEach(() => {
    // Create mock render context
    mockContext = {
      drawArena: vi.fn(),
      drawBoundary: vi.fn(),
      drawTerrain: vi.fn(),
      drawTower: vi.fn(),
      drawTroop: vi.fn(),
      drawBuilding: vi.fn(),
      drawHealthBar: vi.fn(),
      clear: vi.fn(),
    };

    renderer = new BattlefieldRenderer(mockContext);
  });

  describe('render', () => {
    it('should clear the context before rendering', () => {
      const battleState = createMinimalBattleState();
      
      renderer.render(battleState);
      
      expect(mockContext.clear).toHaveBeenCalledOnce();
    });

    it('should render arena with boundaries and terrain', () => {
      const battleState = createMinimalBattleState();
      
      renderer.render(battleState);
      
      expect(mockContext.drawArena).toHaveBeenCalledWith(battleState.arena);
      expect(mockContext.drawTerrain).toHaveBeenCalledWith(battleState.arena);
      expect(mockContext.drawBoundary).toHaveBeenCalled();
    });

    it('should render all alive entities at their positions', () => {
      const troop: Troop = {
        id: 'troop1',
        type: EntityType.TROOP,
        owner: 'player1',
        position: { x: 100, y: 200 },
        health: 50,
        maxHealth: 100,
        radius: 5,
        damage: 10,
        attackSpeed: 1,
        range: 10,
        targetType: TargetType.GROUND,
        currentTarget: null,
        isAlive: true,
        spawnTime: 0,
        movementSpeed: 5,
        currentPath: [],
        targetingPriority: TargetingPriority.NEAREST,
      };

      const building: Building = {
        id: 'building1',
        type: EntityType.BUILDING,
        owner: 'player1',
        position: { x: 150, y: 250 },
        health: 200,
        maxHealth: 200,
        radius: 10,
        damage: 20,
        attackSpeed: 0.5,
        range: 15,
        targetType: TargetType.GROUND,
        currentTarget: null,
        isAlive: true,
        spawnTime: 0,
        lifetime: 60,
        remainingLifetime: 30,
      };

      const battleState = createMinimalBattleState();
      battleState.entities = [troop, building];
      
      renderer.render(battleState);
      
      expect(mockContext.drawTroop).toHaveBeenCalledWith(troop, troop.position);
      expect(mockContext.drawBuilding).toHaveBeenCalledWith(building, building.position);
    });

    it('should not render dead entities', () => {
      const deadTroop: Troop = {
        id: 'troop1',
        type: EntityType.TROOP,
        owner: 'player1',
        position: { x: 100, y: 200 },
        health: 0,
        maxHealth: 100,
        radius: 5,
        damage: 10,
        attackSpeed: 1,
        range: 10,
        targetType: TargetType.GROUND,
        currentTarget: null,
        isAlive: false,
        spawnTime: 0,
        movementSpeed: 5,
        currentPath: [],
        targetingPriority: TargetingPriority.NEAREST,
      };

      const battleState = createMinimalBattleState();
      battleState.entities = [deadTroop];
      
      renderer.render(battleState);
      
      expect(mockContext.drawTroop).not.toHaveBeenCalled();
    });

    it('should render player towers', () => {
      const battleState = createMinimalBattleState();
      
      renderer.render(battleState);
      
      // Should render 6 towers (3 per player)
      expect(mockContext.drawTower).toHaveBeenCalledTimes(6);
    });

    it('should not render destroyed towers', () => {
      const battleState = createMinimalBattleState();
      battleState.players[0].towers.princessLeft.isAlive = false;
      battleState.players[0].towers.princessLeft.isDestroyed = true;
      
      renderer.render(battleState);
      
      // Should render 5 towers (one destroyed)
      expect(mockContext.drawTower).toHaveBeenCalledTimes(5);
    });

    it('should render health bars above all alive entities', () => {
      const troop: Troop = {
        id: 'troop1',
        type: EntityType.TROOP,
        owner: 'player1',
        position: { x: 100, y: 200 },
        health: 50,
        maxHealth: 100,
        radius: 5,
        damage: 10,
        attackSpeed: 1,
        range: 10,
        targetType: TargetType.GROUND,
        currentTarget: null,
        isAlive: true,
        spawnTime: 0,
        movementSpeed: 5,
        currentPath: [],
        targetingPriority: TargetingPriority.NEAREST,
      };

      const battleState = createMinimalBattleState();
      battleState.entities = [troop];
      
      renderer.render(battleState);
      
      // Should render health bars for: 1 troop + 6 towers = 7 health bars
      expect(mockContext.drawHealthBar).toHaveBeenCalledTimes(7);
    });

    it('should position health bars above entities', () => {
      const troop: Troop = {
        id: 'troop1',
        type: EntityType.TROOP,
        owner: 'player1',
        position: { x: 100, y: 200 },
        health: 50,
        maxHealth: 100,
        radius: 5,
        damage: 10,
        attackSpeed: 1,
        range: 10,
        targetType: TargetType.GROUND,
        currentTarget: null,
        isAlive: true,
        spawnTime: 0,
        movementSpeed: 5,
        currentPath: [],
        targetingPriority: TargetingPriority.NEAREST,
      };

      const battleState = createMinimalBattleState();
      battleState.entities = [troop];
      
      renderer.render(battleState);
      
      // Check that health bar is positioned above the troop
      const healthBarCalls = (mockContext.drawHealthBar as any).mock.calls;
      const troopHealthBarCall = healthBarCalls.find((call: any) => 
        call[0].x === 100 && call[1] === 50 && call[2] === 100
      );
      
      expect(troopHealthBarCall).toBeDefined();
      expect(troopHealthBarCall[0].y).toBe(200 - DEFAULT_RENDER_CONFIG.healthBarOffset);
    });

    it('should not render health bars for dead entities', () => {
      const deadTroop: Troop = {
        id: 'troop1',
        type: EntityType.TROOP,
        owner: 'player1',
        position: { x: 100, y: 200 },
        health: 0,
        maxHealth: 100,
        radius: 5,
        damage: 10,
        attackSpeed: 1,
        range: 10,
        targetType: TargetType.GROUND,
        currentTarget: null,
        isAlive: false,
        spawnTime: 0,
        movementSpeed: 5,
        currentPath: [],
        targetingPriority: TargetingPriority.NEAREST,
      };

      const battleState = createMinimalBattleState();
      battleState.entities = [deadTroop];
      
      renderer.render(battleState);
      
      // Should only render health bars for 6 towers (not the dead troop)
      expect(mockContext.drawHealthBar).toHaveBeenCalledTimes(6);
    });
  });

  describe('configuration', () => {
    it('should use default configuration', () => {
      const config = renderer.getConfig();
      
      expect(config).toEqual(DEFAULT_RENDER_CONFIG);
    });

    it('should allow updating configuration', () => {
      renderer.updateConfig({ healthBarHeight: 8, healthBarOffset: 15 });
      
      const config = renderer.getConfig();
      
      expect(config.healthBarHeight).toBe(8);
      expect(config.healthBarOffset).toBe(15);
      expect(config.healthBarWidth).toBe(DEFAULT_RENDER_CONFIG.healthBarWidth);
    });

    it('should show deployment zones when configured', () => {
      renderer.updateConfig({ showDeploymentZones: true });
      const battleState = createMinimalBattleState();
      
      renderer.render(battleState);
      
      // Should draw arena boundary + 2 deployment zones
      expect(mockContext.drawBoundary).toHaveBeenCalledTimes(3);
    });

    it('should not show deployment zones by default', () => {
      const battleState = createMinimalBattleState();
      
      renderer.render(battleState);
      
      // Should only draw arena boundary
      expect(mockContext.drawBoundary).toHaveBeenCalledTimes(1);
    });
  });
});

/**
 * Helper function to create a minimal battle state for testing
 */
function createMinimalBattleState(): BattleState {
  const arena: Arena = {
    id: 'arena1',
    name: 'Test Arena',
    trophyRequirement: 0,
    dimensions: { width: 800, height: 1000 },
    player1DeploymentZone: { minX: 0, maxX: 800, minY: 500, maxY: 1000 },
    player2DeploymentZone: { minX: 0, maxX: 800, minY: 0, maxY: 500 },
    towerPositions: {
      player1: {
        king: { x: 400, y: 900 },
        princessLeft: { x: 200, y: 800 },
        princessRight: { x: 600, y: 800 },
      },
      player2: {
        king: { x: 400, y: 100 },
        princessLeft: { x: 200, y: 200 },
        princessRight: { x: 600, y: 200 },
      },
    },
    unlockedCards: [],
  };

  const createTower = (id: string, type: TowerType, position: { x: number; y: number }, owner: string): Tower => ({
    id,
    type: EntityType.TOWER,
    owner,
    position,
    health: 1000,
    maxHealth: 1000,
    radius: 20,
    damage: 50,
    attackSpeed: 1,
    range: 100,
    targetType: TargetType.GROUND,
    currentTarget: null,
    isAlive: true,
    spawnTime: 0,
    towerType: type,
    isDestroyed: false,
  });

  return {
    battleId: 'battle1',
    players: [
      {
        playerId: 'player1',
        elixir: 5,
        deck: [],
        hand: [],
        nextCardIndex: 0,
        towers: {
          king: createTower('p1-king', TowerType.KING, arena.towerPositions.player1.king, 'player1'),
          princessLeft: createTower('p1-left', TowerType.PRINCESS_LEFT, arena.towerPositions.player1.princessLeft, 'player1'),
          princessRight: createTower('p1-right', TowerType.PRINCESS_RIGHT, arena.towerPositions.player1.princessRight, 'player1'),
        },
        trophies: 0,
      },
      {
        playerId: 'player2',
        elixir: 5,
        deck: [],
        hand: [],
        nextCardIndex: 0,
        towers: {
          king: createTower('p2-king', TowerType.KING, arena.towerPositions.player2.king, 'player2'),
          princessLeft: createTower('p2-left', TowerType.PRINCESS_LEFT, arena.towerPositions.player2.princessLeft, 'player2'),
          princessRight: createTower('p2-right', TowerType.PRINCESS_RIGHT, arena.towerPositions.player2.princessRight, 'player2'),
        },
        trophies: 0,
      },
    ],
    entities: [],
    timer: 180,
    isOvertime: false,
    winner: null,
    arena,
  };
}
