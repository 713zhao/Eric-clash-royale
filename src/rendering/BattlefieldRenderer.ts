/**
 * Battlefield Rendering Engine
 * 
 * Provides an abstraction layer for rendering the game battlefield.
 * This can be implemented with any frontend framework (Canvas, WebGL, React, etc.)
 * 
 * Requirements: 1.5, 14.4
 */

import { BattleState } from '../types/battle.js';
import { Entity, Tower, Troop, Building } from '../types/entity.js';
import { Arena } from '../types/arena.js';
import { Vector2, Zone } from '../types/common.js';
import { EntityType } from '../types/enums.js';

/**
 * Rendering context interface - implement this for your chosen rendering backend
 */
export interface RenderContext {
  // Arena rendering
  drawArena(arena: Arena): void;
  drawBoundary(zone: Zone): void;
  drawTerrain(arena: Arena): void;
  
  // Entity rendering
  drawTower(tower: Tower, position: Vector2): void;
  drawTroop(troop: Troop, position: Vector2): void;
  drawBuilding(building: Building, position: Vector2): void;
  
  // UI rendering
  drawHealthBar(position: Vector2, health: number, maxHealth: number, width: number): void;
  
  // Utility
  clear(): void;
}

/**
 * Rendering configuration
 */
export interface RenderConfig {
  healthBarHeight: number;
  healthBarOffset: number; // offset above entity
  healthBarWidth: number;
  showDeploymentZones: boolean;
}

/**
 * Default rendering configuration
 */
export const DEFAULT_RENDER_CONFIG: RenderConfig = {
  healthBarHeight: 4,
  healthBarOffset: 10,
  healthBarWidth: 40,
  showDeploymentZones: false,
};

/**
 * Battlefield Renderer
 * 
 * Orchestrates the rendering of the entire battlefield including:
 * - Arena with boundaries and terrain
 * - All entities (troops, buildings, towers) at their positions
 * - Health bars above units and towers
 */
export class BattlefieldRenderer {
  private context: RenderContext;
  private config: RenderConfig;

  constructor(context: RenderContext, config: RenderConfig = DEFAULT_RENDER_CONFIG) {
    this.context = context;
    this.config = config;
  }

  /**
   * Render the complete battlefield state
   */
  render(battleState: BattleState): void {
    // Clear previous frame
    this.context.clear();

    // Render arena (background layer)
    this.renderArena(battleState.arena);

    // Render all entities (middle layer)
    this.renderEntities(battleState.entities);

    // Render player towers (middle layer)
    this.renderPlayerTowers(battleState);

    // Render health bars (top layer)
    this.renderHealthBars(battleState);
  }

  /**
   * Render the arena with boundaries and terrain
   * Requirement 1.5: Arena shall render battlefield with visual boundaries and terrain
   */
  private renderArena(arena: Arena): void {
    // Draw base arena
    this.context.drawArena(arena);

    // Draw terrain elements
    this.context.drawTerrain(arena);

    // Draw boundaries
    const { width, height } = arena.dimensions;
    const arenaBoundary: Zone = {
      minX: 0,
      maxX: width,
      minY: 0,
      maxY: height,
    };
    this.context.drawBoundary(arenaBoundary);

    // Optionally draw deployment zones
    if (this.config.showDeploymentZones) {
      this.context.drawBoundary(arena.player1DeploymentZone);
      this.context.drawBoundary(arena.player2DeploymentZone);
    }
  }

  /**
   * Render all entities at their positions
   * Requirement 14.4: Display all entities (troops, buildings, towers) at their positions
   */
  private renderEntities(entities: Entity[]): void {
    for (const entity of entities) {
      if (!entity.isAlive) {
        continue;
      }

      switch (entity.type) {
        case EntityType.TROOP:
          this.context.drawTroop(entity as Troop, entity.position);
          break;
        case EntityType.BUILDING:
          this.context.drawBuilding(entity as Building, entity.position);
          break;
        case EntityType.TOWER:
          this.context.drawTower(entity as Tower, entity.position);
          break;
        // PROJECTILE type can be added later if needed
      }
    }
  }

  /**
   * Render player towers from battle state
   */
  private renderPlayerTowers(battleState: BattleState): void {
    for (const playerState of battleState.players) {
      const { king, princessLeft, princessRight } = playerState.towers;

      if (king.isAlive) {
        this.context.drawTower(king, king.position);
      }
      if (princessLeft.isAlive) {
        this.context.drawTower(princessLeft, princessLeft.position);
      }
      if (princessRight.isAlive) {
        this.context.drawTower(princessRight, princessRight.position);
      }
    }
  }

  /**
   * Render health bars above all units and towers
   * Requirement 14.4: Render health bars above units and towers
   */
  private renderHealthBars(battleState: BattleState): void {
    // Health bars for entities
    for (const entity of battleState.entities) {
      if (!entity.isAlive) {
        continue;
      }

      const healthBarPosition: Vector2 = {
        x: entity.position.x,
        y: entity.position.y - this.config.healthBarOffset,
      };

      this.context.drawHealthBar(
        healthBarPosition,
        entity.health,
        entity.maxHealth,
        this.config.healthBarWidth
      );
    }

    // Health bars for towers
    for (const playerState of battleState.players) {
      const towers = [
        playerState.towers.king,
        playerState.towers.princessLeft,
        playerState.towers.princessRight,
      ];

      for (const tower of towers) {
        if (!tower.isAlive) {
          continue;
        }

        const healthBarPosition: Vector2 = {
          x: tower.position.x,
          y: tower.position.y - this.config.healthBarOffset,
        };

        this.context.drawHealthBar(
          healthBarPosition,
          tower.health,
          tower.maxHealth,
          this.config.healthBarWidth
        );
      }
    }
  }

  /**
   * Update rendering configuration
   */
  updateConfig(config: Partial<RenderConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current rendering configuration
   */
  getConfig(): RenderConfig {
    return { ...this.config };
  }
}
