/**
 * Audio Controls System
 * 
 * Provides framework-agnostic audio control UI abstractions.
 * This can be implemented with any frontend framework (React, Vue, Canvas, HTML, etc.)
 * 
 * Requirements: 19.5
 */

/**
 * Audio controls state
 * Requirement 19.5: Independent volume controls for SFX and music
 */
export interface AudioControlsState {
  /** Sound effects volume (0-1) */
  sfxVolume: number;
  /** Music volume (0-1) */
  musicVolume: number;
  /** Master volume (0-1) */
  masterVolume: number;
  /** Whether audio is enabled */
  enabled: boolean;
}

/**
 * Audio controls configuration
 */
export interface AudioControlsConfig {
  /** Show audio controls */
  visible: boolean;
  /** Position on screen */
  position: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
  /** Show master volume control */
  showMasterVolume: boolean;
  /** Show SFX volume control */
  showSFXVolume: boolean;
  /** Show music volume control */
  showMusicVolume: boolean;
  /** Show enable/disable toggle */
  showToggle: boolean;
}

/**
 * Default audio controls configuration
 */
export const DEFAULT_AUDIO_CONTROLS_CONFIG: AudioControlsConfig = {
  visible: true,
  position: 'top-right',
  showMasterVolume: true,
  showSFXVolume: true,
  showMusicVolume: true,
  showToggle: true,
};

/**
 * Audio controls context interface - implement this for your chosen UI framework
 */
export interface AudioControlsContext {
  /**
   * Render audio controls UI
   * @param state - Current audio state
   * @param config - Audio controls configuration
   */
  renderAudioControls(state: AudioControlsState, config: AudioControlsConfig): void;

  /**
   * Called when master volume changes
   * @param volume - New volume level (0-1)
   */
  onMasterVolumeChange(volume: number): void;

  /**
   * Called when SFX volume changes
   * @param volume - New volume level (0-1)
   */
  onSFXVolumeChange(volume: number): void;

  /**
   * Called when music volume changes
   * @param volume - New volume level (0-1)
   */
  onMusicVolumeChange(volume: number): void;

  /**
   * Called when audio is toggled on/off
   * @param enabled - Whether audio is enabled
   */
  onAudioToggle(enabled: boolean): void;

  /**
   * Clear the audio controls UI
   */
  clear(): void;
}

/**
 * Audio Controls Manager
 * 
 * Orchestrates the rendering of audio control UI components including:
 * - Master volume slider
 * - Sound effects volume slider
 * - Music volume slider
 * - Audio enable/disable toggle
 * 
 * Requirement 19.5: Allow independent adjustment of SFX and music volume
 */
export class AudioControls {
  private context: AudioControlsContext;
  private config: AudioControlsConfig;
  private state: AudioControlsState;

  /**
   * Create a new audio controls manager
   * @param context - Audio controls context implementation
   * @param config - Optional audio controls configuration
   */
  constructor(
    context: AudioControlsContext,
    config: AudioControlsConfig = DEFAULT_AUDIO_CONTROLS_CONFIG
  ) {
    this.context = context;
    this.config = { ...config };
    this.state = {
      sfxVolume: 1.0,
      musicVolume: 0.7,
      masterVolume: 1.0,
      enabled: true,
    };
  }

  /**
   * Render audio controls
   * Requirement 19.5: Display volume controls for SFX and music
   */
  render(state: AudioControlsState): void {
    this.state = { ...state };

    if (!this.config.visible) {
      this.context.clear();
      return;
    }

    this.context.renderAudioControls(this.state, this.config);
  }

  /**
   * Set master volume
   * @param volume - Volume level (0-1)
   */
  setMasterVolume(volume: number): void {
    if (volume < 0 || volume > 1) {
      throw new Error('Volume must be between 0 and 1');
    }
    this.state.masterVolume = volume;
    this.context.onMasterVolumeChange(volume);
  }

  /**
   * Set SFX volume
   * Requirement 19.5: Allow independent adjustment of SFX volume
   * @param volume - Volume level (0-1)
   */
  setSFXVolume(volume: number): void {
    if (volume < 0 || volume > 1) {
      throw new Error('Volume must be between 0 and 1');
    }
    this.state.sfxVolume = volume;
    this.context.onSFXVolumeChange(volume);
  }

  /**
   * Set music volume
   * Requirement 19.5: Allow independent adjustment of music volume
   * @param volume - Volume level (0-1)
   */
  setMusicVolume(volume: number): void {
    if (volume < 0 || volume > 1) {
      throw new Error('Volume must be between 0 and 1');
    }
    this.state.musicVolume = volume;
    this.context.onMusicVolumeChange(volume);
  }

  /**
   * Toggle audio on/off
   * @param enabled - Whether audio should be enabled
   */
  toggleAudio(enabled: boolean): void {
    this.state.enabled = enabled;
    this.context.onAudioToggle(enabled);
  }

  /**
   * Get current audio state
   */
  getState(): AudioControlsState {
    return { ...this.state };
  }

  /**
   * Update audio controls configuration
   * @param config - Partial configuration to update
   */
  updateConfig(config: Partial<AudioControlsConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current audio controls configuration
   */
  getConfig(): AudioControlsConfig {
    return JSON.parse(JSON.stringify(this.config));
  }

  /**
   * Show audio controls
   */
  show(): void {
    this.config.visible = true;
  }

  /**
   * Hide audio controls
   */
  hide(): void {
    this.config.visible = false;
    this.context.clear();
  }

  /**
   * Check if audio controls are visible
   */
  isVisible(): boolean {
    return this.config.visible;
  }
}
