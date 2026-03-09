# Client-Server Integration Guide

This document describes how the client and server systems are wired together in the Clash Royale game clone.

## Architecture Overview

The game follows a client-server architecture with the following key components:

### Server Side
- **WebSocketServer**: Handles WebSocket connections and message routing
- **GameCoordinator**: Coordinates game sessions and state synchronization
- **GameEngine**: Manages battle simulation and game logic
- **MatchmakingSystem**: Pairs players for battles

### Client Side
- **GameClient**: Main client application that integrates all subsystems
- **WebSocketClient**: Handles network communication with server
- **BattlefieldRenderer**: Renders the game battlefield
- **UIComponents**: Manages user interface elements
- **VisualEffects**: Handles visual effects and animations
- **AudioSystem**: Manages sound effects and music

## Complete Flow

### 1. Server Startup

```typescript
import { GameServer } from './network/ServerExample.js';

// Create and start server
const server = new GameServer(8080);
server.start();
```

The server initializes:
- WebSocket server on specified port
- Game engine for battle simulation
- Game coordinator for state synchronization (20Hz)
- Matchmaking system with default arena

### 2. Client Creation

```typescript
import { GameClient } from './client/GameClient.js';
import { CanvasRenderContext } from './rendering/CanvasRenderContext.js';
import { CanvasUIContext } from './ui/CanvasUIContext.js';
import { CanvasEffectContext } from './effects/CanvasEffectContext.js';
import { WebAudioContext } from './audio/WebAudioContext.js';

// Create rendering contexts
const canvas = document.getElementById('game-canvas');
const renderContext = new CanvasRenderContext(canvas);
const uiContext = new CanvasUIContext(canvas);
const effectContext = new CanvasEffectContext(canvas);
const audioContext = new WebAudioContext();

// Create client
const client = new GameClient({
  serverUrl: 'ws://localhost:8080',
  playerId: 'player1',
  renderContext,
  uiContext,
  effectContext,
  audioContext,
  enablePrediction: true
});
```

### 3. Connection

```typescript
// Connect to server
await client.connect();

// Set player deck
const deck = createPlayerDeck(); // 8 cards
client.setDeck(deck);
```

### 4. Matchmaking

```typescript
// Join matchmaking queue
client.joinMatchmaking();

// Server automatically matches players with similar trophy counts
// When match is found, both clients receive BATTLE_START message
```

### 5. Battle Flow

Once matched, the battle proceeds automatically:

1. **Initialization**
   - Server creates battle session via GameEngine
   - GameCoordinator starts update loop (20Hz)
   - Clients receive initial battle state
   - Clients start render loop

2. **Gameplay Loop**
   - Players deploy cards via UI
   - Client sends DEPLOY_CARD commands to server
   - Server validates and executes commands
   - GameEngine updates battle simulation
   - GameCoordinator broadcasts state updates
   - Clients render updated state

3. **State Synchronization**
   - Server sends state updates at 20Hz
   - Updates include: entities, elixir, timer, events
   - Client applies updates to local state
   - Client-side prediction reconciles with server state

4. **Visual and Audio Feedback**
   - Game events trigger effects and sounds
   - Entity spawned → spawn effect + deploy sound
   - Entity died → death effect + death sound
   - Tower destroyed → destruction effect + destruction sound
   - Damage dealt → damage numbers + attack sound

5. **Battle Resolution**
   - King Tower destroyed → immediate win
   - Timer expires → compare tower counts
   - Tie → overtime mode
   - Forfeit → opponent wins
   - Disconnect (30s) → opponent wins

6. **Rewards**
   - Winner receives trophies and chest
   - Loser loses trophies (minimum 0)
   - Both clients receive BATTLE_END message
   - Clients display results and rewards

### 6. Cleanup

```typescript
// Disconnect client
client.disconnect();

// Stop server
await server.stop();
```

## Integration Points

### Client → Server Messages

```typescript
type ClientMessage =
  | { type: 'JOIN_MATCHMAKING' }
  | { type: 'LEAVE_MATCHMAKING' }
  | { type: 'GAME_COMMAND'; battleId: string; command: GameCommand }
  | { type: 'LOAD_REPLAY'; replayId: string };
```

### Server → Client Messages

```typescript
type ServerMessage =
  | { type: 'MATCHMAKING_STATUS'; status: 'SEARCHING' | 'FOUND' }
  | { type: 'BATTLE_START'; battleState: BattleState }
  | { type: 'STATE_UPDATE'; battleId: string; update: StateUpdate }
  | { type: 'BATTLE_END'; result: BattleResult }
  | { type: 'ERROR'; message: string };
```

### Game Commands

```typescript
type GameCommand =
  | { type: 'DEPLOY_CARD'; cardId: string; position: Vector2 }
  | { type: 'EMOTE'; emoteId: string }
  | { type: 'FORFEIT' };
```

## Key Features

### Server-Authoritative Design
- All game logic executes on server
- Clients send input commands only
- Server validates all actions
- Prevents cheating

### Client-Side Prediction
- Client predicts local actions immediately
- Provides responsive feel
- Reconciles with server state
- Handles network latency

### State Synchronization
- 20Hz update rate (50ms intervals)
- Delta compression for efficiency
- Event-based updates for important actions
- Deterministic simulation for replays

### Error Handling
- Connection loss → 30s reconnect window
- Desynchronization → server state authority
- Invalid commands → rejected with error
- Network errors → automatic reconnection

## Testing

### Unit Tests
Test individual components in isolation:
```bash
npm test -- src/client/GameClient.test.ts
npm test -- src/network/WebSocketServer.test.ts
```

### Integration Tests
Test component interactions:
```bash
npm test -- src/integration/ClientServerWiring.test.ts
npm test -- src/integration/FullFlow.test.ts
```

### Full Flow Test
Test complete matchmaking → battle → rewards flow:
```bash
npm test -- src/integration/FullFlow.test.ts
```

## Example Usage

See `src/examples/CompleteGame.ts` for a complete example demonstrating:
- Server startup
- Client creation with all subsystems
- Connection and matchmaking
- Battle gameplay
- Cleanup

Run the example:
```bash
npm run build
node dist/examples/CompleteGame.js
```

## Troubleshooting

### Connection Issues
- Verify server is running on correct port
- Check firewall settings
- Ensure WebSocket protocol (ws://) is used

### Synchronization Issues
- Check network latency
- Verify update rate (20Hz)
- Enable client-side prediction
- Check for packet loss

### Performance Issues
- Reduce render complexity
- Optimize entity count
- Use object pooling
- Profile with browser dev tools

## Next Steps

To extend the integration:

1. **Add More UI Features**
   - Implement full UI event handlers
   - Add touch/mouse input handling
   - Create menu screens

2. **Enhance Visual Effects**
   - Add particle systems
   - Implement screen shake
   - Add camera effects

3. **Improve Audio**
   - Add spatial audio
   - Implement audio mixing
   - Add music tracks

4. **Add Persistence**
   - Save player progress
   - Store match history
   - Implement replay system

5. **Optimize Network**
   - Implement delta compression
   - Add lag compensation
   - Optimize message size

## References

- [WebSocket API](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket)
- [Canvas API](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API)
- [Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)
- [Game Networking](https://gafferongames.com/post/what_every_programmer_needs_to_know_about_game_networking/)
