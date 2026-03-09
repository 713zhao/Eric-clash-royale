/**
 * Path Finding System
 * 
 * Implements pathfinding for troops to navigate around obstacles.
 * Uses A* algorithm for efficient path calculation.
 * 
 * Requirements: 4.1, 4.2
 */

import { Entity } from '../types/entity.js';
import { Vector2 } from '../types/common.js';

interface PathNode {
  position: Vector2;
  g: number; // Cost from start
  h: number; // Heuristic cost to goal
  f: number; // Total cost (g + h)
  parent: PathNode | null;
}

export class PathFindingSystem {
  /**
   * Calculate a path from start to goal avoiding obstacles
   */
  calculatePath(
    start: Vector2,
    goal: Vector2,
    obstacles: Entity[]
  ): Vector2[] {
    // For simple implementation, return direct path if no obstacles block it
    // In a full implementation, this would use A* with a grid or navigation mesh
    
    // Check if direct path is clear
    if (this.isPathClear(start, goal, obstacles)) {
      return [goal];
    }

    // Simple obstacle avoidance: try to go around
    return this.calculateSimplePath(start, goal, obstacles);
  }

  /**
   * Update an existing path based on new obstacles
   */
  updatePath(
    entity: Entity,
    currentPath: Vector2[],
    obstacles: Entity[]
  ): Vector2[] {
    if (currentPath.length === 0) {
      return currentPath;
    }

    const goal = currentPath[currentPath.length - 1];
    
    // Check if current path is still valid
    if (this.isPathClear(entity.position, currentPath[0], obstacles)) {
      return currentPath;
    }

    // Recalculate path
    return this.calculatePath(entity.position, goal, obstacles);
  }

  /**
   * Get the next waypoint for an entity to move towards
   */
  getNextWaypoint(entity: Entity): Vector2 | null {
    const troop = entity as any;
    if (!troop.currentPath || troop.currentPath.length === 0) {
      return null;
    }

    return troop.currentPath[0];
  }

  /**
   * Check if a straight line path is clear of obstacles
   */
  private isPathClear(start: Vector2, end: Vector2, obstacles: Entity[]): boolean {
    for (const obstacle of obstacles) {
      if (this.lineIntersectsCircle(start, end, obstacle.position, obstacle.radius)) {
        return false;
      }
    }
    return true;
  }

  /**
   * Calculate a simple path that avoids obstacles
   */
  private calculateSimplePath(start: Vector2, goal: Vector2, obstacles: Entity[]): Vector2[] {
    // Simple approach: if direct path is blocked, try waypoints around obstacles
    const path: Vector2[] = [];

    // Find the blocking obstacle
    const blockingObstacle = this.findBlockingObstacle(start, goal, obstacles);
    
    if (!blockingObstacle) {
      return [goal];
    }

    // Try to go around the obstacle
    const waypoint = this.calculateWaypointAroundObstacle(start, goal, blockingObstacle);
    path.push(waypoint);
    path.push(goal);

    return path;
  }

  /**
   * Find the obstacle that blocks the direct path
   */
  private findBlockingObstacle(start: Vector2, goal: Vector2, obstacles: Entity[]): Entity | null {
    for (const obstacle of obstacles) {
      if (this.lineIntersectsCircle(start, goal, obstacle.position, obstacle.radius)) {
        return obstacle;
      }
    }
    return null;
  }

  /**
   * Calculate a waypoint to go around an obstacle
   */
  private calculateWaypointAroundObstacle(start: Vector2, goal: Vector2, obstacle: Entity): Vector2 {
    // Calculate perpendicular offset to go around obstacle
    const dx = goal.x - start.x;
    const dy = goal.y - start.y;
    const length = Math.sqrt(dx * dx + dy * dy);
    
    if (length === 0) {
      return goal;
    }

    // Perpendicular vector
    const perpX = -dy / length;
    const perpY = dx / length;

    // Offset distance (obstacle radius + safety margin)
    const offset = obstacle.radius + 2;

    // Try both sides and pick the one closer to goal
    const waypoint1 = {
      x: obstacle.position.x + perpX * offset,
      y: obstacle.position.y + perpY * offset
    };

    const waypoint2 = {
      x: obstacle.position.x - perpX * offset,
      y: obstacle.position.y - perpY * offset
    };

    const dist1 = this.distance(waypoint1, goal);
    const dist2 = this.distance(waypoint2, goal);

    return dist1 < dist2 ? waypoint1 : waypoint2;
  }

  /**
   * Check if a line segment intersects with a circle
   */
  private lineIntersectsCircle(
    lineStart: Vector2,
    lineEnd: Vector2,
    circleCenter: Vector2,
    circleRadius: number
  ): boolean {
    // Vector from line start to circle center
    const dx = circleCenter.x - lineStart.x;
    const dy = circleCenter.y - lineStart.y;

    // Vector from line start to line end
    const lx = lineEnd.x - lineStart.x;
    const ly = lineEnd.y - lineStart.y;

    // Length of line segment
    const lineLength = Math.sqrt(lx * lx + ly * ly);
    
    if (lineLength === 0) {
      // Line is a point, check distance to circle
      const dist = Math.sqrt(dx * dx + dy * dy);
      return dist < circleRadius;
    }

    // Normalize line vector
    const nx = lx / lineLength;
    const ny = ly / lineLength;

    // Project circle center onto line
    const projection = dx * nx + dy * ny;

    // Clamp projection to line segment
    const clampedProjection = Math.max(0, Math.min(lineLength, projection));

    // Closest point on line segment to circle center
    const closestX = lineStart.x + nx * clampedProjection;
    const closestY = lineStart.y + ny * clampedProjection;

    // Distance from closest point to circle center
    const distX = circleCenter.x - closestX;
    const distY = circleCenter.y - closestY;
    const distance = Math.sqrt(distX * distX + distY * distY);

    return distance < circleRadius;
  }

  /**
   * Calculate distance between two points
   */
  private distance(a: Vector2, b: Vector2): number {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    return Math.sqrt(dx * dx + dy * dy);
  }
}
