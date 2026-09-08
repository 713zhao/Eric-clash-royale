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
  private ctx: any;
  private canvas: any;
  private scaleX: number = 30; // 540px / 18 tiles
  private scaleY: number = 15; // 480px / 32 tiles

  constructor(canvas: any) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Failed to get 2D context from canvas');
    this.ctx = ctx;
  }

  /** Convert tile X to pixel X */
  private tx(x: number): number { return x * this.scaleX; }
  /** Convert tile Y to pixel Y — flip so y=0 is at bottom of canvas */
  private ty(y: number): number { return this.canvas.height - y * this.scaleY; }
  /** Convert tile size to pixel size */
  private ts(s: number): number { return s * Math.min(this.scaleX, this.scaleY); }

  clear(): void {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  drawArena(arena: Arena): void {
    // Green field background
    this.ctx.fillStyle = '#2d5016';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // River / center line
    const midY = this.ty(arena.dimensions.height / 2);
    this.ctx.fillStyle = '#1a6b8a';
    this.ctx.fillRect(0, midY - 4, this.canvas.width, 8);

    // Center divider line
    this.ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    this.ctx.lineWidth = 1;
    this.ctx.beginPath();
    this.ctx.moveTo(0, midY);
    this.ctx.lineTo(this.canvas.width, midY);
    this.ctx.stroke();
  }

  drawBoundary(zone: Zone): void {
    this.ctx.strokeStyle = 'rgba(255,204,0,0.4)';
    this.ctx.lineWidth = 1;
    this.ctx.setLineDash([4, 4]);
    this.ctx.strokeRect(
      this.tx(zone.minX), this.ty(zone.minY),
      this.tx(zone.maxX - zone.minX), this.ty(zone.maxY - zone.minY)
    );
    this.ctx.setLineDash([]);
  }

  drawTerrain(arena: Arena): void {
    // Decorative grass patches
    this.ctx.fillStyle = '#3d6026';
    for (let i = 0; i < 6; i++) {
      const x = this.tx(1 + i * 3);
      const y = this.ty(2 + (i % 2) * 28);
      this.ctx.beginPath();
      this.ctx.arc(x, y, 8, 0, Math.PI * 2);
      this.ctx.fill();
    }
  }

  drawTower(tower: Tower, position: Vector2): void {
    const px = this.tx(position.x);
    const py = this.ty(position.y);
    const r = this.ts(tower.radius || 1.2);

    // Tower base
    let color = '#8b4513';
    if (tower.towerType === TowerType.KING) color = tower.owner?.includes('bot') || tower.owner?.endsWith('2') ? '#8b0000' : '#00008b';
    else color = tower.owner?.includes('bot') || tower.owner?.endsWith('2') ? '#cc2200' : '#0044cc';

    this.ctx.fillStyle = color;
    this.ctx.fillRect(px - r, py - r, r * 2, r * 2);

    // Battlements on top
    this.ctx.fillStyle = tower.owner?.includes('bot') || tower.owner?.endsWith('2') ? '#ff4444' : '#4488ff';
    for (let i = 0; i < 3; i++) {
      this.ctx.fillRect(px - r + i * (r * 0.7), py - r - 5, r * 0.5, 5);
    }

    // Border
    this.ctx.strokeStyle = '#000';
    this.ctx.lineWidth = 1;
    this.ctx.strokeRect(px - r, py - r, r * 2, r * 2);

    // Tower type label
    this.ctx.fillStyle = '#fff';
    this.ctx.font = `bold ${Math.max(8, r * 0.7)}px Arial`;
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillText(tower.towerType === TowerType.KING ? 'K' : 'P', px, py);
  }

  drawTroop(troop: Troop, position: Vector2): void {
    const px = this.tx(position.x);
    const py = this.ty(position.y);
    const r = Math.max(6, this.ts(troop.radius || 0.5));

    const isPlayer = !troop.owner?.includes('bot') && !troop.owner?.endsWith('2');
    this.ctx.fillStyle = isPlayer ? '#4169e1' : '#dc143c';
    this.ctx.beginPath();
    this.ctx.arc(px, py, r, 0, Math.PI * 2);
    this.ctx.fill();

    this.ctx.strokeStyle = '#fff';
    this.ctx.lineWidth = 1.5;
    this.ctx.stroke();
  }

  drawBuilding(building: Building, position: Vector2): void {
    const px = this.tx(position.x);
    const py = this.ty(position.y);
    const r = Math.max(8, this.ts(building.radius || 0.8));

    const isPlayer = !building.owner?.includes('bot') && !building.owner?.endsWith('2');
    this.ctx.fillStyle = isPlayer ? '#6495ed' : '#ff6347';
    this.ctx.fillRect(px - r, py - r, r * 2, r * 2);
    this.ctx.strokeStyle = '#fff';
    this.ctx.lineWidth = 1.5;
    this.ctx.strokeRect(px - r, py - r, r * 2, r * 2);
  }

  drawHealthBar(position: Vector2, health: number, maxHealth: number, width: number): void {
    const px = this.tx(position.x);
    const py = this.ty(position.y);
    const w = this.ts(width / 10); // width is in tile units roughly
    const h = 4;
    const pct = Math.max(0, Math.min(1, health / maxHealth));

    this.ctx.fillStyle = '#550000';
    this.ctx.fillRect(px - w / 2, py, w, h);
    this.ctx.fillStyle = pct > 0.5 ? '#00cc44' : pct > 0.25 ? '#ffaa00' : '#ff2200';
    this.ctx.fillRect(px - w / 2, py, w * pct, h);
    this.ctx.strokeStyle = '#000';
    this.ctx.lineWidth = 0.5;
    this.ctx.strokeRect(px - w / 2, py, w, h);
  }

  /** Draw elixir bar and timer overlay */
  drawHUD(player1Elixir: number, player2Elixir: number, timer: number): void {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const barH = 14;

    // Player 1 elixir bar (bottom)
    this.ctx.fillStyle = 'rgba(0,0,0,0.5)';
    this.ctx.fillRect(0, h - barH, w, barH);
    this.ctx.fillStyle = '#cc44ff';
    this.ctx.fillRect(0, h - barH, w * (player1Elixir / 10), barH);
    this.ctx.fillStyle = '#fff';
    this.ctx.font = 'bold 10px Arial';
    this.ctx.textAlign = 'left';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillText(`💧 ${Math.floor(player1Elixir)}/10`, 4, h - barH / 2);

    // Timer (center top)
    const mins = Math.floor(Math.max(0, timer) / 60);
    const secs = Math.floor(Math.max(0, timer) % 60);
    this.ctx.fillStyle = 'rgba(0,0,0,0.6)';
    this.ctx.fillRect(w / 2 - 28, 2, 56, 16);
    this.ctx.fillStyle = timer <= 30 ? '#ff4444' : '#fff';
    this.ctx.font = 'bold 12px Arial';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillText(`${mins}:${secs.toString().padStart(2, '0')}`, w / 2, 10);
  }
}
