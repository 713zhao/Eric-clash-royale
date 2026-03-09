/**
 * Audio System - Framework-agnostic audio playback abstraction
 * 
 * This module provides an audio abstraction layer that can be implemented
 * with Web Audio API, Howler.js, or any other audio library.
 * 
 * Requirements: 19.1, 19.2, 19.3, 19.4
 */

import { Card } from '../types/card.js';
import { Vector2 } from '../types/common.js';

/**
 * Audio event types that can trigger sounds
 */
export type AudioEventType =
  | 'CARD_DEPLOY'
  | 'UNIT_ATTACK'
  | 'TOWER_DESTROY'
  | 'VICTORY'
  | 'DEFEAT';

/**
 * Tower types for destruction sounds
 */
export type TowerType = 'KING' | 'PRINCESS_LEFT' | 'PRINCESS_RIGHT';

/**
 * Configuration for audio playback
 */
export interface AudioConfig {
  /** Master volume (0-1) */
  masterVolume: number;
  /** Sound effects volume (0-1) */
  sfxVolume: number;
  /** Music volume (0-1) */
  musicVolume: number;
  /** Whether audio is enabled */
  enabled: boolean;
}

/**
 * Audio context interface that must be implemented for specific audio backends
 */
export interface AudioContext {
  /**
   * Play card deployment sound
   * @param card - The card being deployed
   * @param position - Position where card is deployed
   */
  playCardDeploySound(card: Card, position: Vector2): void;

  /**
   * Play unit attack sound
   * @param unitType - Type of unit attacking (e.g., 'KNIGHT', 'ARCHER')
   * @param position - Position of the attacking unit
   */
  playAttackSound(unitType: string, position: Vector2): void;

  /**
   * Play tower destruction sound
   * @param towerType - Type of tower destroyed
   * @param position - Position of the destroyed tower
   */
  playTowerDestructionSound(towerType: TowerType, position: Vector2): void;

  /**
   * Play victory music
   */
  playVictoryMusic(): void;

  /**
   * Play defeat music
   */
  playDefeatMusic(): void;

  /**
   * Stop all currently playing sounds
   */
  stopAll(): void;

  /**
   * Update master volume
   * @param volume - Volume level (0-1)
   */
  setMasterVolume(volume: number): void;

  /**
   * Update sound effects volume
   * @param volume - Volume level (0-1)
   */
  setSFXVolume(volume: number): void;

  /**
   * Update music volume
   * @param volume - Volume level (0-1)
   */
  setMusicVolume(volume: number): void;
}

/**
 * Main audio system that manages game audio playback
 */
export class AudioSystem {
  private context: AudioContext;
  private config: AudioConfig;

  /**
   * Create a new audio system
   * @param context - Audio context implementation
   * @param config - Optional audio configuration
   */
  constructor(context: AudioContext, config?: Partial<AudioConfig>) {
    this.context = context;
    this.config = {
      masterVolume: 1.0,
      sfxVolume: 1.0,
      musicVolume: 0.7,
      enabled: true,
      ...config,
    };

    // Apply initial configuration
    this.applyConfig();
  }

  /**
   * Play sound for card deployment
   * @param card - The card being deployed
   * @param position - Position where card is deployed
   */
  playCardDeploySound(card: Card, position: Vector2): void {
    if (!this.config.enabled) return;
    this.context.playCardDeploySound(card, position);
  }

  /**
   * Play sound for unit attack
   * @param unitType - Type of unit attacking
   * @param position - Position of the attacking unit
   */
  playAttackSound(unitType: string, position: Vector2): void {
    if (!this.config.enabled) return;
    this.context.playAttackSound(unitType, position);
  }

  /**
   * Play sound for tower destruction
   * @param towerType - Type of tower destroyed
   * @param position - Position of the destroyed tower
   */
  playTowerDestructionSound(towerType: TowerType, position: Vector2): void {
    if (!this.config.enabled) return;
    this.context.playTowerDestructionSound(towerType, position);
  }

  /**
   * Play victory music at battle end
   */
  playVictoryMusic(): void {
    if (!this.config.enabled) return;
    this.context.playVictoryMusic();
  }

  /**
   * Play defeat music at battle end
   */
  playDefeatMusic(): void {
    if (!this.config.enabled) return;
    this.context.playDefeatMusic();
  }

  /**
   * Stop all currently playing sounds
   */
  stopAll(): void {
    this.context.stopAll();
  }

  /**
   * Update audio configuration
   * @param config - Partial configuration to update
   */
  updateConfig(config: Partial<AudioConfig>): void {
    this.config = { ...this.config, ...config };
    this.applyConfig();
  }

  /**
   * Get current audio configuration
   */
  getConfig(): AudioConfig {
    return { ...this.config };
  }

  /**
   * Enable audio playback
   */
  enable(): void {
    this.config.enabled = true;
  }

  /**
   * Disable audio playback
   */
  disable(): void {
    this.config.enabled = false;
    this.stopAll();
  }

  /**
   * Check if audio is enabled
   */
  isEnabled(): boolean {
    return this.config.enabled;
  }

  /**
   * Apply current configuration to audio context
   */
  private applyConfig(): void {
    this.context.setMasterVolume(this.config.masterVolume);
    this.context.setSFXVolume(this.config.sfxVolume);
    this.context.setMusicVolume(this.config.musicVolume);
  }
}
