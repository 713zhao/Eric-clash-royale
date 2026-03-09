/**
 * Unit tests for InMemoryStorage
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { InMemoryStorage } from './InMemoryStorage.js';
import { SerializedPlayerData } from './PersistenceLayer.js';

describe('InMemoryStorage', () => {
  let storage: InMemoryStorage;
  
  beforeEach(() => {
    storage = new InMemoryStorage();
  });
  
  const createTestData = (): SerializedPlayerData => ({
    id: 'player1',
    username: 'TestPlayer',
    trophies: 1000,
    currentArena: {
      id: 'arena1',
      name: 'Arena 1',
      trophyRequirement: 0,
      dimensions: { width: 18, height: 32 },
      player1DeploymentZone: { minX: 0, maxX: 18, minY: 16, maxY: 24 },
      player2DeploymentZone: { minX: 0, maxX: 18, minY: 8, maxY: 16 },
      towerPositions: {
        player1: {
          king: { x: 9, y: 28 },
          princessLeft: { x: 3, y: 26 },
          princessRight: { x: 15, y: 26 },
        },
        player2: {
          king: { x: 9, y: 4 },
          princessLeft: { x: 3, y: 6 },
          princessRight: { x: 15, y: 6 },
        },
      },
      unlockedCards: ['knight', 'archer'],
    },
    ownedCards: [
      ['knight', { cardId: 'knight', level: 5, count: 10 }],
    ],
    activeDeck: [],
    level: 5,
    experience: 1500,
    gold: 5000,
    chestSlots: [null, null, null, null],
    wins: 10,
    losses: 5,
    draws: 1,
  });
  
  describe('save and load', () => {
    it('should save and load data', async () => {
      const data = createTestData();
      
      await storage.save('player1', data);
      const loaded = await storage.load('player1');
      
      expect(loaded).toEqual(data);
    });
    
    it('should return null for non-existent player', async () => {
      const loaded = await storage.load('nonexistent');
      expect(loaded).toBeNull();
    });
    
    it('should deep clone data on save', async () => {
      const data = createTestData();
      
      await storage.save('player1', data);
      data.trophies = 2000; // Mutate original
      
      const loaded = await storage.load('player1');
      expect(loaded!.trophies).toBe(1000); // Should not be affected
    });
    
    it('should deep clone data on load', async () => {
      const data = createTestData();
      
      await storage.save('player1', data);
      const loaded = await storage.load('player1');
      loaded!.trophies = 2000; // Mutate loaded
      
      const reloaded = await storage.load('player1');
      expect(reloaded!.trophies).toBe(1000); // Should not be affected
    });
  });
  
  describe('exists', () => {
    it('should return true for existing player', async () => {
      const data = createTestData();
      await storage.save('player1', data);
      
      const exists = await storage.exists('player1');
      expect(exists).toBe(true);
    });
    
    it('should return false for non-existent player', async () => {
      const exists = await storage.exists('nonexistent');
      expect(exists).toBe(false);
    });
  });
  
  describe('delete', () => {
    it('should delete player data', async () => {
      const data = createTestData();
      await storage.save('player1', data);
      
      await storage.delete('player1');
      const loaded = await storage.load('player1');
      
      expect(loaded).toBeNull();
    });
    
    it('should not throw when deleting non-existent player', async () => {
      await expect(storage.delete('nonexistent')).resolves.not.toThrow();
    });
  });
  
  describe('clear', () => {
    it('should clear all data', async () => {
      const data1 = createTestData();
      const data2 = { ...createTestData(), id: 'player2' };
      
      await storage.save('player1', data1);
      await storage.save('player2', data2);
      
      storage.clear();
      
      const loaded1 = await storage.load('player1');
      const loaded2 = await storage.load('player2');
      
      expect(loaded1).toBeNull();
      expect(loaded2).toBeNull();
    });
  });
  
  describe('getAllPlayerIds', () => {
    it('should return all stored player IDs', async () => {
      const data1 = createTestData();
      const data2 = { ...createTestData(), id: 'player2' };
      
      await storage.save('player1', data1);
      await storage.save('player2', data2);
      
      const ids = storage.getAllPlayerIds();
      
      expect(ids).toHaveLength(2);
      expect(ids).toContain('player1');
      expect(ids).toContain('player2');
    });
    
    it('should return empty array when no data', () => {
      const ids = storage.getAllPlayerIds();
      expect(ids).toHaveLength(0);
    });
  });
});
