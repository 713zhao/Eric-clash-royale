/**
 * Unit tests for CombatSystem
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { CombatSystem } from './CombatSystem.js';
import { Entity, Tower } from '../types/entity.js';
import { EntityType, TargetType, TowerType } from '../types/enums.js';

describe('CombatSystem', () => {
  let system: CombatSystem;

  beforeEach(() => {
    system = new CombatSystem();
  });

  const createTestEntity = (
    id: string,
    owner: string,
    x: number,
    y: number,
    type: EntityType,
    health: number = 100,
    damage: number = 10
  ): Entity => ({
    id,
    type,
    owner,
    position: { x, y },
    health,
    maxHealth: health,
    radius: 1,
    damage,
    attackSpeed: 1,
    range: 5,
    targetType: TargetType.BOTH,
    currentTarget: null,
    isAlive: true,
    spawnTime: 0
  });

  const createTestTower = (
    id: string,
    owner: string,
    x: number,
    y: number,
    range: number = 10
  ): Tower => ({
    id,
    type: EntityType.TOWER,
    owner,
    position: { x, y },
    health: 1000,
    maxHealth: 1000,
    radius: 2,
    damage: 50,
    attackSpeed: 1,
    range,
    targetType: TargetType.BOTH,
    currentTarget: null,
    isAlive: true,
    spawnTime: 0,
    towerType: TowerType.PRINCESS_LEFT,
    isDestroyed: false
  });

  describe('executeAttack', () => {
    it('should deal damage to target', () => {
      const attacker = createTestEntity('attacker', 'player1', 0, 0, EntityType.TROOP, 100, 20);
      const target = createTestEntity('target', 'player2', 5, 0, EntityType.TROOP, 100, 10);

      const result = system.executeAttack(attacker, target);

      expect(result.success).toBe(true);
      expect(result.damage).toBe(20);
      expect(target.health).toBe(80);
    });

    it('should kill target when health reaches zero', () => {
      const attacker = createTestEntity('attacker', 'player1', 0, 0, EntityType.TROOP, 100, 50);
      const target = createTestEntity('target', 'player2', 5, 0, EntityType.TROOP, 30, 10);

      const result = system.executeAttack(attacker, target);

      expect(result.targetKilled).toBe(true);
      expect(target.isAlive).toBe(false);
      expect(target.health).toBe(0);
    });

    it('should not kill target when health remains above zero', () => {
      const attacker = createTestEntity('attacker', 'player1', 0, 0, EntityType.TROOP, 100, 20);
      const target = createTestEntity('target', 'player2', 5, 0, EntityType.TROOP, 100, 10);

      const result = system.executeAttack(attacker, target);

      expect(result.targetKilled).toBe(false);
      expect(target.isAlive).toBe(true);
    });
  });

  describe('calculateDamage', () => {
    it('should return attacker damage value', () => {
      const attacker = createTestEntity('attacker', 'player1', 0, 0, EntityType.TROOP, 100, 25);
      const target = createTestEntity('target', 'player2', 5, 0, EntityType.TROOP, 100, 10);

      const damage = system.calculateDamage(attacker, target);

      expect(damage).toBe(25);
    });
  });

  describe('applyDamage', () => {
    it('should reduce entity health', () => {
      const entity = createTestEntity('entity', 'player1', 0, 0, EntityType.TROOP, 100, 10);

      system.applyDamage(entity, 30);

      expect(entity.health).toBe(70);
    });

    it('should not reduce health below zero', () => {
      const entity = createTestEntity('entity', 'player1', 0, 0, EntityType.TROOP, 50, 10);

      system.applyDamage(entity, 100);

      expect(entity.health).toBe(0);
    });

    it('should mark entity as not alive when health reaches zero', () => {
      const entity = createTestEntity('entity', 'player1', 0, 0, EntityType.TROOP, 50, 10);

      system.applyDamage(entity, 50);

      expect(entity.isAlive).toBe(false);
    });
  });

  describe('handleDeath', () => {
    it('should mark entity as dead', () => {
      const entity = createTestEntity('entity', 'player1', 0, 0, EntityType.TROOP);
      system.registerEntity(entity);

      system.handleDeath(entity);

      expect(entity.isAlive).toBe(false);
      expect(entity.health).toBe(0);
    });

    it('should mark tower as destroyed', () => {
      const tower = createTestTower('tower', 'player1', 0, 0);
      system.registerEntity(tower);

      system.handleDeath(tower);

      expect(tower.isDestroyed).toBe(true);
    });

    it('should unregister entity', () => {
      const entity = createTestEntity('entity', 'player1', 0, 0, EntityType.TROOP);
      system.registerEntity(entity);

      system.handleDeath(entity);

      expect(system.getEntity(entity.id)).toBeUndefined();
    });
  });

  describe('executeTowerAttack', () => {
    it('should attack enemy troop in range', () => {
      const tower = createTestTower('tower', 'player1', 0, 0, 10);
      const troop = createTestEntity('troop', 'player2', 5, 0, EntityType.TROOP);

      const result = system.executeTowerAttack(tower, [troop]);

      expect(result).not.toBeNull();
      expect(result!.success).toBe(true);
      expect(troop.health).toBeLessThan(100);
    });

    it('should prioritize troops over buildings', () => {
      const tower = createTestTower('tower', 'player1', 0, 0, 15);
      const troop = createTestEntity('troop', 'player2', 10, 0, EntityType.TROOP);
      const building = createTestEntity('building', 'player2', 5, 0, EntityType.BUILDING);

      const result = system.executeTowerAttack(tower, [troop, building]);

      expect(result).not.toBeNull();
      // Troop should be attacked even though building is closer
      expect(troop.health).toBeLessThan(100);
      expect(building.health).toBe(100);
    });

    it('should return null when no valid targets', () => {
      const tower = createTestTower('tower', 'player1', 0, 0, 10);
      const ally = createTestEntity('ally', 'player1', 5, 0, EntityType.TROOP);

      const result = system.executeTowerAttack(tower, [ally]);

      expect(result).toBeNull();
    });

    it('should return null when targets out of range', () => {
      const tower = createTestTower('tower', 'player1', 0, 0, 5);
      const troop = createTestEntity('troop', 'player2', 20, 0, EntityType.TROOP);

      const result = system.executeTowerAttack(tower, [troop]);

      expect(result).toBeNull();
    });
  });

  describe('entity registration', () => {
    it('should register and retrieve entity', () => {
      const entity = createTestEntity('entity', 'player1', 0, 0, EntityType.TROOP);

      system.registerEntity(entity);

      expect(system.getEntity(entity.id)).toBe(entity);
    });

    it('should unregister entity', () => {
      const entity = createTestEntity('entity', 'player1', 0, 0, EntityType.TROOP);
      system.registerEntity(entity);

      system.unregisterEntity(entity.id);

      expect(system.getEntity(entity.id)).toBeUndefined();
    });

    it('should get all entities', () => {
      const entity1 = createTestEntity('entity1', 'player1', 0, 0, EntityType.TROOP);
      const entity2 = createTestEntity('entity2', 'player2', 5, 0, EntityType.TROOP);

      system.registerEntity(entity1);
      system.registerEntity(entity2);

      const entities = system.getAllEntities();

      expect(entities).toHaveLength(2);
      expect(entities).toContain(entity1);
      expect(entities).toContain(entity2);
    });
  });
});
