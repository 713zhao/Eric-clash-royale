# Battlefield Rendering Engine

This module provides a rendering abstraction layer for visualizing the Clash Royale game battlefield.

## Overview

The rendering engine is designed to be framework-agnostic, allowing you to implement the visual layer using any technology (Canvas, WebGL, React, Vue, etc.). It handles:

- Arena rendering with boundaries and terrain
- Entity rendering (troops, buildings, towers) at their positions
- Health bars above all units and towers

## Architecture

### Core Components

1. **BattlefieldRenderer**: The main orchestrator that manages the rendering pipeline
2. **RenderContext**: An interface that you implement for your chosen rendering backend
3. **RenderConfig**: Configuration options for customizing the rendering behavior

## Usage

### Basic Setup

```typescript
import { BattlefieldRenderer } from './rendering/BattlefieldRenderer.js';
import { CanvasRenderContext } from './rendering/CanvasRenderContext.js';

// Create your rendering context (Canvas example)
const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const renderContext = new CanvasRenderContext(canvas);

// Create the renderer
const renderer = new BattlefieldRenderer(renderContext);

// Render a battle state
renderer.render(battleState);
```

### Custom Configuration

```typescript
const renderer = new BattlefieldRenderer(renderContext, {
  healthBarHeight: 6,
  healthBarOffset: 15,
  healthBarWidth: 50,
  showDeploymentZones: true,
});

// Or update configuration later
renderer.updateConfig({
  showDeploymentZones: false,
});
```

### Game Loop Integration

```typescript
function gameLoop() {
  // Get current battle state from your game engine
  const battleState = gameEngine.getBattleState();
  
  // Render the battlefield
  renderer.render(battleState);
  
  // Continue loop
  requestAnimationFrame(gameLoop);
}

gameLoop();
```

## Implementing a Custom RenderContext

To use a different rendering technology, implement the `RenderContext` interface:

```typescript
import { RenderContext } from './rendering/BattlefieldRenderer.js';

class MyCustomRenderContext implements RenderContext {
  drawArena(arena: Arena): void {
    // Your implementation
  }
  
  drawBoundary(zone: Zone): void {
    // Your implementation
  }
  
  drawTerrain(arena: Arena): void {
    // Your implementation
  }
  
  drawTower(tower: Tower, position: Vector2): void {
    // Your implementation
  }
  
  drawTroop(troop: Troop, position: Vector2): void {
    // Your implementation
  }
  
  drawBuilding(building: Building, position: Vector2): void {
    // Your implementation
  }
  
  drawHealthBar(position: Vector2, health: number, maxHealth: number, width: number): void {
    // Your implementation
  }
  
  clear(): void {
    // Your implementation
  }
}
```

### Example: React Component

```typescript
class ReactRenderContext implements RenderContext {
  private elements: JSX.Element[] = [];
  
  drawTroop(troop: Troop, position: Vector2): void {
    this.elements.push(
      <TroopSprite
        key={troop.id}
        x={position.x}
        y={position.y}
        owner={troop.owner}
      />
    );
  }
  
  // ... implement other methods
  
  getElements(): JSX.Element[] {
    return this.elements;
  }
  
  clear(): void {
    this.elements = [];
  }
}
```

### Example: WebGL

```typescript
class WebGLRenderContext implements RenderContext {
  private gl: WebGLRenderingContext;
  private shaderProgram: WebGLProgram;
  
  constructor(canvas: HTMLCanvasElement) {
    this.gl = canvas.getContext('webgl')!;
    this.shaderProgram = this.initShaders();
  }
  
  drawTroop(troop: Troop, position: Vector2): void {
    // Use WebGL to render troop sprite
    this.gl.useProgram(this.shaderProgram);
    // ... WebGL rendering code
  }
  
  // ... implement other methods
}
```

## Rendering Pipeline

The `BattlefieldRenderer.render()` method follows this pipeline:

1. **Clear**: Clear the previous frame
2. **Arena Layer**: Render arena background, terrain, and boundaries
3. **Entity Layer**: Render all entities (troops, buildings) and towers
4. **UI Layer**: Render health bars above all entities

This layered approach ensures proper z-ordering of visual elements.

## Configuration Options

### RenderConfig

- `healthBarHeight`: Height of health bars in pixels (default: 4)
- `healthBarOffset`: Distance above entity to position health bar (default: 10)
- `healthBarWidth`: Width of health bars in pixels (default: 40)
- `showDeploymentZones`: Whether to show deployment zone boundaries (default: false)

## Requirements Satisfied

- **Requirement 1.5**: Arena rendering with visual boundaries and terrain elements
- **Requirement 14.4**: Display all entities at their positions with health bars

## Testing

The rendering engine includes comprehensive unit tests. Run them with:

```bash
npm test src/rendering/BattlefieldRenderer.test.ts
```

## Performance Considerations

- The renderer is stateless and can be called every frame
- Entity filtering (alive/dead) is handled automatically
- Consider implementing object pooling in your RenderContext for better performance
- For large numbers of entities, consider spatial partitioning or culling

## Future Enhancements

Potential additions to the rendering engine:

- Animation support (spawn effects, attack animations)
- Particle effects (explosions, spell effects)
- Camera controls (zoom, pan)
- Minimap rendering
- Visual effects for damage numbers
- Projectile rendering
- Shadow rendering
- Fog of war (if implementing single-player vs AI)
