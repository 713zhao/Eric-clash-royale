/**
 * Battle Simulator
 * 
 * Manages the game loop and coordinates all battle systems.
 * Implements fixed timestep (50ms/20Hz) for deterministic simulation.
 * 
 * Requirements: 2.1, 2.2, 2.4, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 7.4, 7.6
 */

import { BattleState, PlayerBattleState } from '../types/battle.js';
import { Entity, Troop, Building, Tower } from '../types/entity.js';
import { BattleId, PlayerId } from '../types/common.js';
import { ElixirManager } from '../elixir/ElixirManager.js';
import { Arena } from '../arena/Arena.js';
import { DeploymentSystem } from '../deployment/DeploymentSystem.js';
import { CombatSystem } from '../combat/CombatSystem.js';
import { TargetingSystem } from '../targeting/TargetingSystem.js';
import { PathFindingSystem } from '../pathfinding/PathFindingSystem.js';
import { CollisionSystem } from '../physics/CollisionSystem.js';
import { BuildingSystem } from '../building/BuildingSystem.js';
import { EntityType, TargetingPriority, TowerType } from '../types/enums.js';

export interface BattleConfig {
  battleId: BattleId;
  player1Id: PlayerId;
  player2Id: PlayerId;
  arena: Arena;
  normalDuration: number; // seconds (e.g., 180 for 3 minutes)
  overtimeDuration: number; // seconds (e.g., 60 for 1 minute)
}

/**
 * BattleSimulator manages the game loop and battle state
 */
export class BattleSimulator {
  private battleId: BattleId;
  private arena: Arena;
  private elixirManager: ElixirManager;
  private deploymentSystem: DeploymentSystem;
  private combatSystem: CombatSystem;
  private targetingSystem: TargetingSystem;
  private pathFindingSystem: PathFindingSystem;
  private collisionSystem: CollisionSystem;
  private buildingSystem: BuildingSystem;
  
  private entities: Entity[] = [];
  
  private player1Id: PlayerId;
  private player2Id: PlayerId;
  
  private timer: number; // seconds remaining
  private normalDuration: number;
  private overtimeDuration: number;
  private isOvertime: boolean = false;
  private winner: PlayerId | null = null;
  private overtimeStartTowerCount: { player1: number; player2: number } | null = null;
  
  private readonly FIXED_TIMESTEP = 0.05; // 50ms = 20Hz
  private accumulatedTime: number = 0;
  private currentTime: number = 0; // Track simulation time in milliseconds

  constructor(config: BattleConfig) {
    this.battleId = config.battleId;
    this.player1Id = config.player1Id;
    this.player2Id = config.player2Id;
    this.arena = config.arena;
    this.normalDuration = config.normalDuration;
    this.overtimeDuration = config.overtimeDuration;
    this.timer = config.normalDuration;
    
    // Initialize subsystems
    this.elixirManager = new ElixirManager();
    this.elixirManager.initialize(this.player1Id);
    this.elixirManager.initialize(this.player2Id);
    
    this.deploymentSystem = new DeploymentSystem(this.elixirManager, this.player1Id);
    this.combatSystem = new CombatSystem();
    this.targetingSystem = new TargetingSystem();
    this.pathFindingSystem = new PathFindingSystem();
    this.collisionSystem = new CollisionSystem();
    this.buildingSystem = new BuildingSystem();
  }

  /**
   * Update the battle simulation by a given delta time
   * Uses fixed timestep accumulator for deterministic simulation
   */
  update(deltaTime: number): void {
    if (this.winner !== null) {
      return; // Battle is over
    }

    this.accumulatedTime += deltaTime;

    // Process fixed timesteps
    while (this.accumulatedTime >= this.FIXED_TIMESTEP) {
      this.tick(this.FIXED_TIMESTEP);
      this.accumulatedTime -= this.FIXED_TIMESTEP;
      this.currentTime += this.FIXED_TIMESTEP * 1000; // Convert to milliseconds
    }
  }

  /**
   * Execute one fixed timestep of simulation
   */
  private tick(deltaTime: number): void {
    // Update timer
    this.timer -= deltaTime;

    // Regenerate elixir for both players
    this.elixirManager.regenerate(this.player1Id, deltaTime, this.isOvertime);
    this.elixirManager.regenerate(this.player2Id, deltaTime, this.isOvertime);

    // Update all entities
    this.updateEntities(deltaTime);

    // Update buildings
    this.buildingSystem.update(deltaTime);

    // Check win conditions (King Tower destruction, overtime tower destruction)
    this.evaluateWinConditions();

    // If winner was determined, stop processing
    if (this.winner !== null) {
      return;
    }

    // Remove dead entities
    this.removeDeadEntities();

    // Check for normal time expiration (after all updates)
    if (this.timer <= 0 && !this.isOvertime) {
      // Evaluate tower counts when normal time expires
      this.evaluateTimeExpiration();
      
      // If no winner determined (equal tower counts), enter overtime
      if (this.winner === null) {
        this.enterOvertime();
      }
      return;
    }

    // Check if overtime expired (draw condition)
    if (this.timer <= 0 && this.isOvertime) {
      this.evaluateDrawCondition();
      return;
    }
  }

  /**
   * Update all entities (movement, targeting, combat)
   */
  private updateEntities(deltaTime: number): void {
    // Update troops (movement and pathfinding)
    for (const entity of this.entities) {
      if (entity.type === EntityType.TROOP && entity.isAlive) {
        this.updateTroop(entity as Troop, deltaTime);
      }
    }

    // Resolve collisions
    this.collisionSystem.resolveCollisions(this.entities);

    // Update targeting and combat for all entities
    for (const entity of this.entities) {
      if (!entity.isAlive) continue;

      // Update targeting
      if (!entity.currentTarget || !this.isValidTarget(entity.currentTarget)) {
        this.targetingSystem.retarget(entity, this.entities);
      }

      // Execute attacks if target is valid
      if (entity.currentTarget) {
        const target = this.entities.find(e => e.id === entity.currentTarget);
        if (target && this.combatSystem.canAttack(entity, this.currentTime)) {
          this.combatSystem.executeAttack(entity, target);
          this.combatSystem.recordAttack(entity.id, this.currentTime);
        }
      }
    }
  }

  /**
   * Update a troop's movement and pathfinding
   */
  private updateTroop(troop: Troop, deltaTime: number): void {
    // Initialize path if not set
    if (!troop.currentPath || troop.currentPath.length === 0) {
      const enemyTower = this.findNearestEnemyTower(troop);
      if (enemyTower) {
        troop.currentPath = this.pathFindingSystem.calculatePath(
          troop.position,
          enemyTower.position,
          this.getObstacles(troop)
        );
      }
    }

    // Move towards next waypoint
    const waypoint = this.pathFindingSystem.getNextWaypoint(troop);
    if (waypoint) {
      this.moveTroopTowards(troop, waypoint, deltaTime);

      // Check if reached waypoint
      const distance = this.calculateDistance(troop.position, waypoint);
      if (distance < 0.5) {
        // Reached waypoint, remove it from path
        troop.currentPath.shift();
      }
    }
  }

  /**
   * Move a troop towards a target position
   */
  private moveTroopTowards(troop: Troop, target: { x: number; y: number }, deltaTime: number): void {
    const dx = target.x - troop.position.x;
    const dy = target.y - troop.position.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance > 0) {
      const moveDistance = troop.movementSpeed * deltaTime;
      const ratio = Math.min(moveDistance / distance, 1);

      troop.position.x += dx * ratio;
      troop.position.y += dy * ratio;
    }
  }

  /**
   * Find the nearest enemy tower for a troop
   */
  private findNearestEnemyTower(troop: Troop): Entity | null {
    const enemyTowers = this.entities.filter(
      e => e.type === EntityType.TOWER && e.owner !== troop.owner && e.isAlive
    );

    if (enemyTowers.length === 0) return null;

    let nearest = enemyTowers[0];
    let minDistance = this.calculateDistance(troop.position, nearest.position);

    for (let i = 1; i < enemyTowers.length; i++) {
      const distance = this.calculateDistance(troop.position, enemyTowers[i].position);
      if (distance < minDistance) {
        minDistance = distance;
        nearest = enemyTowers[i];
      }
    }

    return nearest;
  }

  /**
   * Get obstacles for pathfinding (buildings and other entities)
   */
  private getObstacles(troop: Troop): Entity[] {
    return this.entities.filter(
      e => e.type === EntityType.BUILDING || e.type === EntityType.TOWER
    );
  }

  /**
   * Check if a target entity ID is still valid
   */
  private isValidTarget(targetId: string): boolean {
    const target = this.entities.find(e => e.id === targetId);
    return target !== undefined && target.isAlive;
  }

  /**
   * Remove dead entities from the simulation (except towers, which remain for win condition tracking)
   */
  private removeDeadEntities(): void {
    this.entities = this.entities.filter(e => e.isAlive || e.type === EntityType.TOWER);
  }

  /**
   * Calculate distance between two positions
   */
  private calculateDistance(pos1: { x: number; y: number }, pos2: { x: number; y: number }): number {
    const dx = pos1.x - pos2.x;
    const dy = pos1.y - pos2.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  /**
   * Enter overtime mode
   */
  private enterOvertime(): void {
    this.isOvertime = true;
    this.timer = this.overtimeDuration;
    
    // Record tower counts at overtime start
    const player1Towers = this.entities.filter(
      e => e.type === EntityType.TOWER && e.owner === this.player1Id && e.isAlive
    );
    const player2Towers = this.entities.filter(
      e => e.type === EntityType.TOWER && e.owner === this.player2Id && e.isAlive
    );
    
    this.overtimeStartTowerCount = {
      player1: player1Towers.length,
      player2: player2Towers.length
    };
  }

  /**
   * Evaluate win conditions
   * - King Tower destruction = immediate win
   * - In overtime, any tower destruction = immediate win
   * - Normal time expiration = compare tower counts
   */
  private evaluateWinConditions(): void {
    // Check for King Tower destruction (immediate win)
    const player1KingTower = this.entities.find(
      e => e.type === EntityType.TOWER && e.owner === this.player1Id && (e as Tower).towerType === TowerType.KING
    );
    const player2KingTower = this.entities.find(
      e => e.type === EntityType.TOWER && e.owner === this.player2Id && (e as Tower).towerType === TowerType.KING
    );

    if (player1KingTower && !player1KingTower.isAlive) {
      this.winner = this.player2Id;
      return;
    }

    if (player2KingTower && !player2KingTower.isAlive) {
      this.winner = this.player1Id;
      return;
    }

    // In overtime, any tower destruction ends the match immediately
    if (this.isOvertime && this.overtimeStartTowerCount) {
      const player1Towers = this.entities.filter(
        e => e.type === EntityType.TOWER && e.owner === this.player1Id && e.isAlive
      );
      const player2Towers = this.entities.filter(
        e => e.type === EntityType.TOWER && e.owner === this.player2Id && e.isAlive
      );

      // If either player has lost a tower DURING overtime, opponent wins
      if (player1Towers.length < this.overtimeStartTowerCount.player1) {
        this.winner = this.player2Id;
        return;
      }

      if (player2Towers.length < this.overtimeStartTowerCount.player2) {
        this.winner = this.player1Id;
        return;
      }
    }
  }

  /**
   * Evaluate draw condition when overtime expires
   */
  private evaluateDrawCondition(): void {
    // Overtime expired, declare draw
    this.winner = null;
  }

  /**
   * Count destroyed towers for a player
   */
  private countDestroyedTowers(playerId: PlayerId): number {
    const towers = this.entities.filter(
      e => e.type === EntityType.TOWER && e.owner === playerId
    );
    return towers.filter(t => !t.isAlive).length;
  }

  /**
   * Evaluate win condition when normal time expires
   * Compare tower destruction counts
   */
  private evaluateTimeExpiration(): void {
    const player1Destroyed = this.countDestroyedTowers(this.player1Id);
    const player2Destroyed = this.countDestroyedTowers(this.player2Id);

    if (player2Destroyed > player1Destroyed) {
      // Player 1 destroyed more of player 2's towers
      this.winner = this.player1Id;
    } else if (player1Destroyed > player2Destroyed) {
      // Player 2 destroyed more of player 1's towers
      this.winner = this.player2Id;
    }
    // If equal, winner remains null (will enter overtime)
  }

  /**
   * Add an entity to the battle
   */
  addEntity(entity: Entity): void {
    this.entities.push(entity);
    this.combatSystem.registerEntity(entity);
    
    // Register building if it's a building
    if (entity.type === EntityType.BUILDING) {
      this.buildingSystem.placeBuilding(entity as Building, entity.position);
    }
  }

  /**
   * Remove an entity from the battle
   */
  removeEntity(entityId: string): void {
    const index = this.entities.findIndex(e => e.id === entityId);
    if (index !== -1) {
      this.entities.splice(index, 1);
      this.combatSystem.unregisterEntity(entityId);
      this.buildingSystem.removeBuilding(entityId);
    }
  }

  /**
   * Get all entities in the battle
   */
  getEntities(): Entity[] {
    return [...this.entities];
  }

  /**
   * Get current battle timer
   */
  getTimer(): number {
    return this.timer;
  }

  /**
   * Check if battle is in overtime
   */
  getIsOvertime(): boolean {
    return this.isOvertime;
  }

  /**
   * Get current elixir for a player
   */
  getElixir(playerId: PlayerId): number {
    return this.elixirManager.getElixir(playerId);
  }

  /**
   * Get battle winner (null if battle is ongoing)
   */
  getWinner(): PlayerId | null {
    return this.winner;
  }

  /**
   * Set battle winner (for testing or when win condition is met)
   */
  setWinner(playerId: PlayerId | null): void {
    this.winner = playerId;
  }

  /**
   * Get battle ID
   */
  getBattleId(): BattleId {
    return this.battleId;
  }

  /**
   * Get arena
   */
  getArena(): Arena {
    return this.arena;
  }

  /**
   * Get deployment system (for testing)
   */
  getDeploymentSystem(): DeploymentSystem {
    return this.deploymentSystem;
  }

  /**
   * Get combat system (for testing)
   */
  getCombatSystem(): CombatSystem {
    return this.combatSystem;
  }
}
