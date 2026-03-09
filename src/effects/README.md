# Visual Feedback Effects System

This module provides a visual effects abstraction layer for game feedback.

## Overview

The visual effects system is designed to be framework-agnostic, allowing you to implement effects using any technology (Canvas, WebGL, React, Vue, etc.). It handles:

- Damage numbers above units when hit
- Spawn effects when cards are deployed
- Tower destruction animations

## Architecture

### Core Components

1. **VisualEffects**: The main orchestrator that manages effect lifecycle
2. **EffectContext**: An interface that you implement for your chosen rendering backend
3. **EffectConfig**: Configuration options for customizing effect behavior

## Usage

### Basic Setup

```typescript
import { VisualEffects } from './effects/VisualEffects.js';
import { CanvasEffectContext } from './effects/CanvasEffectContext.js';

// Create your effect context (Canvas example)
const canvas = document.getElementById('effects-canvas') as HTMLCanvasElement;
const effectContext = new CanvasEffectContext(canvas);

// Create the visual effects manager
const visualEffects = new VisualEffects(effectContext);

// Show effects
visualEffects.showDamage(entity, 50);
visualEffects.playSpawnEffect(card, position);
visualEffects.playTowerDestruction(position, 'KING');
```

### Custom Configuration

```typescript
const visualEffects = new VisualEffects(effectContext, {
  damageNumbers: {
    enabled: true,
    duration: 1000,
    fontSize: 16,
    floatDistance: 30,
    fadeOut: true,
  },
  spawnEffects: {
    enabled: true,
    duration: 500,
    showCircleExpansion: true,
    showParticles: true,
  },
  towerDestruction: {
    enabled: true,
    duration: 2000,
    showExplosion: true,
    showDebris: true,
  },
});

// Or update configuration later
visualEffects.updateConfig({
  damageNumbers: {
    duration: 1500,
  },
});
```

### Game Loop Integration

```typescript
function gameLoop() {
  const currentTime = Date.now();
  
  // Update effects (removes expired effects)
  visualEffects.update(currentTime);
  
  // Render effects (for Canvas implementation)
  if (effectContext instanceof CanvasEffectContext) {
    effectContext.render();
  }
  
  // Continue loop
  requestAnimationFrame(gameLoop);
}

gameLoop();
```

### Triggering Effects

#### Damage Numbers

```typescript
// When a unit takes damage
combatSystem.on('damage', (attacker, target, damage) => {
  visualEffects.showDamage(target, damage);
});

// Or manually
visualEffects.showDamage(entity, 50);
```

#### Spawn Effects

```typescript
// When a card is deployed
deploymentSystem.on('cardDeployed', (card, position) => {
  visualEffects.playSpawnEffect(card, position);
});

// Or manually
visualEffects.playSpawnEffect(card, { x: 100, y: 200 });
```

#### Tower Destruction

```typescript
// When a tower is destroyed
combatSystem.on('towerDestroyed', (tower) => {
  visualEffects.playTowerDestruction(
    tower.position,
    tower.towerType
  );
});

// Or manually
visualEffects.playTowerDestruction(
  { x: 300, y: 400 },
  'PRINCESS_LEFT'
);
```

## Implementing a Custom EffectContext

To use a different rendering technology, implement the `EffectContext` interface:

```typescript
import { EffectContext } from './effects/VisualEffects.js';

class MyCustomEffectContext implements EffectContext {
  showDamageNumber(effect: DamageNumberEffect): void {
    // Your implementation
  }
  
  playSpawnEffect(effect: SpawnEffect): void {
    // Your implementation
  }
  
  playTowerDestructionEffect(effect: TowerDestructionEffect): void {
    // Your implementation
  }
  
  clear(): void {
    // Your implementation
  }
}
```

### Example: React Component

```typescript
class ReactEffectContext implements EffectContext {
  private effects: Map<string, any> = new Map();
  private setState: (state: any) => void;
  
  constructor(setState: (state: any) => void) {
    this.setState = setState;
  }
  
  showDamageNumber(effect: DamageNumberEffect): void {
    this.effects.set(effect.id, { type: 'damage', ...effect });
    this.setState({ effects: Array.from(this.effects.values()) });
  }
  
  playSpawnEffect(effect: SpawnEffect): void {
    this.effects.set(effect.id, { type: 'spawn', ...effect });
    this.setState({ effects: Array.from(this.effects.values()) });
  }
  
  playTowerDestructionEffect(effect: TowerDestructionEffect): void {
    this.effects.set(effect.id, { type: 'destruction', ...effect });
    this.setState({ effects: Array.from(this.effects.values()) });
  }
  
  clear(): void {
    this.effects.clear();
    this.setState({ effects: [] });
  }
}

// In your React component:
function GameEffects() {
  const [effectsState, setEffectsState] = useState({ effects: [] });
  const effectContext = useMemo(() => new ReactEffectContext(setEffectsState), []);
  const visualEffects = useMemo(() => new VisualEffects(effectContext), [effectContext]);
  
  return (
    <div className="effects-layer">
      {effectsState.effects.map(effect => {
        switch (effect.type) {
          case 'damage':
            return <DamageNumber key={effect.id} effect={effect} />;
          case 'spawn':
            return <SpawnEffect key={effect.id} effect={effect} />;
          case 'destruction':
            return <TowerDestruction key={effect.id} effect={effect} />;
        }
      })}
    </div>
  );
}
```

### Example: WebGL

```typescript
class WebGLEffectContext implements EffectContext {
  private gl: WebGLRenderingContext;
  private particleSystem: ParticleSystem;
  
  constructor(canvas: HTMLCanvasElement) {
    this.gl = canvas.getContext('webgl')!;
    this.particleSystem = new ParticleSystem(this.gl);
  }
  
  showDamageNumber(effect: DamageNumberEffect): void {
    // Use texture-based text rendering
    this.particleSystem.addTextParticle(
      effect.position,
      effect.damage.toString(),
      effect.duration
    );
  }
  
  playSpawnEffect(effect: SpawnEffect): void {
    // Use particle system for spawn effect
    this.particleSystem.addExplosion(
      effect.position,
      { color: [0, 1, 0, 1], particleCount: 20 }
    );
  }
  
  playTowerDestructionEffect(effect: TowerDestructionEffect): void {
    // Use particle system for destruction
    this.particleSystem.addExplosion(
      effect.position,
      { color: [1, 0.5, 0, 1], particleCount: 50 }
    );
  }
  
  clear(): void {
    this.particleSystem.clear();
  }
}
```

## Effect Types

### DamageNumberEffect

```typescript
interface DamageNumberEffect {
  id: string;
  position: Vector2;
  damage: number;
  timestamp: number;
  duration: number;
}
```

### SpawnEffect

```typescript
interface SpawnEffect {
  id: string;
  position: Vector2;
  card: Card;
  timestamp: number;
  duration: number;
}
```

### TowerDestructionEffect

```typescript
interface TowerDestructionEffect {
  id: string;
  position: Vector2;
  towerType: 'KING' | 'PRINCESS_LEFT' | 'PRINCESS_RIGHT';
  timestamp: number;
  duration: number;
}
```

## Configuration Options

### EffectConfig

```typescript
interface EffectConfig {
  damageNumbers: {
    enabled: boolean;
    duration: number;        // milliseconds
    fontSize: number;
    floatDistance: number;   // pixels to float upward
    fadeOut: boolean;
  };
  spawnEffects: {
    enabled: boolean;
    duration: number;        // milliseconds
    showCircleExpansion: boolean;
    showParticles: boolean;
  };
  towerDestruction: {
    enabled: boolean;
    duration: number;        // milliseconds
    showExplosion: boolean;
    showDebris: boolean;
  };
}
```

## Requirements Satisfied

- **Requirement 14.1**: Display damage numbers above units when hit
- **Requirement 14.2**: Play spawn effects when cards are deployed
- **Requirement 14.5**: Show tower destruction animations

## Testing

The visual effects system includes comprehensive unit tests. Run them with:

```bash
npm test src/effects/VisualEffects.test.ts
```

## Performance Considerations

- Effects are automatically cleaned up after their duration expires
- The `update()` method should be called every frame to remove expired effects
- Consider limiting the maximum number of simultaneous effects for performance
- Use object pooling for effect instances in high-frequency scenarios
- For Canvas implementation, use a separate canvas layer for effects to avoid redrawing the entire scene

## Integration with Game Systems

### Combat System Integration

```typescript
// In CombatSystem
applyDamage(entity: Entity, damage: number): void {
  entity.health -= damage;
  
  // Trigger damage number effect
  this.visualEffects.showDamage(entity, damage);
  
  if (entity.health <= 0) {
    this.handleDeath(entity);
  }
}
```

### Deployment System Integration

```typescript
// In DeploymentSystem
deployCard(playerId: PlayerId, card: Card, position: Vector2): DeploymentResult {
  // Validate and consume elixir
  // ...
  
  // Spawn entity
  const entity = this.spawnEntity(card, position);
  
  // Trigger spawn effect
  this.visualEffects.playSpawnEffect(card, position);
  
  return { success: true, entity };
}
```

### Tower System Integration

```typescript
// In CombatSystem or BattleSimulator
handleTowerDestruction(tower: Tower): void {
  tower.isAlive = false;
  
  // Trigger destruction effect
  this.visualEffects.playTowerDestruction(
    tower.position,
    tower.towerType
  );
  
  // Check win conditions
  this.checkWinConditions();
}
```

## Future Enhancements

Potential additions to the effects system:

- Projectile trail effects
- Spell area-of-effect visualizations
- Critical hit effects (different color/size for crits)
- Healing number effects (green numbers)
- Status effect indicators (poison, freeze, etc.)
- Screen shake on tower destruction
- Victory/defeat screen effects
- Card glow effects for available cards
- Elixir regeneration sparkles
- Sound effect integration
- Particle pooling for better performance
- Effect priority system for limiting simultaneous effects

