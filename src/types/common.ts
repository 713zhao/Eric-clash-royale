/**
 * Common types and utility interfaces
 */

export type EntityId = string;
export type PlayerId = string;
export type CardId = string;
export type BattleId = string;
export type ReplayId = string;

export interface Vector2 {
  x: number;
  y: number;
}

export interface Zone {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}
