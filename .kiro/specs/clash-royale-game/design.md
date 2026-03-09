# Technical Design Document: Clash Royale Game Clone

## Overview

This document provides the technical design for a real-time strategy game clone inspired by Clash Royale. The system enables two players to compete in synchronous battles by deploying cards (troops, spells, buildings) onto a symmetric battlefield, managing elixir resources, and destroying opponent towers to win.

The design emphasizes:
- Real-time networked gameplay with client-server architecture
- Deterministic game simulation for replay capability
- Modular card system supporting extensibility
- Fair matchmaking and progression systems
- Responsive UI with clear visual feedback

The core game loop involves: elixir regeneration → card deployment → unit spawning → pathfinding and combat → tower destruction → match resolution.

## Architecture

### System Architecture

The system follows a client-server architecture with authoritative server design:

```mermaid
graph TB
    Client1[Game Client 1] <-->|WebSocket| Server[Game Server]
    Client2[Game Client 2] <-->|WebSocket| Server
    Server --> GameEngine[Game Engine]
    Server --> Matchmaking[Matchmaking Service]
    Server --> Database[(Player Database)]
    
    GameEngine --> BattleSimulator[Battle Simulator]
    GameEngine --> CardSystem[Card System]
    GameEngine --> PhysicsEngine[Physics Engine]
    
    BattleSimulator --> ElixirManager[Elixir Manager]
    BattleSimulator --> DeploymentSystem[Deployment System]
    BattleSimulator --> CombatSystem[Combat System]
    
    PhysicsEngine --> PathFinding[Path Finding]
    PhysicsEngine --> Collision[Collision Detection]
    PhysicsEngine --> Targeting[Targeting System]
```

### Component Layers

1. **Presentation Layer** (Client)
   - Rendering engine for battlefield visualization
   - UI components (elixir bar, card hand, health bars)
   - Input handling for card deployment
   - Audio playback system

2. **Network Layer**
   - WebSocket connections for real-time communication
   - Message serialization/deserialization
   - Client-side prediction and reconciliation
   - Latency compensation

3. **Game Logic Layer** (Server)
   - Battle simulation engine (deterministic)
   - Card deployment validation
   - Combat resolution
   - Win condition evaluation
   - Replay recording

4. **Data Layer**
   - Player profiles and card collections
   - Match history and replays
   - Matchmaking queue
   - Persistent storage

### Key Design Decisions

**Authoritative Server**: All game logic executes on the server to prevent cheating. Clients send input commands and receive state updates.

**Deterministic Simulation**: The game engine uses fixed timestep updates (50ms/20Hz) with deterministic physics, enabling accurate replay reconstruction from input logs.

**Entity-Component System**: Game entities (troops, buildings, towers) use a component-based architecture for flexibility in defining card behaviors.

**Command Pattern**: Player actions (card deployments) are encoded as commands, transmitted to server, validated, and executed.

## Components and Interfaces

### Core Components

#### 1. Game Engine

The central orchestrator managing battle state and simulation.

```typescript
interface GameEngine {
  // Battle lifecycle
  initializeBattle(player1: Player, player2: Player, arena: Arena): BattleSession;
  updateBattle(battleId: string, deltaTime: number): void;
  endBattle(battleId: string, result: BattleResult): void;
  
  // Command processing
  processCommand(battleId: string, playerId: string, command: GameCommand): CommandResult;
  
  // State queries
  getBattleState(battleId: string): BattleState;
  getReplayData(battleId: string): ReplayData;
}
```

#### 2. Battle Simulator

Manages the real-time simulation of a single battle.

```typescript
interface BattleSimulator {
  // Core simulation
  tick(deltaTime: number): void;
  
  // Entity management
  spawnEntity(entity: Entity, position: Vector2, owner: PlayerId): EntityId;
  removeEntity(entityId: EntityId): void;
  getEntities(): Entity[];
  
  // Resource management
  getElixir(playerId: PlayerId): number;
  consumeElixir(playerId: PlayerId, amount: number): boolean;
  
  // State
  getTimer(): number;
  isOvertime(): boolean;
  getWinCondition(): WinCondition | null;
}
```

#### 3. Card System

Defines card properties and manages card collections.

```typescript
interface Card {
  id: string;
  name: string;
  type: CardType; // TROOP | SPELL | BUILDING
  rarity: Rarity; // COMMON | RARE | EPIC | LEGENDARY
  elixirCost: number;
  level: number;
  
  // Stats (vary by type)
  stats: CardStats;
}

interface CardStats {
  health?: number;
  damage?: number;
  attackSpeed?: number; // attacks per second
  range?: number;
  movementSpeed?: number;
  lifetime?: number; // for buildings
  targetType?: TargetType; // GROUND | AIR | BOTH | BUILDINGS
}

interface CardCollection {
  getPlayerCards(playerId: string): Card[];
  getPlayerDeck(playerId: string): Card[];
  updateDeck(playerId: string, deck: Card[]): ValidationResult;
  upgradeCard(playerId: string, cardId: string): UpgradeResult;
  addCards(playerId: string, cards: CardReward[]): void;
}
```

#### 4. Deployment System

Validates and executes card deployments.

```typescript
interface DeploymentSystem {
  validateDeployment(
    playerId: PlayerId,
    card: Card,
    position: Vector2,
    elixir: number,
    deploymentZone: Zone
  ): ValidationResult;
  
  deployCard(
    playerId: PlayerId,
    card: Card,
    position: Vector2
  ): DeploymentResult;
  
  getDeploymentZone(playerId: PlayerId, arena: Arena): Zone;
}

type ValidationResult = 
  | { valid: true }
  | { valid: false; reason: 'INSUFFICIENT_ELIXIR' | 'INVALID_POSITION' | 'BUILDING_OVERLAP' };
```

#### 5. Combat System

Handles damage calculation and combat resolution.

```typescript
interface CombatSystem {
  // Attack execution
  executeAttack(attacker: Entity, target: Entity): AttackResult;
  
  // Damage calculation
  calculateDamage(attacker: Entity, target: Entity): number;
  
  // Health management
  applyDamage(entity: Entity, damage: number): void;
  isAlive(entity: Entity): boolean;
  
  // Death handling
  handleDeath(entity: Entity): void;
}
```

#### 6. Targeting System

Determines which enemy a unit should attack.

```typescript
interface TargetingSystem {
  findTarget(
    attacker: Entity,
    potentialTargets: Entity[],
    targetingPriority: TargetingPriority
  ): Entity | null;
  
  isValidTarget(attacker: Entity, target: Entity): boolean;
  
  retarget(attacker: Entity, allEntities: Entity[]): void;
}

enum TargetingPriority {
  NEAREST,
  BUILDINGS_FIRST,
  AIR_ONLY,
  GROUND_ONLY,
  LOWEST_HEALTH
}
```

#### 7. Path Finding System

Calculates movement routes for troops.

```typescript
interface PathFindingSystem {
  calculatePath(
    start: Vector2,
    goal: Vector2,
    obstacles: Entity[]
  ): Vector2[];
  
  updatePath(
    entity: Entity,
    currentPath: Vector2[],
    obstacles: Entity[]
  ): Vector2[];
  
  getNextWaypoint(entity: Entity): Vector2 | null;
}
```

#### 8. Collision System

Manages unit-to-unit physical interactions.

```typescript
interface CollisionSystem {
  checkCollision(entity1: Entity, entity2: Entity): boolean;
  
  resolveCollisions(entities: Entity[]): void;
  
  canPlaceAt(position: Vector2, radius: number, existingEntities: Entity[]): boolean;
}
```

#### 9. Elixir Manager

Handles elixir regeneration and consumption.

```typescript
interface ElixirManager {
  initialize(playerId: PlayerId, startingElixir: number): void;
  
  regenerate(playerId: PlayerId, deltaTime: number, isOvertime: boolean): void;
  
  consume(playerId: PlayerId, amount: number): boolean;
  
  getElixir(playerId: PlayerId): number;
  
  getMaxElixir(): number; // Always 10
}
```

#### 10. Matchmaking System

Pairs players for battles.

```typescript
interface MatchmakingSystem {
  joinQueue(player: Player): void;
  
  leaveQueue(playerId: string): void;
  
  findMatch(player: Player, searchDuration: number): Player | null;
  
  createBattle(player1: Player, player2: Player): BattleSession;
}
```

#### 11. Trophy System

Manages player rankings and progression.

```typescript
interface TrophySystem {
  awardTrophies(winnerId: string, loserId: string): TrophyChange;
  
  getTrophyCount(playerId: string): number;
  
  getArena(trophyCount: number): Arena;
  
  unlockArena(playerId: string, arena: Arena): void;
}

interface TrophyChange {
  winnerGain: number;
  loserLoss: number;
}
```

#### 12. Replay System

Records and plays back battles.

```typescript
interface ReplaySystem {
  recordAction(battleId: string, timestamp: number, action: GameAction): void;
  
  saveReplay(battleId: string, metadata: ReplayMetadata): void;
  
  loadReplay(replayId: string): ReplayData;
  
  playReplay(replayData: ReplayData, speed: number): void;
}

interface ReplayData {
  battleId: string;
  players: [Player, Player];
  actions: TimestampedAction[];
  result: BattleResult;
  duration: number;
}
```

## Data Models

### Core Entities

#### Entity

Base class for all game objects on the battlefield.

```typescript
interface Entity {
  id: EntityId;
  type: EntityType; // TROOP | BUILDING | TOWER | PROJECTILE
  owner: PlayerId;
  position: Vector2;
  health: number;
  maxHealth: number;
  radius: number; // for collision
  
  // Combat properties
  damage: number;
  attackSpeed: number;
  range: number;
  targetType: TargetType;
  
  // State
  currentTarget: EntityId | null;
  isAlive: boolean;
  spawnTime: number;
}
```

#### Troop

Mobile combat unit.

```typescript
interface Troop extends Entity {
  type: EntityType.TROOP;
  movementSpeed: number;
  currentPath: Vector2[];
  targetingPriority: TargetingPriority;
}
```

#### Building

Stationary structure with lifetime.

```typescript
interface Building extends Entity {
  type: EntityType.BUILDING;
  lifetime: number;
  remainingLifetime: number;
  spawnInterval?: number; // for spawner buildings
}
```

#### Tower

Defensive structure (Princess or King Tower).

```typescript
interface Tower extends Entity {
  type: EntityType.TOWER;
  towerType: 'KING' | 'PRINCESS_LEFT' | 'PRINCESS_RIGHT';
  isDestroyed: boolean;
}
```

### Battle State

```typescript
interface BattleState {
  battleId: string;
  players: [PlayerBattleState, PlayerBattleState];
  entities: Entity[];
  timer: number; // seconds remaining
  isOvertime: boolean;
  winner: PlayerId | null;
  arena: Arena;
}

interface PlayerBattleState {
  playerId: string;
  elixir: number;
  deck: Card[];
  hand: Card[]; // 4 cards
  nextCardIndex: number;
  towers: {
    king: Tower;
    princessLeft: Tower;
    princessRight: Tower;
  };
  trophies: number;
}
```

### Arena

```typescript
interface Arena {
  id: string;
  name: string;
  trophyRequirement: number;
  dimensions: { width: number; height: number };
  
  // Deployment zones (expand when princess tower destroyed)
  player1DeploymentZone: Zone;
  player2DeploymentZone: Zone;
  
  // Tower positions
  towerPositions: {
    player1: { king: Vector2; princessLeft: Vector2; princessRight: Vector2 };
    player2: { king: Vector2; princessLeft: Vector2; princessRight: Vector2 };
  };
  
  unlockedCards: string[]; // Cards available in this arena
}

interface Zone {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}
```

### Game Commands

```typescript
type GameCommand = 
  | { type: 'DEPLOY_CARD'; cardId: string; position: Vector2 }
  | { type: 'EMOTE'; emoteId: string }
  | { type: 'FORFEIT' };

interface CommandResult {
  success: boolean;
  error?: string;
  stateUpdate?: Partial<BattleState>;
}
```

### Player Profile

```typescript
interface Player {
  id: string;
  username: string;
  trophies: number;
  currentArena: Arena;
  
  // Card collection
  ownedCards: Map<string, OwnedCard>;
  activeDeck: Card[];
  
  // Progression
  level: number;
  experience: number;
  gold: number;
  
  // Chests
  chestSlots: (Chest | null)[]; // Max 4
  
  // Stats
  wins: number;
  losses: number;
  draws: number;
}

interface OwnedCard {
  cardId: string;
  level: number; // 1-14
  count: number; // duplicates for upgrading
}
```

### Chest System

```typescript
interface Chest {
  type: ChestType;
  unlockTime: number | null; // null if not started
  rewards: ChestReward[];
}

enum ChestType {
  WOODEN,
  SILVER,
  GOLDEN,
  MAGICAL,
  LEGENDARY
}

interface ChestReward {
  cards: CardReward[];
  gold: number;
}

interface CardReward {
  cardId: string;
  count: number;
}
```

### Network Messages

```typescript
// Client -> Server
type ClientMessage =
  | { type: 'JOIN_MATCHMAKING' }
  | { type: 'LEAVE_MATCHMAKING' }
  | { type: 'GAME_COMMAND'; battleId: string; command: GameCommand }
  | { type: 'LOAD_REPLAY'; replayId: string };

// Server -> Client
type ServerMessage =
  | { type: 'MATCHMAKING_STATUS'; status: 'SEARCHING' | 'FOUND' }
  | { type: 'BATTLE_START'; battleState: BattleState }
  | { type: 'STATE_UPDATE'; battleId: string; update: StateUpdate }
  | { type: 'BATTLE_END'; result: BattleResult }
  | { type: 'ERROR'; message: string };

interface StateUpdate {
  timestamp: number;
  entities: Entity[];
  player1Elixir: number;
  player2Elixir: number;
  timer: number;
  events: GameEvent[];
}

type GameEvent =
  | { type: 'ENTITY_SPAWNED'; entity: Entity }
  | { type: 'ENTITY_DIED'; entityId: EntityId }
  | { type: 'TOWER_DESTROYED'; towerId: EntityId }
  | { type: 'DAMAGE_DEALT'; targetId: EntityId; damage: number };
```


## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

After analyzing all acceptance criteria and performing property reflection to eliminate redundancies, the following properties capture the essential correctness requirements of the system:

### Property 1: Arena Tower Configuration

*For any* initialized arena, it must contain exactly 3 towers per player: 1 King Tower and 2 Princess Towers (left and right).

**Validates: Requirements 1.1**

### Property 2: Arena Symmetry

*For any* arena, the two player halves must be symmetric (mirrored geometry and tower positions).

**Validates: Requirements 1.2**

### Property 3: Deployment Zone Expansion

*For any* arena where a Princess Tower is destroyed, the winning player's deployment zone must expand into enemy territory.

**Validates: Requirements 1.4**

### Property 4: Elixir Maximum Capacity

*For any* elixir state during a battle, the elixir value must never exceed 10.

**Validates: Requirements 2.3**

### Property 5: Elixir Regeneration Rate

*For any* active battle in normal time, elixir must regenerate at exactly 1 elixir per 2.8 seconds, and during overtime at 2 elixir per 2.8 seconds.

**Validates: Requirements 2.2, 2.4**

### Property 6: Elixir Consumption on Deployment

*For any* successful card deployment, the player's elixir must decrease by exactly the card's elixir cost.

**Validates: Requirements 2.5**

### Property 7: Card Hand Size Invariant

*For any* battle state after initialization, each player's hand must contain exactly 4 cards.

**Validates: Requirements 3.1, 3.2**

### Property 8: Card Cycle Progression

*For any* card deployment, the deployed card must be replaced by the next card in the deck cycle, maintaining hand size of 4.

**Validates: Requirements 3.2**

### Property 9: Valid Deployment Spawns Unit

*For any* card deployment with sufficient elixir and valid position, a corresponding unit must spawn on the battlefield.

**Validates: Requirements 3.4**

### Property 10: Insufficient Elixir Rejection

*For any* deployment attempt where the player's current elixir is less than the card's cost, the deployment must be rejected.

**Validates: Requirements 3.5**

### Property 11: Invalid Position Rejection

*For any* deployment attempt outside the player's deployment zone, the deployment must be rejected.

**Validates: Requirements 3.6**

### Property 12: Troop Pathfinding Initialization

*For any* deployed troop, a path must be calculated toward the nearest enemy tower or troop.

**Validates: Requirements 4.1**

### Property 13: Troop Death Removal

*For any* troop whose health reaches zero, the troop must be removed from the battlefield.

**Validates: Requirements 4.5**

### Property 14: Collision Prevention

*For any* two troops on the battlefield, they must not occupy overlapping positions (collision detection must prevent overlap).

**Validates: Requirements 4.6**

### Property 15: Tower Targeting in Range

*For any* enemy troop that enters a tower's attack range, the tower must select that troop as a target.

**Validates: Requirements 5.1**

### Property 16: King Tower Destruction Ends Match

*For any* King Tower whose health reaches zero, the match must end immediately with the attacker declared as winner.

**Validates: Requirements 5.4, 7.1**

### Property 17: Tower Prioritizes Troops Over Buildings

*For any* tower with both troops and buildings in attack range, the tower must target troops before buildings.

**Validates: Requirements 5.5**

### Property 18: Building Placement at Specified Location

*For any* deployed building card, the building must appear at the exact specified position.

**Validates: Requirements 6.1**

### Property 19: Building Position Invariant

*For any* active building, its position must remain constant throughout its lifetime (buildings are stationary).

**Validates: Requirements 6.2**

### Property 20: Building Lifetime Expiration

*For any* building whose lifetime reaches zero or health reaches zero, the building must be removed from the battlefield.

**Validates: Requirements 6.4**

### Property 21: Building Overlap Rejection

*For any* building placement attempt at a location where another building exists, the placement must be rejected.

**Validates: Requirements 6.5**

### Property 22: Tower Count Win Condition

*For any* battle where the timer reaches zero and one player has destroyed more towers, that player must be declared the winner.

**Validates: Requirements 7.2, 7.3**

### Property 23: Overtime Trigger on Tie

*For any* battle where the timer reaches zero and both players have destroyed equal numbers of towers, the battle must enter overtime.

**Validates: Requirements 7.4**

### Property 24: Overtime Immediate Win

*For any* battle in overtime, when any tower is destroyed, the match must end immediately with the destroyer as winner.

**Validates: Requirements 7.5**

### Property 25: Deck Size Constraint

*For any* valid deck, it must contain exactly 8 cards.

**Validates: Requirements 8.3, 8.4**

### Property 26: Deck Persistence Round Trip

*For any* deck configuration that is saved, loading it back must produce an equivalent deck with the same 8 cards.

**Validates: Requirements 8.5**

### Property 27: Card Level Range

*For any* card, its level must be between 1 and 14 inclusive.

**Validates: Requirements 9.1**

### Property 28: Card Level Stat Scaling

*For any* card that levels up, its stats (health, damage) must increase by the defined percentage for that level.

**Validates: Requirements 9.2**

### Property 29: Upgrade Requires Sufficient Resources

*For any* card upgrade attempt, it must only succeed if the player has sufficient duplicate cards and gold.

**Validates: Requirements 9.3, 9.4**

### Property 30: Matchmaking Trophy Range

*For any* matchmaking search, opponents must be searched within a trophy range starting at ±50 trophies.

**Validates: Requirements 10.1, 10.2**

### Property 31: Matchmaking Range Expansion

*For any* matchmaking search that exceeds 5 seconds without finding an opponent, the search range must expand by 50 trophies.

**Validates: Requirements 10.3**

### Property 32: No Consecutive Rematches

*For any* two consecutive matches for a player, the opponents must be different players.

**Validates: Requirements 10.5**

### Property 33: Trophy Non-Negativity

*For any* player's trophy count, it must never be negative (minimum value is 0).

**Validates: Requirements 11.3**

### Property 34: Arena Unlock at Threshold

*For any* player whose trophy count reaches an arena threshold, that arena must be unlocked with its associated cards.

**Validates: Requirements 11.4**

### Property 35: Server Authority on Desync

*For any* detected desynchronization between client and server, the server state must be used as the authoritative state.

**Validates: Requirements 12.4**

### Property 36: Card Statistics Completeness

*For any* card, it must define all required base statistics: elixir cost, health, damage, attack speed, movement speed, range, and targeting type.

**Validates: Requirements 13.1**

### Property 37: Card Rarity Validity

*For any* card, its rarity must be one of: Common, Rare, Epic, or Legendary.

**Validates: Requirements 13.2**

### Property 38: Card Type Validity

*For any* card, its type must be one of: Troop, Spell, or Building.

**Validates: Requirements 13.3**

### Property 39: Troop-Specific Properties

*For any* card of type Troop, it must specify movement speed and targeting priority (ground, air, or both).

**Validates: Requirements 13.4**

### Property 40: Building-Specific Properties

*For any* card of type Building, it must specify lifetime duration.

**Validates: Requirements 13.5**

### Property 41: Chest Slot Limit

*For any* player's chest collection, it must not exceed 4 unopened chests.

**Validates: Requirements 15.2**

### Property 42: Chest Rewards Match Type

*For any* chest opening, the revealed cards and gold must match the reward table for that chest type.

**Validates: Requirements 15.3**

### Property 43: Chest Tier Reward Ordering

*For any* two chest types where one is higher tier, the higher tier chest must provide greater or equal rewards.

**Validates: Requirements 15.4**

### Property 44: Full Chest Slot Blocks Awards

*For any* player with 4 unopened chests, winning a battle must not add additional chests until a slot is freed.

**Validates: Requirements 15.5**

### Property 45: Ground Troop Ignores Air

*For any* troop that targets only ground units, air units must not be selected as targets.

**Validates: Requirements 16.1**

### Property 46: Air Targeting Priority

*For any* troop that targets air units, when both air and ground targets are available, air units must be prioritized.

**Validates: Requirements 16.2**

### Property 47: Building Targeting Priority

*For any* troop that targets buildings, when both buildings and troops are available, buildings must be prioritized.

**Validates: Requirements 16.3**

### Property 48: Nearest Enemy Default Targeting

*For any* troop with no specific target preference, the nearest enemy must be selected as the target.

**Validates: Requirements 16.4**

### Property 49: Retargeting on Target Loss

*For any* unit whose current target is destroyed or moves out of range, the unit must select a new target.

**Validates: Requirements 16.5**

### Property 50: Game State Persistence Round Trip

*For any* player data (card collection, trophies, deck, chests), saving and then loading must produce equivalent data.

**Validates: Requirements 17.1, 17.2, 17.3, 17.4, 17.5**

### Property 51: Replay Action Recording

*For any* battle, all game actions (deployments, attacks, deaths) must be recorded in the replay file.

**Validates: Requirements 18.1**

### Property 52: Replay Storage Limit

*For any* player's replay collection, only the 10 most recent replays must be stored.

**Validates: Requirements 18.2**

### Property 53: Replay Reconstruction Accuracy

*For any* saved replay, playing it back must reconstruct the battle with the same sequence of events and final outcome.

**Validates: Requirements 18.3**

## Error Handling

The system must handle errors gracefully to maintain game integrity and provide clear feedback:

### Deployment Errors

**Invalid Elixir**: When a player attempts to deploy a card without sufficient elixir, the system must:
- Reject the deployment command
- Return error code `INSUFFICIENT_ELIXIR`
- Maintain current game state unchanged
- Optionally shake the card UI to indicate rejection

**Invalid Position**: When a player attempts to deploy outside their deployment zone, the system must:
- Reject the deployment command
- Return error code `INVALID_POSITION`
- Highlight valid deployment zones
- Maintain current game state unchanged

**Building Overlap**: When a player attempts to place a building where one already exists, the system must:
- Reject the deployment command
- Return error code `BUILDING_OVERLAP`
- Indicate the conflicting building location
- Maintain current game state unchanged

### Network Errors

**Connection Loss**: When a player's connection is lost, the system must:
- Pause the battle for the disconnected player
- Continue simulation on server
- Wait 30 seconds for reconnection
- If reconnection succeeds: synchronize state and resume
- If timeout expires: declare forfeit and award victory to opponent

**Desynchronization**: When client and server states diverge, the system must:
- Detect the desync through state hash comparison
- Log the discrepancy for debugging
- Force client to accept server's authoritative state
- Resume with synchronized state

**Message Loss**: When network messages are lost, the system must:
- Use sequence numbers to detect gaps
- Request retransmission of missing messages
- Buffer out-of-order messages
- Apply messages in correct order

### Data Persistence Errors

**Save Failure**: When saving player data fails, the system must:
- Retry the save operation up to 3 times
- Log the error with context
- If all retries fail: notify player of save failure
- Prevent game exit until save succeeds or player acknowledges risk

**Load Failure**: When loading player data fails, the system must:
- Attempt to load from backup if available
- If backup fails: create new player profile
- Log the error for investigation
- Notify player of data recovery attempt

**Corrupted Data**: When loaded data fails validation, the system must:
- Attempt to repair common corruption patterns
- If repair fails: revert to last known good state
- If no good state: initialize with defaults
- Log corruption details for analysis

### Game Logic Errors

**Invalid State**: When the game reaches an impossible state, the system must:
- Log the full state for debugging
- Attempt to recover by resetting to last valid checkpoint
- If recovery fails: end the match as a draw
- Award no trophies or penalties

**Infinite Loop Detection**: When pathfinding or targeting enters an infinite loop, the system must:
- Detect the loop through iteration counting
- Break the loop by forcing a random valid action
- Log the occurrence for bug fixing
- Continue game execution

### Matchmaking Errors

**No Opponents Available**: When no suitable opponent is found after maximum search time, the system must:
- Notify player of search failure
- Offer to retry with expanded criteria
- Return player to main menu
- Do not penalize player

**Match Creation Failure**: When battle initialization fails, the system must:
- Notify both players of the failure
- Return both to matchmaking queue
- Do not consume entry fees or chest slots
- Log the failure for investigation

## Testing Strategy

The testing strategy employs a dual approach combining unit tests for specific scenarios and property-based tests for comprehensive coverage.

### Property-Based Testing

Property-based testing will be implemented using **fast-check** (for TypeScript/JavaScript) to validate universal properties across randomized inputs. Each property test will:

- Run a minimum of 100 iterations with randomly generated inputs
- Reference the corresponding design property in a comment tag
- Use the format: `// Feature: clash-royale-game, Property {N}: {property text}`

**Example Property Test Structure**:

```typescript
import fc from 'fast-check';

// Feature: clash-royale-game, Property 4: Elixir Maximum Capacity
test('elixir never exceeds maximum capacity', () => {
  fc.assert(
    fc.property(
      fc.record({
        currentElixir: fc.integer({ min: 0, max: 10 }),
        regenAmount: fc.float({ min: 0, max: 5 }),
        deploymentCost: fc.integer({ min: 0, max: 10 })
      }),
      ({ currentElixir, regenAmount, deploymentCost }) => {
        const elixirManager = new ElixirManager();
        elixirManager.setElixir(currentElixir);
        elixirManager.regenerate(regenAmount);
        
        expect(elixirManager.getElixir()).toBeLessThanOrEqual(10);
      }
    ),
    { numRuns: 100 }
  );
});
```

**Key Property Test Categories**:

1. **Resource Management** (Properties 4-6): Elixir constraints, regeneration rates, consumption
2. **Card System** (Properties 7-11, 25-29): Hand management, deployment validation, deck constraints, upgrades
3. **Combat System** (Properties 12-17): Pathfinding, targeting, collision, tower behavior
4. **Building System** (Properties 18-21): Placement, stationarity, lifetime, overlap prevention
5. **Win Conditions** (Properties 16, 22-24): Tower destruction, timer expiry, overtime
6. **Matchmaking** (Properties 30-32): Trophy ranges, search expansion, rematch prevention
7. **Progression** (Properties 33-34): Trophy bounds, arena unlocks
8. **Data Integrity** (Properties 36-40, 50): Card statistics, persistence round trips
9. **Reward System** (Properties 41-44): Chest limits, reward distribution
10. **Targeting Logic** (Properties 45-49): Target filtering, priority, retargeting
11. **Replay System** (Properties 51-53): Recording, storage limits, reconstruction

### Unit Testing

Unit tests will focus on specific examples, edge cases, and integration points that complement property tests:

**Specific Examples**:
- Battle initialization with 5 elixir (Requirement 2.1)
- Overtime draw after 3 minutes (Requirement 7.6)
- Disconnect forfeit after 30 seconds (Requirement 12.5)

**Edge Cases**:
- Deploying card with exactly sufficient elixir
- Tower destruction at exactly timer expiry
- Simultaneous King Tower destruction (should not occur, but test handling)
- Empty deck scenario (should not occur, but test validation)
- Maximum level card upgrade attempt (should be rejected)

**Integration Tests**:
- Full battle flow: matchmaking → battle → resolution → rewards
- Card deployment → spawn → movement → combat → death
- Chest earning → storage → opening → collection update
- Save → exit → load → verify state restoration

**Component Tests**:
- PathFindingSystem: Specific obstacle avoidance scenarios
- TargetingSystem: Priority resolution with mixed target types
- CollisionSystem: Specific collision resolution cases
- ElixirManager: Regeneration timing accuracy
- CardCollection: Deck validation rules

### Test Coverage Goals

- **Property Tests**: 100% coverage of all 53 correctness properties
- **Unit Tests**: 90%+ code coverage of game logic components
- **Integration Tests**: All critical user flows (matchmaking, battle, progression)
- **Performance Tests**: Network latency, frame rate, memory usage under load
- **Replay Tests**: Determinism verification (same inputs → same outputs)

### Testing Tools

- **Property Testing**: fast-check (JavaScript/TypeScript)
- **Unit Testing**: Jest or Vitest
- **Integration Testing**: Playwright or Cypress (for client), Supertest (for server)
- **Performance Testing**: k6 or Artillery
- **Mocking**: Mock Service Worker (MSW) for network, in-memory database for persistence

### Continuous Testing

- All tests run on every commit via CI/CD pipeline
- Property tests run with fixed seed for reproducibility
- Failed property tests report the minimal failing case (shrinking)
- Replay tests verify determinism by comparing state hashes
- Performance tests run nightly to detect regressions

