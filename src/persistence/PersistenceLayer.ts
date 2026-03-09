/**
 * Data Persistence Layer
 * 
 * Provides interfaces and implementation for saving/loading player data
 * including card collections, trophies, decks, and chests.
 * 
 * Requirements: 17.1, 17.2, 17.3, 17.4, 17.5
 */

import { Player } from '../types/player.js';
import { Card, OwnedCard } from '../types/card.js';
import { Chest } from '../types/chest.js';
import { PlayerId, CardId } from '../types/common.js';
import { Arena } from '../types/arena.js';

/**
 * Persistence error codes
 */
export enum PersistenceErrorCode {
  SAVE_FAILED = 'SAVE_FAILED',
  LOAD_FAILED = 'LOAD_FAILED',
  VALIDATION_FAILED = 'VALIDATION_FAILED',
  PLAYER_NOT_FOUND = 'PLAYER_NOT_FOUND',
  CORRUPTED_DATA = 'CORRUPTED_DATA',
  STORAGE_ERROR = 'STORAGE_ERROR'
}

/**
 * Persistence error with detailed information
 */
export interface PersistenceError {
  code: PersistenceErrorCode;
  message: string;
  details?: {
    playerId?: string;
    validationErrors?: string[];
    retryAttempt?: number;
    maxRetries?: number;
  };
}

/**
 * Serializable player data for persistence
 */
export interface SerializedPlayerData {
  id: string;
  username: string;
  trophies: number;
  currentArena: Arena;
  
  // Card collection - Map serialized as array of entries
  ownedCards: [string, OwnedCard][];
  activeDeck: Card[];
  
  // Progression
  level: number;
  experience: number;
  gold: number;
  
  // Chests
  chestSlots: (Chest | null)[];
  
  // Stats
  wins: number;
  losses: number;
  draws: number;
}

/**
 * Validation result for loaded data
 */
export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Storage interface for persistence operations
 */
export interface IStorage {
  /**
   * Save player data to storage
   */
  save(playerId: PlayerId, data: SerializedPlayerData): Promise<void>;
  
  /**
   * Load player data from storage
   */
  load(playerId: PlayerId): Promise<SerializedPlayerData | null>;
  
  /**
   * Check if player data exists
   */
  exists(playerId: PlayerId): Promise<boolean>;
  
  /**
   * Delete player data
   */
  delete(playerId: PlayerId): Promise<void>;
}

/**
 * Persistence layer for player data
 */
export class PersistenceLayer {
  private maxRetries: number = 3;
  private retryDelay: number = 1000; // milliseconds

  constructor(private storage: IStorage) {}
  
  /**
   * Save player data to storage with retry logic
   * Requirement 17.1, 17.2, 17.3, 17.4
   */
  async savePlayer(player: Player): Promise<void> {
    const serialized = this.serializePlayer(player);
    
    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        await this.storage.save(player.id, serialized);
        return; // Success
      } catch (error) {
        console.error(`Save attempt ${attempt}/${this.maxRetries} failed:`, error);
        
        if (attempt === this.maxRetries) {
          const persistenceError: PersistenceError = {
            code: PersistenceErrorCode.SAVE_FAILED,
            message: `Failed to save player data after ${this.maxRetries} attempts`,
            details: {
              playerId: player.id,
              retryAttempt: attempt,
              maxRetries: this.maxRetries
            }
          };
          throw persistenceError;
        }
        
        // Wait before retrying
        await this.delay(this.retryDelay * attempt);
      }
    }
  }
  
  /**
   * Load player data from storage with validation
   * Requirement 17.5
   */
  async loadPlayer(playerId: PlayerId): Promise<Player | null> {
    try {
      const data = await this.storage.load(playerId);
      if (!data) {
        return null;
      }
      
      // Validate loaded data
      const validation = this.validatePlayerData(data);
      if (!validation.valid) {
        // Use the first validation error as the main message for better error reporting
        const firstError = validation.errors && validation.errors.length > 0 
          ? validation.errors[0] 
          : 'Loaded player data failed validation';
        
        const persistenceError: PersistenceError = {
          code: PersistenceErrorCode.VALIDATION_FAILED,
          message: firstError,
          details: {
            playerId,
            validationErrors: validation.errors
          }
        };
        throw persistenceError;
      }
      
      return this.deserializePlayer(data);
    } catch (error) {
      if ((error as any).code === PersistenceErrorCode.VALIDATION_FAILED) {
        throw error;
      }
      
      const persistenceError: PersistenceError = {
        code: PersistenceErrorCode.LOAD_FAILED,
        message: `Failed to load player data: ${error instanceof Error ? error.message : 'Unknown error'}`,
        details: {
          playerId
        }
      };
      throw persistenceError;
    }
  }
  
  /**
   * Save card collection changes with error handling
   * Requirement 17.1
   */
  async saveCardCollection(playerId: PlayerId, ownedCards: Map<CardId, OwnedCard>): Promise<void> {
    try {
      const player = await this.loadPlayer(playerId);
      if (!player) {
        const error: PersistenceError = {
          code: PersistenceErrorCode.PLAYER_NOT_FOUND,
          message: `Player ${playerId} not found`,
          details: { playerId }
        };
        throw error;
      }
      
      player.ownedCards = ownedCards;
      await this.savePlayer(player);
    } catch (error) {
      if ((error as any).code) {
        throw error;
      }
      
      const persistenceError: PersistenceError = {
        code: PersistenceErrorCode.SAVE_FAILED,
        message: `Failed to save card collection: ${error instanceof Error ? error.message : 'Unknown error'}`,
        details: { playerId }
      };
      throw persistenceError;
    }
  }
  
  /**
   * Save trophy count with error handling
   * Requirement 17.2
   */
  async saveTrophies(playerId: PlayerId, trophies: number): Promise<void> {
    try {
      const player = await this.loadPlayer(playerId);
      if (!player) {
        const error: PersistenceError = {
          code: PersistenceErrorCode.PLAYER_NOT_FOUND,
          message: `Player ${playerId} not found`,
          details: { playerId }
        };
        throw error;
      }
      
      player.trophies = trophies;
      await this.savePlayer(player);
    } catch (error) {
      if ((error as any).code) {
        throw error;
      }
      
      const persistenceError: PersistenceError = {
        code: PersistenceErrorCode.SAVE_FAILED,
        message: `Failed to save trophies: ${error instanceof Error ? error.message : 'Unknown error'}`,
        details: { playerId }
      };
      throw persistenceError;
    }
  }
  
  /**
   * Save deck configuration with error handling
   * Requirement 17.3
   */
  async saveDeck(playerId: PlayerId, deck: Card[]): Promise<void> {
    try {
      const player = await this.loadPlayer(playerId);
      if (!player) {
        const error: PersistenceError = {
          code: PersistenceErrorCode.PLAYER_NOT_FOUND,
          message: `Player ${playerId} not found`,
          details: { playerId }
        };
        throw error;
      }
      
      player.activeDeck = deck;
      await this.savePlayer(player);
    } catch (error) {
      if ((error as any).code) {
        throw error;
      }
      
      const persistenceError: PersistenceError = {
        code: PersistenceErrorCode.SAVE_FAILED,
        message: `Failed to save deck: ${error instanceof Error ? error.message : 'Unknown error'}`,
        details: { playerId }
      };
      throw persistenceError;
    }
  }
  
  /**
   * Save chest data with error handling
   * Requirement 17.4
   */
  async saveChests(playerId: PlayerId, chests: (Chest | null)[]): Promise<void> {
    try {
      const player = await this.loadPlayer(playerId);
      if (!player) {
        const error: PersistenceError = {
          code: PersistenceErrorCode.PLAYER_NOT_FOUND,
          message: `Player ${playerId} not found`,
          details: { playerId }
        };
        throw error;
      }
      
      player.chestSlots = chests;
      await this.savePlayer(player);
    } catch (error) {
      if ((error as any).code) {
        throw error;
      }
      
      const persistenceError: PersistenceError = {
        code: PersistenceErrorCode.SAVE_FAILED,
        message: `Failed to save chests: ${error instanceof Error ? error.message : 'Unknown error'}`,
        details: { playerId }
      };
      throw persistenceError;
    }
  }
  
  /**
   * Check if player exists
   */
  async playerExists(playerId: PlayerId): Promise<boolean> {
    try {
      return await this.storage.exists(playerId);
    } catch (error) {
      console.error(`Error checking player existence:`, error);
      return false;
    }
  }
  
  /**
   * Delete player data
   */
  async deletePlayer(playerId: PlayerId): Promise<void> {
    try {
      await this.storage.delete(playerId);
    } catch (error) {
      const persistenceError: PersistenceError = {
        code: PersistenceErrorCode.STORAGE_ERROR,
        message: `Failed to delete player: ${error instanceof Error ? error.message : 'Unknown error'}`,
        details: { playerId }
      };
      throw persistenceError;
    }
  }
  
  /**
   * Delay helper for retry logic
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
  
  /**
   * Serialize player data for storage
   */
  private serializePlayer(player: Player): SerializedPlayerData {
    return {
      id: player.id,
      username: player.username,
      trophies: player.trophies,
      currentArena: player.currentArena,
      ownedCards: Array.from(player.ownedCards.entries()),
      activeDeck: player.activeDeck,
      level: player.level,
      experience: player.experience,
      gold: player.gold,
      chestSlots: player.chestSlots,
      wins: player.wins,
      losses: player.losses,
      draws: player.draws,
    };
  }
  
  /**
   * Deserialize player data from storage
   */
  private deserializePlayer(data: SerializedPlayerData): Player {
    return {
      id: data.id,
      username: data.username,
      trophies: data.trophies,
      currentArena: data.currentArena,
      ownedCards: new Map(data.ownedCards),
      activeDeck: data.activeDeck,
      level: data.level,
      experience: data.experience,
      gold: data.gold,
      chestSlots: data.chestSlots,
      wins: data.wins,
      losses: data.losses,
      draws: data.draws,
    };
  }
  
  /**
   * Validate loaded player data
   */
  private validatePlayerData(data: SerializedPlayerData): ValidationResult {
    const errors: string[] = [];
    
    // Validate required fields
    if (!data.id || typeof data.id !== 'string') {
      errors.push('Invalid or missing player id');
    }
    
    if (!data.username || typeof data.username !== 'string') {
      errors.push('Invalid or missing username');
    }
    
    if (typeof data.trophies !== 'number' || data.trophies < 0) {
      errors.push('Invalid trophy count (must be non-negative number)');
    }
    
    if (!data.currentArena) {
      errors.push('Missing current arena');
    }
    
    // Validate card collection
    if (!Array.isArray(data.ownedCards)) {
      errors.push('Invalid owned cards (must be array)');
    } else {
      for (const [cardId, ownedCard] of data.ownedCards) {
        if (typeof cardId !== 'string') {
          errors.push(`Invalid card id: ${cardId}`);
        }
        if (!ownedCard || typeof ownedCard.level !== 'number' || ownedCard.level < 1 || ownedCard.level > 14) {
          errors.push(`Invalid card level for ${cardId}`);
        }
        if (typeof ownedCard.count !== 'number' || ownedCard.count < 0) {
          errors.push(`Invalid card count for ${cardId}`);
        }
      }
    }
    
    // Validate deck
    if (!Array.isArray(data.activeDeck)) {
      errors.push('Invalid deck (must be array)');
    } else if (data.activeDeck.length !== 8) {
      errors.push(`Invalid deck size (must be 8, got ${data.activeDeck.length})`);
    }
    
    // Validate progression
    if (typeof data.level !== 'number' || data.level < 1) {
      errors.push('Invalid player level');
    }
    
    if (typeof data.experience !== 'number' || data.experience < 0) {
      errors.push('Invalid experience');
    }
    
    if (typeof data.gold !== 'number' || data.gold < 0) {
      errors.push('Invalid gold amount');
    }
    
    // Validate chests
    if (!Array.isArray(data.chestSlots)) {
      errors.push('Invalid chest slots (must be array)');
    } else if (data.chestSlots.length !== 4) {
      errors.push(`Invalid chest slots count (must be 4, got ${data.chestSlots.length})`);
    }
    
    // Validate stats
    if (typeof data.wins !== 'number' || data.wins < 0) {
      errors.push('Invalid wins count');
    }
    
    if (typeof data.losses !== 'number' || data.losses < 0) {
      errors.push('Invalid losses count');
    }
    
    if (typeof data.draws !== 'number' || data.draws < 0) {
      errors.push('Invalid draws count');
    }
    
    return {
      valid: errors.length === 0,
      errors,
    };
  }
}
