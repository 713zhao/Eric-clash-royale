/**
 * Trophy System - Manages player rankings, trophy awards/losses, and arena unlocks
 * 
 * Requirements:
 * - 11.1: Award trophies based on opponent trophy count
 * - 11.2: Deduct trophies based on opponent trophy count
 * - 11.3: Enforce trophy non-negativity (minimum 0)
 * - 11.4: Unlock arenas at trophy thresholds
 */

import { TrophyChange } from '../types/player.js';
import { Arena } from '../types/arena.js';

/**
 * TrophySystem manages trophy calculations and arena progression
 */
export class TrophySystem {
  private arenas: Arena[];

  constructor(arenas: Arena[]) {
    // Sort arenas by trophy requirement for efficient lookup
    this.arenas = [...arenas].sort((a, b) => a.trophyRequirement - b.trophyRequirement);
  }

  /**
   * Calculate trophy changes for a match result
   * 
   * Trophy calculation formula:
   * - Base trophy change is 30
   * - Adjusted based on trophy difference between players
   * - Winner gains more if opponent has higher trophies
   * - Loser loses less if opponent has higher trophies
   * 
   * @param winnerTrophies - Current trophy count of the winner
   * @param loserTrophies - Current trophy count of the loser
   * @returns Trophy changes for both players
   */
  awardTrophies(winnerTrophies: number, loserTrophies: number): TrophyChange {
    const baseTrophyChange = 30;
    const trophyDifference = loserTrophies - winnerTrophies;
    
    // Calculate multiplier based on trophy difference
    // If opponent has more trophies, you gain more / lose less
    // If opponent has fewer trophies, you gain less / lose more
    const multiplier = 1 + (trophyDifference / 1000);
    
    // Calculate actual trophy changes
    let winnerGain = Math.round(baseTrophyChange * multiplier);
    let loserLoss = Math.round(baseTrophyChange * multiplier);
    
    // Ensure minimum gains/losses
    winnerGain = Math.max(10, Math.min(40, winnerGain));
    loserLoss = Math.max(10, Math.min(40, loserLoss));
    
    return {
      winnerGain,
      loserLoss
    };
  }

  /**
   * Apply trophy change to a player's trophy count
   * Enforces non-negativity constraint
   * 
   * @param currentTrophies - Current trophy count
   * @param change - Trophy change (positive for gain, negative for loss)
   * @returns New trophy count (minimum 0)
   */
  applyTrophyChange(currentTrophies: number, change: number): number {
    const newTrophies = currentTrophies + change;
    // Enforce non-negativity (Requirement 11.3)
    return Math.max(0, newTrophies);
  }

  /**
   * Get the arena for a given trophy count
   * 
   * @param trophyCount - Player's trophy count
   * @returns The arena corresponding to the trophy count
   */
  getArena(trophyCount: number): Arena {
    // Find the highest arena the player qualifies for
    let currentArena = this.arenas[0];
    
    for (const arena of this.arenas) {
      if (trophyCount >= arena.trophyRequirement) {
        currentArena = arena;
      } else {
        break;
      }
    }
    
    return currentArena;
  }

  /**
   * Check if a player should unlock a new arena
   * 
   * @param oldTrophies - Trophy count before change
   * @param newTrophies - Trophy count after change
   * @returns The newly unlocked arena, or null if no new arena unlocked
   */
  checkArenaUnlock(oldTrophies: number, newTrophies: number): Arena | null {
    const oldArena = this.getArena(oldTrophies);
    const newArena = this.getArena(newTrophies);
    
    // If the arena changed, return the new arena
    if (oldArena.id !== newArena.id) {
      return newArena;
    }
    
    return null;
  }

  /**
   * Get all available arenas
   * 
   * @returns Array of all arenas sorted by trophy requirement
   */
  getArenas(): Arena[] {
    return [...this.arenas];
  }

  /**
   * Get the next arena after the current one
   * 
   * @param currentArena - Current arena
   * @returns Next arena or null if already at highest arena
   */
  getNextArena(currentArena: Arena): Arena | null {
    const currentIndex = this.arenas.findIndex(a => a.id === currentArena.id);
    
    if (currentIndex === -1 || currentIndex === this.arenas.length - 1) {
      return null;
    }
    
    return this.arenas[currentIndex + 1];
  }
}
