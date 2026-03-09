/**
 * Unit tests for PersistenceLayer
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { PersistenceLayer } from './PersistenceLayer.js';
import { InMemoryStorage } from './InMemoryStorage.js';
import { Player } from '../types/player.js';
import { CardType, Rarity, TargetType, ChestType } from '../types/enums.js';
import { Card } from '../types/card.js';
import { Chest } from '../types/chest.js';

describe('PersistenceLayer', () => {
  let storage: InMemoryStorage;
  let persistence: PersistenceLayer;
  
  beforeEach(() => {
    storage = new InMemoryStorage();
    persistence = new PersistenceLayer(storage);
  });
  
  const createTestPlayer = (): Player => ({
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
    ownedCards: new Map([
      ['knight', { cardId: 'knight', level: 5, count: 10 }],
      ['archer', { cardId: 'archer', level: 3, count: 5 }],
    ]),
    activeDeck: [
      {
        id: 'knight',
        name: 'Knight',
        type: CardType.TROOP,
        rarity: Rarity.COMMON,
        elixirCost: 3,
        level: 5,
        stats: { health: 1000, damage: 100, attackSpeed: 1.2, range: 1, movementSpeed: 2, targetType: TargetType.GROUND },
      },
      {
        id: 'archer',
        name: 'Archer',
        type: CardType.TROOP,
        rarity: Rarity.COMMON,
        elixirCost: 3,
        level: 3,
        stats: { health: 200, damage: 50, attackSpeed: 1.0, range: 5, movementSpeed: 2, targetType: TargetType.BOTH },
      },
      {
        id: 'giant',
        name: 'Giant',
        type: CardType.TROOP,
        rarity: Rarity.RARE,
        elixirCost: 5,
        level: 1,
        stats: { health: 2000, damage: 100, attackSpeed: 1.5, range: 1, movementSpeed: 1, targetType: TargetType.BUILDINGS },
      },
      {
        id: 'fireball',
        name: 'Fireball',
        type: CardType.SPELL,
        rarity: Rarity.RARE,
        elixirCost: 4,
        level: 1,
        stats: { damage: 500, range: 3 },
      },
      {
        id: 'cannon',
        name: 'Cannon',
        type: CardType.BUILDING,
        rarity: Rarity.COMMON,
        elixirCost: 3,
        level: 1,
        stats: { health: 500, damage: 80, attackSpeed: 0.8, range: 5, lifetime: 30, targetType: TargetType.GROUND },
      },
      {
        id: 'minions',
        name: 'Minions',
        type: CardType.TROOP,
        rarity: Rarity.COMMON,
        elixirCost: 3,
        level: 1,
        stats: { health: 150, damage: 60, attackSpeed: 1.0, range: 2, movementSpeed: 3, targetType: TargetType.BOTH },
      },
      {
        id: 'musketeer',
        name: 'Musketeer',
        type: CardType.TROOP,
        rarity: Rarity.RARE,
        elixirCost: 4,
        level: 1,
        stats: { health: 600, damage: 100, attackSpeed: 1.0, range: 6, movementSpeed: 2, targetType: TargetType.BOTH },
      },
      {
        id: 'hog_rider',
        name: 'Hog Rider',
        type: CardType.TROOP,
        rarity: Rarity.RARE,
        elixirCost: 4,
        level: 1,
        stats: { health: 800, damage: 150, attackSpeed: 1.5, range: 1, movementSpeed: 4, targetType: TargetType.BUILDINGS },
      },
    ],
    level: 5,
    experience: 1500,
    gold: 5000,
    chestSlots: [
      { type: ChestType.WOODEN, unlockTime: null, rewards: { cards: [{ cardId: 'knight', count: 5 }], gold: 100 } },
      null,
      null,
      null,
    ],
    wins: 10,
    losses: 5,
    draws: 1,
  });
  
  describe('savePlayer and loadPlayer', () => {
    it('should save and load player data correctly', async () => {
      const player = createTestPlayer();
      
      await persistence.savePlayer(player);
      const loaded = await persistence.loadPlayer(player.id);
      
      expect(loaded).not.toBeNull();
      expect(loaded!.id).toBe(player.id);
      expect(loaded!.username).toBe(player.username);
      expect(loaded!.trophies).toBe(player.trophies);
      expect(loaded!.level).toBe(player.level);
      expect(loaded!.gold).toBe(player.gold);
      expect(loaded!.wins).toBe(player.wins);
      expect(loaded!.losses).toBe(player.losses);
      expect(loaded!.draws).toBe(player.draws);
    });
    
    it('should preserve card collection on save/load', async () => {
      const player = createTestPlayer();
      
      await persistence.savePlayer(player);
      const loaded = await persistence.loadPlayer(player.id);
      
      expect(loaded!.ownedCards.size).toBe(2);
      expect(loaded!.ownedCards.get('knight')).toEqual({ cardId: 'knight', level: 5, count: 10 });
      expect(loaded!.ownedCards.get('archer')).toEqual({ cardId: 'archer', level: 3, count: 5 });
    });
    
    it('should preserve deck on save/load', async () => {
      const player = createTestPlayer();
      
      await persistence.savePlayer(player);
      const loaded = await persistence.loadPlayer(player.id);
      
      expect(loaded!.activeDeck).toHaveLength(8);
      expect(loaded!.activeDeck[0].id).toBe('knight');
      expect(loaded!.activeDeck[1].id).toBe('archer');
    });
    
    it('should preserve chests on save/load', async () => {
      const player = createTestPlayer();
      
      await persistence.savePlayer(player);
      const loaded = await persistence.loadPlayer(player.id);
      
      expect(loaded!.chestSlots).toHaveLength(4);
      expect(loaded!.chestSlots[0]).not.toBeNull();
      expect(loaded!.chestSlots[0]!.type).toBe(ChestType.WOODEN);
      expect(loaded!.chestSlots[1]).toBeNull();
    });
    
    it('should return null for non-existent player', async () => {
      const loaded = await persistence.loadPlayer('nonexistent');
      expect(loaded).toBeNull();
    });
  });
  
  describe('saveCardCollection', () => {
    it('should update card collection', async () => {
      const player = createTestPlayer();
      await persistence.savePlayer(player);
      
      const newCards = new Map([
        ['knight', { cardId: 'knight', level: 6, count: 0 }],
        ['archer', { cardId: 'archer', level: 4, count: 2 }],
        ['giant', { cardId: 'giant', level: 1, count: 1 }],
      ]);
      
      await persistence.saveCardCollection(player.id, newCards);
      const loaded = await persistence.loadPlayer(player.id);
      
      expect(loaded!.ownedCards.size).toBe(3);
      expect(loaded!.ownedCards.get('knight')!.level).toBe(6);
      expect(loaded!.ownedCards.get('giant')).toBeDefined();
    });
    
    it('should throw error for non-existent player', async () => {
      const newCards = new Map([['knight', { cardId: 'knight', level: 1, count: 0 }]]);
      
      await expect(persistence.saveCardCollection('nonexistent', newCards)).rejects.toThrow();
    });
  });
  
  describe('saveTrophies', () => {
    it('should update trophy count', async () => {
      const player = createTestPlayer();
      await persistence.savePlayer(player);
      
      await persistence.saveTrophies(player.id, 1500);
      const loaded = await persistence.loadPlayer(player.id);
      
      expect(loaded!.trophies).toBe(1500);
    });
    
    it('should throw error for non-existent player', async () => {
      await expect(persistence.saveTrophies('nonexistent', 1000)).rejects.toThrow();
    });
  });
  
  describe('saveDeck', () => {
    it('should update deck configuration', async () => {
      const player = createTestPlayer();
      await persistence.savePlayer(player);
      
      const newDeck: Card[] = [
        {
          id: 'giant',
          name: 'Giant',
          type: CardType.TROOP,
          rarity: Rarity.RARE,
          elixirCost: 5,
          level: 2,
          stats: { health: 2200, damage: 110, attackSpeed: 1.5, range: 1, movementSpeed: 1, targetType: TargetType.BUILDINGS },
        },
        ...player.activeDeck.slice(1, 8),
      ];
      
      await persistence.saveDeck(player.id, newDeck);
      const loaded = await persistence.loadPlayer(player.id);
      
      expect(loaded!.activeDeck[0].id).toBe('giant');
      expect(loaded!.activeDeck[0].level).toBe(2);
    });
    
    it('should throw error for non-existent player', async () => {
      await expect(persistence.saveDeck('nonexistent', [])).rejects.toThrow();
    });
  });
  
  describe('saveChests', () => {
    it('should update chest slots', async () => {
      const player = createTestPlayer();
      await persistence.savePlayer(player);
      
      const newChests: (Chest | null)[] = [
        { type: ChestType.SILVER, unlockTime: Date.now(), rewards: { cards: [], gold: 200 } },
        { type: ChestType.GOLDEN, unlockTime: null, rewards: { cards: [], gold: 500 } },
        null,
        null,
      ];
      
      await persistence.saveChests(player.id, newChests);
      const loaded = await persistence.loadPlayer(player.id);
      
      expect(loaded!.chestSlots[0]!.type).toBe(ChestType.SILVER);
      expect(loaded!.chestSlots[1]!.type).toBe(ChestType.GOLDEN);
    });
    
    it('should throw error for non-existent player', async () => {
      await expect(persistence.saveChests('nonexistent', [null, null, null, null])).rejects.toThrow();
    });
  });
  
  describe('playerExists', () => {
    it('should return true for existing player', async () => {
      const player = createTestPlayer();
      await persistence.savePlayer(player);
      
      const exists = await persistence.playerExists(player.id);
      expect(exists).toBe(true);
    });
    
    it('should return false for non-existent player', async () => {
      const exists = await persistence.playerExists('nonexistent');
      expect(exists).toBe(false);
    });
  });
  
  describe('deletePlayer', () => {
    it('should delete player data', async () => {
      const player = createTestPlayer();
      await persistence.savePlayer(player);
      
      await persistence.deletePlayer(player.id);
      const loaded = await persistence.loadPlayer(player.id);
      
      expect(loaded).toBeNull();
    });
  });
  
  describe('data validation', () => {
    it('should reject invalid trophy count', async () => {
      const player = createTestPlayer();
      await persistence.savePlayer(player);
      
      // Manually corrupt the data
      const data = await storage.load(player.id);
      data!.trophies = -100;
      await storage.save(player.id, data!);
      
      await expect(persistence.loadPlayer(player.id)).rejects.toThrow('Invalid trophy count');
    });
    
    it('should reject invalid deck size', async () => {
      const player = createTestPlayer();
      await persistence.savePlayer(player);
      
      // Manually corrupt the data
      const data = await storage.load(player.id);
      data!.activeDeck = data!.activeDeck.slice(0, 5);
      await storage.save(player.id, data!);
      
      await expect(persistence.loadPlayer(player.id)).rejects.toThrow('Invalid deck size');
    });
    
    it('should reject invalid card level', async () => {
      const player = createTestPlayer();
      await persistence.savePlayer(player);
      
      // Manually corrupt the data
      const data = await storage.load(player.id);
      data!.ownedCards[0][1].level = 15; // Max is 14
      await storage.save(player.id, data!);
      
      await expect(persistence.loadPlayer(player.id)).rejects.toThrow('Invalid card level');
    });
    
    it('should reject invalid chest slots count', async () => {
      const player = createTestPlayer();
      await persistence.savePlayer(player);
      
      // Manually corrupt the data
      const data = await storage.load(player.id);
      data!.chestSlots = [null, null]; // Should be 4
      await storage.save(player.id, data!);
      
      await expect(persistence.loadPlayer(player.id)).rejects.toThrow('Invalid chest slots count');
    });
    
    it('should reject negative gold', async () => {
      const player = createTestPlayer();
      await persistence.savePlayer(player);
      
      // Manually corrupt the data
      const data = await storage.load(player.id);
      data!.gold = -500;
      await storage.save(player.id, data!);
      
      await expect(persistence.loadPlayer(player.id)).rejects.toThrow('Invalid gold amount');
    });
  });
});
