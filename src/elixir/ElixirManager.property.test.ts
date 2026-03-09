/**
 * Property-based tests for ElixirManager class
 * Using fast-check for property-based testing
 */

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { ElixirManager } from './ElixirManager.js';

describe('ElixirManager Property Tests', () => {
  // Arbitrary for generating player IDs
  const playerIdArbitrary = fc.constantFrom('player1', 'player2', 'player3');

  // Arbitrary for generating valid elixir amounts (0-10)
  const elixirAmountArbitrary = fc.float({ min: 0, max: 10 });

  // Arbitrary for generating time deltas (0-10 seconds)
  const timeDeltaArbitrary = fc.float({ min: 0, max: 10 });

  // Arbitrary for generating card costs (typical range 1-10)
  const cardCostArbitrary = fc.integer({ min: 1, max: 10 });

  // Feature: clash-royale-game, Property 4: Elixir Maximum Capacity
  // **Validates: Requirements 2.3**
  it('Property 4: Elixir must never exceed maximum capacity of 10', () => {
    fc.assert(
      fc.property(
        playerIdArbitrary,
        elixirAmountArbitrary,
        timeDeltaArbitrary,
        fc.boolean(),
        (playerId, startingElixir, deltaTime, isOvertime) => {
          const elixirManager = new ElixirManager();
          elixirManager.initialize(playerId, startingElixir);

          // Regenerate elixir
          elixirManager.regenerate(playerId, deltaTime, isOvertime);

          // Elixir must never exceed 10
          const currentElixir = elixirManager.getElixir(playerId);
          expect(currentElixir).toBeLessThanOrEqual(10);
          expect(currentElixir).toBeGreaterThanOrEqual(0);
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 5: Elixir Regeneration Rate
  // **Validates: Requirements 2.2, 2.4**
  it('Property 5: Elixir must regenerate at exactly 1 per 2.8s (normal) or 2 per 2.8s (overtime)', () => {
    fc.assert(
      fc.property(
        playerIdArbitrary,
        elixirAmountArbitrary,
        fc.boolean(),
        (playerId, startingElixir, isOvertime) => {
          // Skip test if values are NaN or invalid
          if (!isFinite(startingElixir)) {
            return true;
          }

          const elixirManager = new ElixirManager();
          elixirManager.initialize(playerId, startingElixir);

          // Test regeneration over exactly 2.8 seconds
          const deltaTime = 2.8;
          const expectedRegen = isOvertime ? 2 : 1;
          
          elixirManager.regenerate(playerId, deltaTime, isOvertime);
          
          const currentElixir = elixirManager.getElixir(playerId);
          const expectedElixir = Math.min(startingElixir + expectedRegen, 10);
          
          // Allow small floating point tolerance
          expect(currentElixir).toBeCloseTo(expectedElixir, 5);
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 5 (extended): Regeneration rate scales linearly with time
  it('Property 5 (extended): Elixir regeneration must scale linearly with time', () => {
    fc.assert(
      fc.property(
        playerIdArbitrary,
        timeDeltaArbitrary,
        fc.boolean(),
        (playerId, deltaTime, isOvertime) => {
          // Skip test if values are NaN or invalid
          if (!isFinite(deltaTime)) {
            return true;
          }

          const elixirManager = new ElixirManager();
          elixirManager.initialize(playerId, 0); // Start at 0 to avoid cap

          const regenRate = isOvertime ? (2 / 2.8) : (1 / 2.8);
          const expectedRegen = regenRate * deltaTime;
          
          elixirManager.regenerate(playerId, deltaTime, isOvertime);
          
          const currentElixir = elixirManager.getElixir(playerId);
          const expectedElixir = Math.min(expectedRegen, 10);
          
          expect(currentElixir).toBeCloseTo(expectedElixir, 5);
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 6: Elixir Consumption on Deployment
  // **Validates: Requirements 2.5**
  it('Property 6: On successful deployment, elixir must decrease by exactly the card cost', () => {
    fc.assert(
      fc.property(
        playerIdArbitrary,
        cardCostArbitrary,
        (playerId, cardCost) => {
          const elixirManager = new ElixirManager();
          // Initialize with enough elixir to cover the cost
          const startingElixir = Math.max(cardCost, 5);
          elixirManager.initialize(playerId, startingElixir);

          // Attempt to consume elixir
          const result = elixirManager.consume(playerId, cardCost);

          if (result) {
            // Consumption succeeded - verify exact decrease
            const currentElixir = elixirManager.getElixir(playerId);
            const expectedElixir = startingElixir - cardCost;
            expect(currentElixir).toBeCloseTo(expectedElixir, 5);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  // Feature: clash-royale-game, Property 6 (extended): Insufficient elixir prevents consumption
  it('Property 6 (extended): Deployment must be rejected when elixir is insufficient', () => {
    fc.assert(
      fc.property(
        playerIdArbitrary,
        elixirAmountArbitrary,
        cardCostArbitrary,
        (playerId, startingElixir, cardCost) => {
          // Skip test if values are NaN or invalid
          if (!isFinite(startingElixir) || !isFinite(cardCost)) {
            return true;
          }

          const elixirManager = new ElixirManager();
          elixirManager.initialize(playerId, startingElixir);

          const result = elixirManager.consume(playerId, cardCost);

          if (startingElixir < cardCost) {
            // Should fail when insufficient
            expect(result).toBe(false);
            // Elixir should remain unchanged
            expect(elixirManager.getElixir(playerId)).toBeCloseTo(startingElixir, 5);
          } else {
            // Should succeed when sufficient
            expect(result).toBe(true);
            // Elixir should decrease by card cost
            expect(elixirManager.getElixir(playerId)).toBeCloseTo(startingElixir - cardCost, 5);
          }
        }
      ),
      { numRuns: 100 }
    );
  });

  // Additional property: Multiple operations maintain invariants
  it('Property (combined): Multiple regenerations and consumptions maintain all invariants', () => {
    fc.assert(
      fc.property(
        playerIdArbitrary,
        fc.array(
          fc.record({
            operation: fc.constantFrom('regenerate', 'consume'),
            deltaTime: fc.float({ min: 0, max: 1 }),
            amount: fc.integer({ min: 1, max: 5 }),
            isOvertime: fc.boolean()
          }),
          { minLength: 1, maxLength: 20 }
        ),
        (playerId, operations) => {
          const elixirManager = new ElixirManager();
          elixirManager.initialize(playerId, 5);

          for (const op of operations) {
            if (op.operation === 'regenerate') {
              elixirManager.regenerate(playerId, op.deltaTime, op.isOvertime);
            } else {
              elixirManager.consume(playerId, op.amount);
            }

            // After every operation, elixir must be in valid range
            const currentElixir = elixirManager.getElixir(playerId);
            expect(currentElixir).toBeGreaterThanOrEqual(0);
            expect(currentElixir).toBeLessThanOrEqual(10);
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
