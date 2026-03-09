/**
 * Entity types for game objects on the battlefield
 */

import { EntityType, TargetType, TargetingPriority, TowerType } from './enums.js';
import { EntityId, PlayerId, Vector2 } from './common.js';

/**
 * Base entity interface for all game objects on the battlefield
 */
export interface Entity {
  id: EntityId;
  type: EntityType;
  owner: PlayerId;
  position: Vector2;
  health: number;
  maxHealth: number;
  radius: number; // for collision detection
  
  // Combat properties
  damage: number;
  attackSpeed: number; // attacks per second
  range: number;
  targetType: TargetType;
  
  // State
  currentTarget: EntityId | null;
  isAlive: boolean;
  spawnTime: number;
}

/**
 * Mobile combat unit
 */
export interface Troop extends Entity {
  type: EntityType.TROOP;
  movementSpeed: number;
  currentPath: Vector2[];
  targetingPriority: TargetingPriority;
}

/**
 * Stationary structure with lifetime
 */
export interface Building extends Entity {
  type: EntityType.BUILDING;
  lifetime: number;
  remainingLifetime: number;
  spawnInterval?: number; // for spawner buildings
}

/**
 * Defensive structure (Princess or King Tower)
 */
export interface Tower extends Entity {
  type: EntityType.TOWER;
  towerType: TowerType;
  isDestroyed: boolean;
}
