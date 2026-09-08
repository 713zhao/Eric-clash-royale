# Implementation Plan: Clash Royale Game Clone

## Overview

This implementation plan breaks down the Clash Royale game clone into discrete, actionable coding tasks. The approach follows a bottom-up strategy: core systems first (data models, game engine), then game mechanics (elixir, cards, combat), followed by networking and UI integration, and finally progression systems.

Each task builds incrementally on previous work, with checkpoints to validate functionality. Property-based tests are included as optional sub-tasks to validate correctness properties from the design document.

## Tasks

- [x] 1. Set up project structure and core data models
  - Create TypeScript project with necessary dependencies (WebSocket library, testing framework)
  - Define core data models: Entity, Troop, Building, Tower, Card, Arena, BattleState
  - Define enums: EntityType, CardType, Rarity, TargetType, TargetingPriority
  - Set up testing framework (Jest or Vitest) with fast-check for property-based testing
  - _Requirements: 1.1, 1.2, 13.1, 13.2, 13.3_

- [x] 2. Implement Arena and Tower system
  - [x] 2.1 Create Arena class with tower positions and deployment zones
    - Implement symmetric arena layout with configurable dimensions
    - Define initial deployment zones for both players
    - Position 3 towers per player (King Tower center, Princess Towers on sides)
    - _Requirements: 1.1, 1.2, 1.3_
  
  - [x]* 2.2 Write property test for Arena Tower Configuration
    - **Property 1: Arena Tower Configuration**
    - **Validates: Requirements 1.1**
  
  - [x]* 2.3 Write property test for Arena Symmetry
    - **Property 2: Arena Symmetry**
    - **Validates: Requirements 1.2**
  
  - [x] 2.4 Implement deployment zone expansion logic
    - Add method to expand deployment zone when Princess Tower is destroyed
    - _Requirements: 1.4_
  
  - [x]* 2.5 Write property test for Deployment Zone Expansion
    - **Property 3: Deployment Zone Expansion**
    - **Validates: Requirements 1.4**

- [x] 3. Implement Elixir Management system
  - [x] 3.1 Create ElixirManager class
    - Initialize elixir at 5 for battle start
    - Implement regeneration logic (1 elixir per 2.8s normal, 2 per 2.8s overtime)
    - Enforce maximum capacity of 10 elixir
    - Implement consumption method with validation
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_
  
  - [x]* 3.2 Write property tests for elixir constraints
    - **Property 4: Elixir Maximum Capacity**
    - **Property 5: Elixir Regeneration Rate**
    - **Property 6: Elixir Consumption on Deployment**
    - **Validates: Requirements 2.2, 2.3, 2.4, 2.5**

- [x] 4. Implement Card System and Card Collection
  - [x] 4.1 Create Card class with all statistics
    - Define Card interface with all required stats (elixir cost, health, damage, attack speed, range, etc.)
    - Implement CardStats interface for type-specific properties
    - Add validation for card statistics completeness
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5_
  
  - [x]* 4.2 Write property tests for card validation
    - **Property 36: Card Statistics Completeness**
    - **Property 37: Card Rarity Validity**
    - **Property 38: Card Type Validity**
    - **Property 39: Troop-Specific Properties**
    - **Property 40: Building-Specific Properties**
    - **Validates: Requirements 13.1, 13.2, 13.3, 13.4, 13.5**
  
  - [x] 4.3 Implement CardCollection class
    - Store player-owned cards with levels
    - Implement deck creation and validation (exactly 8 cards)
    - Add methods to add/remove cards from collection
    - _Requirements: 8.1, 8.2, 8.3, 8.4_
  
  - [x]* 4.4 Write property tests for deck constraints
    - **Property 25: Deck Size Constraint**
    - **Property 26: Deck Persistence Round Trip**
    - **Validates: Requirements 8.3, 8.4, 8.5**
  
  - [x] 4.5 Implement card leveling and upgrade system
    - Add level property (1-14) to cards
    - Implement stat scaling based on level
    - Add upgrade validation (check duplicate cards and gold)
    - _Requirements: 9.1, 9.2, 9.3, 9.4_
  
  - [x]* 4.6 Write property tests for card leveling
    - **Property 27: Card Level Range**
    - **Property 28: Card Level Stat Scaling**
    - **Property 29: Upgrade Requires Sufficient Resources**
    - **Validates: Requirements 9.1, 9.2, 9.3, 9.4**

- [x] 5. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Implement Card Deployment System
  - [x] 6.1 Create DeploymentSystem class
    - Implement deployment validation (elixir check, position check, building overlap check)
    - Add method to execute card deployment and spawn entities
    - Define deployment zones per player
    - _Requirements: 3.3, 3.4, 3.5, 3.6_
  
  - [x]* 6.2 Write property tests for deployment validation
    - **Property 9: Valid Deployment Spawns Unit**
    - **Property 10: Insufficient Elixir Rejection**
    - **Property 11: Invalid Position Rejection**
    - **Property 21: Building Overlap Rejection**
    - **Validates: Requirements 3.4, 3.5, 3.6, 6.5**
  
  - [x] 6.3 Implement card hand and cycle system
    - Initialize hand with 4 random cards from deck
    - Replace deployed card with next card in cycle
    - Maintain hand size invariant of 4 cards
    - _Requirements: 3.1, 3.2_
  
  - [x]* 6.4 Write property tests for card hand management
    - **Property 7: Card Hand Size Invariant**
    - **Property 8: Card Cycle Progression**
    - **Validates: Requirements 3.1, 3.2**

- [x] 7. Implement Collision and Physics System
  - [x] 7.1 Create CollisionSystem class
    - Implement collision detection between entities (circle-circle collision)
    - Add method to check if position is valid for placement
    - Implement collision resolution to prevent overlap
    - _Requirements: 4.6_
  
  - [x]* 7.2 Write property test for collision prevention
    - **Property 14: Collision Prevention**
    - **Validates: Requirements 4.6**

- [x] 8. Implement Targeting System
  - [x] 8.1 Create TargetingSystem class
    - Implement target selection based on targeting priority
    - Add validation for valid targets (range, target type)
    - Implement retargeting when target is lost
    - Handle ground/air/building targeting logic
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5_
  
  - [x]* 8.2 Write property tests for targeting logic
    - **Property 45: Ground Troop Ignores Air**
    - **Property 46: Air Targeting Priority**
    - **Property 47: Building Targeting Priority**
    - **Property 48: Nearest Enemy Default Targeting**
    - **Property 49: Retargeting on Target Loss**
    - **Validates: Requirements 16.1, 16.2, 16.3, 16.4, 16.5**

- [x] 9. Implement Path Finding System
  - [x] 9.1 Create PathFindingSystem class
    - Implement A* or similar pathfinding algorithm
    - Calculate initial path from spawn to nearest enemy tower
    - Update paths dynamically to avoid obstacles
    - _Requirements: 4.1, 4.2_
  
  - [x]* 9.2 Write property test for pathfinding initialization
    - **Property 12: Troop Pathfinding Initialization**
    - **Validates: Requirements 4.1**

- [x] 10. Implement Combat System
  - [x] 10.1 Create CombatSystem class
    - Implement attack execution with damage calculation
    - Apply damage to target entities
    - Handle entity death and removal from battlefield
    - Track attack timing based on attack speed
    - _Requirements: 4.3, 4.4, 4.5, 5.2_
  
  - [x]* 10.2 Write property test for troop death removal
    - **Property 13: Troop Death Removal**
    - **Validates: Requirements 4.5**
  
  - [x] 10.3 Implement tower combat behavior
    - Add tower targeting logic (prioritize troops over buildings)
    - Implement tower attack execution
    - Handle tower destruction
    - _Requirements: 5.1, 5.3, 5.5_
  
  - [x]* 10.4 Write property tests for tower behavior
    - **Property 15: Tower Targeting in Range**
    - **Property 17: Tower Prioritizes Troops Over Buildings**
    - **Validates: Requirements 5.1, 5.5**

- [x] 11. Implement Building System
  - [x] 11.1 Create building placement and lifecycle logic
    - Implement building placement at specified position
    - Add lifetime countdown mechanism
    - Remove building when lifetime expires or health reaches zero
    - Ensure buildings remain stationary
    - _Requirements: 6.1, 6.2, 6.3, 6.4_
  
  - [x]* 11.2 Write property tests for building behavior
    - **Property 18: Building Placement at Specified Location**
    - **Property 19: Building Position Invariant**
    - **Property 20: Building Lifetime Expiration**
    - **Validates: Requirements 6.1, 6.2, 6.4**

- [x] 12. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 13. Implement Battle Simulator and Game Engine
  - [x] 13.1 Create BattleSimulator class
    - Implement fixed timestep game loop (50ms/20Hz)
    - Manage entity spawning and removal
    - Integrate ElixirManager for both players
    - Track battle timer and overtime state
    - _Requirements: 2.1, 2.2, 2.4, 7.4, 7.6_
  
  - [x] 13.2 Integrate all subsystems into BattleSimulator
    - Wire DeploymentSystem, CombatSystem, TargetingSystem, PathFindingSystem, CollisionSystem
    - Implement tick() method to update all systems each frame
    - Handle entity lifecycle (spawn, update, death)
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6_
  
  - [x] 13.3 Implement win condition evaluation
    - Check for King Tower destruction (immediate win)
    - Compare tower counts when timer expires
    - Handle overtime trigger and immediate win on tower destruction
    - Handle draw condition after overtime
    - _Requirements: 5.4, 7.1, 7.2, 7.3, 7.4, 7.5, 7.6_
  
  - [ ]* 13.4 Write property tests for win conditions
    - **Property 16: King Tower Destruction Ends Match**
    - **Property 22: Tower Count Win Condition**
    - **Property 23: Overtime Trigger on Tie**
    - **Property 24: Overtime Immediate Win**
    - **Validates: Requirements 5.4, 7.1, 7.2, 7.3, 7.4, 7.5**
  
  - [x] 13.5 Create GameEngine class
    - Implement battle lifecycle methods (initialize, update, end)
    - Add command processing for player actions
    - Provide state query methods
    - Manage multiple concurrent battles
    - _Requirements: 3.4, 3.5, 3.6_

- [x] 14. Implement Trophy and Progression System
  - [x] 14.1 Create TrophySystem class
    - Implement trophy award calculation based on opponent trophy count
    - Enforce trophy non-negativity (minimum 0)
    - Implement arena unlock logic at trophy thresholds
    - _Requirements: 11.1, 11.2, 11.3, 11.4_
  
  - [ ]* 14.2 Write property tests for trophy system
    - **Property 33: Trophy Non-Negativity**
    - **Property 34: Arena Unlock at Threshold**
    - **Validates: Requirements 11.3, 11.4**

- [x] 15. Implement Matchmaking System
  - [x] 15.1 Create MatchmakingSystem class
    - Implement queue management (join, leave)
    - Add opponent search within trophy range (±50 initial)
    - Implement search range expansion after 5 seconds
    - Prevent consecutive rematches
    - Create battle session when match found
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5_
  
  - [ ]* 15.2 Write property tests for matchmaking
    - **Property 30: Matchmaking Trophy Range**
    - **Property 31: Matchmaking Range Expansion**
    - **Property 32: No Consecutive Rematches**
    - **Validates: Requirements 10.1, 10.2, 10.3, 10.5**

- [x] 16. Implement Chest and Reward System
  - [x] 16.1 Create Chest class and reward distribution
    - Define chest types (Wooden, Silver, Golden, Magical, Legendary)
    - Implement reward tables for each chest type
    - Add chest opening logic to reveal cards and gold
    - _Requirements: 15.1, 15.3, 15.4_
  
  - [x] 16.2 Implement chest storage and management
    - Store up to 4 unopened chests per player
    - Award chests on battle win (if slots available)
    - Block chest awards when slots are full
    - _Requirements: 15.2, 15.5_
  
  - [ ]* 16.3 Write property tests for chest system
    - **Property 41: Chest Slot Limit**
    - **Property 42: Chest Rewards Match Type**
    - **Property 43: Chest Tier Reward Ordering**
    - **Property 44: Full Chest Slot Blocks Awards**
    - **Validates: Requirements 15.2, 15.3, 15.4, 15.5**

- [x] 17. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 18. Implement Data Persistence Layer
  - [x] 18.1 Create persistence interfaces and storage layer
    - Define interfaces for saving/loading player data
    - Implement storage for card collection, trophies, deck, chests
    - Add validation for loaded data
    - _Requirements: 17.1, 17.2, 17.3, 17.4, 17.5_
  
  - [ ]* 18.2 Write property test for persistence round trip
    - **Property 50: Game State Persistence Round Trip**
    - **Validates: Requirements 17.1, 17.2, 17.3, 17.4, 17.5**

- [x] 19. Implement Replay System
  - [x] 19.1 Create ReplaySystem class
    - Record all game actions with timestamps during battle
    - Save replay data with metadata (players, result, duration)
    - Implement replay storage (keep 10 most recent)
    - _Requirements: 18.1, 18.2_
  
  - [x] 19.2 Implement replay playback
    - Load replay data from storage
    - Reconstruct battle by replaying actions
    - Support playback speed control (1x, 2x, 4x)
    - _Requirements: 18.3, 18.4_
  
  - [ ]* 19.3 Write property tests for replay system
    - **Property 51: Replay Action Recording**
    - **Property 52: Replay Storage Limit**
    - **Property 53: Replay Reconstruction Accuracy**
    - **Validates: Requirements 18.1, 18.2, 18.3**

- [x] 20. Implement Network Layer (Server-side)
  - [x] 20.1 Create WebSocket server for real-time communication
    - Set up WebSocket server to handle client connections
    - Implement message serialization/deserialization
    - Define ClientMessage and ServerMessage types
    - _Requirements: 12.1, 12.2_
  
  - [x] 20.2 Implement server-authoritative game logic
    - Process client commands on server
    - Broadcast state updates to both clients at 20Hz
    - Implement server as authority for desync resolution
    - _Requirements: 12.2, 12.4_
  
  - [ ]* 20.3 Write property test for server authority
    - **Property 35: Server Authority on Desync**
    - **Validates: Requirements 12.4**
  
  - [x] 20.4 Implement disconnect handling
    - Detect client disconnections
    - Wait 30 seconds for reconnection
    - Declare forfeit if timeout expires
    - _Requirements: 12.5_

- [x] 21. Implement Network Layer (Client-side)
  - [x] 21.1 Create WebSocket client for game communication
    - Connect to server via WebSocket
    - Send player commands to server
    - Receive and process state updates
    - _Requirements: 12.1, 12.2_
  
  - [x] 21.2 Implement client-side prediction and reconciliation
    - Apply local actions immediately for responsiveness
    - Reconcile with server state updates
    - Handle latency compensation
    - _Requirements: 12.3, 12.4_

- [x] 22. Implement UI Rendering Layer (Client)
  - [x] 22.1 Create battlefield rendering engine
    - Render arena with boundaries and terrain
    - Display all entities (troops, buildings, towers) at their positions
    - Render health bars above units and towers
    - _Requirements: 1.5, 14.4_
  
  - [x] 22.2 Implement UI components
    - Create elixir bar with current count and regeneration progress
    - Display card hand (4 cards) with drag-to-deploy interaction
    - Show deployment zone highlighting when card is selected
    - Display battle timer and overtime indicator
    - _Requirements: 3.3, 14.3_
  
  - [x] 22.3 Implement visual feedback effects
    - Display damage numbers above units when hit
    - Play spawn effects when cards are deployed
    - Show tower destruction animations
    - _Requirements: 14.1, 14.2, 14.5_

- [x] 23. Implement Audio System
  - [x] 23.1 Create audio playback system
    - Load and play sound effects for card deployment
    - Play attack sounds for unit attacks
    - Play destruction sounds for tower destruction
    - Play victory/defeat music at battle end
    - _Requirements: 19.1, 19.2, 19.3, 19.4_
  
  - [x] 23.2 Add audio controls
    - Implement volume controls for sound effects and music
    - Allow independent adjustment of SFX and music volume
    - _Requirements: 19.5_

- [x] 24. Integration and end-to-end wiring
  - [x] 24.1 Wire client and server together
    - Connect client UI to network layer
    - Connect server network layer to GameEngine
    - Test full flow: matchmaking → battle → resolution → rewards
    - _Requirements: All_
  
  - [x] 24.2 Implement error handling throughout system
    - Handle deployment errors (insufficient elixir, invalid position, building overlap)
    - Handle network errors (connection loss, desync, message loss)
    - Handle data persistence errors (save/load failures)
    - Implement graceful degradation and user feedback
  
  - [ ]* 24.3 Write integration tests for critical flows
    - Test complete battle flow from matchmaking to rewards
    - Test card deployment → spawn → movement → combat → death
    - Test chest earning → storage → opening → collection update
    - Test save → exit → load → verify state restoration

- [x] 25. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP delivery
- Each task references specific requirements for traceability
- Property-based tests validate universal correctness properties from the design document
- Unit tests and integration tests complement property tests with specific examples and edge cases
- Checkpoints ensure incremental validation at reasonable breaks
- The implementation uses TypeScript as specified in the design document
- All network communication uses WebSocket for real-time gameplay
- The server is authoritative to prevent cheating
- The game loop runs at 20Hz (50ms fixed timestep) for deterministic simulation
