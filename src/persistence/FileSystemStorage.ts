/**
 * File system storage implementation for production use
 */

import { promises as fs } from 'fs';
import { join } from 'path';
import { IStorage, SerializedPlayerData } from './PersistenceLayer.js';
import { PlayerId } from '../types/common.js';

/**
 * File system storage implementation
 * Stores player data as JSON files in a specified directory
 */
export class FileSystemStorage implements IStorage {
  constructor(private storageDir: string) {}
  
  /**
   * Initialize storage directory
   */
  async initialize(): Promise<void> {
    try {
      await fs.mkdir(this.storageDir, { recursive: true });
    } catch (error) {
      throw new Error(`Failed to initialize storage directory: ${error}`);
    }
  }
  
  async save(playerId: PlayerId, data: SerializedPlayerData): Promise<void> {
    const filePath = this.getFilePath(playerId);
    try {
      const json = JSON.stringify(data, null, 2);
      await fs.writeFile(filePath, json, 'utf-8');
    } catch (error) {
      throw new Error(`Failed to save player data for ${playerId}: ${error}`);
    }
  }
  
  async load(playerId: PlayerId): Promise<SerializedPlayerData | null> {
    const filePath = this.getFilePath(playerId);
    try {
      const json = await fs.readFile(filePath, 'utf-8');
      return JSON.parse(json);
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        return null; // File doesn't exist
      }
      throw new Error(`Failed to load player data for ${playerId}: ${error}`);
    }
  }
  
  async exists(playerId: PlayerId): Promise<boolean> {
    const filePath = this.getFilePath(playerId);
    try {
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }
  
  async delete(playerId: PlayerId): Promise<void> {
    const filePath = this.getFilePath(playerId);
    try {
      await fs.unlink(filePath);
    } catch (error: any) {
      if (error.code !== 'ENOENT') {
        throw new Error(`Failed to delete player data for ${playerId}: ${error}`);
      }
    }
  }
  
  /**
   * Get file path for player data
   */
  private getFilePath(playerId: PlayerId): string {
    // Sanitize player ID to prevent directory traversal
    const sanitized = playerId.replace(/[^a-zA-Z0-9_-]/g, '_');
    return join(this.storageDir, `${sanitized}.json`);
  }
}
