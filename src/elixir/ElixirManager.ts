/**
 * ElixirManager class implementation
 * Manages elixir regeneration, consumption, and capacity for players during battle
 */

import { PlayerId } from '../types/common.js';

/**
 * ElixirManager handles elixir state for both players in a battle
 * - Initializes elixir at 5 for battle start
 * - Regenerates at 1 elixir per 2.8s (normal) or 2 per 2.8s (overtime)
 * - Enforces maximum capacity of 10 elixir
 * - Validates consumption attempts
 */
export class ElixirManager {
  private elixirState: Map<PlayerId, number>;
  private readonly maxElixir = 10;
  private readonly startingElixir = 5;
  private readonly normalRegenRate = 1 / 2.8; // elixir per second
  private readonly overtimeRegenRate = 2 / 2.8; // elixir per second

  constructor() {
    this.elixirState = new Map();
  }

  /**
   * Initialize elixir for a player at battle start
   * @param playerId - The player to initialize
   * @param startingElixir - Starting elixir amount (default: 5)
   */
  initialize(playerId: PlayerId, startingElixir: number = this.startingElixir): void {
    // Clamp starting elixir to valid range and handle invalid inputs
    const validElixir = isFinite(startingElixir) 
      ? Math.max(0, Math.min(startingElixir, this.maxElixir))
      : this.startingElixir;
    this.elixirState.set(playerId, validElixir);
  }

  /**
   * Regenerate elixir for a player based on elapsed time
   * @param playerId - The player whose elixir to regenerate
   * @param deltaTime - Time elapsed in seconds
   * @param isOvertime - Whether the battle is in overtime
   */
  regenerate(playerId: PlayerId, deltaTime: number, isOvertime: boolean): void {
    const currentElixir = this.elixirState.get(playerId);
    if (currentElixir === undefined) {
      throw new Error(`Player ${playerId} not initialized`);
    }

    // Handle invalid inputs
    if (!isFinite(deltaTime) || deltaTime < 0 || !isFinite(currentElixir)) {
      return;
    }

    const regenRate = isOvertime ? this.overtimeRegenRate : this.normalRegenRate;
    const regenAmount = regenRate * deltaTime;
    const newElixir = Math.min(currentElixir + regenAmount, this.maxElixir);
    
    this.elixirState.set(playerId, newElixir);
  }

  /**
   * Attempt to consume elixir for a player
   * @param playerId - The player consuming elixir
   * @param amount - Amount of elixir to consume
   * @returns true if consumption succeeded, false if insufficient elixir
   */
  consume(playerId: PlayerId, amount: number): boolean {
    const currentElixir = this.elixirState.get(playerId);
    if (currentElixir === undefined) {
      throw new Error(`Player ${playerId} not initialized`);
    }

    if (currentElixir < amount) {
      return false;
    }

    this.elixirState.set(playerId, currentElixir - amount);
    return true;
  }

  /**
   * Get current elixir for a player
   * @param playerId - The player to query
   * @returns Current elixir amount
   */
  getElixir(playerId: PlayerId): number {
    const elixir = this.elixirState.get(playerId);
    if (elixir === undefined) {
      throw new Error(`Player ${playerId} not initialized`);
    }
    return elixir;
  }

  /**
   * Get maximum elixir capacity
   * @returns Maximum elixir (always 10)
   */
  getMaxElixir(): number {
    return this.maxElixir;
  }
}
