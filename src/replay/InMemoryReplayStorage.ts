/**
 * In-Memory Replay Storage
 * 
 * Simple in-memory implementation of replay storage for testing and development.
 */

import { ReplayData } from '../types/replay.js';
import { ReplayId } from '../types/common.js';
import { IReplayStorage } from './ReplaySystem.js';

/**
 * In-memory storage for replays
 */
export class InMemoryReplayStorage implements IReplayStorage {
  private replays: Map<ReplayId, { data: ReplayData; timestamp: number }> = new Map();
  
  /**
   * Save replay data to memory
   */
  async save(replayId: ReplayId, data: ReplayData): Promise<void> {
    this.replays.set(replayId, {
      data,
      timestamp: Date.now(),
    });
  }
  
  /**
   * Load replay data from memory
   */
  async load(replayId: ReplayId): Promise<ReplayData | null> {
    const entry = this.replays.get(replayId);
    return entry ? entry.data : null;
  }
  
  /**
   * List all replay IDs, sorted by timestamp (newest first)
   */
  async list(): Promise<ReplayId[]> {
    const entries = Array.from(this.replays.entries());
    
    // Sort by timestamp descending (newest first)
    entries.sort((a, b) => b[1].timestamp - a[1].timestamp);
    
    return entries.map(([replayId]) => replayId);
  }
  
  /**
   * Delete a replay
   */
  async delete(replayId: ReplayId): Promise<void> {
    this.replays.delete(replayId);
  }
  
  /**
   * Clear all replays (for testing)
   */
  clear(): void {
    this.replays.clear();
  }
  
  /**
   * Get the number of stored replays
   */
  size(): number {
    return this.replays.size;
  }
}
