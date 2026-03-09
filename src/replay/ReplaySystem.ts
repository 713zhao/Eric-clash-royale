/**
 * Replay System
 * 
 * Records all game actions during battles, saves replay data with metadata,
 * manages replay storage with a limit of 10 most recent replays, and supports
 * replay playback with speed control.
 * 
 * Requirements: 18.1, 18.2, 18.3, 18.4
 */

import { ReplayData, ReplayMetadata, TimestampedAction } from '../types/replay.js';
import { BattleResult } from '../types/battle.js';
import { GameCommand } from '../types/commands.js';
import { BattleId, ReplayId, PlayerId } from '../types/common.js';

/**
 * Callback function for replay action execution
 */
export type ReplayActionCallback = (timestamp: number, playerId: PlayerId, action: GameCommand) => void;

/**
 * Replay playback state
 */
export interface ReplayPlaybackState {
  replayId: ReplayId;
  currentTime: number; // milliseconds
  speed: number; // 1x, 2x, 4x
  isPlaying: boolean;
  isPaused: boolean;
  currentActionIndex: number;
}

/**
 * Storage interface for replay persistence
 */
export interface IReplayStorage {
  /**
   * Save replay data to storage
   */
  save(replayId: ReplayId, data: ReplayData): Promise<void>;
  
  /**
   * Load replay data from storage
   */
  load(replayId: ReplayId): Promise<ReplayData | null>;
  
  /**
   * List all replay IDs, sorted by timestamp (newest first)
   */
  list(): Promise<ReplayId[]>;
  
  /**
   * Delete a replay
   */
  delete(replayId: ReplayId): Promise<void>;
}

/**
 * ReplaySystem manages battle recording and playback
 */
export class ReplaySystem {
  private activeRecordings: Map<BattleId, TimestampedAction[]> = new Map();
  private readonly MAX_REPLAYS = 10;
  
  // Playback state
  private playbackState: ReplayPlaybackState | null = null;
  private playbackData: ReplayData | null = null;
  private playbackCallback: ReplayActionCallback | null = null;
  private playbackIntervalId: NodeJS.Timeout | null = null;
  
  constructor(private storage: IReplayStorage) {}
  
  /**
   * Start recording a battle
   * Requirement 18.1
   */
  startRecording(battleId: BattleId): void {
    this.activeRecordings.set(battleId, []);
  }
  
  /**
   * Record a game action with timestamp
   * Requirement 18.1
   */
  recordAction(battleId: BattleId, timestamp: number, playerId: PlayerId, action: GameCommand): void {
    const recording = this.activeRecordings.get(battleId);
    if (!recording) {
      throw new Error(`No active recording for battle ${battleId}`);
    }
    
    recording.push({
      timestamp,
      playerId,
      action,
    });
  }
  
  /**
   * Save replay data with metadata
   * Requirement 18.1, 18.2
   */
  async saveReplay(
    battleId: BattleId,
    metadata: ReplayMetadata,
    result: BattleResult,
    duration: number
  ): Promise<void> {
    const actions = this.activeRecordings.get(battleId);
    if (!actions) {
      throw new Error(`No recording found for battle ${battleId}`);
    }
    
    const replayData: ReplayData = {
      battleId,
      players: metadata.players,
      actions,
      result,
      duration,
    };
    
    // Save the replay
    await this.storage.save(metadata.replayId, replayData);
    
    // Clean up active recording
    this.activeRecordings.delete(battleId);
    
    // Enforce storage limit (keep 10 most recent)
    await this.enforceStorageLimit();
  }
  
  /**
   * Load replay data from storage
   * Requirement 18.2
   */
  async loadReplay(replayId: ReplayId): Promise<ReplayData | null> {
    return await this.storage.load(replayId);
  }
  
  /**
   * Get list of all replay IDs (newest first)
   * Requirement 18.2
   */
  async listReplays(): Promise<ReplayId[]> {
    return await this.storage.list();
  }
  
  /**
   * Delete a specific replay
   */
  async deleteReplay(replayId: ReplayId): Promise<void> {
    await this.storage.delete(replayId);
  }
  
  /**
   * Stop recording without saving (for cancelled battles)
   */
  cancelRecording(battleId: BattleId): void {
    this.activeRecordings.delete(battleId);
  }
  
  /**
   * Get the number of recorded actions for a battle
   */
  getRecordedActionCount(battleId: BattleId): number {
    const recording = this.activeRecordings.get(battleId);
    return recording ? recording.length : 0;
  }
  
  /**
   * Check if a battle is being recorded
   */
  isRecording(battleId: BattleId): boolean {
    return this.activeRecordings.has(battleId);
  }
  
  /**
   * Enforce storage limit: keep only the 10 most recent replays
   * Requirement 18.2
   */
  private async enforceStorageLimit(): Promise<void> {
    const allReplays = await this.storage.list();
    
    // If we have more than MAX_REPLAYS, delete the oldest ones
    if (allReplays.length > this.MAX_REPLAYS) {
      const replaysToDelete = allReplays.slice(this.MAX_REPLAYS);
      
      for (const replayId of replaysToDelete) {
        await this.storage.delete(replayId);
      }
    }
  }
  
  /**
   * Start replay playback
   * Requirement 18.3, 18.4
   * 
   * @param replayId - The replay to play
   * @param callback - Function to call for each action
   * @param speed - Playback speed multiplier (1, 2, or 4)
   */
  async startPlayback(
    replayId: ReplayId,
    callback: ReplayActionCallback,
    speed: number = 1
  ): Promise<void> {
    // Validate speed
    if (![1, 2, 4].includes(speed)) {
      throw new Error('Invalid playback speed. Must be 1, 2, or 4');
    }
    
    // Stop any existing playback
    this.stopPlayback();
    
    // Load replay data
    const replayData = await this.loadReplay(replayId);
    if (!replayData) {
      throw new Error(`Replay ${replayId} not found`);
    }
    
    // Initialize playback state
    this.playbackData = replayData;
    this.playbackCallback = callback;
    this.playbackState = {
      replayId,
      currentTime: 0,
      speed,
      isPlaying: true,
      isPaused: false,
      currentActionIndex: 0,
    };
    
    // Start playback loop
    this.startPlaybackLoop();
  }
  
  /**
   * Start the playback loop
   */
  private startPlaybackLoop(): void {
    if (!this.playbackState || !this.playbackData || !this.playbackCallback) {
      return;
    }
    
    // Use a fixed interval for playback (50ms = 20Hz, same as game simulation)
    const PLAYBACK_INTERVAL = 50;
    
    this.playbackIntervalId = setInterval(() => {
      if (!this.playbackState || !this.playbackData || !this.playbackCallback) {
        this.stopPlayback();
        return;
      }
      
      if (this.playbackState.isPaused) {
        return;
      }
      
      // Advance time based on speed
      const deltaTime = PLAYBACK_INTERVAL * this.playbackState.speed;
      this.playbackState.currentTime += deltaTime;
      
      // Process all actions that should have occurred by now
      while (
        this.playbackState.currentActionIndex < this.playbackData.actions.length &&
        this.playbackData.actions[this.playbackState.currentActionIndex].timestamp <= this.playbackState.currentTime
      ) {
        const action = this.playbackData.actions[this.playbackState.currentActionIndex];
        this.playbackCallback(action.timestamp, action.playerId, action.action);
        this.playbackState.currentActionIndex++;
      }
      
      // Check if playback is complete
      if (this.playbackState.currentActionIndex >= this.playbackData.actions.length &&
          this.playbackState.currentTime >= this.playbackData.duration * 1000) {
        this.stopPlayback();
      }
    }, PLAYBACK_INTERVAL);
  }
  
  /**
   * Stop replay playback
   * Requirement 18.3
   */
  stopPlayback(): void {
    if (this.playbackIntervalId) {
      clearInterval(this.playbackIntervalId);
      this.playbackIntervalId = null;
    }
    
    this.playbackState = null;
    this.playbackData = null;
    this.playbackCallback = null;
  }
  
  /**
   * Pause replay playback
   * Requirement 18.3
   */
  pausePlayback(): void {
    if (this.playbackState) {
      this.playbackState.isPaused = true;
    }
  }
  
  /**
   * Resume replay playback
   * Requirement 18.3
   */
  resumePlayback(): void {
    if (this.playbackState) {
      this.playbackState.isPaused = false;
    }
  }
  
  /**
   * Set playback speed
   * Requirement 18.4
   * 
   * @param speed - Playback speed multiplier (1, 2, or 4)
   */
  setPlaybackSpeed(speed: number): void {
    if (![1, 2, 4].includes(speed)) {
      throw new Error('Invalid playback speed. Must be 1, 2, or 4');
    }
    
    if (this.playbackState) {
      this.playbackState.speed = speed;
    }
  }
  
  /**
   * Get current playback state
   * Requirement 18.3
   */
  getPlaybackState(): ReplayPlaybackState | null {
    return this.playbackState ? { ...this.playbackState } : null;
  }
  
  /**
   * Check if a replay is currently playing
   * Requirement 18.3
   */
  isPlaying(): boolean {
    return this.playbackState !== null && this.playbackState.isPlaying && !this.playbackState.isPaused;
  }
  
  /**
   * Get current playback progress (0 to 1)
   * Requirement 18.3
   */
  getPlaybackProgress(): number {
    if (!this.playbackState || !this.playbackData) {
      return 0;
    }
    
    const totalDuration = this.playbackData.duration * 1000; // Convert to milliseconds
    return Math.min(this.playbackState.currentTime / totalDuration, 1);
  }
}
