/**
 * Unit tests for DeploymentSystem
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { DeploymentSystem } from './DeploymentSystem.js';
import { ElixirManager } from '../elixir/ElixirManager.js';
import { Arena } from '../arena/Arena.js';
import { Card } from '../types/card.js';
import { CardType, Rarity, TargetType, EntityType } from '../types/enums.js';
import { Vector2, Zone } from '../types/common.js';

describe('DeploymentSystem', () => {
  let deploymentSystem: DeploymentSystem;
  let elixirManager: ElixirManager;
  let arena: Arena;
  let testCard: Card;

  beforeEach(() => {
    elixirManager = new ElixirManager();
    elixirManager.initialize('player1', 10);
    elixirManager.initialize('player2', 10);
    
    deploymentSystem = new DeploymentSystem(elixirManager);
    
    arena = new Arena({
      id: 'test-arena',
      name: 'Test Arena',
      trophyRequirement: 0,
      width: 100,
      height: 100
    });

    testCard = {
      id: 'knight',
      name: 'Knight',
      type: CardType.TROOP,
      rarity: Rarity.COMMON,
      elixirCost: 3,
      level: 1,
      stats: {
        health: 1000,
        damage: 100,
        attackSpeed: 1.2,
        range: 1,
        movementSpeed: 2,
        targetType: TargetType.GROUND
      }
    };
  });

  describe('validateDeployment', () => {
    it('should validate successful deployment with sufficient elixir and valid position', () => {
      const position: Vector2 = { x: 50, y: 25 };
      const zone = arena.getDeploymentZone('player1');
      
      const result = deploymentSystem.validateDeployment(
        'player1',
        testCard,
        position,
        10,
        zone
      );

      expect(result.valid).toBe(true);
    });

    it('should reject deployment with insufficient elixir', () => {
      const position: Vector2 = { x: 50, y: 25 };
      const zone = arena.getDeploymentZone('player1');
      
      const result = deploymentSystem.validateDeployment(
        'player1',
        testCard,
        position,
        2, // Less than card cost of 3
        zone
      );

      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.error.code).toBe('INSUFFICIENT_ELIXIR');
        expect(result.error.details?.required).toBe(3);
        expect(result.error.details?.available).toBe(2);
      }
    });

    it('should reject deployment outside deployment zone', () => {
      const position: Vector2 = { x: 50, y: 75 }; // Player 2's zone
      const zone = arena.getDeploymentZone('player1');
      
      const result = deploymentSystem.validateDeployment(
        'player1',
        testCard,
        position,
        10,
        zone
      );

      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.error.code).toBe('INVALID_POSITION');
        expect(result.error.details?.position).toEqual(position);
      }
    });

    it('should reject building placement where another building exists', () => {
      const buildingCard: Card = {
        id: 'cannon',
        name: 'Cannon',
        type: CardType.BUILDING,
        rarity: Rarity.COMMON,
        elixirCost: 3,
        level: 1,
        stats: {
          health: 500,
          damage: 80,
          attackSpeed: 0.8,
          range: 5,
          lifetime: 30,
          targetType: TargetType.GROUND
        }
      };

      const position: Vector2 = { x: 50, y: 25 };
      const zone = arena.getDeploymentZone('player1');

      // Deploy first building
      deploymentSystem.deployCard('player1', buildingCard, position, arena);

      // Try to deploy second building at same location
      const result = deploymentSystem.validateDeployment(
        'player1',
        buildingCard,
        position,
        10,
        zone
      );

      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.error.code).toBe('BUILDING_OVERLAP');
        expect(result.error.details?.conflictingEntityId).toBeDefined();
      }
    });
  });

  describe('deployCard', () => {
    it('should successfully deploy card and spawn entity', () => {
      const position: Vector2 = { x: 50, y: 25 };
      
      const result = deploymentSystem.deployCard('player1', testCard, position, arena);

      expect(result.success).toBe(true);
      expect(result.entityId).toBeDefined();
      
      const entities = deploymentSystem.getEntities();
      expect(entities.length).toBe(1);
      expect(entities[0].owner).toBe('player1');
      expect(entities[0].position).toEqual(position);
    });

    it('should consume elixir on successful deployment', () => {
      const position: Vector2 = { x: 50, y: 25 };
      const initialElixir = elixirManager.getElixir('player1');
      
      deploymentSystem.deployCard('player1', testCard, position, arena);

      const finalElixir = elixirManager.getElixir('player1');
      expect(finalElixir).toBe(initialElixir - testCard.elixirCost);
    });

    it('should fail deployment with insufficient elixir', () => {
      elixirManager.initialize('player1', 2); // Less than card cost
      const position: Vector2 = { x: 50, y: 25 };
      
      const result = deploymentSystem.deployCard('player1', testCard, position, arena);

      expect(result.success).toBe(false);
      expect(result.error?.code).toBe('INSUFFICIENT_ELIXIR');
      expect(deploymentSystem.getEntities().length).toBe(0);
    });

    it('should fail deployment outside deployment zone', () => {
      const position: Vector2 = { x: 50, y: 75 }; // Player 2's zone
      
      const result = deploymentSystem.deployCard('player1', testCard, position, arena);

      expect(result.success).toBe(false);
      expect(result.error?.code).toBe('INVALID_POSITION');
      expect(deploymentSystem.getEntities().length).toBe(0);
    });

    it('should spawn building entity with lifetime', () => {
      const buildingCard: Card = {
        id: 'cannon',
        name: 'Cannon',
        type: CardType.BUILDING,
        rarity: Rarity.COMMON,
        elixirCost: 3,
        level: 1,
        stats: {
          health: 500,
          damage: 80,
          attackSpeed: 0.8,
          range: 5,
          lifetime: 30,
          targetType: TargetType.GROUND
        }
      };

      const position: Vector2 = { x: 50, y: 25 };
      
      const result = deploymentSystem.deployCard('player1', buildingCard, position, arena);

      expect(result.success).toBe(true);
      
      const entities = deploymentSystem.getEntities();
      expect(entities.length).toBe(1);
      expect(entities[0].type).toBe(EntityType.BUILDING);
      
      const building = entities[0] as any;
      expect(building.lifetime).toBe(30);
      expect(building.remainingLifetime).toBe(30);
    });
  });

  describe('getDeploymentZone', () => {
    it('should return player1 deployment zone', () => {
      const zone = deploymentSystem.getDeploymentZone('player1', arena);
      expect(zone).toEqual(arena.player1DeploymentZone);
    });

    it('should return player2 deployment zone', () => {
      const zone = deploymentSystem.getDeploymentZone('player2', arena);
      expect(zone).toEqual(arena.player2DeploymentZone);
    });
  });
});
