/**
 * Complete Game Example
 * 
 * Demonstrates the full integration of client and server systems.
 * This example shows how to:
 * 1. Start a game server
 * 2. Create game clients with rendering, UI, effects, and audio
 * 3. Connect clients to server
 * 4. Go through matchmaking
 * 5. Play a battle
 * 6. Handle battle resolution and rewards
 */

import { GameServer } from '../network/ServerExample.js';
import { GameClient } from '../client/GameClient.js';
import { CanvasRenderContext } from '../rendering/CanvasRenderContext.js';
import { CanvasUIContext } from '../ui/CanvasUIContext.js';
import { CanvasEffectContext } from '../effects/CanvasEffectContext.js';
import { WebAudioContext } from '../audio/WebAudioContext.js';
import { Card } from '../types/card.js';
import { CardType, Rarity, TargetType } from '../types/enums.js';

/**
 * Create a sample deck for testing
 */
function createSampleDeck(): Card[] {
  const knight: Card = {
    id: 'knight',
    name: 'Knight',
    type: CardType.TROOP,
    rarity: Rarity.COMMON,
    elixirCost: 3,
    level: 1,
    stats: {
      health: 1000,
      damage: 100,
      attackSpeed: 1.0,
      range: 1,
      movementSpeed: 1.0,
      targetType: TargetType.GROUND
    }
  };

  const archer: Card = {
    id: 'archer',
    name: 'Archer',
    type: CardType.TROOP,
    rarity: Rarity.COMMON,
    elixirCost: 3,
    level: 1,
    stats: {
      health: 200,
      damage: 50,
      attackSpeed: 1.2,
      range: 5,
      movementSpeed: 1.0,
      targetType: TargetType.BOTH
    }
  };

  const giant: Card = {
    id: 'giant',
    name: 'Giant',
    type: CardType.TROOP,
    rarity: Rarity.RARE,
    elixirCost: 5,
    level: 1,
    stats: {
      health: 3000,
      damage: 200,
      attackSpeed: 1.5,
      range: 1,
      movementSpeed: 0.5,
      targetType: TargetType.BUILDINGS
    }
  };

  const fireball: Card = {
    id: 'fireball',
    name: 'Fireball',
    type: CardType.SPELL,
    rarity: Rarity.RARE,
    elixirCost: 4,
    level: 1,
    stats: {
      damage: 500,
      range: 2.5
    }
  };

  // Return deck of 8 cards
  return [knight, archer, giant, fireball, knight, archer, giant, fireball];
}

/**
 * Example: Complete game setup
 */
export async function runCompleteGameExample(): Promise<void> {
  console.log('=== Complete Game Example ===\n');

  // Step 1: Start game server
  console.log('Step 1: Starting game server...');
  const server = new GameServer(8080);
  server.start();
  console.log('✓ Server started on port 8080\n');

  // Wait for server to be ready
  await new Promise(resolve => setTimeout(resolve, 500));

  // Step 2: Create canvas elements for rendering (in a real app, these would be HTML canvas elements)
  console.log('Step 2: Setting up client rendering contexts...');
  
  // For this example, we'll use mock contexts
  // In a real browser environment, you would create actual canvas elements
  const canvas1 = createMockCanvas();
  const canvas2 = createMockCanvas();

  const renderContext1 = new CanvasRenderContext(canvas1);
  const uiContext1 = new CanvasUIContext(canvas1);
  const effectContext1 = new CanvasEffectContext(canvas1);
  const audioContext1 = new WebAudioContext();

  const renderContext2 = new CanvasRenderContext(canvas2);
  const uiContext2 = new CanvasUIContext(canvas2);
  const effectContext2 = new CanvasEffectContext(canvas2);
  const audioContext2 = new WebAudioContext();

  console.log('✓ Rendering contexts created\n');

  // Step 3: Create game clients
  console.log('Step 3: Creating game clients...');
  
  const client1 = new GameClient({
    serverUrl: 'ws://localhost:8080',
    playerId: 'player1',
    renderContext: renderContext1,
    uiContext: uiContext1,
    effectContext: effectContext1,
    audioContext: audioContext1,
    enablePrediction: true
  });

  const client2 = new GameClient({
    serverUrl: 'ws://localhost:8080',
    playerId: 'player2',
    renderContext: renderContext2,
    uiContext: uiContext2,
    effectContext: effectContext2,
    audioContext: audioContext2,
    enablePrediction: true
  });

  console.log('✓ Clients created\n');

  // Step 4: Set decks
  console.log('Step 4: Setting player decks...');
  const deck1 = createSampleDeck();
  const deck2 = createSampleDeck();

  client1.setDeck(deck1);
  client2.setDeck(deck2);

  console.log('✓ Decks configured\n');

  // Step 5: Connect clients to server
  console.log('Step 5: Connecting clients to server...');
  
  await Promise.all([
    client1.connect(),
    client2.connect()
  ]);

  console.log('✓ Both clients connected\n');

  // Step 6: Join matchmaking
  console.log('Step 6: Joining matchmaking...');
  
  client1.joinMatchmaking();
  client2.joinMatchmaking();

  console.log('✓ Both clients in matchmaking queue\n');

  // Step 7: Wait for battle to start
  console.log('Step 7: Waiting for battle to start...');
  
  await waitForBattle(client1, client2);

  console.log('✓ Battle started!\n');

  // Step 8: Battle is now running
  console.log('Step 8: Battle in progress...');
  console.log('- Clients are rendering the battlefield');
  console.log('- UI is showing elixir, cards, and timer');
  console.log('- Audio is playing battle sounds');
  console.log('- Network is synchronizing state at 20Hz');
  console.log('- Players can deploy cards and play\n');

  // In a real game, the battle would continue until:
  // - A King Tower is destroyed
  // - Time runs out
  // - A player forfeits
  // - A player disconnects

  console.log('Step 9: Battle will continue until completion...');
  console.log('(In this example, we\'ll let it run for a few seconds)\n');

  // Wait a bit to simulate battle
  await new Promise(resolve => setTimeout(resolve, 5000));

  // Step 10: Clean up
  console.log('Step 10: Cleaning up...');
  
  client1.disconnect();
  client2.disconnect();
  await server.stop();

  console.log('✓ Cleanup complete\n');

  console.log('=== Example Complete ===');
  console.log('\nThis example demonstrated:');
  console.log('✓ Server startup and configuration');
  console.log('✓ Client creation with all subsystems (render, UI, effects, audio)');
  console.log('✓ Network connection and communication');
  console.log('✓ Matchmaking system');
  console.log('✓ Battle initialization and state synchronization');
  console.log('✓ Complete integration of all game systems');
}

/**
 * Wait for both clients to be in battle
 */
async function waitForBattle(client1: GameClient, client2: GameClient): Promise<void> {
  const timeout = 10000; // 10 seconds
  const startTime = Date.now();

  while (!client1.isInBattle() || !client2.isInBattle()) {
    if (Date.now() - startTime > timeout) {
      throw new Error('Timeout waiting for battle to start');
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
}

/**
 * Create a mock canvas for testing
 * In a real browser environment, you would use document.createElement('canvas')
 */
function createMockCanvas(): any {
  return {
    width: 800,
    height: 600,
    getContext: () => ({
      clearRect: () => {},
      fillRect: () => {},
      strokeRect: () => {},
      fillText: () => {},
      drawImage: () => {},
      save: () => {},
      restore: () => {},
      translate: () => {},
      rotate: () => {},
      scale: () => {},
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      arc: () => {},
      fill: () => {},
      stroke: () => {},
      // Add other canvas context methods as needed
    })
  };
}

/**
 * Run the example if this file is executed directly
 */
if (require.main === module) {
  runCompleteGameExample()
    .then(() => {
      console.log('\n✅ Example completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Example failed:', error);
      process.exit(1);
    });
}
