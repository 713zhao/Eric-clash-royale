/**
 * Unit tests for BattleSimulator
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { BattleSimulator } from './BattleSimulator.js';
import { Arena } from '../arena/Arena.js';
import { Entity } from '../types/entity.js';
import { EntityType, TargetType } from '../types/enums.js';

describe('BattleSimulator', () => {
  let simulator: BattleSimulator;
  let arena: Arena;

  beforeEach(() => {
    arena = new Arena({
      id: 'arena-1',
      name: 'Test Arena',
      trophyRequirement: 0,
      width: 100,
      height: 100
    });

    simulator = new BattleSimulator({
      battleId: 'battle-1',
      player1Id: 'player1',
      player2Id: 'player2',
      arena,
      normalDuration: 180,
      overtimeDuration: 60
    });
  });

  describe('initialization', () => {
    it('should initialize with correct battle ID', () => {
      expect(simulator.getBattleId()).toBe('battle-1');
    });

    it('should initialize timer to normal duration', () => {
      expect(simulator.getTimer()).toBe(180);
    });

    it('should not be in overtime initially', () => {
      expect(simulator.getIsOvertime()).toBe(false);
    });

    it('should initialize elixir for both players at 5', () => {
      expect(simulator.getElixir('player1')).toBe(5);
      expect(simulator.getElixir('player2')).toBe(5);
    });

    it('should have no winner initially', () => {
      expect(simulator.getWinner()).toBeNull();
    });

    it('should return the arena', () => {
      expect(simulator.getArena()).toBe(arena);
    });
  });

  describe('timer and overtime', () => {
    it('should countdown timer during updates', () => {
      const initialTimer = simulator.getTimer();
      simulator.update(1.0); // 1 second
      expect(simulator.getTimer()).toBeLessThan(initialTimer);
    });

    it('should enter overtime when normal time expires', () => {
      simulator.update(180.1); // Slightly more than normal time to trigger overtime
      expect(simulator.getIsOvertime()).toBe(true);
      expect(simulator.getTimer()).toBeLessThanOrEqual(60);
    });

    it('should set overtime timer when entering overtime', () => {
      simulator.update(180.1);
      expect(simulator.getIsOvertime()).toBe(true);
      // Timer should be close to overtime duration (60s)
      expect(simulator.getTimer()).toBeGreaterThan(59);
      expect(simulator.getTimer()).toBeLessThanOrEqual(60);
    });

    it('should continue countdown in overtime', () => {
      simulator.update(180.1); // Enter overtime
      // After entering overtime and processing the tick, timer will be slightly less than 60
      const overtimeTimer = simulator.getTimer();
      expect(overtimeTimer).toBeLessThan(60);
      expect(overtimeTimer).toBeGreaterThan(59);
      
      simulator.update(1.0);
      expect(simulator.getTimer()).toBeLessThan(overtimeTimer);
    });
  });

  describe('elixir regeneration', () => {
    it('should regenerate elixir at normal rate (1 per 2.8s)', () => {
      const initialElixir = simulator.getElixir('player1');
      simulator.update(2.8);
      const newElixir = simulator.getElixir('player1');
      expect(newElixir).toBeCloseTo(initialElixir + 1, 1);
    });

    it('should regenerate elixir at overtime rate (2 per 2.8s)', () => {
      simulator.update(180.1); // Enter overtime
      // After 180s, elixir is at max (10), so consume some to test regeneration
      const elixirBefore = simulator.getElixir('player1');
      expect(elixirBefore).toBe(10); // Should be capped at 10
      
      // Consume elixir so we can test regeneration
      simulator['elixirManager'].consume('player1', 5);
      const initialElixir = simulator.getElixir('player1');
      expect(initialElixir).toBe(5);
      
      simulator.update(2.8);
      const newElixir = simulator.getElixir('player1');
      expect(newElixir).toBeCloseTo(7, 1); // 5 + 2 = 7
    });

    it('should cap elixir at 10', () => {
      simulator.update(30); // Regenerate for 30 seconds
      expect(simulator.getElixir('player1')).toBeLessThanOrEqual(10);
      expect(simulator.getElixir('player2')).toBeLessThanOrEqual(10);
    });

    it('should regenerate elixir for both players', () => {
      const p1Initial = simulator.getElixir('player1');
      const p2Initial = simulator.getElixir('player2');
      simulator.update(2.8);
      expect(simulator.getElixir('player1')).toBeGreaterThan(p1Initial);
      expect(simulator.getElixir('player2')).toBeGreaterThan(p2Initial);
    });
  });

  describe('entity management', () => {
    const createTestEntity = (id: string): Entity => ({
      id,
      type: EntityType.TROOP,
      owner: 'player1',
      position: { x: 50, y: 50 },
      health: 100,
      maxHealth: 100,
      radius: 1,
      damage: 10,
      attackSpeed: 1,
      range: 5,
      targetType: TargetType.GROUND,
      currentTarget: null,
      isAlive: true,
      spawnTime: 0
    });

    it('should add entities to the battle', () => {
      const entity = createTestEntity('entity-1');
      simulator.addEntity(entity);
      expect(simulator.getEntities()).toHaveLength(1);
      expect(simulator.getEntities()[0].id).toBe('entity-1');
    });

    it('should remove entities from the battle', () => {
      const entity = createTestEntity('entity-1');
      simulator.addEntity(entity);
      simulator.removeEntity('entity-1');
      expect(simulator.getEntities()).toHaveLength(0);
    });

    it('should handle removing non-existent entity', () => {
      simulator.removeEntity('non-existent');
      expect(simulator.getEntities()).toHaveLength(0);
    });

    it('should return copy of entities array', () => {
      const entity = createTestEntity('entity-1');
      simulator.addEntity(entity);
      const entities1 = simulator.getEntities();
      const entities2 = simulator.getEntities();
      expect(entities1).not.toBe(entities2); // Different array instances
      expect(entities1).toEqual(entities2); // Same content
    });
  });

  describe('winner management', () => {
    it('should allow setting winner', () => {
      simulator.setWinner('player1');
      expect(simulator.getWinner()).toBe('player1');
    });

    it('should stop updating when winner is set', () => {
      simulator.setWinner('player1');
      const timerBefore = simulator.getTimer();
      const elixirBefore = simulator.getElixir('player1');
      
      simulator.update(5.0);
      
      expect(simulator.getTimer()).toBe(timerBefore);
      expect(simulator.getElixir('player1')).toBe(elixirBefore);
    });
  });

  describe('fixed timestep', () => {
    it('should use fixed timestep for deterministic simulation', () => {
      // Update with irregular delta times
      simulator.update(0.03);
      simulator.update(0.07);
      simulator.update(0.02);
      
      // Total time = 0.12s, should process 2 fixed steps (0.05s each)
      // Remaining time in accumulator = 0.02s
      const timer1 = simulator.getTimer();
      
      // Reset and update with single 0.12s step
      simulator = new BattleSimulator({
        battleId: 'battle-2',
        player1Id: 'player1',
        player2Id: 'player2',
        arena,
        normalDuration: 180,
        overtimeDuration: 60
      });
      
      simulator.update(0.12);
      const timer2 = simulator.getTimer();
      
      // Both should have same result (deterministic)
      expect(timer1).toBeCloseTo(timer2, 2);
    });
  });

  describe('subsystem integration', () => {
    it('should integrate all subsystems', () => {
      expect(simulator.getDeploymentSystem()).toBeDefined();
      expect(simulator.getCombatSystem()).toBeDefined();
    });

    it('should update troops with movement', () => {
      const troop: any = {
        id: 'troop-1',
        type: EntityType.TROOP,
        owner: 'player1',
        position: { x: 10, y: 10 },
        health: 100,
        maxHealth: 100,
        radius: 1,
        damage: 10,
        attackSpeed: 1,
        range: 5,
        targetType: TargetType.GROUND,
        currentTarget: null,
        isAlive: true,
        spawnTime: 0,
        movementSpeed: 5,
        currentPath: [{ x: 20, y: 20 }],
        targetingPriority: 0
      };

      simulator.addEntity(troop);
      const initialX = troop.position.x;
      
      simulator.update(1.0); // 1 second
      
      const entities = simulator.getEntities();
      expect(entities[0].position.x).toBeGreaterThan(initialX);
    });

    it('should handle entity death and removal', () => {
      const entity: Entity = {
        id: 'entity-1',
        type: EntityType.TROOP,
        owner: 'player1',
        position: { x: 50, y: 50 },
        health: 0,
        maxHealth: 100,
        radius: 1,
        damage: 10,
        attackSpeed: 1,
        range: 5,
        targetType: TargetType.GROUND,
        currentTarget: null,
        isAlive: false,
        spawnTime: 0
      };

      simulator.addEntity(entity);
      expect(simulator.getEntities()).toHaveLength(1);
      
      simulator.update(0.1);
      
      expect(simulator.getEntities()).toHaveLength(0);
    });

    it('should register entities with combat system', () => {
      const entity: Entity = {
        id: 'entity-1',
        type: EntityType.TROOP,
        owner: 'player1',
        position: { x: 50, y: 50 },
        health: 100,
        maxHealth: 100,
        radius: 1,
        damage: 10,
        attackSpeed: 1,
        range: 5,
        targetType: TargetType.GROUND,
        currentTarget: null,
        isAlive: true,
        spawnTime: 0
      };

      simulator.addEntity(entity);
      const combatSystem = simulator.getCombatSystem();
      expect(combatSystem.getEntity('entity-1')).toBeDefined();
    });
  });

  describe('win conditions', () => {
    const createTower = (id: string, owner: string, towerType: any): any => ({
      id,
      type: EntityType.TOWER,
      owner,
      position: { x: 50, y: owner === 'player1' ? 10 : 90 },
      health: 2500,
      maxHealth: 2500,
      radius: 3,
      damage: 80,
      attackSpeed: 1,
      range: 7,
      targetType: TargetType.BOTH,
      currentTarget: null,
      isAlive: true,
      spawnTime: 0,
      towerType,
      isDestroyed: false
    });

    it('should declare winner when King Tower is destroyed', () => {
      // Create a King Tower that's alive initially
      const kingTower = createTower('king-p1', 'player1', 'KING');
      simulator.addEntity(kingTower);
      
      // Verify it was added
      expect(simulator.getEntities()).toHaveLength(1);

      // Kill the tower
      kingTower.isAlive = false;
      kingTower.health = 0;

      // Update to trigger win condition evaluation
      simulator.update(0.05);

      // Check if winner was set
      expect(simulator.getWinner()).toBe('player2');
    });

    it('should declare winner when opponent King Tower is destroyed', () => {
      // Create a King Tower that's alive initially
      const kingTower = createTower('king-p2', 'player2', 'KING');
      simulator.addEntity(kingTower);

      // Kill the tower
      kingTower.isAlive = false;
      kingTower.health = 0;

      // Update to trigger win condition evaluation
      simulator.update(0.05);

      expect(simulator.getWinner()).toBe('player1');
    });

    it('should declare winner in overtime when any tower is destroyed', () => {
      // Add towers BEFORE entering overtime
      const tower1 = createTower('tower-p1-1', 'player1', 'PRINCESS_LEFT');
      const tower2 = createTower('tower-p1-2', 'player1', 'PRINCESS_RIGHT');
      const tower3 = createTower('tower-p1-3', 'player1', 'KING');
      simulator.addEntity(tower1);
      simulator.addEntity(tower2);
      simulator.addEntity(tower3);

      // Enter overtime
      simulator.update(180.1);
      expect(simulator.getIsOvertime()).toBe(true);

      // Destroy one tower DURING overtime
      tower1.isAlive = false;

      simulator.update(0.1);

      expect(simulator.getWinner()).toBe('player2');
    });

    it('should declare draw when overtime expires with no winner', () => {
      // Add all towers for both players (all alive)
      const p1Towers = [
        createTower('tower-p1-1', 'player1', 'KING'),
        createTower('tower-p1-2', 'player1', 'PRINCESS_LEFT'),
        createTower('tower-p1-3', 'player1', 'PRINCESS_RIGHT')
      ];
      const p2Towers = [
        createTower('tower-p2-1', 'player2', 'KING'),
        createTower('tower-p2-2', 'player2', 'PRINCESS_LEFT'),
        createTower('tower-p2-3', 'player2', 'PRINCESS_RIGHT')
      ];

      p1Towers.forEach(t => simulator.addEntity(t));
      p2Towers.forEach(t => simulator.addEntity(t));

      // Enter overtime and let it expire
      simulator.update(180.1); // Enter overtime
      simulator.update(60.1); // Expire overtime

      expect(simulator.getWinner()).toBeNull();
    });

    it('should evaluate tower count when normal time expires', () => {
      const p1Tower1 = createTower('tower-p1-1', 'player1', 'PRINCESS_LEFT');
      const p1Tower2 = createTower('tower-p1-2', 'player1', 'PRINCESS_RIGHT');
      p1Tower1.isAlive = false; // Player 1 lost 1 tower

      const p2Tower1 = createTower('tower-p2-1', 'player2', 'PRINCESS_LEFT');
      const p2Tower2 = createTower('tower-p2-2', 'player2', 'PRINCESS_RIGHT');
      // Player 2 has all towers

      simulator.addEntity(p1Tower1);
      simulator.addEntity(p1Tower2);
      simulator.addEntity(p2Tower1);
      simulator.addEntity(p2Tower2);

      // Let normal time expire
      simulator.update(180.1);

      // Player 2 should win (player 1 lost more towers)
      expect(simulator.getWinner()).toBe('player2');
    });

    it('should enter overtime when tower counts are equal at time expiration', () => {
      const p1Tower1 = createTower('tower-p1-1', 'player1', 'PRINCESS_LEFT');
      const p1Tower2 = createTower('tower-p1-2', 'player1', 'PRINCESS_RIGHT');
      p1Tower1.isAlive = false; // Player 1 lost 1 tower

      const p2Tower1 = createTower('tower-p2-1', 'player2', 'PRINCESS_LEFT');
      const p2Tower2 = createTower('tower-p2-2', 'player2', 'PRINCESS_RIGHT');
      p2Tower1.isAlive = false; // Player 2 also lost 1 tower (equal)

      simulator.addEntity(p1Tower1);
      simulator.addEntity(p1Tower2);
      simulator.addEntity(p2Tower1);
      simulator.addEntity(p2Tower2);

      // Let normal time expire
      simulator.update(180.1);

      // Should enter overtime (no winner yet)
      expect(simulator.getIsOvertime()).toBe(true);
      expect(simulator.getWinner()).toBeNull();
    });
  });
});
