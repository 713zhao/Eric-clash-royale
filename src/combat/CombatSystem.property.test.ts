/**
 * Property-based tests for CombatSystem
 * 
 * **Validates: Requirements 4.3, 4.4, 4.5, 5.1, 5.2, 5.3, 5.5**
 */

import { describe, it, expect, beforeEach } from 'vitest';
import fc from 'fast-check';
import { CombatSystem } from './CombatSystem.js';
import { Entity, Tower } from '../types/entity.js';
import { EntityType, TargetType, TowerType } from '../types/enums.js';

describe('CombatSystem - Property Tests', () => {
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

  // Feature: clash-royale-game, Property 13: Troop Death Removal
  it('Property 13: troops whose health reaches zero must be removed from battlefield', () => {
    fc.assert(
      fc.property(
        fc.record({
          health: fc.integer({ min: 1, max: 100 }),
          damage: fc.integer({ min: 1, max: 200 })
        }),
        ({ health, damage }) => {
          const troop = createTestEntity('troop', 'player1', 0, 0, EntityType.TROOP, health, 10);
          const attacker = createTestEntity('attacker', 'player2', 5, 0, EntityType.TROOP, 100, damage);
          
          system.registerEntity(troop);

          // Attack until troop dies
          while (troop.health > 0) {
            system.executeAttack(attacker, troop);
          }

          // Troop should be marked as not alive
          expect(troop.isAlive).toBe(false);
          expect(troop.health).toBe(0);
          
          // Troop should be unregistered from combat system
          expect(system.getEntity(troop.id)).toBeUndefined();
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 15: Tower Targeting in Range
  it('Property 15: towers must target enemy troops that enter their range', () => {
    fc.assert(
      fc.property(
        fc.record({
          towerX: fc.float({ min: -50, max: 50, noNaN: true }),
          towerY: fc.float({ min: -50, max: 50, noNaN: true }),
          troopDist: fc.float({ min: 1, max: 8, noNaN: true }),
          angle: fc.float({ min: 0, max: Math.fround(2 * Math.PI), noNaN: true }),
          range: fc.float({ min: 10, max: 15, noNaN: true })
        }),
        ({ towerX, towerY, troopDist, angle, range }) => {
          const tower = createTestTower('tower', 'player1', towerX, towerY, range);
          const troopX = towerX + Math.cos(angle) * troopDist;
          const troopY = towerY + Math.sin(angle) * troopDist;
          const troop = createTestEntity('troop', 'player2', troopX, troopY, EntityType.TROOP);

          const result = system.executeTowerAttack(tower, [troop]);

          // Tower should attack troop in range
          expect(result).not.toBeNull();
          expect(result!.success).toBe(true);
          expect(troop.health).toBeLessThan(100);
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 17: Tower Prioritizes Troops Over Buildings
  it('Property 17: towers must prioritize troops over buildings when both are in range', () => {
    fc.assert(
      fc.property(
        fc.record({
          towerX: fc.float({ min: -50, max: 50, noNaN: true }),
          towerY: fc.float({ min: -50, max: 50, noNaN: true }),
          troopDist: fc.float({ min: 5, max: 10, noNaN: true }),
          buildingDist: fc.float({ min: 1, max: 4, noNaN: true }),
          angle1: fc.float({ min: 0, max: Math.fround(2 * Math.PI), noNaN: true }),
          angle2: fc.float({ min: 0, max: Math.fround(2 * Math.PI), noNaN: true }),
          range: fc.float({ min: 15, max: 20, noNaN: true })
        }),
        ({ towerX, towerY, troopDist, buildingDist, angle1, angle2, range }) => {
          const tower = createTestTower('tower', 'player1', towerX, towerY, range);
          
          // Place building closer than troop
          const buildingX = towerX + Math.cos(angle1) * buildingDist;
          const buildingY = towerY + Math.sin(angle1) * buildingDist;
          const building = createTestEntity('building', 'player2', buildingX, buildingY, EntityType.BUILDING);
          
          const troopX = towerX + Math.cos(angle2) * troopDist;
          const troopY = towerY + Math.sin(angle2) * troopDist;
          const troop = createTestEntity('troop', 'player2', troopX, troopY, EntityType.TROOP);

          const result = system.executeTowerAttack(tower, [building, troop]);

          // Tower should attack troop even though building is closer
          expect(result).not.toBeNull();
          expect(troop.health).toBeLessThan(100);
          expect(building.health).toBe(100);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('damage application never increases health', () => {
    fc.assert(
      fc.property(
        fc.record({
          initialHealth: fc.integer({ min: 1, max: 1000 }),
          damage: fc.integer({ min: 0, max: 2000 })
        }),
        ({ initialHealth, damage }) => {
          const entity = createTestEntity('entity', 'player1', 0, 0, EntityType.TROOP, initialHealth, 10);
          const originalHealth = entity.health;

          system.applyDamage(entity, damage);

          expect(entity.health).toBeLessThanOrEqual(originalHealth);
          expect(entity.health).toBeGreaterThanOrEqual(0);
        }
      ),
      { numRuns: 100 }
    );
  });

  it('attack result damage matches calculated damage', () => {
    fc.assert(
      fc.property(
        fc.record({
          attackerDamage: fc.integer({ min: 1, max: 100 }),
          targetHealth: fc.integer({ min: 50, max: 200 })
        }),
        ({ attackerDamage, targetHealth }) => {
          const attacker = createTestEntity('attacker', 'player1', 0, 0, EntityType.TROOP, 100, attackerDamage);
          const target = createTestEntity('target', 'player2', 5, 0, EntityType.TROOP, targetHealth, 10);

          const result = system.executeAttack(attacker, target);

          expect(result.damage).toBe(attackerDamage);
        }
      ),
      { numRuns: 100 }
    );
  });
});
