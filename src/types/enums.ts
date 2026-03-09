/**
 * Core enumerations for the Clash Royale game clone
 */

export enum EntityType {
  TROOP = 'TROOP',
  BUILDING = 'BUILDING',
  TOWER = 'TOWER',
  PROJECTILE = 'PROJECTILE'
}

export enum CardType {
  TROOP = 'TROOP',
  SPELL = 'SPELL',
  BUILDING = 'BUILDING'
}

export enum Rarity {
  COMMON = 'COMMON',
  RARE = 'RARE',
  EPIC = 'EPIC',
  LEGENDARY = 'LEGENDARY'
}

export enum TargetType {
  GROUND = 'GROUND',
  AIR = 'AIR',
  BOTH = 'BOTH',
  BUILDINGS = 'BUILDINGS'
}

export enum TargetingPriority {
  NEAREST = 'NEAREST',
  BUILDINGS_FIRST = 'BUILDINGS_FIRST',
  AIR_ONLY = 'AIR_ONLY',
  GROUND_ONLY = 'GROUND_ONLY',
  LOWEST_HEALTH = 'LOWEST_HEALTH'
}

export enum TowerType {
  KING = 'KING',
  PRINCESS_LEFT = 'PRINCESS_LEFT',
  PRINCESS_RIGHT = 'PRINCESS_RIGHT'
}

export enum ChestType {
  WOODEN = 'WOODEN',
  SILVER = 'SILVER',
  GOLDEN = 'GOLDEN',
  MAGICAL = 'MAGICAL',
  LEGENDARY = 'LEGENDARY'
}
