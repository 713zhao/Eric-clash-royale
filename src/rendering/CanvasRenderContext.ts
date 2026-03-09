/**
 * Canvas-based implementation of RenderContext
 * 
 * This is an example implementation showing how to use the BattlefieldRenderer
 * with HTML5 Canvas. Other implementations (WebGL, React, etc.) can follow
 * the same RenderContext interface.
 * 
 * NOTE: This file is intended for browser environments and uses DOM APIs.
 * It will not compile in Node.js without DOM type definitions.
 * To use in a browser project, ensure you have @types/node or lib: ["DOM"] in tsconfig.json
 */

import { RenderContext } from './BattlefieldRenderer.js';
import { Arena } from '../types/arena.js';
import { Tower, Troop, Building } from '../types/entity.js';
import { Vector2, Zone } from '../types/common.js';
import { TowerType } from '../types/enums.js';

/**
 * Canvas rendering context implementation
 * 
 * @example
 * ```typescript
 * const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
 * const renderContext = new CanvasRenderContext(canvas);
 * const renderer = new BattlefieldRenderer(renderContext);
 * renderer.render(battleState);
 * ```
 */
export class CanvasRenderContext implements RenderContext {
  private ctx: any; // CanvasRenderingContext2D in browser
  private canvas: any; // HTMLCanvasElement in browser

  constructor(canvas: any) { // HTMLCanvasElement in browser
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to get 2D context from canvas');
    }
    this.ctx = ctx;
  }

  clear(): void {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  drawArena(arena: Arena): void {
    // Draw arena background
    this.ctx.fillStyle = '#2d5016';
    this.ctx.fillRect(0, 0, arena.dimensions.width, arena.dimensions.height);

    // Draw center line
    this.ctx.strokeStyle = '#ffffff';
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.moveTo(0, arena.dimensions.height / 2);
    this.ctx.lineTo(arena.dimensions.width, arena.dimensions.height / 2);
    this.ctx.stroke();
  }

  drawBoundary(zone: Zone): void {
    this.ctx.strokeStyle = '#ffcc00';
    this.ctx.lineWidth = 2;
    this.ctx.setLineDash([5, 5]);
    this.ctx.strokeRect(
      zone.minX,
      zone.minY,
      zone.maxX - zone.minX,
      zone.maxY - zone.minY
    );
    this.ctx.setLineDash([]);
  }

  drawTerrain(arena: Arena): void {
    // Draw simple terrain elements (grass patches, etc.)
    this.ctx.fillStyle = '#3d6026';
    
    // Draw some decorative patches
    const patchCount = 10;
    for (let i = 0; i < patchCount; i++) {
      const x = (arena.dimensions.width / patchCount) * i + 20;
      const y = (i % 2 === 0) ? 100 : arena.dimensions.height - 100;
      this.ctx.beginPath();
      this.ctx.arc(x, y, 15, 0, Math.PI * 2);
      this.ctx.fill();
    }
  }

  drawTower(tower: Tower, position: Vector2): void {
    // Draw tower base
    const size = tower.radius * 2;
    
    // Color based on tower type
    let color: string;
    switch (tower.towerType) {
      case TowerType.KING:
        color = '#8b4513';
        break;
      case TowerType.PRINCESS_LEFT:
      case TowerType.PRINCESS_RIGHT:
        color = '#a0522d';
        break;
      default:
        color = '#808080';
    }

    this.ctx.fillStyle = color;
    this.ctx.fillRect(
      position.x - size / 2,
      position.y - size / 2,
      size,
      size
    );

    // Draw tower top (triangle)
    this.ctx.fillStyle = '#654321';
    this.ctx.beginPath();
    this.ctx.moveTo(position.x, position.y - size / 2 - 10);
    this.ctx.lineTo(position.x - size / 2, position.y - size / 2);
    this.ctx.lineTo(position.x + size / 2, position.y - size / 2);
    this.ctx.closePath();
    this.ctx.fill();

    // Draw border
    this.ctx.strokeStyle = '#000000';
    this.ctx.lineWidth = 2;
    this.ctx.strokeRect(
      position.x - size / 2,
      position.y - size / 2,
      size,
      size
    );
  }

  drawTroop(troop: Troop, position: Vector2): void {
    // Draw troop as a circle
    this.ctx.fillStyle = troop.owner === 'player1' ? '#4169e1' : '#dc143c';
    this.ctx.beginPath();
    this.ctx.arc(position.x, position.y, troop.radius, 0, Math.PI * 2);
    this.ctx.fill();

    // Draw border
    this.ctx.strokeStyle = '#000000';
    this.ctx.lineWidth = 1;
    this.ctx.stroke();
  }

  drawBuilding(building: Building, position: Vector2): void {
    // Draw building as a square
    const size = building.radius * 2;
    this.ctx.fillStyle = building.owner === 'player1' ? '#6495ed' : '#ff6347';
    this.ctx.fillRect(
      position.x - size / 2,
      position.y - size / 2,
      size,
      size
    );

    // Draw border
    this.ctx.strokeStyle = '#000000';
    this.ctx.lineWidth = 1;
    this.ctx.strokeRect(
      position.x - size / 2,
      position.y - size / 2,
      size,
      size
    );
  }

  drawHealthBar(position: Vector2, health: number, maxHealth: number, width: number): void {
    const height = 4;
    const healthPercentage = Math.max(0, Math.min(1, health / maxHealth));

    // Draw background (red)
    this.ctx.fillStyle = '#ff0000';
    this.ctx.fillRect(
      position.x - width / 2,
      position.y,
      width,
      height
    );

    // Draw health (green)
    this.ctx.fillStyle = '#00ff00';
    this.ctx.fillRect(
      position.x - width / 2,
      position.y,
      width * healthPercentage,
      height
    );

    // Draw border
    this.ctx.strokeStyle = '#000000';
    this.ctx.lineWidth = 1;
    this.ctx.strokeRect(
      position.x - width / 2,
      position.y,
      width,
      height
    );
  }
}
