/**
 * Arena class implementation
 * Manages battlefield layout, tower positions, and deployment zones
 */

import { Arena as ArenaInterface } from '../types/arena.js';
import { Vector2, Zone, CardId } from '../types/common.js';
import { Tower } from '../types/entity.js';
import { EntityType, TowerType, TargetType } from '../types/enums.js';

export interface ArenaConfig {
  id: string;
  name: string;
  trophyRequirement: number;
  width: number;
  height: number;
  unlockedCards?: CardId[];
}

/**
 * Arena class implementing symmetric battlefield with towers and deployment zones
 */
export class Arena implements ArenaInterface {
  id: string;
  name: string;
  trophyRequirement: number;
  dimensions: { width: number; height: number };
  player1DeploymentZone: Zone;
  player2DeploymentZone: Zone;
  towerPositions: {
    player1: { king: Vector2; princessLeft: Vector2; princessRight: Vector2 };
    player2: { king: Vector2; princessLeft: Vector2; princessRight: Vector2 };
  };
  unlockedCards: CardId[];

  constructor(config: ArenaConfig) {
    this.id = config.id;
    this.name = config.name;
    this.trophyRequirement = config.trophyRequirement;
    this.dimensions = {
      width: config.width,
      height: config.height
    };
    this.unlockedCards = config.unlockedCards || [];

    // Initialize symmetric tower positions
    this.towerPositions = this.initializeTowerPositions();

    // Initialize deployment zones
    const { player1Zone, player2Zone } = this.initializeDeploymentZones();
    this.player1DeploymentZone = player1Zone;
    this.player2DeploymentZone = player2Zone;
  }

  /**
   * Initialize symmetric tower positions for both players
   * Player 1 is at the bottom (small y), Player 2 is at the top (large y)
   */
  private initializeTowerPositions() {
    const { width, height } = this.dimensions;
    const centerX = width / 2;
    
    // Tower positioning constants
    const kingYOffset = height * 0.1; // 10% from edge
    const princessYOffset = height * 0.25; // 25% from edge
    const princessXOffset = width * 0.25; // 25% from center

    return {
      player1: {
        king: { x: centerX, y: kingYOffset },
        princessLeft: { x: centerX - princessXOffset, y: princessYOffset },
        princessRight: { x: centerX + princessXOffset, y: princessYOffset }
      },
      player2: {
        king: { x: centerX, y: height - kingYOffset },
        princessLeft: { x: centerX + princessXOffset, y: height - princessYOffset },
        princessRight: { x: centerX - princessXOffset, y: height - princessYOffset }
      }
    };
  }

  /**
   * Initialize deployment zones for both players
   * Player 1 deploys in bottom half (small y), Player 2 in top half (large y)
   */
  private initializeDeploymentZones(): { player1Zone: Zone; player2Zone: Zone } {
    const { width, height } = this.dimensions;
    const midY = height / 2;
    
    const marginX = width * 0.1;
    const marginY = height * 0.05;

    // Player 1 zone: bottom half (small y values)
    const player1Zone: Zone = {
      minX: marginX,
      maxX: width - marginX,
      minY: marginY,
      maxY: midY - marginY
    };

    // Player 2 zone: top half (large y values)
    const player2Zone: Zone = {
      minX: marginX,
      maxX: width - marginX,
      minY: midY + marginY,
      maxY: height - marginY
    };

    return { player1Zone, player2Zone };
  }

  /**
   * Create tower entities for a player
   */
  createTowers(playerId: string): { king: Tower; princessLeft: Tower; princessRight: Tower } {
    const positions = playerId === 'player1' ? this.towerPositions.player1 : this.towerPositions.player2;
    
    const createTower = (towerType: TowerType, position: Vector2): Tower => ({
      id: `${playerId}-${towerType}`,
      type: EntityType.TOWER,
      owner: playerId,
      position,
      health: towerType === TowerType.KING ? 4000 : 2500, // King towers have more health
      maxHealth: towerType === TowerType.KING ? 4000 : 2500,
      radius: 3,
      damage: towerType === TowerType.KING ? 100 : 80,
      attackSpeed: 1, // 1 attack per second
      range: 7,
      targetType: TargetType.BOTH,
      currentTarget: null,
      isAlive: true,
      spawnTime: 0,
      towerType,
      isDestroyed: false
    });

    return {
      king: createTower(TowerType.KING, positions.king),
      princessLeft: createTower(TowerType.PRINCESS_LEFT, positions.princessLeft),
      princessRight: createTower(TowerType.PRINCESS_RIGHT, positions.princessRight)
    };
  }

  /**
   * Get deployment zone for a specific player
   */
  getDeploymentZone(playerId: string): Zone {
    return playerId === 'player1' ? this.player1DeploymentZone : this.player2DeploymentZone;
  }

  /**
   * Check if a position is within a player's deployment zone
   */
  isInDeploymentZone(position: Vector2, playerId: string): boolean {
    const zone = this.getDeploymentZone(playerId);
    return (
      position.x >= zone.minX &&
      position.x <= zone.maxX &&
      position.y >= zone.minY &&
      position.y <= zone.maxY
    );
  }

  /**
   * Expand deployment zone when a Princess Tower is destroyed
   * The winning player's deployment zone expands into enemy territory
   */
  expandDeploymentZone(playerId: string, destroyedTowerType: TowerType): void {
    if (destroyedTowerType === TowerType.KING) {
      // King tower destruction ends the game, no expansion needed
      return;
    }

    if (destroyedTowerType !== TowerType.PRINCESS_LEFT && destroyedTowerType !== TowerType.PRINCESS_RIGHT) {
      return;
    }

    const { height } = this.dimensions;
    const midY = height / 2;
    const expansionAmount = height * 0.15; // Expand by 15% of arena height

    if (playerId === 'player1') {
      // Player 1 expands upward into player 2's territory
      this.player1DeploymentZone.maxY = Math.min(
        this.player1DeploymentZone.maxY + expansionAmount,
        midY + expansionAmount
      );
    } else {
      // Player 2 expands downward into player 1's territory
      this.player2DeploymentZone.minY = Math.max(
        this.player2DeploymentZone.minY - expansionAmount,
        midY - expansionAmount
      );
    }
  }
}
