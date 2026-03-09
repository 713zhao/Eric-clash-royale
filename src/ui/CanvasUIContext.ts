/**
 * Canvas-based UI Context Implementation
 * 
 * Example implementation of UIContext using HTML5 Canvas.
 * This demonstrates how to implement the UI abstraction with a specific technology.
 */

import {
  UIContext,
  ElixirBarState,
  CardHandState,
  DeploymentZoneState,
  BattleTimerState,
  AudioControlsState,
} from './UIComponents.js';
import { Vector2 } from '../types/common.js';

/**
 * Canvas UI Context
 * 
 * Renders UI components using HTML5 Canvas 2D API
 */
export class CanvasUIContext implements UIContext {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private selectedCardIndex: number | null = null;
  private dragPosition: Vector2 | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to get 2D context from canvas');
    }
    this.ctx = ctx;
  }

  /**
   * Render elixir bar with current count and regeneration progress
   */
  renderElixirBar(state: ElixirBarState): void {
    const { current, max, regenerationProgress } = state;
    
    const barWidth = 200;
    const barHeight = 30;
    const x = this.canvas.width / 2 - barWidth / 2;
    const y = this.canvas.height - 150;

    // Background
    this.ctx.fillStyle = '#333333';
    this.ctx.fillRect(x, y, barWidth, barHeight);

    // Filled portion (current elixir)
    const fillWidth = (current / max) * barWidth;
    this.ctx.fillStyle = '#FF00FF';
    this.ctx.fillRect(x, y, fillWidth, barHeight);

    // Regeneration progress (partial elixir)
    if (regenerationProgress > 0) {
      const regenStart = fillWidth;
      const regenWidth = (regenerationProgress / max) * barWidth;
      this.ctx.fillStyle = '#FF00FF80'; // Semi-transparent
      this.ctx.fillRect(x + regenStart, y, regenWidth, barHeight);
    }

    // Border
    this.ctx.strokeStyle = '#FFFFFF';
    this.ctx.lineWidth = 2;
    this.ctx.strokeRect(x, y, barWidth, barHeight);

    // Text
    this.ctx.fillStyle = '#FFFFFF';
    this.ctx.font = 'bold 16px Arial';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillText(`${Math.floor(current)} / ${max}`, x + barWidth / 2, y + barHeight / 2);
  }

  /**
   * Render card hand (4 cards)
   */
  renderCardHand(state: CardHandState): void {
    const { cards, selectedCardIndex } = state;
    
    const cardWidth = 80;
    const cardHeight = 100;
    const spacing = 10;
    const totalWidth = cards.length * cardWidth + (cards.length - 1) * spacing;
    const startX = this.canvas.width / 2 - totalWidth / 2;
    const y = this.canvas.height - 120;

    for (let i = 0; i < cards.length; i++) {
      const card = cards[i];
      const x = startX + i * (cardWidth + spacing);
      const isSelected = i === selectedCardIndex;

      // Card background
      this.ctx.fillStyle = isSelected ? '#FFD700' : '#4A4A4A';
      this.ctx.fillRect(x, y, cardWidth, cardHeight);

      // Card border
      this.ctx.strokeStyle = isSelected ? '#FFA500' : '#FFFFFF';
      this.ctx.lineWidth = isSelected ? 3 : 1;
      this.ctx.strokeRect(x, y, cardWidth, cardHeight);

      // Card name
      this.ctx.fillStyle = '#FFFFFF';
      this.ctx.font = '12px Arial';
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'top';
      this.ctx.fillText(card.name, x + cardWidth / 2, y + 5);

      // Elixir cost
      this.ctx.fillStyle = '#FF00FF';
      this.ctx.font = 'bold 20px Arial';
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';
      this.ctx.fillText(card.elixirCost.toString(), x + cardWidth / 2, y + cardHeight / 2);

      // Card type
      this.ctx.fillStyle = '#CCCCCC';
      this.ctx.font = '10px Arial';
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'bottom';
      this.ctx.fillText(card.type, x + cardWidth / 2, y + cardHeight - 5);
    }

    // Draw dragged card if dragging
    if (this.dragPosition && selectedCardIndex !== null && selectedCardIndex < cards.length) {
      const card = cards[selectedCardIndex];
      const dragX = this.dragPosition.x - cardWidth / 2;
      const dragY = this.dragPosition.y - cardHeight / 2;

      // Semi-transparent card
      this.ctx.globalAlpha = 0.7;
      this.ctx.fillStyle = '#FFD700';
      this.ctx.fillRect(dragX, dragY, cardWidth, cardHeight);
      this.ctx.strokeStyle = '#FFA500';
      this.ctx.lineWidth = 3;
      this.ctx.strokeRect(dragX, dragY, cardWidth, cardHeight);

      this.ctx.fillStyle = '#FFFFFF';
      this.ctx.font = '12px Arial';
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'top';
      this.ctx.fillText(card.name, dragX + cardWidth / 2, dragY + 5);

      this.ctx.globalAlpha = 1.0;
    }
  }

  /**
   * Render deployment zone highlighting
   */
  renderDeploymentZone(state: DeploymentZoneState): void {
    const { zone, isHighlighted } = state;

    if (!isHighlighted) {
      return;
    }

    // Convert game coordinates to canvas coordinates
    // This is a simple mapping - adjust based on your coordinate system
    const x = zone.minX;
    const y = zone.minY;
    const width = zone.maxX - zone.minX;
    const height = zone.maxY - zone.minY;

    // Draw highlighted zone
    this.ctx.fillStyle = 'rgba(0, 255, 0, 0.2)';
    this.ctx.fillRect(x, y, width, height);

    // Draw border
    this.ctx.strokeStyle = '#00FF00';
    this.ctx.lineWidth = 2;
    this.ctx.setLineDash([5, 5]);
    this.ctx.strokeRect(x, y, width, height);
    this.ctx.setLineDash([]);
  }

  /**
   * Render battle timer and overtime indicator
   */
  renderBattleTimer(state: BattleTimerState): void {
    const { timeRemaining, isOvertime } = state;

    const x = this.canvas.width / 2;
    const y = 30;

    // Format time as MM:SS
    const minutes = Math.floor(timeRemaining / 60);
    const seconds = Math.floor(timeRemaining % 60);
    const timeString = `${minutes}:${seconds.toString().padStart(2, '0')}`;

    // Background
    const bgWidth = 100;
    const bgHeight = 40;
    this.ctx.fillStyle = isOvertime ? '#FF0000' : '#333333';
    this.ctx.fillRect(x - bgWidth / 2, y - bgHeight / 2, bgWidth, bgHeight);

    // Border
    this.ctx.strokeStyle = '#FFFFFF';
    this.ctx.lineWidth = 2;
    this.ctx.strokeRect(x - bgWidth / 2, y - bgHeight / 2, bgWidth, bgHeight);

    // Time text
    this.ctx.fillStyle = '#FFFFFF';
    this.ctx.font = 'bold 20px Arial';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillText(timeString, x, y);

    // Overtime indicator
    if (isOvertime) {
      this.ctx.fillStyle = '#FFFF00';
      this.ctx.font = 'bold 12px Arial';
      this.ctx.fillText('OVERTIME', x, y + 25);
    }
  }

  /**
   * Handle card selection
   */
  onCardSelected(cardIndex: number): void {
    this.selectedCardIndex = cardIndex;
  }

  /**
   * Handle card deselection
   */
  onCardDeselected(): void {
    this.selectedCardIndex = null;
    this.dragPosition = null;
  }

  /**
   * Handle card drag start
   */
  onCardDragStart(cardIndex: number, position: Vector2): void {
    this.selectedCardIndex = cardIndex;
    this.dragPosition = position;
  }

  /**
   * Handle card drag move
   */
  onCardDragMove(position: Vector2): void {
    this.dragPosition = position;
  }

  /**
   * Handle card drag end
   */
  onCardDragEnd(position: Vector2): void {
    this.dragPosition = null;
  }

  /**
   * Render audio controls
   * Requirement 19.5: Display volume controls for SFX and music
   */
  renderAudioControls(state: AudioControlsState): void {
    const { sfxVolume, musicVolume, enabled } = state;

    const x = this.canvas.width - 150;
    const y = 20;
    const width = 130;
    const sliderWidth = 100;
    const sliderHeight = 10;

    // Background panel
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    this.ctx.fillRect(x, y, width, 100);

    // Border
    this.ctx.strokeStyle = '#FFFFFF';
    this.ctx.lineWidth = 1;
    this.ctx.strokeRect(x, y, width, 100);

    // Title
    this.ctx.fillStyle = '#FFFFFF';
    this.ctx.font = 'bold 12px Arial';
    this.ctx.textAlign = 'left';
    this.ctx.textBaseline = 'top';
    this.ctx.fillText('Audio', x + 10, y + 5);

    // Enabled/Disabled indicator
    this.ctx.fillStyle = enabled ? '#00FF00' : '#FF0000';
    this.ctx.font = '10px Arial';
    this.ctx.fillText(enabled ? 'ON' : 'OFF', x + width - 30, y + 5);

    // SFX Volume label
    this.ctx.fillStyle = '#FFFFFF';
    this.ctx.font = '10px Arial';
    this.ctx.fillText('SFX:', x + 10, y + 30);

    // SFX Volume slider background
    this.ctx.fillStyle = '#333333';
    this.ctx.fillRect(x + 10, y + 45, sliderWidth, sliderHeight);

    // SFX Volume slider fill
    this.ctx.fillStyle = '#00FF00';
    this.ctx.fillRect(x + 10, y + 45, sliderWidth * sfxVolume, sliderHeight);

    // SFX Volume percentage
    this.ctx.fillStyle = '#FFFFFF';
    this.ctx.font = '10px Arial';
    this.ctx.textAlign = 'right';
    this.ctx.fillText(`${Math.round(sfxVolume * 100)}%`, x + width - 10, y + 43);

    // Music Volume label
    this.ctx.fillStyle = '#FFFFFF';
    this.ctx.font = '10px Arial';
    this.ctx.textAlign = 'left';
    this.ctx.fillText('Music:', x + 10, y + 65);

    // Music Volume slider background
    this.ctx.fillStyle = '#333333';
    this.ctx.fillRect(x + 10, y + 80, sliderWidth, sliderHeight);

    // Music Volume slider fill
    this.ctx.fillStyle = '#0000FF';
    this.ctx.fillRect(x + 10, y + 80, sliderWidth * musicVolume, sliderHeight);

    // Music Volume percentage
    this.ctx.fillStyle = '#FFFFFF';
    this.ctx.font = '10px Arial';
    this.ctx.textAlign = 'right';
    this.ctx.fillText(`${Math.round(musicVolume * 100)}%`, x + width - 10, y + 78);
  }

  /**
   * Handle SFX volume change
   */
  onSFXVolumeChange(volume: number): void {
    // This is a callback that would be triggered by UI interaction
    // In a real implementation, this would update the audio system
    console.log(`SFX volume changed to ${volume}`);
  }

  /**
   * Handle music volume change
   */
  onMusicVolumeChange(volume: number): void {
    // This is a callback that would be triggered by UI interaction
    // In a real implementation, this would update the audio system
    console.log(`Music volume changed to ${volume}`);
  }

  /**
   * Handle audio toggle
   */
  onAudioToggle(enabled: boolean): void {
    // This is a callback that would be triggered by UI interaction
    // In a real implementation, this would enable/disable the audio system
    console.log(`Audio ${enabled ? 'enabled' : 'disabled'}`);
  }

  /**
   * Clear the canvas
   */
  clear(): void {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }
}
