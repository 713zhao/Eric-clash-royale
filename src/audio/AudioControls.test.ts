/**
 * Unit tests for AudioControls
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  AudioControls,
  AudioControlsContext,
  AudioControlsState,
  AudioControlsConfig,
  DEFAULT_AUDIO_CONTROLS_CONFIG,
} from './AudioControls.js';

/**
 * Mock audio controls context for testing
 */
class MockAudioControlsContext implements AudioControlsContext {
  renderAudioControlsCalls: Array<{ state: AudioControlsState; config: AudioControlsConfig }> = [];
  masterVolumeChanges: number[] = [];
  sfxVolumeChanges: number[] = [];
  musicVolumeChanges: number[] = [];
  audioToggleCalls: boolean[] = [];
  clearCalls: number = 0;

  renderAudioControls(state: AudioControlsState, config: AudioControlsConfig): void {
    this.renderAudioControlsCalls.push({ state: { ...state }, config: { ...config } });
  }

  onMasterVolumeChange(volume: number): void {
    this.masterVolumeChanges.push(volume);
  }

  onSFXVolumeChange(volume: number): void {
    this.sfxVolumeChanges.push(volume);
  }

  onMusicVolumeChange(volume: number): void {
    this.musicVolumeChanges.push(volume);
  }

  onAudioToggle(enabled: boolean): void {
    this.audioToggleCalls.push(enabled);
  }

  clear(): void {
    this.clearCalls++;
  }

  reset(): void {
    this.renderAudioControlsCalls = [];
    this.masterVolumeChanges = [];
    this.sfxVolumeChanges = [];
    this.musicVolumeChanges = [];
    this.audioToggleCalls = [];
    this.clearCalls = 0;
  }
}

describe('AudioControls', () => {
  let mockContext: MockAudioControlsContext;
  let audioControls: AudioControls;

  beforeEach(() => {
    mockContext = new MockAudioControlsContext();
    audioControls = new AudioControls(mockContext);
  });

  describe('constructor', () => {
    it('should initialize with default configuration', () => {
      const config = audioControls.getConfig();
      expect(config).toEqual(DEFAULT_AUDIO_CONTROLS_CONFIG);
    });

    it('should initialize with custom configuration', () => {
      const customConfig: AudioControlsConfig = {
        visible: false,
        position: 'bottom-left',
        showMasterVolume: false,
        showSFXVolume: true,
        showMusicVolume: true,
        showToggle: false,
      };
      const controls = new AudioControls(mockContext, customConfig);
      expect(controls.getConfig()).toEqual(customConfig);
    });

    it('should initialize with default state', () => {
      const state = audioControls.getState();
      expect(state).toEqual({
        sfxVolume: 1.0,
        musicVolume: 0.7,
        masterVolume: 1.0,
        enabled: true,
      });
    });
  });

  describe('render', () => {
    it('should render audio controls with provided state', () => {
      const state: AudioControlsState = {
        sfxVolume: 0.8,
        musicVolume: 0.6,
        masterVolume: 0.9,
        enabled: true,
      };

      audioControls.render(state);

      expect(mockContext.renderAudioControlsCalls).toHaveLength(1);
      expect(mockContext.renderAudioControlsCalls[0].state).toEqual(state);
    });

    it('should not render when visible is false', () => {
      audioControls.updateConfig({ visible: false });
      const state: AudioControlsState = {
        sfxVolume: 0.8,
        musicVolume: 0.6,
        masterVolume: 0.9,
        enabled: true,
      };

      audioControls.render(state);

      expect(mockContext.renderAudioControlsCalls).toHaveLength(0);
      expect(mockContext.clearCalls).toBe(1);
    });

    it('should update internal state when rendering', () => {
      const state: AudioControlsState = {
        sfxVolume: 0.5,
        musicVolume: 0.3,
        masterVolume: 0.7,
        enabled: false,
      };

      audioControls.render(state);

      expect(audioControls.getState()).toEqual(state);
    });
  });

  describe('setMasterVolume', () => {
    it('should set master volume within valid range', () => {
      audioControls.setMasterVolume(0.5);
      expect(audioControls.getState().masterVolume).toBe(0.5);
      expect(mockContext.masterVolumeChanges).toEqual([0.5]);
    });

    it('should accept volume of 0', () => {
      audioControls.setMasterVolume(0);
      expect(audioControls.getState().masterVolume).toBe(0);
    });

    it('should accept volume of 1', () => {
      audioControls.setMasterVolume(1);
      expect(audioControls.getState().masterVolume).toBe(1);
    });

    it('should throw error for volume below 0', () => {
      expect(() => audioControls.setMasterVolume(-0.1)).toThrow(
        'Volume must be between 0 and 1'
      );
    });

    it('should throw error for volume above 1', () => {
      expect(() => audioControls.setMasterVolume(1.1)).toThrow(
        'Volume must be between 0 and 1'
      );
    });

    it('should call context callback', () => {
      audioControls.setMasterVolume(0.7);
      expect(mockContext.masterVolumeChanges).toEqual([0.7]);
    });
  });

  describe('setSFXVolume', () => {
    it('should set SFX volume within valid range', () => {
      audioControls.setSFXVolume(0.6);
      expect(audioControls.getState().sfxVolume).toBe(0.6);
      expect(mockContext.sfxVolumeChanges).toEqual([0.6]);
    });

    it('should accept volume of 0', () => {
      audioControls.setSFXVolume(0);
      expect(audioControls.getState().sfxVolume).toBe(0);
    });

    it('should accept volume of 1', () => {
      audioControls.setSFXVolume(1);
      expect(audioControls.getState().sfxVolume).toBe(1);
    });

    it('should throw error for volume below 0', () => {
      expect(() => audioControls.setSFXVolume(-0.1)).toThrow(
        'Volume must be between 0 and 1'
      );
    });

    it('should throw error for volume above 1', () => {
      expect(() => audioControls.setSFXVolume(1.1)).toThrow(
        'Volume must be between 0 and 1'
      );
    });

    it('should call context callback', () => {
      audioControls.setSFXVolume(0.8);
      expect(mockContext.sfxVolumeChanges).toEqual([0.8]);
    });

    it('should allow independent adjustment from music volume', () => {
      audioControls.setSFXVolume(0.3);
      audioControls.setMusicVolume(0.9);
      const state = audioControls.getState();
      expect(state.sfxVolume).toBe(0.3);
      expect(state.musicVolume).toBe(0.9);
    });
  });

  describe('setMusicVolume', () => {
    it('should set music volume within valid range', () => {
      audioControls.setMusicVolume(0.4);
      expect(audioControls.getState().musicVolume).toBe(0.4);
      expect(mockContext.musicVolumeChanges).toEqual([0.4]);
    });

    it('should accept volume of 0', () => {
      audioControls.setMusicVolume(0);
      expect(audioControls.getState().musicVolume).toBe(0);
    });

    it('should accept volume of 1', () => {
      audioControls.setMusicVolume(1);
      expect(audioControls.getState().musicVolume).toBe(1);
    });

    it('should throw error for volume below 0', () => {
      expect(() => audioControls.setMusicVolume(-0.1)).toThrow(
        'Volume must be between 0 and 1'
      );
    });

    it('should throw error for volume above 1', () => {
      expect(() => audioControls.setMusicVolume(1.1)).toThrow(
        'Volume must be between 0 and 1'
      );
    });

    it('should call context callback', () => {
      audioControls.setMusicVolume(0.2);
      expect(mockContext.musicVolumeChanges).toEqual([0.2]);
    });

    it('should allow independent adjustment from SFX volume', () => {
      audioControls.setMusicVolume(0.2);
      audioControls.setSFXVolume(0.8);
      const state = audioControls.getState();
      expect(state.musicVolume).toBe(0.2);
      expect(state.sfxVolume).toBe(0.8);
    });
  });

  describe('toggleAudio', () => {
    it('should enable audio', () => {
      audioControls.toggleAudio(true);
      expect(audioControls.getState().enabled).toBe(true);
      expect(mockContext.audioToggleCalls).toEqual([true]);
    });

    it('should disable audio', () => {
      audioControls.toggleAudio(false);
      expect(audioControls.getState().enabled).toBe(false);
      expect(mockContext.audioToggleCalls).toEqual([false]);
    });

    it('should call context callback', () => {
      audioControls.toggleAudio(false);
      audioControls.toggleAudio(true);
      expect(mockContext.audioToggleCalls).toEqual([false, true]);
    });
  });

  describe('updateConfig', () => {
    it('should update configuration partially', () => {
      audioControls.updateConfig({ visible: false });
      expect(audioControls.getConfig().visible).toBe(false);
      expect(audioControls.getConfig().position).toBe('top-right'); // unchanged
    });

    it('should update multiple config properties', () => {
      audioControls.updateConfig({
        visible: false,
        position: 'bottom-left',
        showMasterVolume: false,
      });
      const config = audioControls.getConfig();
      expect(config.visible).toBe(false);
      expect(config.position).toBe('bottom-left');
      expect(config.showMasterVolume).toBe(false);
    });
  });

  describe('show/hide', () => {
    it('should show audio controls', () => {
      audioControls.hide();
      audioControls.show();
      expect(audioControls.isVisible()).toBe(true);
    });

    it('should hide audio controls', () => {
      audioControls.hide();
      expect(audioControls.isVisible()).toBe(false);
      expect(mockContext.clearCalls).toBe(1);
    });

    it('should affect rendering', () => {
      audioControls.hide();
      const state: AudioControlsState = {
        sfxVolume: 0.5,
        musicVolume: 0.5,
        masterVolume: 0.5,
        enabled: true,
      };
      audioControls.render(state);
      expect(mockContext.renderAudioControlsCalls).toHaveLength(0);
    });
  });

  describe('getState', () => {
    it('should return current state', () => {
      audioControls.setSFXVolume(0.3);
      audioControls.setMusicVolume(0.7);
      audioControls.setMasterVolume(0.5);
      audioControls.toggleAudio(false);

      const state = audioControls.getState();
      expect(state).toEqual({
        sfxVolume: 0.3,
        musicVolume: 0.7,
        masterVolume: 0.5,
        enabled: false,
      });
    });

    it('should return a copy of state', () => {
      const state1 = audioControls.getState();
      state1.sfxVolume = 0.1;
      const state2 = audioControls.getState();
      expect(state2.sfxVolume).not.toBe(0.1);
    });
  });

  describe('getConfig', () => {
    it('should return current configuration', () => {
      const config = audioControls.getConfig();
      expect(config).toEqual(DEFAULT_AUDIO_CONTROLS_CONFIG);
    });

    it('should return a copy of config', () => {
      const config1 = audioControls.getConfig();
      config1.visible = false;
      const config2 = audioControls.getConfig();
      expect(config2.visible).toBe(true);
    });
  });

  describe('integration scenarios', () => {
    it('should handle complete volume adjustment workflow', () => {
      // Initial state
      expect(audioControls.getState().sfxVolume).toBe(1.0);
      expect(audioControls.getState().musicVolume).toBe(0.7);

      // User adjusts SFX volume
      audioControls.setSFXVolume(0.5);
      expect(mockContext.sfxVolumeChanges).toEqual([0.5]);

      // User adjusts music volume
      audioControls.setMusicVolume(0.3);
      expect(mockContext.musicVolumeChanges).toEqual([0.3]);

      // Verify independent adjustment
      const state = audioControls.getState();
      expect(state.sfxVolume).toBe(0.5);
      expect(state.musicVolume).toBe(0.3);
    });

    it('should handle audio toggle workflow', () => {
      // Audio starts enabled
      expect(audioControls.getState().enabled).toBe(true);

      // User disables audio
      audioControls.toggleAudio(false);
      expect(audioControls.getState().enabled).toBe(false);
      expect(mockContext.audioToggleCalls).toEqual([false]);

      // User re-enables audio
      audioControls.toggleAudio(true);
      expect(audioControls.getState().enabled).toBe(true);
      expect(mockContext.audioToggleCalls).toEqual([false, true]);
    });

    it('should handle configuration changes during runtime', () => {
      // Start with default config
      expect(audioControls.getConfig().position).toBe('top-right');

      // Change position
      audioControls.updateConfig({ position: 'bottom-left' });
      expect(audioControls.getConfig().position).toBe('bottom-left');

      // Hide controls
      audioControls.hide();
      expect(audioControls.isVisible()).toBe(false);

      // Show controls again
      audioControls.show();
      expect(audioControls.isVisible()).toBe(true);
    });

    it('should maintain state across render calls', () => {
      const state1: AudioControlsState = {
        sfxVolume: 0.5,
        musicVolume: 0.5,
        masterVolume: 0.5,
        enabled: true,
      };
      audioControls.render(state1);

      const state2: AudioControlsState = {
        sfxVolume: 0.8,
        musicVolume: 0.3,
        masterVolume: 0.7,
        enabled: false,
      };
      audioControls.render(state2);

      expect(audioControls.getState()).toEqual(state2);
    });
  });

  describe('Requirement 19.5: Independent volume controls', () => {
    it('should allow independent adjustment of SFX and music volume', () => {
      // Set different volumes
      audioControls.setSFXVolume(0.2);
      audioControls.setMusicVolume(0.9);

      const state = audioControls.getState();
      expect(state.sfxVolume).toBe(0.2);
      expect(state.musicVolume).toBe(0.9);

      // Verify they are truly independent
      audioControls.setSFXVolume(0.7);
      expect(audioControls.getState().sfxVolume).toBe(0.7);
      expect(audioControls.getState().musicVolume).toBe(0.9); // unchanged
    });

    it('should provide separate callbacks for SFX and music volume changes', () => {
      audioControls.setSFXVolume(0.4);
      audioControls.setMusicVolume(0.6);

      expect(mockContext.sfxVolumeChanges).toEqual([0.4]);
      expect(mockContext.musicVolumeChanges).toEqual([0.6]);
    });

    it('should support master volume control', () => {
      audioControls.setMasterVolume(0.5);
      expect(audioControls.getState().masterVolume).toBe(0.5);
      expect(mockContext.masterVolumeChanges).toEqual([0.5]);
    });
  });
});
