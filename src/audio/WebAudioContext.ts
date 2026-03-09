/**
 * Web Audio API implementation of AudioContext
 * 
 * This is a reference implementation using the Web Audio API.
 * You can replace this with Howler.js or any other audio library.
 */

import { Card } from '../types/card.js';
import { Vector2 } from '../types/common.js';
import { AudioContext as IAudioContext, TowerType } from './AudioSystem.js';

/**
 * Sound effect data structure
 */
interface SoundEffect {
  buffer: AudioBuffer | null;
  url: string;
}

/**
 * Web Audio API implementation
 */
export class WebAudioContext implements IAudioContext {
  private audioContext: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sounds: Map<string, SoundEffect> = new Map();
  private activeSources: Set<AudioBufferSourceNode> = new Set();
  private musicSource: AudioBufferSourceNode | null = null;

  /**
   * Create a new Web Audio context
   * @param soundUrls - Optional map of sound IDs to URLs for preloading
   */
  constructor(soundUrls?: Map<string, string>) {
    // Initialize Web Audio API (lazy initialization to handle user interaction requirement)
    if (typeof window !== 'undefined' && 'AudioContext' in window) {
      this.initializeAudioContext();
    }

    // Preload sounds if URLs provided
    if (soundUrls) {
      soundUrls.forEach((url, id) => {
        this.sounds.set(id, { buffer: null, url });
      });
    }
  }

  /**
   * Initialize the Web Audio API context
   */
  private initializeAudioContext(): void {
    if (this.audioContext) return;

    this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    
    // Create gain nodes for volume control
    this.masterGain = this.audioContext.createGain();
    this.sfxGain = this.audioContext.createGain();
    this.musicGain = this.audioContext.createGain();

    // Connect gain nodes: sfx/music -> master -> destination
    this.sfxGain.connect(this.masterGain);
    this.musicGain.connect(this.masterGain);
    this.masterGain.connect(this.audioContext.destination);
  }

  /**
   * Load a sound from URL
   */
  async loadSound(id: string, url: string): Promise<void> {
    if (!this.audioContext) {
      this.initializeAudioContext();
    }

    if (!this.audioContext) {
      console.warn('AudioContext not available');
      return;
    }

    try {
      const response = await fetch(url);
      const arrayBuffer = await response.arrayBuffer();
      const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);
      
      this.sounds.set(id, { buffer: audioBuffer, url });
    } catch (error) {
      console.error(`Failed to load sound ${id} from ${url}:`, error);
      this.sounds.set(id, { buffer: null, url });
    }
  }

  /**
   * Play a sound effect
   */
  private playSoundEffect(soundId: string, volume: number = 1.0): void {
    if (!this.audioContext || !this.sfxGain) {
      this.initializeAudioContext();
    }

    if (!this.audioContext || !this.sfxGain) {
      console.warn('AudioContext not available');
      return;
    }

    const sound = this.sounds.get(soundId);
    if (!sound || !sound.buffer) {
      console.warn(`Sound ${soundId} not loaded`);
      return;
    }

    const source = this.audioContext.createBufferSource();
    source.buffer = sound.buffer;

    // Create gain node for this specific sound
    const gainNode = this.audioContext.createGain();
    gainNode.gain.value = volume;

    // Connect: source -> gain -> sfxGain
    source.connect(gainNode);
    gainNode.connect(this.sfxGain);

    // Track active source
    this.activeSources.add(source);
    source.onended = () => {
      this.activeSources.delete(source);
    };

    source.start(0);
  }

  /**
   * Play music track
   */
  private playMusic(soundId: string, loop: boolean = false): void {
    if (!this.audioContext || !this.musicGain) {
      this.initializeAudioContext();
    }

    if (!this.audioContext || !this.musicGain) {
      console.warn('AudioContext not available');
      return;
    }

    // Stop current music if playing
    if (this.musicSource) {
      this.musicSource.stop();
      this.musicSource = null;
    }

    const sound = this.sounds.get(soundId);
    if (!sound || !sound.buffer) {
      console.warn(`Music ${soundId} not loaded`);
      return;
    }

    const source = this.audioContext.createBufferSource();
    source.buffer = sound.buffer;
    source.loop = loop;

    // Connect: source -> musicGain
    source.connect(this.musicGain);

    this.musicSource = source;
    source.onended = () => {
      if (this.musicSource === source) {
        this.musicSource = null;
      }
    };

    source.start(0);
  }

  playCardDeploySound(card: Card, position: Vector2): void {
    // Use card type or name to determine sound
    const soundId = `deploy_${card.type.toLowerCase()}`;
    this.playSoundEffect(soundId, 0.8);
  }

  playAttackSound(unitType: string, position: Vector2): void {
    const soundId = `attack_${unitType.toLowerCase()}`;
    this.playSoundEffect(soundId, 0.6);
  }

  playTowerDestructionSound(towerType: TowerType, position: Vector2): void {
    const soundId = towerType === 'KING' ? 'tower_king_destroy' : 'tower_princess_destroy';
    this.playSoundEffect(soundId, 1.0);
  }

  playVictoryMusic(): void {
    this.playMusic('music_victory', false);
  }

  playDefeatMusic(): void {
    this.playMusic('music_defeat', false);
  }

  stopAll(): void {
    // Stop all sound effects
    this.activeSources.forEach(source => {
      try {
        source.stop();
      } catch (e) {
        // Source may already be stopped
      }
    });
    this.activeSources.clear();

    // Stop music
    if (this.musicSource) {
      try {
        this.musicSource.stop();
      } catch (e) {
        // Source may already be stopped
      }
      this.musicSource = null;
    }
  }

  setMasterVolume(volume: number): void {
    if (this.masterGain) {
      this.masterGain.gain.value = Math.max(0, Math.min(1, volume));
    }
  }

  setSFXVolume(volume: number): void {
    if (this.sfxGain) {
      this.sfxGain.gain.value = Math.max(0, Math.min(1, volume));
    }
  }

  setMusicVolume(volume: number): void {
    if (this.musicGain) {
      this.musicGain.gain.value = Math.max(0, Math.min(1, volume));
    }
  }

  /**
   * Resume audio context (required after user interaction in some browsers)
   */
  async resume(): Promise<void> {
    if (this.audioContext && this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }
  }

  /**
   * Get the underlying Web Audio API context
   */
  getAudioContext(): AudioContext | null {
    return this.audioContext;
  }
}
