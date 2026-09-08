/**
 * DeploymentSystem class implementation
 * Validates and executes card deployments during battle
 */

import { Card } from '../types/card.js';
import { Vector2, Zone, PlayerId, EntityId } from '../types/common.js';
import { Arena } from '../types/arena.js';
import { Entity, Building } from '../types/entity.js';
import { CardType, EntityType } from '../types/enums.js';
import { ElixirManager } from '../elixir/ElixirManager.js';

/**
 * Deployment error codes
 */
export enum DeploymentErrorCode {
  INSUFFICIENT_ELIXIR = 'INSUFFICIENT_ELIXIR',
  INVALID_POSITION = 'INVALID_POSITION',
  BUILDING_OVERLAP = 'BUILDING_OVERLAP',
  INVALID_CARD = 'INVALID_CARD',
  INVALID_ZONE = 'INVALID_ZONE'
}

/**
 * Deployment error with detailed information
 */
export interface DeploymentError {
  code: DeploymentErrorCode;
  message: string;
  details?: {
    required?: number;
    available?: number;
    position?: Vector2;
    conflictingEntityId?: EntityId;
  };
}

/**
 * Validation result for deployment attempts
 */
export type ValidationResult =
  | { valid: true }
  | { valid: false; error: DeploymentError };

/**
 * Result of a deployment attempt
 */
export interface DeploymentResult {
  success: boolean;
  entityId?: EntityId;
  error?: DeploymentError;
}

/**
 * DeploymentSystem handles card deployment validation and execution
 * - Validates elixir availability
 * - Validates position within deployment zone
 * - Checks for building overlap
 * - Spawns entities on successful deployment
 */
export class DeploymentSystem {
  private elixirManager: ElixirManager;
  private entities: Entity[];
  private entityIdCounter: number;
  private player1Id: PlayerId;

  constructor(elixirManager: ElixirManager, player1Id: PlayerId = 'player1') {
    this.elixirManager = elixirManager;
    this.entities = [];
    this.entityIdCounter = 0;
    this.player1Id = player1Id;
  }

  /**
   * Validate a deployment attempt
   * @param playerId - The player attempting deployment
   * @param card - The card to deploy
   * @param position - The target position
   * @param elixir - Current elixir amount
   * @param deploymentZone - Valid deployment zone for the player
   * @returns Validation result indicating success or failure with detailed error
   */
  validateDeployment(
    playerId: PlayerId,
    card: Card,
    position: Vector2,
    elixir: number,
    deploymentZone: Zone
  ): ValidationResult {
    // Validate card
    if (!card || !card.id) {
      return {
        valid: false,
        error: {
          code: DeploymentErrorCode.INVALID_CARD,
          message: 'Invalid card: card is null or missing id'
        }
      };
    }

    // Check elixir sufficiency
    if (elixir < card.elixirCost) {
      return {
        valid: false,
        error: {
          code: DeploymentErrorCode.INSUFFICIENT_ELIXIR,
          message: `Insufficient elixir: need ${card.elixirCost}, have ${elixir}`,
          details: {
            required: card.elixirCost,
            available: elixir
          }
        }
      };
    }

    // Validate deployment zone
    if (!deploymentZone) {
      return {
        valid: false,
        error: {
          code: DeploymentErrorCode.INVALID_ZONE,
          message: 'Deployment zone is not defined'
        }
      };
    }

    // Check position within deployment zone
    if (!this.isInZone(position, deploymentZone)) {
      return {
        valid: false,
        error: {
          code: DeploymentErrorCode.INVALID_POSITION,
          message: `Position (${position.x}, ${position.y}) is outside deployment zone`,
          details: {
            position
          }
        }
      };
    }

    // Check building overlap for building cards
    if (card.type === CardType.BUILDING) {
      const conflictingEntity = this.findBuildingOverlap(position, playerId);
      if (conflictingEntity) {
        return {
          valid: false,
          error: {
            code: DeploymentErrorCode.BUILDING_OVERLAP,
            message: `Building placement conflicts with existing building at (${conflictingEntity.position.x}, ${conflictingEntity.position.y})`,
            details: {
              position,
              conflictingEntityId: conflictingEntity.id
            }
          }
        };
      }
    }

    return { valid: true };
  }

  /**
   * Deploy a card and spawn the corresponding entity
   * @param playerId - The player deploying the card
   * @param card - The card to deploy
   * @param position - The spawn position
   * @param arena - The battle arena
   * @returns Deployment result with entity ID if successful or error details
   */
  deployCard(
    playerId: PlayerId,
    card: Card,
    position: Vector2,
    arena: Arena
  ): DeploymentResult {
    try {
      // Get deployment zone and current elixir
      const deploymentZone = this.getDeploymentZone(playerId, arena);
      const currentElixir = this.elixirManager.getElixir(playerId);

      // Validate deployment
      const validation = this.validateDeployment(
        playerId,
        card,
        position,
        currentElixir,
        deploymentZone
      );

      if (!validation.valid) {
        return {
          success: false,
          error: validation.error
        };
      }

      // Consume elixir
      const consumed = this.elixirManager.consume(playerId, card.elixirCost);
      if (!consumed) {
        return {
          success: false,
          error: {
            code: DeploymentErrorCode.INSUFFICIENT_ELIXIR,
            message: 'Failed to consume elixir',
            details: {
              required: card.elixirCost,
              available: currentElixir
            }
          }
        };
      }

      // Spawn entity
      const entity = this.spawnEntity(playerId, card, position);
      this.entities.push(entity);

      return {
        success: true,
        entityId: entity.id
      };
    } catch (error) {
      // Handle unexpected errors
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return {
        success: false,
        error: {
          code: DeploymentErrorCode.INVALID_CARD,
          message: `Deployment failed: ${errorMessage}`
        }
      };
    }
  }

  /**
   * Get deployment zone for a player
   * @param playerId - The player ID
   * @param arena - The battle arena
   * @returns The deployment zone for the player
   */
  getDeploymentZone(playerId: PlayerId, arena: Arena): Zone {
    return playerId === this.player1Id
      ? arena.player1DeploymentZone
      : arena.player2DeploymentZone;
  }

  /**
   * Check if a position is within a zone
   */
  private isInZone(position: Vector2, zone: Zone): boolean {
    return (
      position.x >= zone.minX &&
      position.x <= zone.maxX &&
      position.y >= zone.minY &&
      position.y <= zone.maxY
    );
  }

  /**
   * Check if there's a building overlap at the position
   * Returns the conflicting entity if found
   */
  private findBuildingOverlap(position: Vector2, playerId: PlayerId): Entity | null {
    const buildingRadius = 2; // Default building radius
    
    for (const entity of this.entities) {
      // Only check buildings owned by the same player
      if (entity.type === EntityType.BUILDING && entity.owner === playerId && entity.isAlive) {
        const distance = this.calculateDistance(position, entity.position);
        const minDistance = buildingRadius + entity.radius;
        
        if (distance < minDistance) {
          return entity;
        }
      }
    }
    
    return null;
  }

  /**
   * Calculate distance between two positions
   */
  private calculateDistance(pos1: Vector2, pos2: Vector2): number {
    const dx = pos1.x - pos2.x;
    const dy = pos1.y - pos2.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  /**
   * Spawn an entity from a card
   */
  private spawnEntity(playerId: PlayerId, card: Card, position: Vector2): Entity {
    const entityId = `entity-${this.entityIdCounter++}`;
    const currentTime = Date.now();

    const baseEntity: Entity = {
      id: entityId,
      type: this.cardTypeToEntityType(card.type),
      owner: playerId,
      position: { ...position },
      health: card.stats.health || 500,
      maxHealth: card.stats.health || 500,
      radius: 1,
      damage: card.stats.damage || 50,
      attackSpeed: card.stats.attackSpeed || 1,
      range: card.stats.range || 1.5,
      targetType: card.stats.targetType || EntityType.TROOP as any,
      currentTarget: null,
      isAlive: true,
      spawnTime: currentTime
    };

    // Add type-specific properties for buildings
    if (card.type === CardType.BUILDING) {
      const building: Building = {
        ...baseEntity,
        type: EntityType.BUILDING,
        lifetime: card.stats.lifetime || 60,
        remainingLifetime: card.stats.lifetime || 60
      };
      return building;
    }

    // Add movementSpeed for troops so they can move
    if (card.type === CardType.TROOP) {
      return {
        ...baseEntity,
        type: EntityType.TROOP,
        movementSpeed: card.stats.movementSpeed || 1.5,
        currentPath: [],
        targetingPriority: card.stats.targetType || 'NEAREST'
      } as any;
    }

    return baseEntity;
  }

  /**
   * Convert card type to entity type
   */
  private cardTypeToEntityType(cardType: CardType): EntityType {
    switch (cardType) {
      case CardType.TROOP:
        return EntityType.TROOP;
      case CardType.BUILDING:
        return EntityType.BUILDING;
      case CardType.SPELL:
        return EntityType.PROJECTILE; // Spells could be projectiles or instant effects
      default:
        return EntityType.TROOP;
    }
  }

  /**
   * Get all entities (for testing and integration)
   */
  getEntities(): Entity[] {
    return this.entities;
  }

  /**
   * Set entities (for testing)
   */
  setEntities(entities: Entity[]): void {
    this.entities = entities;
  }
}
