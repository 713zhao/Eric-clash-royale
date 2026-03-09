/**
 * ReplaySystem Unit Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { ReplaySystem } from './ReplaySystem.js';
import { InMemoryReplayStorage } from './InMemoryReplayStorage.js';
import { ReplayMetadata } from '../types/replay.js';
import { BattleResult } from '../types/battle.js';
import { GameCommand } from '../types/commands.js';
import { Player } from '../types/player.js';
import { Arena } from '../arena/Arena.js';

describe('ReplaySystem', () => {
  let replaySystem: ReplaySystem;
  let storage: InMemoryReplayStorage;
  let mockPlayers: [Player, Player];
  let mockArena: Arena;

  beforeEach(() => {
    storage = new InMemoryReplayStorage();
    replaySystem = new ReplaySystem(storage);
    
    mockArena = new Arena({
      id: 'arena-1',
      name: 'Test Arena',
      trophyRequirement: 0,
      width: 18,
      height: 32,
      unlockedCards: [],
    });
    
    mockPlayers = [
      {
        id: 'player-1',
        username: 'Player 1',
        trophies: 1000,
        currentArena: mockArena,
        ownedCards: new Map(),
        activeDeck: [],
        level: 1,
        experience: 0,
        gold: 0,
        chestSlots: [null, null, null, null],
        wins: 0,
        losses: 0,
        draws: 0,
      },
      {
        id: 'player-2',
        username: 'Player 2',
        trophies: 1000,
        currentArena: mockArena,
        ownedCards: new Map(),
        activeDeck: [],
        level: 1,
        experience: 0,
        gold: 0,
        chestSlots: [null, null, null, null],
        wins: 0,
        losses: 0,
        draws: 0,
      },
    ];
  });

  describe('Recording', () => {
    it('should start recording a battle', () => {
      const battleId = 'battle-1';
      
      replaySystem.startRecording(battleId);
      
      expect(replaySystem.isRecording(battleId)).toBe(true);
      expect(replaySystem.getRecordedActionCount(battleId)).toBe(0);
    });

    it('should record game actions with timestamps', () => {
      const battleId = 'battle-1';
      const action: GameCommand = {
        type: 'DEPLOY_CARD',
        cardId: 'card-1',
        position: { x: 5, y: 10 },
      };
      
      replaySystem.startRecording(battleId);
      replaySystem.recordAction(battleId, 1000, 'player-1', action);
      replaySystem.recordAction(battleId, 2000, 'player-2', action);
      
      expect(replaySystem.getRecordedActionCount(battleId)).toBe(2);
    });

    it('should throw error when recording action for non-existent battle', () => {
      const action: GameCommand = {
        type: 'DEPLOY_CARD',
        cardId: 'card-1',
        position: { x: 5, y: 10 },
      };
      
      expect(() => {
        replaySystem.recordAction('non-existent', 1000, 'player-1', action);
      }).toThrow('No active recording for battle non-existent');
    });

    it('should record multiple action types', () => {
      const battleId = 'battle-1';
      
      replaySystem.startRecording(battleId);
      
      replaySystem.recordAction(battleId, 1000, 'player-1', {
        type: 'DEPLOY_CARD',
        cardId: 'card-1',
        position: { x: 5, y: 10 },
      });
      
      replaySystem.recordAction(battleId, 2000, 'player-1', {
        type: 'EMOTE',
        emoteId: 'thumbs-up',
      });
      
      replaySystem.recordAction(battleId, 3000, 'player-2', {
        type: 'FORFEIT',
      });
      
      expect(replaySystem.getRecordedActionCount(battleId)).toBe(3);
    });

    it('should cancel recording without saving', () => {
      const battleId = 'battle-1';
      
      replaySystem.startRecording(battleId);
      replaySystem.recordAction(battleId, 1000, 'player-1', {
        type: 'DEPLOY_CARD',
        cardId: 'card-1',
        position: { x: 5, y: 10 },
      });
      
      replaySystem.cancelRecording(battleId);
      
      expect(replaySystem.isRecording(battleId)).toBe(false);
    });
  });

  describe('Saving and Loading', () => {
    it('should save replay with metadata', async () => {
      const battleId = 'battle-1';
      const replayId = 'replay-1';
      
      const metadata: ReplayMetadata = {
        replayId,
        battleId,
        timestamp: Date.now(),
        players: mockPlayers,
      };
      
      const result: BattleResult = {
        battleId,
        winner: 'player-1',
        loser: 'player-2',
        duration: 180,
        towersDestroyed: {
          'player-1': 0,
          'player-2': 1,
        },
      };
      
      replaySystem.startRecording(battleId);
      replaySystem.recordAction(battleId, 1000, 'player-1', {
        type: 'DEPLOY_CARD',
        cardId: 'card-1',
        position: { x: 5, y: 10 },
      });
      
      await replaySystem.saveReplay(battleId, metadata, result, 180);
      
      expect(replaySystem.isRecording(battleId)).toBe(false);
      expect(storage.size()).toBe(1);
    });

    it('should load saved replay', async () => {
      const battleId = 'battle-1';
      const replayId = 'replay-1';
      
      const metadata: ReplayMetadata = {
        replayId,
        battleId,
        timestamp: Date.now(),
        players: mockPlayers,
      };
      
      const result: BattleResult = {
        battleId,
        winner: 'player-1',
        loser: 'player-2',
        duration: 180,
        towersDestroyed: {
          'player-1': 0,
          'player-2': 1,
        },
      };
      
      replaySystem.startRecording(battleId);
      replaySystem.recordAction(battleId, 1000, 'player-1', {
        type: 'DEPLOY_CARD',
        cardId: 'card-1',
        position: { x: 5, y: 10 },
      });
      
      await replaySystem.saveReplay(battleId, metadata, result, 180);
      
      const loaded = await replaySystem.loadReplay(replayId);
      
      expect(loaded).not.toBeNull();
      expect(loaded!.battleId).toBe(battleId);
      expect(loaded!.players).toEqual(mockPlayers);
      expect(loaded!.actions).toHaveLength(1);
      expect(loaded!.result).toEqual(result);
      expect(loaded!.duration).toBe(180);
    });

    it('should return null for non-existent replay', async () => {
      const loaded = await replaySystem.loadReplay('non-existent');
      expect(loaded).toBeNull();
    });

    it('should throw error when saving without recording', async () => {
      const metadata: ReplayMetadata = {
        replayId: 'replay-1',
        battleId: 'battle-1',
        timestamp: Date.now(),
        players: mockPlayers,
      };
      
      const result: BattleResult = {
        battleId: 'battle-1',
        winner: 'player-1',
        loser: 'player-2',
        duration: 180,
        towersDestroyed: {
          'player-1': 0,
          'player-2': 1,
        },
      };
      
      await expect(
        replaySystem.saveReplay('battle-1', metadata, result, 180)
      ).rejects.toThrow('No recording found for battle battle-1');
    });
  });

  describe('Storage Limit', () => {
    it('should keep only 10 most recent replays', async () => {
      // Create 12 replays
      for (let i = 0; i < 12; i++) {
        const battleId = `battle-${i}`;
        const replayId = `replay-${i}`;
        
        const metadata: ReplayMetadata = {
          replayId,
          battleId,
          timestamp: Date.now() + i, // Ensure different timestamps
          players: mockPlayers,
        };
        
        const result: BattleResult = {
          battleId,
          winner: 'player-1',
          loser: 'player-2',
          duration: 180,
          towersDestroyed: {
            'player-1': 0,
            'player-2': 1,
          },
        };
        
        replaySystem.startRecording(battleId);
        await replaySystem.saveReplay(battleId, metadata, result, 180);
        
        // Small delay to ensure different timestamps
        await new Promise(resolve => setTimeout(resolve, 1));
      }
      
      // Should only have 10 replays
      expect(storage.size()).toBe(10);
      
      // Should have the 10 most recent (replay-2 through replay-11)
      const replays = await replaySystem.listReplays();
      expect(replays).toHaveLength(10);
      
      // Oldest replays (replay-0 and replay-1) should be deleted
      const replay0 = await replaySystem.loadReplay('replay-0');
      const replay1 = await replaySystem.loadReplay('replay-1');
      expect(replay0).toBeNull();
      expect(replay1).toBeNull();
      
      // Newest replay should still exist
      const replay11 = await replaySystem.loadReplay('replay-11');
      expect(replay11).not.toBeNull();
    });

    it('should list replays in order (newest first)', async () => {
      // Create 3 replays with delays to ensure different timestamps
      for (let i = 0; i < 3; i++) {
        const battleId = `battle-${i}`;
        const replayId = `replay-${i}`;
        
        const metadata: ReplayMetadata = {
          replayId,
          battleId,
          timestamp: Date.now(),
          players: mockPlayers,
        };
        
        const result: BattleResult = {
          battleId,
          winner: 'player-1',
          loser: 'player-2',
          duration: 180,
          towersDestroyed: {
            'player-1': 0,
            'player-2': 1,
          },
        };
        
        replaySystem.startRecording(battleId);
        await replaySystem.saveReplay(battleId, metadata, result, 180);
        
        // Delay to ensure different timestamps
        await new Promise(resolve => setTimeout(resolve, 10));
      }
      
      const replays = await replaySystem.listReplays();
      
      // Should be in reverse order (newest first)
      expect(replays).toEqual(['replay-2', 'replay-1', 'replay-0']);
    });
  });

  describe('Replay Management', () => {
    it('should delete a specific replay', async () => {
      const battleId = 'battle-1';
      const replayId = 'replay-1';
      
      const metadata: ReplayMetadata = {
        replayId,
        battleId,
        timestamp: Date.now(),
        players: mockPlayers,
      };
      
      const result: BattleResult = {
        battleId,
        winner: 'player-1',
        loser: 'player-2',
        duration: 180,
        towersDestroyed: {
          'player-1': 0,
          'player-2': 1,
        },
      };
      
      replaySystem.startRecording(battleId);
      await replaySystem.saveReplay(battleId, metadata, result, 180);
      
      expect(storage.size()).toBe(1);
      
      await replaySystem.deleteReplay(replayId);
      
      expect(storage.size()).toBe(0);
      
      const loaded = await replaySystem.loadReplay(replayId);
      expect(loaded).toBeNull();
    });

    it('should list all replays', async () => {
      // Create 3 replays
      for (let i = 0; i < 3; i++) {
        const battleId = `battle-${i}`;
        const replayId = `replay-${i}`;
        
        const metadata: ReplayMetadata = {
          replayId,
          battleId,
          timestamp: Date.now(),
          players: mockPlayers,
        };
        
        const result: BattleResult = {
          battleId,
          winner: 'player-1',
          loser: 'player-2',
          duration: 180,
          towersDestroyed: {
            'player-1': 0,
            'player-2': 1,
          },
        };
        
        replaySystem.startRecording(battleId);
        await replaySystem.saveReplay(battleId, metadata, result, 180);
        
        await new Promise(resolve => setTimeout(resolve, 1));
      }
      
      const replays = await replaySystem.listReplays();
      expect(replays).toHaveLength(3);
    });
  });

  describe('Playback', () => {
    it('should start playback and execute actions', async () => {
      const battleId = 'battle-1';
      const replayId = 'replay-1';
      
      const metadata: ReplayMetadata = {
        replayId,
        battleId,
        timestamp: Date.now(),
        players: mockPlayers,
      };
      
      const result: BattleResult = {
        battleId,
        winner: 'player-1',
        loser: 'player-2',
        duration: 3, // 3 seconds
        towersDestroyed: {
          'player-1': 0,
          'player-2': 1,
        },
      };
      
      // Record some actions
      replaySystem.startRecording(battleId);
      replaySystem.recordAction(battleId, 500, 'player-1', {
        type: 'DEPLOY_CARD',
        cardId: 'card-1',
        position: { x: 5, y: 10 },
      });
      replaySystem.recordAction(battleId, 1500, 'player-2', {
        type: 'DEPLOY_CARD',
        cardId: 'card-2',
        position: { x: 10, y: 15 },
      });
      
      await replaySystem.saveReplay(battleId, metadata, result, 3);
      
      // Track executed actions
      const executedActions: Array<{ timestamp: number; playerId: string; action: GameCommand }> = [];
      
      // Start playback
      await replaySystem.startPlayback(replayId, (timestamp, playerId, action) => {
        executedActions.push({ timestamp, playerId, action });
      }, 1);
      
      expect(replaySystem.isPlaying()).toBe(true);
      
      // Wait for playback to process actions
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Stop playback
      replaySystem.stopPlayback();
      
      // Should have executed both actions
      expect(executedActions.length).toBeGreaterThanOrEqual(2);
      expect(executedActions[0].playerId).toBe('player-1');
      expect(executedActions[1].playerId).toBe('player-2');
    });

    it('should support 2x playback speed', async () => {
      const battleId = 'battle-1';
      const replayId = 'replay-1';
      
      const metadata: ReplayMetadata = {
        replayId,
        battleId,
        timestamp: Date.now(),
        players: mockPlayers,
      };
      
      const result: BattleResult = {
        battleId,
        winner: 'player-1',
        loser: 'player-2',
        duration: 2,
        towersDestroyed: {
          'player-1': 0,
          'player-2': 1,
        },
      };
      
      replaySystem.startRecording(battleId);
      replaySystem.recordAction(battleId, 1000, 'player-1', {
        type: 'DEPLOY_CARD',
        cardId: 'card-1',
        position: { x: 5, y: 10 },
      });
      
      await replaySystem.saveReplay(battleId, metadata, result, 2);
      
      const executedActions: Array<{ timestamp: number }> = [];
      
      await replaySystem.startPlayback(replayId, (timestamp) => {
        executedActions.push({ timestamp });
      }, 2);
      
      const state = replaySystem.getPlaybackState();
      expect(state?.speed).toBe(2);
      
      replaySystem.stopPlayback();
    });

    it('should support 4x playback speed', async () => {
      const battleId = 'battle-1';
      const replayId = 'replay-1';
      
      const metadata: ReplayMetadata = {
        replayId,
        battleId,
        timestamp: Date.now(),
        players: mockPlayers,
      };
      
      const result: BattleResult = {
        battleId,
        winner: 'player-1',
        loser: 'player-2',
        duration: 2,
        towersDestroyed: {
          'player-1': 0,
          'player-2': 1,
        },
      };
      
      replaySystem.startRecording(battleId);
      replaySystem.recordAction(battleId, 1000, 'player-1', {
        type: 'DEPLOY_CARD',
        cardId: 'card-1',
        position: { x: 5, y: 10 },
      });
      
      await replaySystem.saveReplay(battleId, metadata, result, 2);
      
      await replaySystem.startPlayback(replayId, () => {}, 4);
      
      const state = replaySystem.getPlaybackState();
      expect(state?.speed).toBe(4);
      
      replaySystem.stopPlayback();
    });

    it('should change playback speed during playback', async () => {
      const battleId = 'battle-1';
      const replayId = 'replay-1';
      
      const metadata: ReplayMetadata = {
        replayId,
        battleId,
        timestamp: Date.now(),
        players: mockPlayers,
      };
      
      const result: BattleResult = {
        battleId,
        winner: 'player-1',
        loser: 'player-2',
        duration: 2,
        towersDestroyed: {
          'player-1': 0,
          'player-2': 1,
        },
      };
      
      replaySystem.startRecording(battleId);
      replaySystem.recordAction(battleId, 1000, 'player-1', {
        type: 'DEPLOY_CARD',
        cardId: 'card-1',
        position: { x: 5, y: 10 },
      });
      
      await replaySystem.saveReplay(battleId, metadata, result, 2);
      
      await replaySystem.startPlayback(replayId, () => {}, 1);
      
      let state = replaySystem.getPlaybackState();
      expect(state?.speed).toBe(1);
      
      replaySystem.setPlaybackSpeed(2);
      
      state = replaySystem.getPlaybackState();
      expect(state?.speed).toBe(2);
      
      replaySystem.setPlaybackSpeed(4);
      
      state = replaySystem.getPlaybackState();
      expect(state?.speed).toBe(4);
      
      replaySystem.stopPlayback();
    });

    it('should reject invalid playback speeds', async () => {
      const battleId = 'battle-1';
      const replayId = 'replay-1';
      
      const metadata: ReplayMetadata = {
        replayId,
        battleId,
        timestamp: Date.now(),
        players: mockPlayers,
      };
      
      const result: BattleResult = {
        battleId,
        winner: 'player-1',
        loser: 'player-2',
        duration: 2,
        towersDestroyed: {
          'player-1': 0,
          'player-2': 1,
        },
      };
      
      replaySystem.startRecording(battleId);
      await replaySystem.saveReplay(battleId, metadata, result, 2);
      
      await expect(
        replaySystem.startPlayback(replayId, () => {}, 3)
      ).rejects.toThrow('Invalid playback speed. Must be 1, 2, or 4');
      
      await replaySystem.startPlayback(replayId, () => {}, 1);
      
      expect(() => {
        replaySystem.setPlaybackSpeed(5);
      }).toThrow('Invalid playback speed. Must be 1, 2, or 4');
      
      replaySystem.stopPlayback();
    });

    it('should pause and resume playback', async () => {
      const battleId = 'battle-1';
      const replayId = 'replay-1';
      
      const metadata: ReplayMetadata = {
        replayId,
        battleId,
        timestamp: Date.now(),
        players: mockPlayers,
      };
      
      const result: BattleResult = {
        battleId,
        winner: 'player-1',
        loser: 'player-2',
        duration: 2,
        towersDestroyed: {
          'player-1': 0,
          'player-2': 1,
        },
      };
      
      replaySystem.startRecording(battleId);
      replaySystem.recordAction(battleId, 1000, 'player-1', {
        type: 'DEPLOY_CARD',
        cardId: 'card-1',
        position: { x: 5, y: 10 },
      });
      
      await replaySystem.saveReplay(battleId, metadata, result, 2);
      
      await replaySystem.startPlayback(replayId, () => {}, 1);
      
      expect(replaySystem.isPlaying()).toBe(true);
      
      replaySystem.pausePlayback();
      
      const pausedState = replaySystem.getPlaybackState();
      expect(pausedState?.isPaused).toBe(true);
      expect(replaySystem.isPlaying()).toBe(false);
      
      replaySystem.resumePlayback();
      
      const resumedState = replaySystem.getPlaybackState();
      expect(resumedState?.isPaused).toBe(false);
      expect(replaySystem.isPlaying()).toBe(true);
      
      replaySystem.stopPlayback();
    });

    it('should stop playback', async () => {
      const battleId = 'battle-1';
      const replayId = 'replay-1';
      
      const metadata: ReplayMetadata = {
        replayId,
        battleId,
        timestamp: Date.now(),
        players: mockPlayers,
      };
      
      const result: BattleResult = {
        battleId,
        winner: 'player-1',
        loser: 'player-2',
        duration: 2,
        towersDestroyed: {
          'player-1': 0,
          'player-2': 1,
        },
      };
      
      replaySystem.startRecording(battleId);
      await replaySystem.saveReplay(battleId, metadata, result, 2);
      
      await replaySystem.startPlayback(replayId, () => {}, 1);
      
      expect(replaySystem.isPlaying()).toBe(true);
      
      replaySystem.stopPlayback();
      
      expect(replaySystem.isPlaying()).toBe(false);
      expect(replaySystem.getPlaybackState()).toBeNull();
    });

    it('should track playback progress', async () => {
      const battleId = 'battle-1';
      const replayId = 'replay-1';
      
      const metadata: ReplayMetadata = {
        replayId,
        battleId,
        timestamp: Date.now(),
        players: mockPlayers,
      };
      
      const result: BattleResult = {
        battleId,
        winner: 'player-1',
        loser: 'player-2',
        duration: 2,
        towersDestroyed: {
          'player-1': 0,
          'player-2': 1,
        },
      };
      
      replaySystem.startRecording(battleId);
      await replaySystem.saveReplay(battleId, metadata, result, 2);
      
      await replaySystem.startPlayback(replayId, () => {}, 1);
      
      const initialProgress = replaySystem.getPlaybackProgress();
      expect(initialProgress).toBeGreaterThanOrEqual(0);
      expect(initialProgress).toBeLessThanOrEqual(1);
      
      // Wait a bit for progress
      await new Promise(resolve => setTimeout(resolve, 200));
      
      const laterProgress = replaySystem.getPlaybackProgress();
      expect(laterProgress).toBeGreaterThan(initialProgress);
      
      replaySystem.stopPlayback();
    });

    it('should throw error when loading non-existent replay for playback', async () => {
      await expect(
        replaySystem.startPlayback('non-existent', () => {}, 1)
      ).rejects.toThrow('Replay non-existent not found');
    });

    it('should stop existing playback when starting new one', async () => {
      const battleId1 = 'battle-1';
      const replayId1 = 'replay-1';
      const battleId2 = 'battle-2';
      const replayId2 = 'replay-2';
      
      const metadata1: ReplayMetadata = {
        replayId: replayId1,
        battleId: battleId1,
        timestamp: Date.now(),
        players: mockPlayers,
      };
      
      const metadata2: ReplayMetadata = {
        replayId: replayId2,
        battleId: battleId2,
        timestamp: Date.now(),
        players: mockPlayers,
      };
      
      const result: BattleResult = {
        battleId: battleId1,
        winner: 'player-1',
        loser: 'player-2',
        duration: 2,
        towersDestroyed: {
          'player-1': 0,
          'player-2': 1,
        },
      };
      
      // Create two replays
      replaySystem.startRecording(battleId1);
      await replaySystem.saveReplay(battleId1, metadata1, result, 2);
      
      replaySystem.startRecording(battleId2);
      await replaySystem.saveReplay(battleId2, metadata2, { ...result, battleId: battleId2 }, 2);
      
      // Start first playback
      await replaySystem.startPlayback(replayId1, () => {}, 1);
      
      const state1 = replaySystem.getPlaybackState();
      expect(state1?.replayId).toBe(replayId1);
      
      // Start second playback (should stop first)
      await replaySystem.startPlayback(replayId2, () => {}, 1);
      
      const state2 = replaySystem.getPlaybackState();
      expect(state2?.replayId).toBe(replayId2);
      
      replaySystem.stopPlayback();
    });

    it('should execute actions in correct order during playback', async () => {
      const battleId = 'battle-1';
      const replayId = 'replay-1';
      
      const metadata: ReplayMetadata = {
        replayId,
        battleId,
        timestamp: Date.now(),
        players: mockPlayers,
      };
      
      const result: BattleResult = {
        battleId,
        winner: 'player-1',
        loser: 'player-2',
        duration: 3,
        towersDestroyed: {
          'player-1': 0,
          'player-2': 1,
        },
      };
      
      // Record actions with specific timestamps
      replaySystem.startRecording(battleId);
      replaySystem.recordAction(battleId, 100, 'player-1', {
        type: 'DEPLOY_CARD',
        cardId: 'card-1',
        position: { x: 5, y: 10 },
      });
      replaySystem.recordAction(battleId, 200, 'player-2', {
        type: 'DEPLOY_CARD',
        cardId: 'card-2',
        position: { x: 10, y: 15 },
      });
      replaySystem.recordAction(battleId, 300, 'player-1', {
        type: 'EMOTE',
        emoteId: 'thumbs-up',
      });
      
      await replaySystem.saveReplay(battleId, metadata, result, 3);
      
      const executedActions: Array<{ timestamp: number; playerId: string }> = [];
      
      await replaySystem.startPlayback(replayId, (timestamp, playerId) => {
        executedActions.push({ timestamp, playerId });
      }, 1);
      
      // Wait for actions to execute
      await new Promise(resolve => setTimeout(resolve, 500));
      
      replaySystem.stopPlayback();
      
      // Verify actions executed in order
      expect(executedActions.length).toBeGreaterThanOrEqual(3);
      expect(executedActions[0].timestamp).toBe(100);
      expect(executedActions[0].playerId).toBe('player-1');
      expect(executedActions[1].timestamp).toBe(200);
      expect(executedActions[1].playerId).toBe('player-2');
      expect(executedActions[2].timestamp).toBe(300);
      expect(executedActions[2].playerId).toBe('player-1');
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty recording', async () => {
      const battleId = 'battle-1';
      const replayId = 'replay-1';
      
      const metadata: ReplayMetadata = {
        replayId,
        battleId,
        timestamp: Date.now(),
        players: mockPlayers,
      };
      
      const result: BattleResult = {
        battleId,
        winner: 'player-1',
        loser: 'player-2',
        duration: 180,
        towersDestroyed: {
          'player-1': 0,
          'player-2': 1,
        },
      };
      
      replaySystem.startRecording(battleId);
      await replaySystem.saveReplay(battleId, metadata, result, 180);
      
      const loaded = await replaySystem.loadReplay(replayId);
      expect(loaded!.actions).toHaveLength(0);
    });

    it('should handle multiple concurrent recordings', () => {
      replaySystem.startRecording('battle-1');
      replaySystem.startRecording('battle-2');
      replaySystem.startRecording('battle-3');
      
      expect(replaySystem.isRecording('battle-1')).toBe(true);
      expect(replaySystem.isRecording('battle-2')).toBe(true);
      expect(replaySystem.isRecording('battle-3')).toBe(true);
      
      replaySystem.recordAction('battle-1', 1000, 'player-1', {
        type: 'DEPLOY_CARD',
        cardId: 'card-1',
        position: { x: 5, y: 10 },
      });
      
      replaySystem.recordAction('battle-2', 1000, 'player-1', {
        type: 'EMOTE',
        emoteId: 'thumbs-up',
      });
      
      expect(replaySystem.getRecordedActionCount('battle-1')).toBe(1);
      expect(replaySystem.getRecordedActionCount('battle-2')).toBe(1);
      expect(replaySystem.getRecordedActionCount('battle-3')).toBe(0);
    });

    it('should preserve action order', async () => {
      const battleId = 'battle-1';
      const replayId = 'replay-1';
      
      const metadata: ReplayMetadata = {
        replayId,
        battleId,
        timestamp: Date.now(),
        players: mockPlayers,
      };
      
      const result: BattleResult = {
        battleId,
        winner: 'player-1',
        loser: 'player-2',
        duration: 180,
        towersDestroyed: {
          'player-1': 0,
          'player-2': 1,
        },
      };
      
      replaySystem.startRecording(battleId);
      
      // Record actions in specific order
      replaySystem.recordAction(battleId, 1000, 'player-1', {
        type: 'DEPLOY_CARD',
        cardId: 'card-1',
        position: { x: 5, y: 10 },
      });
      
      replaySystem.recordAction(battleId, 2000, 'player-2', {
        type: 'DEPLOY_CARD',
        cardId: 'card-2',
        position: { x: 10, y: 15 },
      });
      
      replaySystem.recordAction(battleId, 3000, 'player-1', {
        type: 'EMOTE',
        emoteId: 'thumbs-up',
      });
      
      await replaySystem.saveReplay(battleId, metadata, result, 180);
      
      const loaded = await replaySystem.loadReplay(replayId);
      
      expect(loaded!.actions).toHaveLength(3);
      expect(loaded!.actions[0].timestamp).toBe(1000);
      expect(loaded!.actions[0].playerId).toBe('player-1');
      expect(loaded!.actions[1].timestamp).toBe(2000);
      expect(loaded!.actions[1].playerId).toBe('player-2');
      expect(loaded!.actions[2].timestamp).toBe(3000);
      expect(loaded!.actions[2].playerId).toBe('player-1');
    });
  });
});
