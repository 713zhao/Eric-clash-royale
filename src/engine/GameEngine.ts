/**
 * Game Engine
 * 
 * Central orchestrator managing battle lifecycle, command processing,
 * and multiple concurrent battles.
 * 
 * Requirements: 3.4, 3.5, 3.6
 */

import { BattleSimulator, BattleConfig } from '../battle/BattleSimulator.js';
import { BattleSession, BattleState, BattleResult } from '../types/battle.js';
import { Player } from '../types/player.js';
import { Arena } from '../arena/Arena.js';
import { GameCommand, CommandResult } from '../types/commands.js';
import { ReplayData, TimestampedAction } from '../types/replay.js';
import { BattleId, PlayerId, CardId } from '../types/common.js';
import { Card } from '../types/card.js';
import { Entity, Tower } from '../types/entity.js';
import { EntityType, TowerType } from '../types/enums.js';

/**
 * Active battle tracking
 */
interface ActiveBattle {
  simulator: BattleSimulator;
  session: BattleSession;
  player1: Player;
  player2: Player;
  replayActions: TimestampedAction[];
  player1NextCardIndex: number;
  player2NextCardIndex: number;
}

/**
 * GameEngine manages multiple concurrent battles and processes player commands
 */
export class GameEngine {
  private battles: Map<BattleId, ActiveBattle> = new Map();
  private readonly NORMAL_DURATION = 180; // 3 minutes
  private readonly OVERTIME_DURATION = 60; // 1 minute

  /**
   * Initialize a new battle between two players
   * Requirements: 3.4
   */
  initializeBattle(player1: Player, player2: Player, arena: Arena): BattleSession {
    const battleId = this.generateBattleId();
    
    // Create battle configuration
    const config: BattleConfig = {
      battleId,
      player1Id: player1.id,
      player2Id: player2.id,
      arena,
      normalDuration: this.NORMAL_DURATION,
      overtimeDuration: this.OVERTIME_DURATION
    };

    // Create battle simulator
    const simulator = new BattleSimulator(config);

    // Initialize towers for both players
    this.initializeTowers(simulator, player1.id, player2.id, arena);

    // Create battle session
    const session: BattleSession = {
      battleId,
      state: this.createBattleState(simulator, player1, player2, arena),
      startTime: Date.now()
    };

    // Store active battle
    this.battles.set(battleId, {
      simulator,
      session,
      player1,
      player2,
      replayActions: [],
      player1NextCardIndex: 4,
      player2NextCardIndex: 4
    });

    return session;
  }

  /**
   * Update a battle by delta time
   */
  updateBattle(battleId: BattleId, deltaTime: number): void {
    const battle = this.battles.get(battleId);
    if (!battle) {
      throw new Error(`Battle ${battleId} not found`);
    }

    // Update the simulator
    battle.simulator.update(deltaTime);

    // Update session state
    battle.session.state = this.createBattleState(
      battle.simulator,
      battle.player1,
      battle.player2,
      battle.simulator.getArena(),
      battle.player1NextCardIndex,
      battle.player2NextCardIndex
    );
  }

  /**
   * End a battle and return the result
   */
  endBattle(battleId: BattleId, result: BattleResult): void {
    const battle = this.battles.get(battleId);
    if (!battle) {
      throw new Error(`Battle ${battleId} not found`);
    }

    // Clean up battle
    this.battles.delete(battleId);
  }

  /**
   * Process a game command from a player
   * Requirements: 3.4, 3.5, 3.6
   */
  processCommand(battleId: BattleId, playerId: PlayerId, command: GameCommand): CommandResult {
    const battle = this.battles.get(battleId);
    if (!battle) {
      return {
        success: false,
        error: 'Battle not found'
      };
    }

    // Record action for replay
    battle.replayActions.push({
      timestamp: Date.now() - battle.session.startTime,
      playerId,
      action: command
    });

    // Process command based on type
    switch (command.type) {
      case 'DEPLOY_CARD':
        return this.processDeployCard(battle, playerId, command.cardId, command.position);
      
      case 'FORFEIT':
        return this.processForfeit(battle, playerId);
      
      case 'EMOTE':
        // Emotes don't affect game state
        return { success: true };
      
      default:
        return {
          success: false,
          error: 'Unknown command type'
        };
    }
  }

  /**
   * Get current battle state
   */
  getBattleState(battleId: BattleId): BattleState {
    const battle = this.battles.get(battleId);
    if (!battle) {
      throw new Error(`Battle ${battleId} not found`);
    }

    return battle.session.state;
  }

  /**
   * Get replay data for a battle
   */
  getReplayData(battleId: BattleId): ReplayData {
    const battle = this.battles.get(battleId);
    if (!battle) {
      throw new Error(`Battle ${battleId} not found`);
    }

    const winner = battle.simulator.getWinner();
    const loser = winner === battle.player1.id ? battle.player2.id : 
                  winner === battle.player2.id ? battle.player1.id : null;

    const result: BattleResult = {
      battleId,
      winner,
      loser,
      duration: Date.now() - battle.session.startTime,
      towersDestroyed: {
        [battle.player1.id]: this.countDestroyedTowers(battle.simulator, battle.player1.id),
        [battle.player2.id]: this.countDestroyedTowers(battle.simulator, battle.player2.id)
      }
    };

    return {
      battleId,
      players: [battle.player1, battle.player2],
      actions: battle.replayActions,
      result,
      duration: Date.now() - battle.session.startTime
    };
  }

  /**
   * Get all active battle IDs
   */
  getActiveBattles(): BattleId[] {
    return Array.from(this.battles.keys());
  }

  /**
   * Check if a battle exists
   */
  hasBattle(battleId: BattleId): boolean {
    return this.battles.has(battleId);
  }

  /**
   * Process card deployment command
   * Requirements: 3.4, 3.5, 3.6
   */
  private processDeployCard(
    battle: ActiveBattle,
    playerId: PlayerId,
    cardId: CardId,
    position: { x: number; y: number }
  ): CommandResult {
    const player = playerId === battle.player1.id ? battle.player1 : battle.player2;
    
    // Find the card in player's deck
    const card = player.activeDeck.find(c => c.id === cardId);
    if (!card) {
      return {
        success: false,
        error: 'Card not found in deck'
      };
    }

    // Get deployment system from simulator
    const deploymentSystem = battle.simulator.getDeploymentSystem();
    const arena = battle.simulator.getArena();

    // Deploy the card (validation is done inside deployCard)
    const result = deploymentSystem.deployCard(playerId, card, position, arena);

    if (result.success && result.entityId) {
      // Sync the newly spawned entity into the simulator's entity list
      const spawnedEntity = deploymentSystem.getEntities().find(e => e.id === result.entityId);
      if (spawnedEntity) {
        battle.simulator.addEntity(spawnedEntity);
      }

      // Cycle the deployed card to the back of the hand
      const isPlayer1 = playerId === battle.player1.id;
      const deck = isPlayer1 ? battle.player1.activeDeck : battle.player2.activeDeck;
      const nextIdx = isPlayer1 ? battle.player1NextCardIndex : battle.player2NextCardIndex;
      // nextIdx points to the card that will replace the deployed one
      if (isPlayer1) {
        battle.player1NextCardIndex = (nextIdx + 1) % deck.length;
      } else {
        battle.player2NextCardIndex = (nextIdx + 1) % deck.length;
      }

      return {
        success: true,
        stateUpdate: {
          entities: battle.simulator.getEntities()
        }
      };
    }

    return {
      success: false,
      error: result.error?.code || 'Deployment failed'
    };
  }

  /**
   * Process forfeit command
   */
  private processForfeit(battle: ActiveBattle, playerId: PlayerId): CommandResult {
    // Set opponent as winner
    const opponentId = playerId === battle.player1.id ? battle.player2.id : battle.player1.id;
    battle.simulator.setWinner(opponentId);

    return {
      success: true,
      stateUpdate: {
        winner: opponentId
      }
    };
  }

  /**
   * Initialize towers for both players
   */
  private initializeTowers(
    simulator: BattleSimulator,
    player1Id: PlayerId,
    player2Id: PlayerId,
    arena: Arena
  ): void {
    // Player 1 towers
    this.createTower(simulator, player1Id, TowerType.KING, arena.towerPositions.player1.king);
    this.createTower(simulator, player1Id, TowerType.PRINCESS_LEFT, arena.towerPositions.player1.princessLeft);
    this.createTower(simulator, player1Id, TowerType.PRINCESS_RIGHT, arena.towerPositions.player1.princessRight);

    // Player 2 towers
    this.createTower(simulator, player2Id, TowerType.KING, arena.towerPositions.player2.king);
    this.createTower(simulator, player2Id, TowerType.PRINCESS_LEFT, arena.towerPositions.player2.princessLeft);
    this.createTower(simulator, player2Id, TowerType.PRINCESS_RIGHT, arena.towerPositions.player2.princessRight);
  }

  /**
   * Create a tower entity
   */
  private createTower(
    simulator: BattleSimulator,
    owner: PlayerId,
    towerType: TowerType,
    position: { x: number; y: number }
  ): void {
    const tower: Tower = {
      id: this.generateEntityId(),
      type: EntityType.TOWER,
      owner,
      position,
      health: towerType === TowerType.KING ? 4000 : 2500,
      maxHealth: towerType === TowerType.KING ? 4000 : 2500,
      radius: 3,
      damage: 100,
      attackSpeed: 1, // 1 attack per second
      range: 7,
      targetType: 'BOTH' as any,
      currentTarget: null,
      isAlive: true,
      spawnTime: 0,
      towerType,
      isDestroyed: false
    };

    simulator.addEntity(tower);
  }

  /**
   * Create battle state from simulator
   */
  private createBattleState(
    simulator: BattleSimulator,
    player1: Player,
    player2: Player,
    arena: Arena,
    player1NextCardIndex: number = 4,
    player2NextCardIndex: number = 4
  ): BattleState {
    const entities = simulator.getEntities();

    return {
      battleId: simulator.getBattleId(),
      players: [
        this.createPlayerBattleState(player1, simulator, entities, player1NextCardIndex),
        this.createPlayerBattleState(player2, simulator, entities, player2NextCardIndex)
      ],
      entities,
      timer: simulator.getTimer(),
      isOvertime: simulator.getIsOvertime(),
      winner: simulator.getWinner(),
      arena
    };
  }

  /**
   * Create player battle state
   */
  private createPlayerBattleState(
    player: Player,
    simulator: BattleSimulator,
    entities: Entity[],
    nextCardIndex: number
  ): any {
    const towers = entities.filter(
      e => e.type === EntityType.TOWER && e.owner === player.id
    ) as Tower[];

    // Build hand: 4 cards starting from nextCardIndex - 4 (wrapping)
    const deck = player.activeDeck;
    const handStartIdx = ((nextCardIndex - 4) % deck.length + deck.length) % deck.length;
    const hand: Card[] = [];
    for (let i = 0; i < 4; i++) {
      hand.push(deck[(handStartIdx + i) % deck.length]);
    }

    return {
      playerId: player.id,
      elixir: simulator.getElixir(player.id),
      deck: player.activeDeck,
      hand,
      nextCardIndex,
      towers: {
        king: towers.find(t => t.towerType === TowerType.KING)!,
        princessLeft: towers.find(t => t.towerType === TowerType.PRINCESS_LEFT)!,
        princessRight: towers.find(t => t.towerType === TowerType.PRINCESS_RIGHT)!
      },
      trophies: player.trophies
    };
  }

  /**
   * Get deployment zone for a player
   */
  private getDeploymentZone(playerId: PlayerId, arena: Arena, player1Id: PlayerId): any {
    return playerId === player1Id ? arena.player1DeploymentZone : arena.player2DeploymentZone;
  }

  /**
   * Count destroyed towers for a player
   */
  private countDestroyedTowers(simulator: BattleSimulator, playerId: PlayerId): number {
    const towers = simulator.getEntities().filter(
      e => e.type === EntityType.TOWER && e.owner === playerId
    );
    return towers.filter(t => !t.isAlive).length;
  }

  /**
   * Generate a unique battle ID
   */
  private generateBattleId(): BattleId {
    return `battle_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Generate a unique entity ID
   */
  private generateEntityId(): string {
    return `entity_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}
