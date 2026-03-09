/**
 * Visual Feedback Effects System
 * 
 * Provides an abstraction layer for visual feedback effects in the game.
 * This can be implemented with any frontend framework (Canvas, WebGL, React, etc.)
 * 
 * Requirements: 14.1, 14.2, 14.5
 */

import { Entity } from '../types/entity.js';
import { Card } from '../types/card.js';
import { Vector2 } from '../types/common.js';

/**
 * Damage number effect data
 */
export interface DamageNumberEffect {
  id: string;
  position: Vector2;
  damage: number;
  timestamp: number;
  duration: number; // milliseconds
}

/**
 * Spawn effect data
 */
export interface SpawnEffect {
  id: string;
  position: Vector2;
  card: Card;
  timestamp: number;
  duration: number; // milliseconds
}

/**
 * Tower destruction effect data
 */
export interface TowerDestructionEffect {
  id: string;
  position: Vector2;
  towerType: 'KING' | 'PRINCESS_LEFT' | 'PRINCESS_RIGHT';
  timestamp: number;
  duration: number; // milliseconds
}

/**
 * Effect context interface - implement this for your chosen rendering backend
 */
export interface EffectContext {
  // Damage number effects
  showDamageNumber(effect: DamageNumberEffect): void;
  
  // Spawn effects
  playSpawnEffect(effect: SpawnEffect): void;
  
  // Tower destruction effects
  playTowerDestructionEffect(effect: TowerDestructionEffect): void;
  
  // Utility
  clear(): void;
}

/**
 * Visual effects configuration
 */
export interface EffectConfig {
  damageNumbers: {
    enabled: boolean;
    duration: number; // milliseconds
    fontSize: number;
    floatDistance: number; // pixels to float upward
    fadeOut: boolean;
  };
  spawnEffects: {
    enabled: boolean;
    duration: number; // milliseconds
    showCircleExpansion: boolean;
    showParticles: boolean;
  };
  towerDestruction: {
    enabled: boolean;
    duration: number; // milliseconds
    showExplosion: boolean;
    showDebris: boolean;
  };
}

/**
 * Default effects configuration
 */
export const DEFAULT_EFFECT_CONFIG: EffectConfig = {
  damageNumbers: {
    enabled: true,
    duration: 1000,
    fontSize: 16,
    floatDistance: 30,
    fadeOut: true,
  },
  spawnEffects: {
    enabled: true,
    duration: 500,
    showCircleExpansion: true,
    showParticles: true,
  },
  towerDestruction: {
    enabled: true,
    duration: 2000,
    showExplosion: true,
    showDebris: true,
  },
};

/**
 * Visual Effects Manager
 * 
 * Orchestrates visual feedback effects including:
 * - Damage numbers above units when hit
 * - Spawn effects when cards are deployed
 * - Tower destruction animations
 */
export class VisualEffects {
  private context: EffectContext;
  private config: EffectConfig;
  private activeEffects: Map<string, DamageNumberEffect | SpawnEffect | TowerDestructionEffect>;
  private nextEffectId: number;

  constructor(context: EffectContext, config: EffectConfig = DEFAULT_EFFECT_CONFIG) {
    this.context = context;
    this.config = config;
    this.activeEffects = new Map();
    this.nextEffectId = 0;
  }

  /**
   * Display damage number above a unit when hit
   * Requirement 14.1: Display damage numbers above units when hit
   */
  showDamage(entity: Entity, damage: number): void {
    if (!this.config.damageNumbers.enabled) {
      return;
    }

    const effect: DamageNumberEffect = {
      id: this.generateEffectId(),
      position: { ...entity.position },
      damage: Math.round(damage),
      timestamp: Date.now(),
      duration: this.config.damageNumbers.duration,
    };

    this.activeEffects.set(effect.id, effect);
    this.context.showDamageNumber(effect);
  }

  /**
   * Play spawn effect when a card is deployed
   * Requirement 14.2: Play spawn effects when cards are deployed
   */
  playSpawnEffect(card: Card, position: Vector2): void {
    if (!this.config.spawnEffects.enabled) {
      return;
    }

    const effect: SpawnEffect = {
      id: this.generateEffectId(),
      position: { ...position },
      card,
      timestamp: Date.now(),
      duration: this.config.spawnEffects.duration,
    };

    this.activeEffects.set(effect.id, effect);
    this.context.playSpawnEffect(effect);
  }

  /**
   * Show tower destruction animation
   * Requirement 14.5: Show tower destruction animations
   */
  playTowerDestruction(
    position: Vector2,
    towerType: 'KING' | 'PRINCESS_LEFT' | 'PRINCESS_RIGHT'
  ): void {
    if (!this.config.towerDestruction.enabled) {
      return;
    }

    const effect: TowerDestructionEffect = {
      id: this.generateEffectId(),
      position: { ...position },
      towerType,
      timestamp: Date.now(),
      duration: this.config.towerDestruction.duration,
    };

    this.activeEffects.set(effect.id, effect);
    this.context.playTowerDestructionEffect(effect);
  }

  /**
   * Update active effects and remove expired ones
   * Should be called every frame
   */
  update(currentTime: number): void {
    const expiredEffects: string[] = [];

    for (const [id, effect] of this.activeEffects) {
      const elapsed = currentTime - effect.timestamp;
      if (elapsed >= effect.duration) {
        expiredEffects.push(id);
      }
    }

    // Remove expired effects
    for (const id of expiredEffects) {
      this.activeEffects.delete(id);
    }
  }

  /**
   * Get all active effects
   */
  getActiveEffects(): (DamageNumberEffect | SpawnEffect | TowerDestructionEffect)[] {
    return Array.from(this.activeEffects.values());
  }

  /**
   * Clear all active effects
   */
  clearAllEffects(): void {
    this.activeEffects.clear();
    this.context.clear();
  }

  /**
   * Update effects configuration
   */
  updateConfig(config: Partial<EffectConfig>): void {
    this.config = {
      damageNumbers: { ...this.config.damageNumbers, ...config.damageNumbers },
      spawnEffects: { ...this.config.spawnEffects, ...config.spawnEffects },
      towerDestruction: { ...this.config.towerDestruction, ...config.towerDestruction },
    };
  }

  /**
   * Get current effects configuration
   */
  getConfig(): EffectConfig {
    return JSON.parse(JSON.stringify(this.config));
  }

  /**
   * Generate unique effect ID
   */
  private generateEffectId(): string {
    return `effect_${this.nextEffectId++}`;
  }
}
