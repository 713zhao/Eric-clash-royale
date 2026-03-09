/**
 * Targeting System
 * 
 * Handles target selection for entities based on targeting priority and validation.
 * Implements ground/air/building targeting logic and retargeting when targets are lost.
 * 
 * Requirements: 16.1, 16.2, 16.3, 16.4, 16.5
 */

import { Entity, Troop, Building, Tower } from '../types/entity.js';
import { EntityType, TargetType, TargetingPriority } from '../types/enums.js';
import { EntityId } from '../types/common.js';

export class TargetingSystem {
  /**
   * Find a target for an attacker based on targeting priority
   */
  findTarget(
    attacker: Entity,
    potentialTargets: Entity[],
    targetingPriority: TargetingPriority
  ): Entity | null {
    // Filter to only valid targets
    const validTargets = potentialTargets.filter(target => 
      this.isValidTarget(attacker, target)
    );

    if (validTargets.length === 0) {
      return null;
    }

    // Apply targeting priority
    switch (targetingPriority) {
      case TargetingPriority.GROUND_ONLY:
        // Already filtered by isValidTarget
        return this.findNearestTarget(attacker, validTargets);

      case TargetingPriority.AIR_ONLY:
        // Already filtered by isValidTarget
        return this.findNearestTarget(attacker, validTargets);

      case TargetingPriority.BUILDINGS_FIRST:
        // Prioritize buildings over troops
        const buildings = validTargets.filter(t => 
          t.type === EntityType.BUILDING || t.type === EntityType.TOWER
        );
        if (buildings.length > 0) {
          return this.findNearestTarget(attacker, buildings);
        }
        return this.findNearestTarget(attacker, validTargets);

      case TargetingPriority.LOWEST_HEALTH:
        return this.findLowestHealthTarget(validTargets);

      case TargetingPriority.NEAREST:
      default:
        return this.findNearestTarget(attacker, validTargets);
    }
  }

  /**
   * Check if a target is valid for an attacker
   */
  isValidTarget(attacker: Entity, target: Entity): boolean {
    // Can't target self
    if (attacker.id === target.id) {
      return false;
    }

    // Can't target same owner
    if (attacker.owner === target.owner) {
      return false;
    }

    // Can't target dead entities
    if (!target.isAlive) {
      return false;
    }

    // Check if target is in range
    const distance = this.calculateDistance(attacker, target);
    if (distance > attacker.range) {
      return false;
    }

    // Check target type compatibility
    return this.isTargetTypeCompatible(attacker.targetType, target);
  }

  /**
   * Retarget when current target is lost
   */
  retarget(attacker: Entity, allEntities: Entity[]): void {
    // Get targeting priority
    const targetingPriority = (attacker as Troop).targetingPriority || TargetingPriority.NEAREST;
    
    // Find new target
    const newTarget = this.findTarget(attacker, allEntities, targetingPriority);
    
    // Update attacker's current target
    attacker.currentTarget = newTarget ? newTarget.id : null;
  }

  /**
   * Check if target type is compatible with attacker's targeting
   */
  private isTargetTypeCompatible(attackerTargetType: TargetType, target: Entity): boolean {
    // Determine if target is air or ground
    const isAirTarget = this.isAirEntity(target);

    switch (attackerTargetType) {
      case TargetType.GROUND:
        // Can only target ground units
        return !isAirTarget;

      case TargetType.AIR:
        // Can only target air units
        return isAirTarget;

      case TargetType.BOTH:
        // Can target both air and ground
        return true;

      case TargetType.BUILDINGS:
        // Can only target buildings and towers
        return target.type === EntityType.BUILDING || target.type === EntityType.TOWER;

      default:
        return false;
    }
  }

  /**
   * Determine if an entity is an air unit
   * For now, we'll use a simple heuristic - this can be extended with entity metadata
   */
  private isAirEntity(entity: Entity): boolean {
    // Buildings and towers are always ground
    if (entity.type === EntityType.BUILDING || entity.type === EntityType.TOWER) {
      return false;
    }

    // For troops, we'd need additional metadata
    // For now, assume all troops are ground unless specified otherwise
    // This can be extended by adding an `isAir` property to the Entity interface
    return false;
  }

  /**
   * Find the nearest target to the attacker
   */
  private findNearestTarget(attacker: Entity, targets: Entity[]): Entity | null {
    if (targets.length === 0) {
      return null;
    }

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
   * Find the target with the lowest health
   */
  private findLowestHealthTarget(targets: Entity[]): Entity | null {
    if (targets.length === 0) {
      return null;
    }

    let lowest = targets[0];
    let minHealth = lowest.health;

    for (let i = 1; i < targets.length; i++) {
      if (targets[i].health < minHealth) {
        minHealth = targets[i].health;
        lowest = targets[i];
      }
    }

    return lowest;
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
