/**
 * Building System
 * 
 * Handles building placement, lifecycle, and removal.
 * Ensures buildings remain stationary and are removed when lifetime expires.
 * 
 * Requirements: 6.1, 6.2, 6.3, 6.4
 */

import { Building, Entity } from '../types/entity.js';
import { EntityType } from '../types/enums.js';
import { Vector2 } from '../types/common.js';

export class BuildingSystem {
  private buildings: Map<string, Building> = new Map();

  /**
   * Place a building at the specified location
   */
  placeBuilding(building: Building, position: Vector2): boolean {
    // Check if position is valid (no overlap with existing buildings)
    if (!this.canPlaceAt(position, building.radius)) {
      return false;
    }

    // Set building position
    building.position = { ...position };
    building.remainingLifetime = building.lifetime;

    // Register building
    this.buildings.set(building.id, building);

    return true;
  }

  /**
   * Update all buildings (countdown lifetime)
   */
  update(deltaTime: number): void {
    const buildingsToRemove: string[] = [];

    for (const [id, building] of this.buildings) {
      // Countdown lifetime
      building.remainingLifetime -= deltaTime;

      // Check if lifetime expired or health reached zero
      if (building.remainingLifetime <= 0 || building.health <= 0) {
        buildingsToRemove.push(id);
      }
    }

    // Remove expired buildings
    for (const id of buildingsToRemove) {
      this.removeBuilding(id);
    }
  }

  /**
   * Remove a building from the system
   */
  removeBuilding(buildingId: string): void {
    const building = this.buildings.get(buildingId);
    if (building) {
      building.isAlive = false;
      this.buildings.delete(buildingId);
    }
  }

  /**
   * Check if a position is valid for building placement
   */
  canPlaceAt(position: Vector2, radius: number): boolean {
    for (const building of this.buildings.values()) {
      const dx = position.x - building.position.x;
      const dy = position.y - building.position.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const minDistance = radius + building.radius;

      if (distance < minDistance) {
        return false;
      }
    }

    return true;
  }

  /**
   * Get all active buildings
   */
  getAllBuildings(): Building[] {
    return Array.from(this.buildings.values());
  }

  /**
   * Get building by ID
   */
  getBuilding(buildingId: string): Building | undefined {
    return this.buildings.get(buildingId);
  }

  /**
   * Verify building position hasn't changed (for testing)
   */
  verifyBuildingStationary(buildingId: string, originalPosition: Vector2): boolean {
    const building = this.buildings.get(buildingId);
    if (!building) {
      return false;
    }

    return (
      building.position.x === originalPosition.x &&
      building.position.y === originalPosition.y
    );
  }
}
