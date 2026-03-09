# Audio Playback System

This module provides an audio abstraction layer for game sound effects and music.

## Overview

The audio system is designed to be framework-agnostic, allowing you to implement audio playback using any technology (Web Audio API, Howler.js, Tone.js, etc.). It handles:

- Card deployment sounds
- Unit attack sounds
- Tower destruction sounds
- Victory/defeat music
- Independent volume controls for SFX and music

## Architecture

### Core Components

1. **AudioSystem**: The main orchestrator that manages audio playback
2. **AudioContext**: An interface that you implement for your chosen audio backend
3. **AudioConfig**: Configuration options for volume and audio settings

## Usage

### Basic Setup

```typescript
import { AudioSystem } from './audio/AudioSystem.js';
import { WebAudioContext } from './audio/WebAudioContext.js';

// Create your audio context (Web Audio API example)
const audioContext = new WebAudioContext();

// Create the audio system
const audioSystem = new AudioSystem(audioContext);

// Play sounds
audioSystem.playCardDeploySound(card, position);
audioSystem.playAttackSound('KNIGHT', position);
audioSystem.playTowerDestructionSound('KING', position);
audioSystem.playVictoryMusic();
```

### Custom Configuration

```typescript
const audioSystem = new AudioSystem(audioContext, {
  masterVolume: 0.8,
  sfxVolume: 1.0,
  musicVolume: 0.5,
  enabled: true,
});

// Or update configuration later
audioSystem.updateConfig({
  sfxVolume: 0.7,
  musicVolume: 0.3,
});
```

### Game Integration

#### Card Deployment

```typescript
// In DeploymentSystem
deployCard(playerId: PlayerId, card: Card, position: Vector2): DeploymentResult {
  // Validate and spawn entity
  const entity = this.spawnEntity(card, position);
  
  // Play deployment sound
  this.audioSystem.playCardDeploySound(card, position);
  
  return { success: true, entity };
}
```

#### Combat System

```typescript
// In CombatSystem
executeAttack(attacker: Entity, target: Entity): AttackResult {
  const damage = this.calculateDamage(attacker, target);
  this.applyDamage(target, damage);
  
  // Play attack sound
  this.audioSystem.playAttackSound(attacker.type, attacker.position);
  
  return { damage, targetDestroyed: target.health <= 0 };
}
```

#### Tower Destruction

```typescript
// In BattleSimulator
handleTowerDestruction(tower: Tower): void {
  tower.isAlive = false;
  
  // Play destruction sound
  this.audioSystem.playTowerDestructionSound(tower.towerType, tower.position);
  
  // Check win conditions
  this.checkWinConditions();
}
```

#### Battle End

```typescript
// In GameEngine
endBattle(battleId: string, result: BattleResult): void {
  const battle = this.battles.get(battleId);
  if (!battle) return;
  
  // Play appropriate music
  if (result.winnerId === localPlayerId) {
    this.audioSystem.playVictoryMusic();
  } else {
    this.audioSystem.playDefeatMusic();
  }
  
  // Clean up battle
  this.battles.delete(battleId);
}
```

### Volume Controls

```typescript
// Master volume (affects all audio)
audioSystem.updateConfig({ masterVolume: 0.5 });

// Sound effects volume
audioSystem.updateConfig({ sfxVolume: 0.8 });

// Music volume
audioSystem.updateConfig({ musicVolume: 0.3 });

// Get current configuration
const config = audioSystem.getConfig();
console.log(`Master: ${config.masterVolume}, SFX: ${config.sfxVolume}, Music: ${config.musicVolume}`);
```

### Integration with UI Controls

The audio system works seamlessly with the UI components system to provide visual volume controls:

```typescript
import { AudioSystem } from '../audio/AudioSystem.js';
import { UIComponents } from '../ui/UIComponents.js';

// Create audio system
const audioSystem = new AudioSystem(audioContext);

// Create UI components
const uiComponents = new UIComponents(uiContext, {
  audioControls: {
    showInBattle: true,
    position: 'top-right',
  },
});

// Game loop with audio controls
function gameLoop() {
  // Get audio state for UI
  const audioControlsState = {
    sfxVolume: audioSystem.getConfig().sfxVolume,
    musicVolume: audioSystem.getConfig().musicVolume,
    enabled: audioSystem.isEnabled(),
  };
  
  // Render UI with audio controls
  uiComponents.render(
    elixirState,
    cardHandState,
    deploymentZoneState,
    timerState,
    audioControlsState
  );
  
  requestAnimationFrame(gameLoop);
}

// Handle volume changes from UI
function setupAudioControls() {
  // SFX volume slider
  sfxSlider.addEventListener('input', (event) => {
    const volume = parseFloat(event.target.value);
    uiComponents.setSFXVolume(volume);
    audioSystem.updateConfig({ sfxVolume: volume });
  });
  
  // Music volume slider
  musicSlider.addEventListener('input', (event) => {
    const volume = parseFloat(event.target.value);
    uiComponents.setMusicVolume(volume);
    audioSystem.updateConfig({ musicVolume: volume });
  });
  
  // Audio toggle button
  audioToggle.addEventListener('change', (event) => {
    const enabled = event.target.checked;
    uiComponents.toggleAudio(enabled);
    if (enabled) {
      audioSystem.enable();
    } else {
      audioSystem.disable();
    }
  });
}

setupAudioControls();
gameLoop();
```

### Enable/Disable Audio

```typescript
// Disable all audio
audioSystem.disable();

// Enable audio
audioSystem.enable();

// Check if enabled
if (audioSystem.isEnabled()) {
  console.log('Audio is enabled');
}

// Stop all currently playing sounds
audioSystem.stopAll();
```

## Implementing a Custom AudioContext

To use a different audio technology, implement the `AudioContext` interface:

```typescript
import { AudioContext } from './audio/AudioSystem.js';

class MyCustomAudioContext implements AudioContext {
  playCardDeploySound(card: Card, position: Vector2): void {
    // Your implementation
  }
  
  playAttackSound(unitType: string, position: Vector2): void {
    // Your implementation
  }
  
  playTowerDestructionSound(towerType: TowerType, position: Vector2): void {
    // Your implementation
  }
  
  playVictoryMusic(): void {
    // Your implementation
  }
  
  playDefeatMusic(): void {
    // Your implementation
  }
  
  stopAll(): void {
    // Your implementation
  }
  
  setMasterVolume(volume: number): void {
    // Your implementation
  }
  
  setSFXVolume(volume: number): void {
    // Your implementation
  }
  
  setMusicVolume(volume: number): void {
    // Your implementation
  }
}
```

### Example: Howler.js Implementation

```typescript
import { Howl } from 'howler';
import { AudioContext } from './audio/AudioSystem.js';

class HowlerAudioContext implements AudioContext {
  private sounds: Map<string, Howl> = new Map();
  private musicTrack: Howl | null = null;
  private masterVolume: number = 1.0;
  private sfxVolume: number = 1.0;
  private musicVolume: number = 1.0;
  
  constructor() {
    // Preload sounds
    this.sounds.set('deploy_troop', new Howl({ src: ['sounds/deploy_troop.mp3'] }));
    this.sounds.set('attack_knight', new Howl({ src: ['sounds/attack_knight.mp3'] }));
    this.sounds.set('tower_destroy', new Howl({ src: ['sounds/tower_destroy.mp3'] }));
  }
  
  playCardDeploySound(card: Card, position: Vector2): void {
    const sound = this.sounds.get(`deploy_${card.type.toLowerCase()}`);
    if (sound) {
      sound.volume(this.masterVolume * this.sfxVolume);
      sound.play();
    }
  }
  
  playAttackSound(unitType: string, position: Vector2): void {
    const sound = this.sounds.get(`attack_${unitType.toLowerCase()}`);
    if (sound) {
      sound.volume(this.masterVolume * this.sfxVolume);
      sound.play();
    }
  }
  
  playTowerDestructionSound(towerType: TowerType, position: Vector2): void {
    const sound = this.sounds.get('tower_destroy');
    if (sound) {
      sound.volume(this.masterVolume * this.sfxVolume);
      sound.play();
    }
  }
  
  playVictoryMusic(): void {
    this.stopMusic();
    this.musicTrack = new Howl({
      src: ['music/victory.mp3'],
      volume: this.masterVolume * this.musicVolume,
    });
    this.musicTrack.play();
  }
  
  playDefeatMusic(): void {
    this.stopMusic();
    this.musicTrack = new Howl({
      src: ['music/defeat.mp3'],
      volume: this.masterVolume * this.musicVolume,
    });
    this.musicTrack.play();
  }
  
  stopAll(): void {
    Howler.stop();
    this.musicTrack = null;
  }
  
  private stopMusic(): void {
    if (this.musicTrack) {
      this.musicTrack.stop();
      this.musicTrack = null;
    }
  }
  
  setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    Howler.volume(this.masterVolume);
  }
  
  setSFXVolume(volume: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
  }
  
  setMusicVolume(volume: number): void {
    this.musicVolume = Math.max(0, Math.min(1, volume));
    if (this.musicTrack) {
      this.musicTrack.volume(this.masterVolume * this.musicVolume);
    }
  }
}
```

### Example: React Integration

```typescript
import { useEffect, useMemo } from 'react';
import { AudioSystem } from './audio/AudioSystem.js';
import { WebAudioContext } from './audio/WebAudioContext.js';

function useAudioSystem() {
  const audioContext = useMemo(() => new WebAudioContext(), []);
  const audioSystem = useMemo(() => new AudioSystem(audioContext), [audioContext]);
  
  useEffect(() => {
    // Resume audio context on user interaction (required by browsers)
    const handleInteraction = () => {
      audioContext.resume();
      document.removeEventListener('click', handleInteraction);
    };
    
    document.addEventListener('click', handleInteraction);
    
    return () => {
      document.removeEventListener('click', handleInteraction);
      audioSystem.stopAll();
    };
  }, [audioContext, audioSystem]);
  
  return audioSystem;
}

function GameComponent() {
  const audioSystem = useAudioSystem();
  
  // Use audioSystem in your game logic
  return <div>Game content</div>;
}
```

## Audio Event Types

The system supports the following audio events:

- **CARD_DEPLOY**: Played when a card is deployed
- **UNIT_ATTACK**: Played when a unit attacks
- **TOWER_DESTROY**: Played when a tower is destroyed
- **VICTORY**: Played when the player wins
- **DEFEAT**: Played when the player loses

## Configuration Options

### AudioConfig

```typescript
interface AudioConfig {
  masterVolume: number;  // 0-1, affects all audio
  sfxVolume: number;     // 0-1, affects sound effects only
  musicVolume: number;   // 0-1, affects music only
  enabled: boolean;      // Master enable/disable switch
}
```

## Requirements Satisfied

- **Requirement 19.1**: Play card deployment sounds
- **Requirement 19.2**: Play unit attack sounds
- **Requirement 19.3**: Play tower destruction sounds
- **Requirement 19.4**: Play victory/defeat music at battle end
- **Requirement 19.5**: Independent volume controls for sound effects and music

## Testing

The audio system includes comprehensive unit tests. Run them with:

```bash
npm test src/audio/AudioSystem.test.ts
```

## Performance Considerations

- Audio files should be preloaded to avoid latency during gameplay
- Use compressed audio formats (MP3, OGG) for smaller file sizes
- Consider using audio sprites for multiple short sound effects
- Limit the number of simultaneous sounds to avoid audio clipping
- Use object pooling for frequently played sounds
- Consider spatial audio for positional sound effects

## Browser Compatibility

### Web Audio API

The Web Audio API requires user interaction before playing audio in most browsers. Handle this by:

```typescript
// Resume audio context on first user interaction
document.addEventListener('click', async () => {
  await audioContext.resume();
}, { once: true });
```

### Autoplay Policies

Modern browsers restrict autoplay of audio. Best practices:

- Wait for user interaction before playing sounds
- Mute audio by default and let users enable it
- Show visual indicators when audio is muted
- Provide clear audio controls in the UI

## Future Enhancements

Potential additions to the audio system:

- Spatial audio (3D positional sound based on entity position)
- Audio ducking (lower music volume during important sound effects)
- Sound effect variations (randomize pitch/volume for variety)
- Audio preloading with progress tracking
- Audio sprite support for efficient loading
- Crossfade between music tracks
- Ambient background sounds (crowd noise, wind, etc.)
- Voice lines for units
- Emote sounds
- UI interaction sounds (button clicks, card selection)
- Audio compression/decompression
- Audio streaming for large music files
- Audio visualization (waveforms, spectrum analyzer)
- Audio recording for replays

## Audio Controls Component

The audio system includes a separate `AudioControls` component for rendering volume control UI. This component follows the same framework-agnostic pattern as the audio system itself.

### Basic Usage

```typescript
import { AudioControls } from './audio/AudioControls.js';
import { CanvasAudioControlsContext } from './audio/CanvasAudioControlsContext.js';

// Create audio controls context
const canvas = document.getElementById('ui-canvas') as HTMLCanvasElement;
const audioControlsContext = new CanvasAudioControlsContext(canvas);

// Create audio controls
const audioControls = new AudioControls(audioControlsContext);

// Render audio controls
const audioState = {
  sfxVolume: audioSystem.getConfig().sfxVolume,
  musicVolume: audioSystem.getConfig().musicVolume,
  masterVolume: audioSystem.getConfig().masterVolume,
  enabled: audioSystem.isEnabled(),
};
audioControls.render(audioState);
```

### Integration with AudioSystem

```typescript
// Set up callbacks to sync audio controls with audio system
audioControlsContext.setCallbacks({
  onMasterVolumeChange: (volume) => {
    audioSystem.updateConfig({ masterVolume: volume });
  },
  onSFXVolumeChange: (volume) => {
    audioSystem.updateConfig({ sfxVolume: volume });
  },
  onMusicVolumeChange: (volume) => {
    audioSystem.updateConfig({ musicVolume: volume });
  },
  onAudioToggle: (enabled) => {
    if (enabled) {
      audioSystem.enable();
    } else {
      audioSystem.disable();
    }
  },
});

// Handle mouse events for interactive controls
canvas.addEventListener('click', (event) => {
  audioControlsContext.handleMouseEvent(event, audioControls.getState(), audioControls.getConfig());
});
```

### Configuration

```typescript
// Configure audio controls appearance and behavior
audioControls.updateConfig({
  visible: true,
  position: 'top-right',
  showMasterVolume: true,
  showSFXVolume: true,
  showMusicVolume: true,
  showToggle: true,
});

// Show/hide controls
audioControls.show();
audioControls.hide();
```

See `src/audio/AudioControls.ts` and `src/audio/CanvasAudioControlsContext.ts` for more details.

## Troubleshooting

### No Sound Playing

1. Check if audio is enabled: `audioSystem.isEnabled()`
2. Check volume levels: `audioSystem.getConfig()`
3. Verify audio context is resumed (Web Audio API)
4. Check browser console for errors
5. Verify audio files are loaded correctly

### Audio Latency

1. Preload audio files before gameplay
2. Use smaller audio files
3. Consider using audio sprites
4. Check for browser audio processing delays

### Audio Clipping

1. Reduce master volume
2. Limit simultaneous sounds
3. Use audio compression
4. Implement sound priority system

