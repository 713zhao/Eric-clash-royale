# UI Components System

This module provides a UI abstraction layer for the game interface components.

## Overview

The UI components system is designed to be framework-agnostic, allowing you to implement the visual layer using any technology (Canvas, React, Vue, etc.). It handles:

- Elixir bar with current count and regeneration progress
- Card hand (4 cards) with drag-to-deploy interaction
- Deployment zone highlighting when card is selected
- Battle timer and overtime indicator
- Audio controls with independent volume sliders for SFX and music

## Architecture

### Core Components

1. **UIComponents**: The main orchestrator that manages UI rendering and interactions
2. **UIContext**: An interface that you implement for your chosen UI framework
3. **UIConfig**: Configuration options for customizing UI behavior

## Usage

### Basic Setup

```typescript
import { UIComponents } from './ui/UIComponents.js';
import { CanvasUIContext } from './ui/CanvasUIContext.js';

// Create your UI context (Canvas example)
const canvas = document.getElementById('ui-canvas') as HTMLCanvasElement;
const uiContext = new CanvasUIContext(canvas);

// Create the UI components manager
const uiComponents = new UIComponents(uiContext);

// Render UI components
uiComponents.render(elixirState, cardHandState, deploymentZoneState, timerState);
```

### Custom Configuration

```typescript
const uiComponents = new UIComponents(uiContext, {
  elixirBar: {
    showRegenerationProgress: true,
    position: 'bottom',
  },
  cardHand: {
    cardSpacing: 15,
    enableDragToDeploy: true,
  },
  deploymentZone: {
    highlightColor: '#00FF00',
    showWhenCardSelected: true,
  },
  battleTimer: {
    showMilliseconds: false,
    overtimeIndicatorColor: '#FF0000',
  },
  audioControls: {
    showInBattle: true,
    position: 'top-right',
  },
});

// Or update configuration later
uiComponents.updateConfig({
  elixirBar: {
    showRegenerationProgress: false,
  },
  audioControls: {
    showInBattle: false,
  },
});
```

### Game Loop Integration

```typescript
function gameLoop() {
  // Get current game state
  const battleState = gameEngine.getBattleState();
  const playerState = battleState.players[0]; // Current player
  
  // Prepare UI states
  const elixirState = {
    current: playerState.elixir,
    max: 10,
    regenerationProgress: elixirManager.getRegenerationProgress(),
  };
  
  const cardHandState = {
    cards: playerState.hand,
    selectedCardIndex: uiComponents.getSelectedCardIndex(),
  };
  
  const deploymentZoneState = {
    zone: arena.player1DeploymentZone,
    isHighlighted: cardHandState.selectedCardIndex !== null,
  };
  
  const timerState = {
    timeRemaining: battleState.timer,
    isOvertime: battleState.isOvertime,
  };
  
  const audioControlsState = {
    sfxVolume: audioSystem.getConfig().sfxVolume,
    musicVolume: audioSystem.getConfig().musicVolume,
    enabled: audioSystem.isEnabled(),
  };
  
  // Render UI
  uiComponents.render(elixirState, cardHandState, deploymentZoneState, timerState, audioControlsState);
  
  // Continue loop
  requestAnimationFrame(gameLoop);
}

gameLoop();
```

### Card Interaction

#### Card Selection

```typescript
// Select a card (e.g., on click)
canvas.addEventListener('click', (event) => {
  const cardIndex = getCardIndexFromClick(event);
  if (cardIndex !== null) {
    uiComponents.selectCard(cardIndex);
  }
});

// Deselect card
uiComponents.deselectCard();

// Check selected card
const selectedIndex = uiComponents.getSelectedCardIndex();
```

#### Drag-to-Deploy

```typescript
// Start drag
canvas.addEventListener('mousedown', (event) => {
  const cardIndex = getCardIndexFromClick(event);
  if (cardIndex !== null) {
    const card = playerState.hand[cardIndex];
    const position = { x: event.clientX, y: event.clientY };
    uiComponents.startCardDrag(cardIndex, card, position);
  }
});

// Update drag position
canvas.addEventListener('mousemove', (event) => {
  if (uiComponents.isDragging()) {
    const position = { x: event.clientX, y: event.clientY };
    uiComponents.updateCardDrag(position);
  }
});

// End drag and deploy
canvas.addEventListener('mouseup', (event) => {
  if (uiComponents.isDragging()) {
    const finalPosition = uiComponents.endCardDrag();
    if (finalPosition) {
      // Attempt to deploy card at this position
      const dragData = uiComponents.getCurrentDrag();
      if (dragData) {
        deploymentSystem.deployCard(
          playerId,
          dragData.card,
          finalPosition
        );
      }
    }
  }
});
```

### Audio Controls

#### Volume Adjustment

```typescript
// Adjust SFX volume (0-1)
uiComponents.setSFXVolume(0.7);

// Adjust music volume (0-1)
uiComponents.setMusicVolume(0.5);

// Toggle audio on/off
uiComponents.toggleAudio(false);

// Example: Connect to slider input
sfxSlider.addEventListener('input', (event) => {
  const volume = parseFloat(event.target.value);
  uiComponents.setSFXVolume(volume);
  audioSystem.updateConfig({ sfxVolume: volume });
});

musicSlider.addEventListener('input', (event) => {
  const volume = parseFloat(event.target.value);
  uiComponents.setMusicVolume(volume);
  audioSystem.updateConfig({ musicVolume: volume });
});

audioToggle.addEventListener('change', (event) => {
  const enabled = event.target.checked;
  uiComponents.toggleAudio(enabled);
  if (enabled) {
    audioSystem.enable();
  } else {
    audioSystem.disable();
  }
});
```

#### Integration with AudioSystem

```typescript
import { AudioSystem } from '../audio/AudioSystem.js';
import { UIComponents } from '../ui/UIComponents.js';

// Create audio system
const audioSystem = new AudioSystem(audioContext);

// Create UI components with audio controls
const uiComponents = new UIComponents(uiContext, {
  audioControls: {
    showInBattle: true,
    position: 'top-right',
  },
});

// Sync UI with audio system state
function updateAudioControls() {
  const audioControlsState = {
    sfxVolume: audioSystem.getConfig().sfxVolume,
    musicVolume: audioSystem.getConfig().musicVolume,
    enabled: audioSystem.isEnabled(),
  };
  
  // Render with audio controls
  uiComponents.render(
    elixirState,
    cardHandState,
    deploymentZoneState,
    timerState,
    audioControlsState
  );
}

// Handle volume changes from UI
function handleSFXVolumeChange(volume: number) {
  uiComponents.setSFXVolume(volume);
  audioSystem.updateConfig({ sfxVolume: volume });
}

function handleMusicVolumeChange(volume: number) {
  uiComponents.setMusicVolume(volume);
  audioSystem.updateConfig({ musicVolume: volume });
}

function handleAudioToggle(enabled: boolean) {
  uiComponents.toggleAudio(enabled);
  if (enabled) {
    audioSystem.enable();
  } else {
    audioSystem.disable();
  }
}
```

## Implementing a Custom UIContext

To use a different UI technology, implement the `UIContext` interface:

```typescript
import { UIContext } from './ui/UIComponents.js';

class MyCustomUIContext implements UIContext {
  renderElixirBar(state: ElixirBarState): void {
    // Your implementation
  }
  
  renderCardHand(state: CardHandState): void {
    // Your implementation
  }
  
  onCardSelected(cardIndex: number): void {
    // Your implementation
  }
  
  onCardDeselected(): void {
    // Your implementation
  }
  
  onCardDragStart(cardIndex: number, position: Vector2): void {
    // Your implementation
  }
  
  onCardDragMove(position: Vector2): void {
    // Your implementation
  }
  
  onCardDragEnd(position: Vector2): void {
    // Your implementation
  }
  
  renderDeploymentZone(state: DeploymentZoneState): void {
    // Your implementation
  }
  
  renderBattleTimer(state: BattleTimerState): void {
    // Your implementation
  }
  
  renderAudioControls(state: AudioControlsState): void {
    // Your implementation
  }
  
  onSFXVolumeChange(volume: number): void {
    // Your implementation
  }
  
  onMusicVolumeChange(volume: number): void {
    // Your implementation
  }
  
  onAudioToggle(enabled: boolean): void {
    // Your implementation
  }
  
  clear(): void {
    // Your implementation
  }
}
```

### Example: React Component

```typescript
class ReactUIContext implements UIContext {
  private setState: (state: any) => void;
  
  constructor(setState: (state: any) => void) {
    this.setState = setState;
  }
  
  renderElixirBar(state: ElixirBarState): void {
    this.setState({ elixirBar: state });
  }
  
  renderCardHand(state: CardHandState): void {
    this.setState({ cardHand: state });
  }
  
  // ... implement other methods
}

// In your React component:
function GameUI() {
  const [uiState, setUIState] = useState({});
  const uiContext = useMemo(() => new ReactUIContext(setUIState), []);
  const uiComponents = useMemo(() => new UIComponents(uiContext), [uiContext]);
  
  return (
    <div>
      <ElixirBar state={uiState.elixirBar} />
      <CardHand state={uiState.cardHand} />
      <DeploymentZone state={uiState.deploymentZone} />
      <BattleTimer state={uiState.battleTimer} />
    </div>
  );
}
```

### Example: Vue Component

```typescript
class VueUIContext implements UIContext {
  private state: any;
  
  constructor(state: any) {
    this.state = state;
  }
  
  renderElixirBar(state: ElixirBarState): void {
    this.state.elixirBar = state;
  }
  
  renderCardHand(state: CardHandState): void {
    this.state.cardHand = state;
  }
  
  // ... implement other methods
}

// In your Vue component:
export default {
  setup() {
    const uiState = reactive({
      elixirBar: null,
      cardHand: null,
      deploymentZone: null,
      battleTimer: null,
    });
    
    const uiContext = new VueUIContext(uiState);
    const uiComponents = new UIComponents(uiContext);
    
    return { uiState, uiComponents };
  },
};
```

## UI States

### ElixirBarState

```typescript
interface ElixirBarState {
  current: number;           // Current elixir (0-10)
  max: number;               // Maximum elixir (always 10)
  regenerationProgress: number; // Progress to next elixir (0-1)
}
```

### CardHandState

```typescript
interface CardHandState {
  cards: Card[];             // Always 4 cards
  selectedCardIndex: number | null; // Index of selected card or null
}
```

### DeploymentZoneState

```typescript
interface DeploymentZoneState {
  zone: Zone;                // The deployment zone boundaries
  isHighlighted: boolean;    // Whether to show highlighting
}
```

### BattleTimerState

```typescript
interface BattleTimerState {
  timeRemaining: number;     // Seconds remaining in battle
  isOvertime: boolean;       // Whether battle is in overtime
}
```

### AudioControlsState

```typescript
interface AudioControlsState {
  sfxVolume: number;         // Sound effects volume (0-1)
  musicVolume: number;       // Music volume (0-1)
  enabled: boolean;          // Whether audio is enabled
}
```

### CardDragData

```typescript
interface CardDragData {
  cardIndex: number;         // Index of card being dragged
  card: Card;                // The card being dragged
  startPosition: Vector2;    // Where drag started
  currentPosition: Vector2;  // Current drag position
}
```

## Configuration Options

### UIConfig

```typescript
interface UIConfig {
  elixirBar: {
    showRegenerationProgress: boolean; // Show partial elixir regeneration
    position: 'top' | 'bottom';        // Position on screen
  };
  cardHand: {
    cardSpacing: number;               // Spacing between cards in pixels
    enableDragToDeploy: boolean;       // Enable drag-to-deploy interaction
  };
  deploymentZone: {
    highlightColor: string;            // Color for zone highlighting
    showWhenCardSelected: boolean;     // Auto-show when card selected
  };
  battleTimer: {
    showMilliseconds: boolean;         // Show milliseconds in timer
    overtimeIndicatorColor: string;    // Color for overtime indicator
  };
  audioControls: {
    showInBattle: boolean;             // Show audio controls during battle
    position: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left'; // Position on screen
  };
}
```

## Requirements Satisfied

- **Requirement 3.3**: Card deployment system with hand display and deployment zone highlighting
- **Requirement 14.3**: Elixir bar displays current elixir count and regeneration progress
- **Requirement 19.5**: Independent volume controls for sound effects and music

## Testing

The UI components system includes comprehensive unit tests. Run them with:

```bash
npm test src/ui/UIComponents.test.ts
```

## Performance Considerations

- The UI manager is stateless and can be called every frame
- Card drag state is managed internally for smooth interactions
- Consider throttling drag events for better performance
- Use requestAnimationFrame for smooth UI updates

## Future Enhancements

Potential additions to the UI system:

- Card preview on hover
- Elixir cost validation indicator
- Card cooldown animations
- Emote system
- Chat interface
- Victory/defeat screens
- Card collection browser
- Deck builder UI
- Settings menu
- Sound effect triggers
