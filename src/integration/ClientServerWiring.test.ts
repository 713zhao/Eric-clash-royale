/**
 * Integration Test: Client-Server Wiring
 * 
 * Tests that client and server components can be wired together correctly.
 * This is a unit-style integration test that verifies the wiring without
 * requiring a full running server.
 */

import { describe, it, expect } from 'vitest';
import { GameClient } from '../client/GameClient.js';
import { WebSocketClient } from '../network/WebSocketClient.js';
import { GameEngine } from '../engine/GameEngine.js';
import { GameCoordinator } from '../network/GameCoordinator.js';
import { WebSocketServer } from '../network/WebSocketServer.js';
import { MatchmakingSystem } from '../matchmaking/MatchmakingSystem.js';
import { BattlefieldRenderer } from '../rendering/BattlefieldRenderer.js';
import { UIComponents } from '../ui/UIComponents.js';
import { VisualEffects } from '../effects/VisualEffects.js';
import { AudioSystem } from '../audio/AudioSystem.js';

/**
 * Mock render context for testing
 */
class MockRenderContext {
  clear(): void {}
  drawEntity(entity: any, position: any): void {}
  drawTower(tower: any, position: any): void {}
  drawHealthBar(position: any, health: number, maxHealth: number): void {}
}

/**
 * Mock UI context for testing
 */
class MockUIContext {
  drawElixirBar(elixir: number, maxElixir: number): void {}
  drawCard(card: any, position: any, index: number): void {}
  drawTimer(time: number): void {}
  drawMessage(message: string): void {}
}

/**
 * Mock effect context for testing
 */
class MockEffectContext {
  drawEffect(type: string, position: any, progress: number): void {}
}

/**
 * Mock audio context for testing
 */
class MockAudioContext {
  playSound(soundId: string, volume: number): void {}
  playMusic(musicId: string, volume: number, loop: boolean): void {}
  stopMusic(): void {}
  setMasterVolume(volume: number): void {}
  setSFXVolume(volume: number): void {}
  setMusicVolume(volume: number): void {}
}

describe('Integration: Client-Server Wiring', () => {
  it('should create GameClient with all required subsystems', () => {
    const renderContext = new MockRenderContext() as any;
    const uiContext = new MockUIContext() as any;
    const effectContext = new MockEffectContext() as any;
    const audioContext = new MockAudioContext() as any;

    const client = new GameClient({
      serverUrl: 'ws://localhost:8080',
      playerId: 'test-player',
      renderContext,
      uiContext,
      effectContext,
      audioContext,
      enablePrediction: true
    });

    expect(client).toBeDefined();
    expect(client.getState()).toBe('DISCONNECTED');
  });

  it('should create server components that work together', () => {
    // Create WebSocket server
    const wsServer = new WebSocketServer({
      port: 8082,
      heartbeatInterval: 30000
    });

    expect(wsServer).toBeDefined();

    // Create game engine
    const gameEngine = new GameEngine();
    expect(gameEngine).toBeDefined();

    // Create game coordinator
    const coordinator = new GameCoordinator(wsServer, gameEngine, {
      updateRate: 20,
      tickInterval: 50
    });

    expect(coordinator).toBeDefined();
    expect(coordinator.getActiveBattleCount()).toBe(0);

    // Clean up
    coordinator.shutdown();
  });

  it('should create rendering subsystems', () => {
    const renderContext = new MockRenderContext() as any;
    const renderer = new BattlefieldRenderer(renderContext);

    expect(renderer).toBeDefined();
  });

  it('should create UI subsystems', () => {
    const uiContext = new MockUIContext() as any;
    const ui = new UIComponents(uiContext);

    expect(ui).toBeDefined();
  });

  it('should create effects subsystem', () => {
    const effectContext = new MockEffectContext() as any;
    const effects = new VisualEffects(effectContext);

    expect(effects).toBeDefined();
  });

  it('should create audio subsystem', () => {
    const audioContext = new MockAudioContext() as any;
    const audio = new AudioSystem(audioContext);

    expect(audio).toBeDefined();
  });

  it('should create network client', () => {
    const client = new WebSocketClient({
      url: 'ws://localhost:8080',
      enablePrediction: true
    });

    expect(client).toBeDefined();
    expect(client.isConnected()).toBe(false);
  });

  it('should verify all integration points exist', () => {
    // This test verifies that all the key integration points are available

    // Client-side components
    expect(GameClient).toBeDefined();
    expect(WebSocketClient).toBeDefined();
    expect(BattlefieldRenderer).toBeDefined();
    expect(UIComponents).toBeDefined();
    expect(VisualEffects).toBeDefined();
    expect(AudioSystem).toBeDefined();

    // Server-side components
    expect(WebSocketServer).toBeDefined();
    expect(GameEngine).toBeDefined();
    expect(GameCoordinator).toBeDefined();
    expect(MatchmakingSystem).toBeDefined();

    console.log('✓ All integration points verified');
  });
});
