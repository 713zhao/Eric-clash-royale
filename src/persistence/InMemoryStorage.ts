/**
 * In-memory storage implementation for testing and development
 */

import { IStorage, SerializedPlayerData } from './PersistenceLayer.js';
import { PlayerId } from '../types/common.js';

/**
 * In-memory storage implementation
 * Stores data in a Map for fast access during testing
 */
export class InMemoryStorage implements IStorage {
  private data: Map<PlayerId, SerializedPlayerData> = new Map();
  
  async save(playerId: PlayerId, data: SerializedPlayerData): Promise<void> {
    // Deep clone to prevent external mutations
    this.data.set(playerId, JSON.parse(JSON.stringify(data)));
  }
  
  async load(playerId: PlayerId): Promise<SerializedPlayerData | null> {
    const data = this.data.get(playerId);
    if (!data) {
      return null;
    }
    // Deep clone to prevent external mutations
    return JSON.parse(JSON.stringify(data));
  }
  
  async exists(playerId: PlayerId): Promise<boolean> {
    return this.data.has(playerId);
  }
  
  async delete(playerId: PlayerId): Promise<void> {
    this.data.delete(playerId);
  }
  
  /**
   * Clear all data (useful for testing)
   */
  clear(): void {
    this.data.clear();
  }
  
  /**
   * Get all stored player IDs (useful for testing)
   */
  getAllPlayerIds(): PlayerId[] {
    return Array.from(this.data.keys());
  }
}
