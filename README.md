# Clash Royale Game Clone

A real-time strategy game clone inspired by Clash Royale, built with TypeScript.

## Features

- Real-time multiplayer battles
- Card-based deployment system
- Elixir resource management
- Tower defense mechanics
- Matchmaking and progression systems
- Replay functionality

## Project Structure

```
src/
  types/          # Core data models and type definitions
    enums.ts      # Game enumerations
    common.ts     # Common utility types
    entity.ts     # Entity types (Troop, Building, Tower)
    card.ts       # Card system types
    arena.ts      # Arena and battlefield types
    battle.ts     # Battle state types
    chest.ts      # Chest and reward types
    player.ts     # Player profile types
    commands.ts   # Game commands and messages
    replay.ts     # Replay system types
  index.ts        # Main entry point
```

## Setup

Install dependencies:

```bash
npm install
```

## Development

Build the project:

```bash
npm run build
```

Run tests:

```bash
npm test
```

Run tests in watch mode:

```bash
npm run test:watch
```

Generate coverage report:

```bash
npm run test:coverage
```

## Testing

This project uses:
- **Vitest** for unit testing
- **fast-check** for property-based testing

Tests are located alongside source files with `.test.ts` extension.

## Architecture

The game follows a client-server architecture with:
- Authoritative server for game logic
- WebSocket-based real-time communication
- Deterministic simulation for replay capability
- Entity-component system for game objects

## Requirements

- Node.js 18+
- TypeScript 5.3+
