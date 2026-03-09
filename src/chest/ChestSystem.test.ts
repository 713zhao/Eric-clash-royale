/**
 * Unit tests for ChestSystem
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { ChestSystem } from './ChestSystem.js';
import { ChestType, Rarity } from '../types/enums.js';
import { CardId } from '../types/common.js';

describe('ChestSystem', () => {
  let chestSystem: ChestSystem;
  const mockCards = new Map<Rarity, CardId[]>([
    [Rarity.COMMON, ['knight', 'archer', 'goblin'] as CardId[]],
    [Rarity.RARE, ['musketeer', 'mini-pekka'] as CardId[]],
    [Rarity.EPIC, ['prince', 'witch'] as CardId[]],
    [Rarity.LEGENDARY, ['ice-wizard', 'princess'] as CardId[]]
  ]);

  beforeEach(() => {
    chestSystem = new ChestSystem();
    chestSystem.setAvailableCards(mockCards);
  });

  describe('Chest Creation', () => {
    it('should create a wooden chest with correct type', () => {
      const chest = chestSystem.createChest(ChestType.WOODEN);
      expect(chest.type).toBe(ChestType.WOODEN);
      expect(chest.unlockTime).toBeNull();
      expect(chest.rewards).toBeDefined();
    });

    it('should create a silver chest with correct type', () => {
      const chest = chestSystem.createChest(ChestType.SILVER);
      expect(chest.type).toBe(ChestType.SILVER);
    });

    it('should create a golden chest with correct type', () => {
      const chest = chestSystem.createChest(ChestType.GOLDEN);
      expect(chest.type).toBe(ChestType.GOLDEN);
    });

    it('should create a magical chest with correct type', () => {
      const chest = chestSystem.createChest(ChestType.MAGICAL);
      expect(chest.type).toBe(ChestType.MAGICAL);
    });

    it('should create a legendary chest with correct type', () => {
      const chest = chestSystem.createChest(ChestType.LEGENDARY);
      expect(chest.type).toBe(ChestType.LEGENDARY);
    });
  });

  describe('Reward Generation', () => {
    it('should generate rewards within gold range for wooden chest', () => {
      const chest = chestSystem.createChest(ChestType.WOODEN);
      expect(chest.rewards.gold).toBeGreaterThanOrEqual(20);
      expect(chest.rewards.gold).toBeLessThanOrEqual(40);
    });

    it('should generate rewards within gold range for silver chest', () => {
      const chest = chestSystem.createChest(ChestType.SILVER);
      expect(chest.rewards.gold).toBeGreaterThanOrEqual(50);
      expect(chest.rewards.gold).toBeLessThanOrEqual(100);
    });

    it('should generate rewards within gold range for golden chest', () => {
      const chest = chestSystem.createChest(ChestType.GOLDEN);
      expect(chest.rewards.gold).toBeGreaterThanOrEqual(150);
      expect(chest.rewards.gold).toBeLessThanOrEqual(250);
    });

    it('should generate rewards within gold range for magical chest', () => {
      const chest = chestSystem.createChest(ChestType.MAGICAL);
      expect(chest.rewards.gold).toBeGreaterThanOrEqual(300);
      expect(chest.rewards.gold).toBeLessThanOrEqual(500);
    });

    it('should generate rewards within gold range for legendary chest', () => {
      const chest = chestSystem.createChest(ChestType.LEGENDARY);
      expect(chest.rewards.gold).toBeGreaterThanOrEqual(500);
      expect(chest.rewards.gold).toBeLessThanOrEqual(1000);
    });

    it('should generate correct number of cards for wooden chest', () => {
      const chest = chestSystem.createChest(ChestType.WOODEN);
      const totalCards = chest.rewards.cards.reduce((sum, reward) => sum + reward.count, 0);
      expect(totalCards).toBe(10);
    });

    it('should generate correct number of cards for silver chest', () => {
      const chest = chestSystem.createChest(ChestType.SILVER);
      const totalCards = chest.rewards.cards.reduce((sum, reward) => sum + reward.count, 0);
      expect(totalCards).toBe(20);
    });

    it('should generate correct number of cards for golden chest', () => {
      const chest = chestSystem.createChest(ChestType.GOLDEN);
      const totalCards = chest.rewards.cards.reduce((sum, reward) => sum + reward.count, 0);
      expect(totalCards).toBe(40);
    });

    it('should generate correct number of cards for magical chest', () => {
      const chest = chestSystem.createChest(ChestType.MAGICAL);
      const totalCards = chest.rewards.cards.reduce((sum, reward) => sum + reward.count, 0);
      expect(totalCards).toBe(60);
    });

    it('should generate correct number of cards for legendary chest', () => {
      const chest = chestSystem.createChest(ChestType.LEGENDARY);
      const totalCards = chest.rewards.cards.reduce((sum, reward) => sum + reward.count, 0);
      expect(totalCards).toBe(100);
    });

    it('should generate cards from available card pool', () => {
      const chest = chestSystem.createChest(ChestType.GOLDEN);
      const allAvailableCards = Array.from(mockCards.values()).flat();
      
      chest.rewards.cards.forEach(reward => {
        expect(allAvailableCards).toContain(reward.cardId);
      });
    });

    it('should consolidate duplicate cards into counts', () => {
      const chest = chestSystem.createChest(ChestType.WOODEN);
      
      // Each card should appear at most once in the rewards array
      const cardIds = chest.rewards.cards.map(r => r.cardId);
      const uniqueCardIds = new Set(cardIds);
      expect(cardIds.length).toBe(uniqueCardIds.size);
      
      // But total count should be 10
      const totalCards = chest.rewards.cards.reduce((sum, reward) => sum + reward.count, 0);
      expect(totalCards).toBe(10);
    });
  });

  describe('Chest Opening', () => {
    it('should reveal rewards when opening a chest', () => {
      const chest = chestSystem.createChest(ChestType.SILVER);
      const rewards = chestSystem.openChest(chest);
      
      expect(rewards).toBe(chest.rewards);
      expect(rewards.gold).toBeGreaterThan(0);
      expect(rewards.cards.length).toBeGreaterThan(0);
    });

    it('should return the same rewards on multiple opens', () => {
      const chest = chestSystem.createChest(ChestType.GOLDEN);
      const rewards1 = chestSystem.openChest(chest);
      const rewards2 = chestSystem.openChest(chest);
      
      expect(rewards1).toBe(rewards2);
    });
  });

  describe('Reward Table Access', () => {
    it('should provide access to reward tables', () => {
      const table = chestSystem.getRewardTable(ChestType.WOODEN);
      expect(table).toBeDefined();
      expect(table?.goldMin).toBe(20);
      expect(table?.goldMax).toBe(40);
      expect(table?.cardCount).toBe(10);
    });

    it('should return undefined for invalid chest type', () => {
      const table = chestSystem.getRewardTable('INVALID' as ChestType);
      expect(table).toBeUndefined();
    });
  });

  describe('Reward Tier Ordering', () => {
    it('should have increasing gold rewards for higher tier chests', () => {
      const wooden = chestSystem.getRewardTable(ChestType.WOODEN);
      const silver = chestSystem.getRewardTable(ChestType.SILVER);
      const golden = chestSystem.getRewardTable(ChestType.GOLDEN);
      const magical = chestSystem.getRewardTable(ChestType.MAGICAL);
      const legendary = chestSystem.getRewardTable(ChestType.LEGENDARY);

      expect(wooden!.goldMin).toBeLessThan(silver!.goldMin);
      expect(silver!.goldMin).toBeLessThan(golden!.goldMin);
      expect(golden!.goldMin).toBeLessThan(magical!.goldMin);
      expect(magical!.goldMin).toBeLessThan(legendary!.goldMin);
    });

    it('should have increasing card counts for higher tier chests', () => {
      const wooden = chestSystem.getRewardTable(ChestType.WOODEN);
      const silver = chestSystem.getRewardTable(ChestType.SILVER);
      const golden = chestSystem.getRewardTable(ChestType.GOLDEN);
      const magical = chestSystem.getRewardTable(ChestType.MAGICAL);
      const legendary = chestSystem.getRewardTable(ChestType.LEGENDARY);

      expect(wooden!.cardCount).toBeLessThan(silver!.cardCount);
      expect(silver!.cardCount).toBeLessThan(golden!.cardCount);
      expect(golden!.cardCount).toBeLessThan(magical!.cardCount);
      expect(magical!.cardCount).toBeLessThan(legendary!.cardCount);
    });

    it('should have better rarity distribution for higher tier chests', () => {
      const wooden = chestSystem.getRewardTable(ChestType.WOODEN);
      const legendary = chestSystem.getRewardTable(ChestType.LEGENDARY);

      // Wooden chest should have more commons
      expect(wooden!.rarityDistribution[Rarity.COMMON]).toBeGreaterThan(
        legendary!.rarityDistribution[Rarity.COMMON]
      );

      // Legendary chest should have more legendaries
      expect(legendary!.rarityDistribution[Rarity.LEGENDARY]).toBeGreaterThan(
        wooden!.rarityDistribution[Rarity.LEGENDARY]
      );
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty card pool gracefully', () => {
      const emptyChestSystem = new ChestSystem();
      emptyChestSystem.setAvailableCards(new Map());
      
      const chest = emptyChestSystem.createChest(ChestType.WOODEN);
      expect(chest.rewards.cards).toEqual([]);
      expect(chest.rewards.gold).toBeGreaterThan(0);
    });

    it('should handle card pool with only one rarity', () => {
      const limitedChestSystem = new ChestSystem();
      limitedChestSystem.setAvailableCards(
        new Map([[Rarity.COMMON, ['knight'] as CardId[]]])
      );
      
      const chest = limitedChestSystem.createChest(ChestType.WOODEN);
      expect(chest.rewards.cards.length).toBeGreaterThan(0);
      expect(chest.rewards.cards[0].cardId).toBe('knight');
    });
  });

  describe('Chest Storage and Management', () => {
    describe('Initialize Chest Slots', () => {
      it('should initialize 4 empty chest slots', () => {
        const slots = chestSystem.initializeChestSlots();
        expect(slots).toHaveLength(4);
        expect(slots.every(slot => slot === null)).toBe(true);
      });
    });

    describe('Award Chest', () => {
      it('should award chest to first available slot', () => {
        const slots = chestSystem.initializeChestSlots();
        const result = chestSystem.awardChest(slots, ChestType.WOODEN);
        
        expect(result).toBe(true);
        expect(slots[0]).not.toBeNull();
        expect(slots[0]?.type).toBe(ChestType.WOODEN);
        expect(slots[1]).toBeNull();
        expect(slots[2]).toBeNull();
        expect(slots[3]).toBeNull();
      });

      it('should award multiple chests to consecutive slots', () => {
        const slots = chestSystem.initializeChestSlots();
        
        chestSystem.awardChest(slots, ChestType.WOODEN);
        chestSystem.awardChest(slots, ChestType.SILVER);
        chestSystem.awardChest(slots, ChestType.GOLDEN);
        
        expect(slots[0]?.type).toBe(ChestType.WOODEN);
        expect(slots[1]?.type).toBe(ChestType.SILVER);
        expect(slots[2]?.type).toBe(ChestType.GOLDEN);
        expect(slots[3]).toBeNull();
      });

      it('should fill all 4 slots', () => {
        const slots = chestSystem.initializeChestSlots();
        
        expect(chestSystem.awardChest(slots, ChestType.WOODEN)).toBe(true);
        expect(chestSystem.awardChest(slots, ChestType.SILVER)).toBe(true);
        expect(chestSystem.awardChest(slots, ChestType.GOLDEN)).toBe(true);
        expect(chestSystem.awardChest(slots, ChestType.MAGICAL)).toBe(true);
        
        expect(slots.every(slot => slot !== null)).toBe(true);
      });

      it('should block chest award when all slots are full', () => {
        const slots = chestSystem.initializeChestSlots();
        
        // Fill all slots
        chestSystem.awardChest(slots, ChestType.WOODEN);
        chestSystem.awardChest(slots, ChestType.SILVER);
        chestSystem.awardChest(slots, ChestType.GOLDEN);
        chestSystem.awardChest(slots, ChestType.MAGICAL);
        
        // Try to award another chest
        const result = chestSystem.awardChest(slots, ChestType.LEGENDARY);
        
        expect(result).toBe(false);
        expect(slots).toHaveLength(4);
        expect(slots.every(slot => slot !== null)).toBe(true);
      });

      it('should award chest to first available slot after removal', () => {
        const slots = chestSystem.initializeChestSlots();
        
        // Fill first 3 slots
        chestSystem.awardChest(slots, ChestType.WOODEN);
        chestSystem.awardChest(slots, ChestType.SILVER);
        chestSystem.awardChest(slots, ChestType.GOLDEN);
        
        // Remove second slot
        chestSystem.removeChest(slots, 1);
        
        // Award new chest
        chestSystem.awardChest(slots, ChestType.MAGICAL);
        
        expect(slots[0]?.type).toBe(ChestType.WOODEN);
        expect(slots[1]?.type).toBe(ChestType.MAGICAL);
        expect(slots[2]?.type).toBe(ChestType.GOLDEN);
        expect(slots[3]).toBeNull();
      });
    });

    describe('Has Available Slot', () => {
      it('should return true for empty slots', () => {
        const slots = chestSystem.initializeChestSlots();
        expect(chestSystem.hasAvailableSlot(slots)).toBe(true);
      });

      it('should return true when some slots are occupied', () => {
        const slots = chestSystem.initializeChestSlots();
        chestSystem.awardChest(slots, ChestType.WOODEN);
        chestSystem.awardChest(slots, ChestType.SILVER);
        
        expect(chestSystem.hasAvailableSlot(slots)).toBe(true);
      });

      it('should return false when all slots are full', () => {
        const slots = chestSystem.initializeChestSlots();
        chestSystem.awardChest(slots, ChestType.WOODEN);
        chestSystem.awardChest(slots, ChestType.SILVER);
        chestSystem.awardChest(slots, ChestType.GOLDEN);
        chestSystem.awardChest(slots, ChestType.MAGICAL);
        
        expect(chestSystem.hasAvailableSlot(slots)).toBe(false);
      });
    });

    describe('Get Available Slot Count', () => {
      it('should return 4 for empty slots', () => {
        const slots = chestSystem.initializeChestSlots();
        expect(chestSystem.getAvailableSlotCount(slots)).toBe(4);
      });

      it('should return correct count with partial occupancy', () => {
        const slots = chestSystem.initializeChestSlots();
        chestSystem.awardChest(slots, ChestType.WOODEN);
        chestSystem.awardChest(slots, ChestType.SILVER);
        
        expect(chestSystem.getAvailableSlotCount(slots)).toBe(2);
      });

      it('should return 0 when all slots are full', () => {
        const slots = chestSystem.initializeChestSlots();
        chestSystem.awardChest(slots, ChestType.WOODEN);
        chestSystem.awardChest(slots, ChestType.SILVER);
        chestSystem.awardChest(slots, ChestType.GOLDEN);
        chestSystem.awardChest(slots, ChestType.MAGICAL);
        
        expect(chestSystem.getAvailableSlotCount(slots)).toBe(0);
      });
    });

    describe('Get Occupied Slot Count', () => {
      it('should return 0 for empty slots', () => {
        const slots = chestSystem.initializeChestSlots();
        expect(chestSystem.getOccupiedSlotCount(slots)).toBe(0);
      });

      it('should return correct count with partial occupancy', () => {
        const slots = chestSystem.initializeChestSlots();
        chestSystem.awardChest(slots, ChestType.WOODEN);
        chestSystem.awardChest(slots, ChestType.SILVER);
        
        expect(chestSystem.getOccupiedSlotCount(slots)).toBe(2);
      });

      it('should return 4 when all slots are full', () => {
        const slots = chestSystem.initializeChestSlots();
        chestSystem.awardChest(slots, ChestType.WOODEN);
        chestSystem.awardChest(slots, ChestType.SILVER);
        chestSystem.awardChest(slots, ChestType.GOLDEN);
        chestSystem.awardChest(slots, ChestType.MAGICAL);
        
        expect(chestSystem.getOccupiedSlotCount(slots)).toBe(4);
      });
    });

    describe('Remove Chest', () => {
      it('should remove chest from specified slot', () => {
        const slots = chestSystem.initializeChestSlots();
        chestSystem.awardChest(slots, ChestType.WOODEN);
        chestSystem.awardChest(slots, ChestType.SILVER);
        
        const result = chestSystem.removeChest(slots, 0);
        
        expect(result).toBe(true);
        expect(slots[0]).toBeNull();
        expect(slots[1]?.type).toBe(ChestType.SILVER);
      });

      it('should return false when removing from empty slot', () => {
        const slots = chestSystem.initializeChestSlots();
        const result = chestSystem.removeChest(slots, 0);
        
        expect(result).toBe(false);
        expect(slots[0]).toBeNull();
      });

      it('should return false for invalid slot index (negative)', () => {
        const slots = chestSystem.initializeChestSlots();
        chestSystem.awardChest(slots, ChestType.WOODEN);
        
        const result = chestSystem.removeChest(slots, -1);
        
        expect(result).toBe(false);
        expect(slots[0]?.type).toBe(ChestType.WOODEN);
      });

      it('should return false for invalid slot index (too large)', () => {
        const slots = chestSystem.initializeChestSlots();
        chestSystem.awardChest(slots, ChestType.WOODEN);
        
        const result = chestSystem.removeChest(slots, 4);
        
        expect(result).toBe(false);
        expect(slots[0]?.type).toBe(ChestType.WOODEN);
      });

      it('should allow removing all chests', () => {
        const slots = chestSystem.initializeChestSlots();
        chestSystem.awardChest(slots, ChestType.WOODEN);
        chestSystem.awardChest(slots, ChestType.SILVER);
        chestSystem.awardChest(slots, ChestType.GOLDEN);
        
        chestSystem.removeChest(slots, 0);
        chestSystem.removeChest(slots, 1);
        chestSystem.removeChest(slots, 2);
        
        expect(slots.every(slot => slot === null)).toBe(true);
      });
    });

    describe('Chest Slot Limit (Requirement 15.2)', () => {
      it('should enforce maximum of 4 chest slots', () => {
        const slots = chestSystem.initializeChestSlots();
        expect(slots).toHaveLength(4);
      });

      it('should not exceed 4 chests even with multiple award attempts', () => {
        const slots = chestSystem.initializeChestSlots();
        
        for (let i = 0; i < 10; i++) {
          chestSystem.awardChest(slots, ChestType.WOODEN);
        }
        
        expect(slots).toHaveLength(4);
        expect(chestSystem.getOccupiedSlotCount(slots)).toBe(4);
      });
    });

    describe('Block Awards When Full (Requirement 15.5)', () => {
      it('should block chest awards when all 4 slots are occupied', () => {
        const slots = chestSystem.initializeChestSlots();
        
        // Fill all slots
        expect(chestSystem.awardChest(slots, ChestType.WOODEN)).toBe(true);
        expect(chestSystem.awardChest(slots, ChestType.SILVER)).toBe(true);
        expect(chestSystem.awardChest(slots, ChestType.GOLDEN)).toBe(true);
        expect(chestSystem.awardChest(slots, ChestType.MAGICAL)).toBe(true);
        
        // Attempt to award when full
        expect(chestSystem.awardChest(slots, ChestType.LEGENDARY)).toBe(false);
        expect(chestSystem.hasAvailableSlot(slots)).toBe(false);
      });

      it('should allow awards again after freeing a slot', () => {
        const slots = chestSystem.initializeChestSlots();
        
        // Fill all slots
        chestSystem.awardChest(slots, ChestType.WOODEN);
        chestSystem.awardChest(slots, ChestType.SILVER);
        chestSystem.awardChest(slots, ChestType.GOLDEN);
        chestSystem.awardChest(slots, ChestType.MAGICAL);
        
        // Remove one chest
        chestSystem.removeChest(slots, 2);
        
        // Should be able to award again
        expect(chestSystem.awardChest(slots, ChestType.LEGENDARY)).toBe(true);
        expect(slots[2]?.type).toBe(ChestType.LEGENDARY);
      });
    });
  });
});
