/**
 * Collision and Physics System
 * 
 * Handles collision detection between entities and validates placement positions.
 * Implements circle-circle collision detection and prevents entity overlap.
 * 
 * Requirements: 4.6
 */

import { Entity } from '../types/entity.js';
import { Vector2 } from '../types/common.js';

export class CollisionSystem {
  /**
   * Check if two entities are colliding using circle-circle collision detection
   */
  checkCollision(entity1: Entity, entity2: Entity): boolean {
    const dx = entity1.position.x - entity2.position.x;
    const dy = entity1.position.y - entity2.position.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const minDistance = entity1.radius + entity2.radius;
    
    return distance < minDistance;
  }

  /**
   * Check if a position is valid for placement (no collision with existing entities)
   */
  canPlaceAt(position: Vector2, radius: number, existingEntities: Entity[]): boolean {
    for (const entity of existingEntities) {
      const dx = position.x - entity.position.x;
      const dy = position.y - entity.position.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const minDistance = radius + entity.radius;
      
      if (distance < minDistance) {
        return false;
      }
    }
    
    return true;
  }

  /**
   * Resolve collisions between entities to prevent overlap
   * Pushes entities apart when they collide
   * Uses multiple iterations to handle complex collision scenarios
   */
  resolveCollisions(entities: Entity[]): void {
    // Multiple iterations to handle cascading collisions
    const maxIterations = 20;
    
    for (let iteration = 0; iteration < maxIterations; iteration++) {
      let hadCollision = false;
      
      for (let i = 0; i < entities.length; i++) {
        for (let j = i + 1; j < entities.length; j++) {
          const entity1 = entities[i];
          const entity2 = entities[j];
          
          if (this.checkCollision(entity1, entity2)) {
            this.separateEntities(entity1, entity2, i, j);
            hadCollision = true;
          }
        }
      }
      
      // If no collisions were found, we're done
      if (!hadCollision) {
        break;
      }
    }
  }

  /**
   * Separate two colliding entities by pushing them apart
   */
  private separateEntities(entity1: Entity, entity2: Entity, index1: number, index2: number): void {
    const dx = entity2.position.x - entity1.position.x;
    const dy = entity2.position.y - entity1.position.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    
    // Avoid division by zero - if entities are at exact same position or very close, push them in opposite directions
    if (distance < 0.1) {
      const separationDistance = (entity1.radius + entity2.radius) * 2.5; // 2.5x to ensure no overlap even with multiple entities
      // Use indices to create deterministic but different directions
      const angle = ((index1 * 73 + index2 * 137) % 360);
      const radians = (angle * Math.PI) / 180;
      entity1.position.x -= Math.cos(radians) * separationDistance;
      entity1.position.y -= Math.sin(radians) * separationDistance;
      entity2.position.x += Math.cos(radians) * separationDistance;
      entity2.position.y += Math.sin(radians) * separationDistance;
      return;
    }
    
    const overlap = (entity1.radius + entity2.radius) - distance;
    
    // Normalize direction vector
    const nx = dx / distance;
    const ny = dy / distance;
    
    // Push entities apart by half the overlap each
    const pushDistance = overlap / 2;
    
    entity1.position.x -= nx * pushDistance;
    entity1.position.y -= ny * pushDistance;
    entity2.position.x += nx * pushDistance;
    entity2.position.y += ny * pushDistance;
  }
}
