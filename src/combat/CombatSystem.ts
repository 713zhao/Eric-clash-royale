/**
 * Combat System
 * 
 * Handles attack execution, damage calculation, and entity death.
 * Implements tower combat behavior and troop combat.
 * 
 * Requirements: 4.3, 4.4, 4.5, 5.1, 5.2, 5.3, 5.5
 */

import { Entity, Tower } from '../types/entity.js';
import { EntityType } from '../types/enums.js';
import { EntityId } from '../types/common.js';

export interface AttackResult {
  success: boolean;
  damage: number;
  targetKilled: boolean;
}

export class CombatSystem {
  private entities: Map<EntityId, Entity> = new Map();
  private lastAttackTime: Map<EntityId, number> = new Map();

  /**
   * Register an entity with the combat system
   */
  registerEntity(entity: Entity): void {
    this.entities.set(entity.id, entity);
  }

  /**
   * Unregister an entity from the combat system
   */
  unregisterEntity(entityId: EntityId): void {
    this.entities.delete(entityId);
    this.lastAttackTime.delete(entityId);
  }

  /**
   * Execute an attack from attacker to target
   */
  executeAttack(attacker: Entity, target: Entity): AttackResult {
    // Calculate damage
    const damage = this.calculateDamage(attacker, target);

    // Apply damage
    this.applyDamage(target, damage);

    // Check if target was killed
    const targetKilled = !this.isAlive(target);

    // Handle death if target was killed
    if (targetKilled) {
      this.handleDeath(target);
    }

    return {
      success: true,
      damage,
      targetKilled
    };
  }

  /**
   * Calculate damage from attacker to target
   */
  calculateDamage(attacker: Entity, target: Entity): number {
    // Simple damage calculation - just use attacker's damage value
    // In a full implementation, this could include:
    // - Damage type (physical, magical, etc.)
    // - Armor/resistance
    // - Critical hits
    // - Damage modifiers
    return attacker.damage;
  }

  /**
   * Apply damage to an entity
   */
  applyDamage(entity: Entity, damage: number): void {
    entity.health = Math.max(0, entity.health - damage);
    
    if (entity.health === 0) {
      entity.isAlive = false;
    }
  }

  /**
   * Check if an entity is alive
   */
  isAlive(entity: Entity): boolean {
    return entity.isAlive && entity.health > 0;
  }

  /**
   * Handle entity death
   */
  handleDeath(entity: Entity): void {
    entity.isAlive = false;
    entity.health = 0;
    entity.currentTarget = null;

    // Mark tower as destroyed if it's a tower
    if (entity.type === EntityType.TOWER) {
      (entity as Tower).isDestroyed = true;
    }

    // Unregister from combat system
    this.unregisterEntity(entity.id);
  }

  /**
   * Get all entities
   */
  getAllEntities(): Entity[] {
    return Array.from(this.entities.values());
  }

  /**
   * Get entity by ID
   */
  getEntity(entityId: EntityId): Entity | undefined {
    return this.entities.get(entityId);
  }

  /**
   * Check if attacker can attack (based on attack speed timing)
   */
  canAttack(attacker: Entity, currentTime: number): boolean {
    const attackInterval = 1000 / attacker.attackSpeed; // ms between attacks
    const last = this.lastAttackTime.get(attacker.id);
    if (last === undefined) return true; // never attacked yet
    return (currentTime - last) >= attackInterval;
  }

  /**
   * Record that an entity just attacked
   */
  recordAttack(entityId: EntityId, currentTime: number): void {
    this.lastAttackTime.set(entityId, currentTime);
  }

  /**
   * Execute tower attack with priority logic
   */
  executeTowerAttack(tower: Tower, potentialTargets: Entity[]): AttackResult | null {
    // Filter to valid targets in range
    const validTargets = potentialTargets.filter(target => {
      if (target.owner === tower.owner) return false;
      if (!target.isAlive) return false;
      
      const distance = this.calculateDistance(tower, target);
      return distance <= tower.range;
    });

    if (validTargets.length === 0) {
      return null;
    }

    // Prioritize troops over buildings
    const troops = validTargets.filter(t => t.type === EntityType.TROOP);
    const target = troops.length > 0 ? this.findNearestTarget(tower, troops) : this.findNearestTarget(tower, validTargets);

    if (!target) {
      return null;
    }

    return this.executeAttack(tower, target);
  }

  /**
   * Find nearest target to attacker
   */
  private findNearestTarget(attacker: Entity, targets: Entity[]): Entity | null {
    if (targets.length === 0) return null;

    let nearest = targets[0];
    let minDistance = this.calculateDistance(attacker, nearest);

    for (let i = 1; i < targets.length; i++) {
      const distance = this.calculateDistance(attacker, targets[i]);
      if (distance < minDistance) {
        minDistance = distance;
        nearest = targets[i];
      }
    }

    return nearest;
  }

  /**
   * Calculate distance between two entities
   */
  private calculateDistance(entity1: Entity, entity2: Entity): number {
    const dx = entity1.position.x - entity2.position.x;
    const dy = entity1.position.y - entity2.position.y;
    return Math.sqrt(dx * dx + dy * dy);
  }
}
