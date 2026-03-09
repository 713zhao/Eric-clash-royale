/**
 * Canvas-based implementation of EffectContext
 * 
 * This is an example implementation showing how to use the VisualEffects system
 * with HTML5 Canvas. Other implementations (WebGL, React, etc.) can follow
 * the same EffectContext interface.
 * 
 * NOTE: This file is intended for browser environments and uses DOM APIs.
 */

import {
  EffectContext,
  DamageNumberEffect,
  SpawnEffect,
  TowerDestructionEffect,
} from './VisualEffects.js';

/**
 * Canvas effect context implementation
 * 
 * @example
 * ```typescript
 * const canvas = document.getElementById('effects-canvas') as HTMLCanvasElement;
 * const effectContext = new CanvasEffectContext(canvas);
 * const visualEffects = new VisualEffects(effectContext);
 * visualEffects.showDamage(entity, 50);
 * ```
 */
export class CanvasEffectContext implements EffectContext {
  private ctx: any; // CanvasRenderingContext2D in browser
  private canvas: any; // HTMLCanvasElement in browser
  private activeAnimations: Map<string, AnimationState>;

  constructor(canvas: any) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to get 2D context from canvas');
    }
    this.ctx = ctx;
    this.activeAnimations = new Map();
  }

  clear(): void {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.activeAnimations.clear();
  }

  /**
   * Show damage number above unit
   * Requirement 14.1: Display damage numbers above units when hit
   */
  showDamageNumber(effect: DamageNumberEffect): void {
    const animation: AnimationState = {
      type: 'damage',
      effect,
      startTime: Date.now(),
    };
    this.activeAnimations.set(effect.id, animation);
  }

  /**
   * Play spawn effect when card is deployed
   * Requirement 14.2: Play spawn effects when cards are deployed
   */
  playSpawnEffect(effect: SpawnEffect): void {
    const animation: AnimationState = {
      type: 'spawn',
      effect,
      startTime: Date.now(),
    };
    this.activeAnimations.set(effect.id, animation);
  }

  /**
   * Play tower destruction animation
   * Requirement 14.5: Show tower destruction animations
   */
  playTowerDestructionEffect(effect: TowerDestructionEffect): void {
    const animation: AnimationState = {
      type: 'destruction',
      effect,
      startTime: Date.now(),
    };
    this.activeAnimations.set(effect.id, animation);
  }

  /**
   * Render all active effects
   * Should be called every frame
   */
  render(): void {
    const currentTime = Date.now();
    const expiredAnimations: string[] = [];

    for (const [id, animation] of this.activeAnimations) {
      const elapsed = currentTime - animation.startTime;
      const progress = elapsed / animation.effect.duration;

      if (progress >= 1) {
        expiredAnimations.push(id);
        continue;
      }

      switch (animation.type) {
        case 'damage':
          this.renderDamageNumber(animation.effect as DamageNumberEffect, progress);
          break;
        case 'spawn':
          this.renderSpawnEffect(animation.effect as SpawnEffect, progress);
          break;
        case 'destruction':
          this.renderTowerDestruction(animation.effect as TowerDestructionEffect, progress);
          break;
      }
    }

    // Remove expired animations
    for (const id of expiredAnimations) {
      this.activeAnimations.delete(id);
    }
  }

  /**
   * Render damage number with float and fade animation
   */
  private renderDamageNumber(effect: DamageNumberEffect, progress: number): void {
    const floatDistance = 30;
    const y = effect.position.y - floatDistance * progress;
    const alpha = 1 - progress; // Fade out

    this.ctx.save();
    this.ctx.globalAlpha = alpha;
    this.ctx.font = 'bold 16px Arial';
    this.ctx.fillStyle = '#ff0000';
    this.ctx.strokeStyle = '#000000';
    this.ctx.lineWidth = 2;
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';

    // Draw text with outline
    this.ctx.strokeText(effect.damage.toString(), effect.position.x, y);
    this.ctx.fillText(effect.damage.toString(), effect.position.x, y);

    this.ctx.restore();
  }

  /**
   * Render spawn effect with expanding circle and particles
   */
  private renderSpawnEffect(effect: SpawnEffect, progress: number): void {
    const maxRadius = 40;
    const radius = maxRadius * progress;
    const alpha = 1 - progress;

    this.ctx.save();
    this.ctx.globalAlpha = alpha;

    // Draw expanding circle
    this.ctx.strokeStyle = '#00ff00';
    this.ctx.lineWidth = 3;
    this.ctx.beginPath();
    this.ctx.arc(effect.position.x, effect.position.y, radius, 0, Math.PI * 2);
    this.ctx.stroke();

    // Draw particles (simple dots radiating outward)
    const particleCount = 8;
    for (let i = 0; i < particleCount; i++) {
      const angle = (Math.PI * 2 * i) / particleCount;
      const particleRadius = radius * 0.8;
      const x = effect.position.x + Math.cos(angle) * particleRadius;
      const y = effect.position.y + Math.sin(angle) * particleRadius;

      this.ctx.fillStyle = '#ffff00';
      this.ctx.beginPath();
      this.ctx.arc(x, y, 3, 0, Math.PI * 2);
      this.ctx.fill();
    }

    this.ctx.restore();
  }

  /**
   * Render tower destruction with explosion and debris
   */
  private renderTowerDestruction(effect: TowerDestructionEffect, progress: number): void {
    const maxRadius = 60;
    const radius = maxRadius * progress;

    this.ctx.save();

    // Draw explosion (expanding circles with different colors)
    const explosionLayers = [
      { color: '#ff4500', scale: 1.0 },
      { color: '#ff8c00', scale: 0.7 },
      { color: '#ffd700', scale: 0.4 },
    ];

    for (const layer of explosionLayers) {
      const layerRadius = radius * layer.scale;
      const alpha = (1 - progress) * 0.8;

      this.ctx.globalAlpha = alpha;
      this.ctx.fillStyle = layer.color;
      this.ctx.beginPath();
      this.ctx.arc(effect.position.x, effect.position.y, layerRadius, 0, Math.PI * 2);
      this.ctx.fill();
    }

    // Draw debris (small rectangles flying outward)
    const debrisCount = 12;
    for (let i = 0; i < debrisCount; i++) {
      const angle = (Math.PI * 2 * i) / debrisCount;
      const debrisDistance = radius * 1.5;
      const x = effect.position.x + Math.cos(angle) * debrisDistance;
      const y = effect.position.y + Math.sin(angle) * debrisDistance;
      const rotation = progress * Math.PI * 4; // Spinning debris

      this.ctx.save();
      this.ctx.translate(x, y);
      this.ctx.rotate(rotation);
      this.ctx.globalAlpha = 1 - progress;
      this.ctx.fillStyle = '#8b4513';
      this.ctx.fillRect(-4, -4, 8, 8);
      this.ctx.restore();
    }

    this.ctx.restore();
  }
}

/**
 * Internal animation state tracking
 */
interface AnimationState {
  type: 'damage' | 'spawn' | 'destruction';
  effect: DamageNumberEffect | SpawnEffect | TowerDestructionEffect;
  startTime: number;
}
