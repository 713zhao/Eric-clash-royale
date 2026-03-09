/**
 * Chest and reward system
 * Manages chest types, reward tables, and chest opening logic
 */

import { ChestType, Rarity } from '../types/enums.js';
import { Chest, ChestReward } from '../types/chest.js';
import { CardReward } from '../types/card.js';
import { CardId } from '../types/common.js';

/**
 * Reward table configuration for a chest type
 */
interface RewardTable {
  goldMin: number;
  goldMax: number;
  cardCount: number;
  rarityDistribution: {
    [Rarity.COMMON]: number;
    [Rarity.RARE]: number;
    [Rarity.EPIC]: number;
    [Rarity.LEGENDARY]: number;
  };
}

/**
 * ChestSystem manages chest types, reward tables, and opening logic
 */
export class ChestSystem {
  private rewardTables: Map<ChestType, RewardTable>;
  private availableCards: Map<Rarity, CardId[]>;

  constructor() {
    this.rewardTables = new Map();
    this.availableCards = new Map();
    this.initializeRewardTables();
  }

  /**
   * Initialize reward tables for each chest type
   * Higher tier chests provide more gold and better card rarities
   */
  private initializeRewardTables(): void {
    // Wooden Chest - Basic rewards
    this.rewardTables.set(ChestType.WOODEN, {
      goldMin: 20,
      goldMax: 40,
      cardCount: 10,
      rarityDistribution: {
        [Rarity.COMMON]: 0.95,
        [Rarity.RARE]: 0.05,
        [Rarity.EPIC]: 0.0,
        [Rarity.LEGENDARY]: 0.0
      }
    });

    // Silver Chest - Improved rewards
    this.rewardTables.set(ChestType.SILVER, {
      goldMin: 50,
      goldMax: 100,
      cardCount: 20,
      rarityDistribution: {
        [Rarity.COMMON]: 0.85,
        [Rarity.RARE]: 0.14,
        [Rarity.EPIC]: 0.01,
        [Rarity.LEGENDARY]: 0.0
      }
    });

    // Golden Chest - Good rewards
    this.rewardTables.set(ChestType.GOLDEN, {
      goldMin: 150,
      goldMax: 250,
      cardCount: 40,
      rarityDistribution: {
        [Rarity.COMMON]: 0.75,
        [Rarity.RARE]: 0.20,
        [Rarity.EPIC]: 0.04,
        [Rarity.LEGENDARY]: 0.01
      }
    });

    // Magical Chest - Great rewards
    this.rewardTables.set(ChestType.MAGICAL, {
      goldMin: 300,
      goldMax: 500,
      cardCount: 60,
      rarityDistribution: {
        [Rarity.COMMON]: 0.60,
        [Rarity.RARE]: 0.30,
        [Rarity.EPIC]: 0.08,
        [Rarity.LEGENDARY]: 0.02
      }
    });

    // Legendary Chest - Best rewards
    this.rewardTables.set(ChestType.LEGENDARY, {
      goldMin: 500,
      goldMax: 1000,
      cardCount: 100,
      rarityDistribution: {
        [Rarity.COMMON]: 0.50,
        [Rarity.RARE]: 0.30,
        [Rarity.EPIC]: 0.15,
        [Rarity.LEGENDARY]: 0.05
      }
    });
  }

  /**
   * Set available cards for each rarity tier
   * This should be called during initialization with the game's card pool
   */
  setAvailableCards(cards: Map<Rarity, CardId[]>): void {
    this.availableCards = cards;
  }

  /**
   * Create a new chest of the specified type
   */
  createChest(type: ChestType): Chest {
    return {
      type,
      unlockTime: null,
      rewards: this.generateRewards(type)
    };
  }

  /**
   * Generate rewards for a chest based on its type
   */
  private generateRewards(chestType: ChestType): ChestReward {
    const table = this.rewardTables.get(chestType);
    if (!table) {
      throw new Error(`Unknown chest type: ${chestType}`);
    }

    // Generate gold amount
    const gold = this.randomInt(table.goldMin, table.goldMax);

    // Generate cards based on rarity distribution
    const cards = this.generateCards(table.cardCount, table.rarityDistribution);

    return { cards, gold };
  }

  /**
   * Generate cards based on count and rarity distribution
   */
  private generateCards(
    count: number,
    rarityDistribution: RewardTable['rarityDistribution']
  ): CardReward[] {
    const cardRewards: Map<CardId, number> = new Map();

    for (let i = 0; i < count; i++) {
      const rarity = this.selectRarity(rarityDistribution);
      const cardId = this.selectRandomCard(rarity);

      if (cardId) {
        cardRewards.set(cardId, (cardRewards.get(cardId) || 0) + 1);
      }
    }

    // Convert map to array of CardReward
    return Array.from(cardRewards.entries()).map(([cardId, count]) => ({
      cardId,
      count
    }));
  }

  /**
   * Select a rarity based on probability distribution
   */
  private selectRarity(distribution: RewardTable['rarityDistribution']): Rarity {
    const rand = Math.random();
    let cumulative = 0;

    for (const [rarity, probability] of Object.entries(distribution)) {
      cumulative += probability;
      if (rand <= cumulative) {
        return rarity as Rarity;
      }
    }

    // Fallback to common if something goes wrong
    return Rarity.COMMON;
  }

  /**
   * Select a random card of the specified rarity
   */
  private selectRandomCard(rarity: Rarity): CardId | null {
    const cards = this.availableCards.get(rarity);
    if (!cards || cards.length === 0) {
      return null;
    }

    const index = Math.floor(Math.random() * cards.length);
    return cards[index];
  }

  /**
   * Open a chest and reveal its rewards
   */
  openChest(chest: Chest): ChestReward {
    return chest.rewards;
  }

  /**
   * Get the reward table for a chest type (for testing/inspection)
   */
  getRewardTable(chestType: ChestType): RewardTable | undefined {
    return this.rewardTables.get(chestType);
  }

  /**
   * Generate a random integer between min and max (inclusive)
   */
  private randomInt(min: number, max: number): number {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  /**
   * Award a chest to a player after a battle win
   * Returns true if chest was awarded, false if slots are full
   */
  awardChest(chestSlots: (Chest | null)[], chestType: ChestType): boolean {
    // Check if there's an available slot
    const availableSlotIndex = chestSlots.findIndex(slot => slot === null);
    
    if (availableSlotIndex === -1) {
      // All slots are full, cannot award chest
      return false;
    }
    
    // Create and award the chest
    const chest = this.createChest(chestType);
    chestSlots[availableSlotIndex] = chest;
    return true;
  }

  /**
   * Check if player has available chest slots
   */
  hasAvailableSlot(chestSlots: (Chest | null)[]): boolean {
    return chestSlots.some(slot => slot === null);
  }

  /**
   * Get the number of available chest slots
   */
  getAvailableSlotCount(chestSlots: (Chest | null)[]): number {
    return chestSlots.filter(slot => slot === null).length;
  }

  /**
   * Get the number of occupied chest slots
   */
  getOccupiedSlotCount(chestSlots: (Chest | null)[]): number {
    return chestSlots.filter(slot => slot !== null).length;
  }

  /**
   * Remove a chest from a specific slot (e.g., after opening)
   */
  removeChest(chestSlots: (Chest | null)[], slotIndex: number): boolean {
    if (slotIndex < 0 || slotIndex >= chestSlots.length) {
      return false;
    }
    
    if (chestSlots[slotIndex] === null) {
      return false;
    }
    
    chestSlots[slotIndex] = null;
    return true;
  }

  /**
   * Initialize empty chest slots for a new player
   */
  initializeChestSlots(): (Chest | null)[] {
    return [null, null, null, null];
  }
}
