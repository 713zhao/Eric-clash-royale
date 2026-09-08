/**
 * Matchmaking System
 * 
 * Pairs players for battles based on trophy count, manages the matchmaking queue,
 * and prevents consecutive rematches.
 * 
 * Requirements: 10.1, 10.2, 10.3, 10.4, 10.5
 */

import { Player } from '../types/player.js';
import { BattleSession } from '../types/battle.js';
import { PlayerId, BattleId } from '../types/common.js';
import { GameEngine } from '../engine/GameEngine.js';
import { Arena } from '../arena/Arena.js';

/**
 * Queue entry for a player searching for a match
 */
interface QueueEntry {
  player: Player;
  joinTime: number;
  lastOpponentId: PlayerId | null;
}

/**
 * Matchmaking System
 * 
 * Manages player matchmaking queue and creates battles when suitable opponents are found.
 */
export class MatchmakingSystem {
  private queue: Map<PlayerId, QueueEntry> = new Map();
  private recentMatches: Map<PlayerId, PlayerId> = new Map(); // player -> last opponent
  private gameEngine: GameEngine;
  private defaultArena: Arena;

  constructor(gameEngine: GameEngine, defaultArena: Arena) {
    this.gameEngine = gameEngine;
    this.defaultArena = defaultArena;
  }

  /**
   * Add a player to the matchmaking queue
   * Requirements: 10.1
   */
  joinQueue(player: Player): void {
    if (this.queue.has(player.id)) {
      return; // Already in queue
    }

    const lastOpponentId = this.recentMatches.get(player.id) || null;
    
    this.queue.set(player.id, {
      player,
      joinTime: Date.now(),
      lastOpponentId
    });
  }

  /**
   * Remove a player from the matchmaking queue
   */
  leaveQueue(playerId: PlayerId): void {
    this.queue.delete(playerId);
  }

  /**
   * Find a suitable opponent for a player
   * 
   * Search algorithm:
   * - Initial range: ±50 trophies (Requirements 10.2)
   * - After 5 seconds: expand by 50 trophies (Requirements 10.3)
   * - Prevent consecutive rematches (Requirements 10.5)
   * 
   * @param player The player searching for a match
   * @param searchDuration How long the player has been searching (in milliseconds)
   * @returns A matched opponent or null if none found
   */
  findMatch(player: Player, searchDuration: number): Player | null {
    const entry = this.queue.get(player.id);
    if (!entry) {
      return null; // Player not in queue
    }

    // Calculate search range based on duration
    // Initial: ±50 trophies
    // After 5 seconds: expand by 50 trophies
    const baseRange = 50;
    const expansionInterval = 5000; // 5 seconds in milliseconds
    const expansions = Math.floor(searchDuration / expansionInterval);
    const searchRange = baseRange + (expansions * 50);

    const minTrophies = player.trophies - searchRange;
    const maxTrophies = player.trophies + searchRange;

    // Search for suitable opponent in queue
    for (const [opponentId, opponentEntry] of this.queue.entries()) {
      // Skip self
      if (opponentId === player.id) {
        continue;
      }

      const opponent = opponentEntry.player;

      // Check trophy range
      if (opponent.trophies < minTrophies || opponent.trophies > maxTrophies) {
        continue;
      }

      // Prevent consecutive rematches (Requirements 10.5)
      if (entry.lastOpponentId === opponentId) {
        continue;
      }

      // Also check if opponent's last match was against this player
      if (opponentEntry.lastOpponentId === player.id) {
        continue;
      }

      // Found a suitable match!
      return opponent;
    }

    return null;
  }

  /**
   * Create a battle session between two matched players
   * Requirements: 10.4
   * 
   * @param player1 First player
   * @param player2 Second player
   * @returns The created battle session
   */
  createBattle(player1: Player, player2: Player): BattleSession {
    // Remove both players from queue
    this.queue.delete(player1.id);
    this.queue.delete(player2.id);

    // Record this match to prevent immediate rematches
    this.recentMatches.set(player1.id, player2.id);
    this.recentMatches.set(player2.id, player1.id);

    // Determine arena (use the higher player's arena or default)
    const arena = player1.trophies >= player2.trophies 
      ? player1.currentArena 
      : player2.currentArena;

    // Initialize battle through game engine
    const battleSession = this.gameEngine.initializeBattle(
      player1,
      player2,
      (arena || this.defaultArena) as Arena
    );

    return battleSession;
  }

  /**
   * Get the current queue size
   */
  getQueueSize(): number {
    return this.queue.size;
  }

  /**
   * Check if a player is in the queue
   */
  isInQueue(playerId: PlayerId): boolean {
    return this.queue.has(playerId);
  }

  /**
   * Get how long a player has been in queue (in milliseconds)
   */
  getSearchDuration(playerId: PlayerId): number {
    const entry = this.queue.get(playerId);
    if (!entry) {
      return 0;
    }
    return Date.now() - entry.joinTime;
  }

  /**
   * Clear recent match history for a player
   * (useful for testing or after a cooldown period)
   */
  clearRecentMatch(playerId: PlayerId): void {
    this.recentMatches.delete(playerId);
  }

  /**
   * Get all players currently in queue
   */
  getQueuedPlayers(): Player[] {
    return Array.from(this.queue.values()).map(entry => entry.player);
  }
}
