/**
 * Unit tests for ElixirManager class
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { ElixirManager } from './ElixirManager.js';

describe('ElixirManager', () => {
  let elixirManager: ElixirManager;
  const player1 = 'player1';
  const player2 = 'player2';

  beforeEach(() => {
    elixirManager = new ElixirManager();
  });

  describe('initialize', () => {
    it('should initialize player elixir at 5 by default', () => {
      elixirManager.initialize(player1);
      expect(elixirManager.getElixir(player1)).toBe(5);
    });

    it('should initialize player elixir at custom starting value', () => {
      elixirManager.initialize(player1, 7);
      expect(elixirManager.getElixir(player1)).toBe(7);
    });

    it('should initialize multiple players independently', () => {
      elixirManager.initialize(player1);
      elixirManager.initialize(player2, 8);
      expect(elixirManager.getElixir(player1)).toBe(5);
      expect(elixirManager.getElixir(player2)).toBe(8);
    });
  });

  describe('regenerate', () => {
    beforeEach(() => {
      elixirManager.initialize(player1, 0);
    });

    it('should regenerate 1 elixir per 2.8 seconds in normal time', () => {
      elixirManager.regenerate(player1, 2.8, false);
      expect(elixirManager.getElixir(player1)).toBeCloseTo(1, 5);
    });

    it('should regenerate 2 elixir per 2.8 seconds in overtime', () => {
      elixirManager.regenerate(player1, 2.8, true);
      expect(elixirManager.getElixir(player1)).toBeCloseTo(2, 5);
    });

    it('should not exceed maximum capacity of 10', () => {
      elixirManager.initialize(player1, 9);
      elixirManager.regenerate(player1, 5.6, false); // Would add 2 elixir
      expect(elixirManager.getElixir(player1)).toBe(10);
    });

    it('should handle fractional time steps', () => {
      elixirManager.regenerate(player1, 0.05, false); // 50ms timestep
      const expected = (1 / 2.8) * 0.05;
      expect(elixirManager.getElixir(player1)).toBeCloseTo(expected, 5);
    });

    it('should throw error for uninitialized player', () => {
      expect(() => elixirManager.regenerate('unknown', 1, false)).toThrow();
    });
  });

  describe('consume', () => {
    beforeEach(() => {
      elixirManager.initialize(player1, 5);
    });

    it('should consume elixir when sufficient amount available', () => {
      const result = elixirManager.consume(player1, 3);
      expect(result).toBe(true);
      expect(elixirManager.getElixir(player1)).toBe(2);
    });

    it('should reject consumption when insufficient elixir', () => {
      const result = elixirManager.consume(player1, 6);
      expect(result).toBe(false);
      expect(elixirManager.getElixir(player1)).toBe(5); // Unchanged
    });

    it('should allow consuming exact amount available', () => {
      const result = elixirManager.consume(player1, 5);
      expect(result).toBe(true);
      expect(elixirManager.getElixir(player1)).toBe(0);
    });

    it('should throw error for uninitialized player', () => {
      expect(() => elixirManager.consume('unknown', 1)).toThrow();
    });
  });

  describe('getElixir', () => {
    it('should return current elixir for initialized player', () => {
      elixirManager.initialize(player1, 7);
      expect(elixirManager.getElixir(player1)).toBe(7);
    });

    it('should throw error for uninitialized player', () => {
      expect(() => elixirManager.getElixir('unknown')).toThrow();
    });
  });

  describe('getMaxElixir', () => {
    it('should always return 10', () => {
      expect(elixirManager.getMaxElixir()).toBe(10);
    });
  });

  describe('edge cases', () => {
    it('should handle zero elixir consumption', () => {
      elixirManager.initialize(player1, 5);
      const result = elixirManager.consume(player1, 0);
      expect(result).toBe(true);
      expect(elixirManager.getElixir(player1)).toBe(5);
    });

    it('should handle zero time regeneration', () => {
      elixirManager.initialize(player1, 5);
      elixirManager.regenerate(player1, 0, false);
      expect(elixirManager.getElixir(player1)).toBe(5);
    });

    it('should maintain elixir at max when already at capacity', () => {
      elixirManager.initialize(player1, 10);
      elixirManager.regenerate(player1, 1, false);
      expect(elixirManager.getElixir(player1)).toBe(10);
    });
  });
});
