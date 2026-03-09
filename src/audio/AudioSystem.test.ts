/**
 * Unit tests for AudioSystem
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AudioSystem, AudioContext } from './AudioSystem.js';
import { Card } from '../types/card.js';
import { CardType, Rarity, TargetType } from '../types/enums.js';
import { Vector2 } from '../types/common.js';

/**
 * Mock audio context for testing
 */
class MockAudioContext implements AudioContext {
  playCardDeploySound = vi.fn();
  playAttackSound = vi.fn();
  playTowerDestructionSound = vi.fn();
  playVictoryMusic = vi.fn();
  playDefeatMusic = vi.fn();
  stopAll = vi.fn();
  setMasterVolume = vi.fn();
  setSFXVolume = vi.fn();
  setMusicVolume = vi.fn();
}

describe('AudioSystem', () => {
  let mockContext: MockAudioContext;
  let audioSystem: AudioSystem;
  let testCard: Card;
  let testPosition: Vector2;

  beforeEach(() => {
    mockContext = new MockAudioContext();
    audioSystem = new AudioSystem(mockContext);
    
    testCard = {
      id: 'knight',
      name: 'Knight',
      type: CardType.TROOP,
      rarity: Rarity.COMMON,
      elixirCost: 3,
      level: 1,
      stats: {
        health: 1000,
        damage: 100,
        attackSpeed: 1.0,
        range: 1,
        movementSpeed: 2,
        targetType: TargetType.GROUND,
      },
    };

    testPosition = { x: 100, y: 200 };
  });

  describe('Constructor', () => {
    it('should create audio system with default config', () => {
      const config = audioSystem.getConfig();
      expect(config.masterVolume).toBe(1.0);
      expect(config.sfxVolume).toBe(1.0);
      expect(config.musicVolume).toBe(0.7);
      expect(config.enabled).toBe(true);
    });

    it('should create audio system with custom config', () => {
      const customAudioSystem = new AudioSystem(mockContext, {
        masterVolume: 0.5,
        sfxVolume: 0.8,
        musicVolume: 0.3,
        enabled: false,
      });

      const config = customAudioSystem.getConfig();
      expect(config.masterVolume).toBe(0.5);
      expect(config.sfxVolume).toBe(0.8);
      expect(config.musicVolume).toBe(0.3);
      expect(config.enabled).toBe(false);
    });

    it('should apply initial configuration to context', () => {
      expect(mockContext.setMasterVolume).toHaveBeenCalledWith(1.0);
      expect(mockContext.setSFXVolume).toHaveBeenCalledWith(1.0);
      expect(mockContext.setMusicVolume).toHaveBeenCalledWith(0.7);
    });
  });

  describe('Card Deployment Sound', () => {
    it('should play card deployment sound when enabled', () => {
      audioSystem.playCardDeploySound(testCard, testPosition);
      
      expect(mockContext.playCardDeploySound).toHaveBeenCalledWith(testCard, testPosition);
      expect(mockContext.playCardDeploySound).toHaveBeenCalledTimes(1);
    });

    it('should not play card deployment sound when disabled', () => {
      audioSystem.disable();
      audioSystem.playCardDeploySound(testCard, testPosition);
      
      // Should have been called once during initialization, but not again
      expect(mockContext.playCardDeploySound).not.toHaveBeenCalled();
    });
  });

  describe('Attack Sound', () => {
    it('should play attack sound when enabled', () => {
      audioSystem.playAttackSound('KNIGHT', testPosition);
      
      expect(mockContext.playAttackSound).toHaveBeenCalledWith('KNIGHT', testPosition);
      expect(mockContext.playAttackSound).toHaveBeenCalledTimes(1);
    });

    it('should not play attack sound when disabled', () => {
      audioSystem.disable();
      audioSystem.playAttackSound('KNIGHT', testPosition);
      
      expect(mockContext.playAttackSound).not.toHaveBeenCalled();
    });
  });

  describe('Tower Destruction Sound', () => {
    it('should play king tower destruction sound', () => {
      audioSystem.playTowerDestructionSound('KING', testPosition);
      
      expect(mockContext.playTowerDestructionSound).toHaveBeenCalledWith('KING', testPosition);
    });

    it('should play princess tower destruction sound', () => {
      audioSystem.playTowerDestructionSound('PRINCESS_LEFT', testPosition);
      
      expect(mockContext.playTowerDestructionSound).toHaveBeenCalledWith('PRINCESS_LEFT', testPosition);
    });

    it('should not play tower destruction sound when disabled', () => {
      audioSystem.disable();
      audioSystem.playTowerDestructionSound('KING', testPosition);
      
      expect(mockContext.playTowerDestructionSound).not.toHaveBeenCalled();
    });
  });

  describe('Victory Music', () => {
    it('should play victory music when enabled', () => {
      audioSystem.playVictoryMusic();
      
      expect(mockContext.playVictoryMusic).toHaveBeenCalledTimes(1);
    });

    it('should not play victory music when disabled', () => {
      audioSystem.disable();
      audioSystem.playVictoryMusic();
      
      expect(mockContext.playVictoryMusic).not.toHaveBeenCalled();
    });
  });

  describe('Defeat Music', () => {
    it('should play defeat music when enabled', () => {
      audioSystem.playDefeatMusic();
      
      expect(mockContext.playDefeatMusic).toHaveBeenCalledTimes(1);
    });

    it('should not play defeat music when disabled', () => {
      audioSystem.disable();
      audioSystem.playDefeatMusic();
      
      expect(mockContext.playDefeatMusic).not.toHaveBeenCalled();
    });
  });

  describe('Stop All', () => {
    it('should stop all sounds', () => {
      audioSystem.stopAll();
      
      expect(mockContext.stopAll).toHaveBeenCalledTimes(1);
    });

    it('should stop all sounds when disabling audio', () => {
      audioSystem.disable();
      
      expect(mockContext.stopAll).toHaveBeenCalledTimes(1);
    });
  });

  describe('Configuration Management', () => {
    it('should update configuration', () => {
      audioSystem.updateConfig({
        masterVolume: 0.5,
        sfxVolume: 0.6,
      });

      const config = audioSystem.getConfig();
      expect(config.masterVolume).toBe(0.5);
      expect(config.sfxVolume).toBe(0.6);
      expect(config.musicVolume).toBe(0.7); // Unchanged
    });

    it('should apply configuration to context when updated', () => {
      mockContext.setMasterVolume.mockClear();
      mockContext.setSFXVolume.mockClear();
      mockContext.setMusicVolume.mockClear();

      audioSystem.updateConfig({
        masterVolume: 0.5,
        sfxVolume: 0.6,
        musicVolume: 0.4,
      });

      expect(mockContext.setMasterVolume).toHaveBeenCalledWith(0.5);
      expect(mockContext.setSFXVolume).toHaveBeenCalledWith(0.6);
      expect(mockContext.setMusicVolume).toHaveBeenCalledWith(0.4);
    });

    it('should get current configuration', () => {
      const config = audioSystem.getConfig();
      
      expect(config).toEqual({
        masterVolume: 1.0,
        sfxVolume: 1.0,
        musicVolume: 0.7,
        enabled: true,
      });
    });

    it('should return a copy of configuration', () => {
      const config1 = audioSystem.getConfig();
      config1.masterVolume = 0.5;
      
      const config2 = audioSystem.getConfig();
      expect(config2.masterVolume).toBe(1.0); // Original unchanged
    });
  });

  describe('Enable/Disable', () => {
    it('should enable audio', () => {
      audioSystem.disable();
      expect(audioSystem.isEnabled()).toBe(false);
      
      audioSystem.enable();
      expect(audioSystem.isEnabled()).toBe(true);
    });

    it('should disable audio', () => {
      expect(audioSystem.isEnabled()).toBe(true);
      
      audioSystem.disable();
      expect(audioSystem.isEnabled()).toBe(false);
    });

    it('should allow sounds to play after re-enabling', () => {
      audioSystem.disable();
      audioSystem.enable();
      
      mockContext.playCardDeploySound.mockClear();
      audioSystem.playCardDeploySound(testCard, testPosition);
      
      expect(mockContext.playCardDeploySound).toHaveBeenCalledTimes(1);
    });
  });

  describe('Requirements Validation', () => {
    it('should satisfy Requirement 19.1: Play card deployment sound', () => {
      audioSystem.playCardDeploySound(testCard, testPosition);
      expect(mockContext.playCardDeploySound).toHaveBeenCalled();
    });

    it('should satisfy Requirement 19.2: Play attack sound', () => {
      audioSystem.playAttackSound('KNIGHT', testPosition);
      expect(mockContext.playAttackSound).toHaveBeenCalled();
    });

    it('should satisfy Requirement 19.3: Play tower destruction sound', () => {
      audioSystem.playTowerDestructionSound('KING', testPosition);
      expect(mockContext.playTowerDestructionSound).toHaveBeenCalled();
    });

    it('should satisfy Requirement 19.4: Play victory/defeat music', () => {
      audioSystem.playVictoryMusic();
      expect(mockContext.playVictoryMusic).toHaveBeenCalled();
      
      audioSystem.playDefeatMusic();
      expect(mockContext.playDefeatMusic).toHaveBeenCalled();
    });
  });
});
