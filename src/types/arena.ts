/**
 * Arena and battlefield types
 */

import { Vector2, Zone, CardId } from './common.js';

/**
 * Arena definition with deployment zones and tower positions
 */
export interface Arena {
  id: string;
  name: string;
  trophyRequirement: number;
  dimensions: {
    width: number;
    height: number;
  };
  
  // Deployment zones (expand when princess tower destroyed)
  player1DeploymentZone: Zone;
  player2DeploymentZone: Zone;
  
  // Tower positions
  towerPositions: {
    player1: {
      king: Vector2;
      princessLeft: Vector2;
      princessRight: Vector2;
    };
    player2: {
      king: Vector2;
      princessLeft: Vector2;
      princessRight: Vector2;
    };
  };
  
  unlockedCards: CardId[]; // Cards available in this arena
}
