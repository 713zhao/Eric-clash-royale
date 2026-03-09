/**
 * Canvas-based Audio Controls Context Implementation
 * 
 * Example implementation of AudioControlsContext using HTML5 Canvas.
 * This demonstrates how to render audio controls with sliders and toggle buttons.
 */

import {
  AudioControlsContext,
  AudioControlsState,
  AudioControlsConfig,
} from './AudioControls.js';

/**
 * Canvas-based audio controls context
 */
export class CanvasAudioControlsContext implements AudioControlsContext {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: {
    onMasterVolumeChange?: (volume: number) => void;
    onSFXVolumeChange?: (volume: number) => void;
    onMusicVolumeChange?: (volume: number) => void;
    onAudioToggle?: (enabled: boolean) => void;
  } = {};

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to get 2D context from canvas');
    }
    this.ctx = ctx;
  }

  /**
   * Render audio controls on canvas
   */
  renderAudioControls(state: AudioControlsState, config: AudioControlsConfig): void {
    const { position } = config;
    const padding = 20;
    const controlWidth = 200;
    const controlHeight = 30;
    const spacing = 10;

    // Calculate position
    let x = padding;
    let y = padding;

    if (position === 'top-right' || position === 'bottom-right') {
      x = this.canvas.width - controlWidth - padding;
    }

    if (position === 'bottom-left' || position === 'bottom-right') {
      const totalHeight = this.calculateTotalHeight(config, controlHeight, spacing);
      y = this.canvas.height - totalHeight - padding;
    }

    // Draw background panel
    const totalHeight = this.calculateTotalHeight(config, controlHeight, spacing);
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    this.ctx.fillRect(x - 10, y - 10, controlWidth + 20, totalHeight + 20);

    let currentY = y;

    // Draw master volume control
    if (config.showMasterVolume) {
      this.drawVolumeSlider(
        x,
        currentY,
        controlWidth,
        controlHeight,
        'Master',
        state.masterVolume,
        state.enabled
      );
      currentY += controlHeight + spacing;
    }

    // Draw SFX volume control
    if (config.showSFXVolume) {
      this.drawVolumeSlider(
        x,
        currentY,
        controlWidth,
        controlHeight,
        'SFX',
        state.sfxVolume,
        state.enabled
      );
      currentY += controlHeight + spacing;
    }

    // Draw music volume control
    if (config.showMusicVolume) {
      this.drawVolumeSlider(
        x,
        currentY,
        controlWidth,
        controlHeight,
        'Music',
        state.musicVolume,
        state.enabled
      );
      currentY += controlHeight + spacing;
    }

    // Draw audio toggle
    if (config.showToggle) {
      this.drawToggle(x, currentY, controlWidth, controlHeight, state.enabled);
    }
  }

  /**
   * Draw a volume slider
   */
  private drawVolumeSlider(
    x: number,
    y: number,
    width: number,
    height: number,
    label: string,
    volume: number,
    enabled: boolean
  ): void {
    const labelWidth = 60;
    const sliderWidth = width - labelWidth - 10;

    // Draw label
    this.ctx.fillStyle = enabled ? '#FFFFFF' : '#888888';
    this.ctx.font = '14px Arial';
    this.ctx.textAlign = 'left';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillText(label, x, y + height / 2);

    // Draw slider track
    const sliderX = x + labelWidth;
    const sliderY = y + height / 2 - 2;
    this.ctx.fillStyle = enabled ? '#444444' : '#333333';
    this.ctx.fillRect(sliderX, sliderY, sliderWidth, 4);

    // Draw slider fill
    if (enabled) {
      this.ctx.fillStyle = '#00FF00';
      this.ctx.fillRect(sliderX, sliderY, sliderWidth * volume, 4);
    }

    // Draw slider handle
    const handleX = sliderX + sliderWidth * volume;
    this.ctx.fillStyle = enabled ? '#FFFFFF' : '#666666';
    this.ctx.beginPath();
    this.ctx.arc(handleX, sliderY + 2, 8, 0, Math.PI * 2);
    this.ctx.fill();

    // Draw volume percentage
    this.ctx.fillStyle = enabled ? '#FFFFFF' : '#888888';
    this.ctx.font = '12px Arial';
    this.ctx.textAlign = 'right';
    this.ctx.fillText(`${Math.round(volume * 100)}%`, x + width, y + height / 2);
  }

  /**
   * Draw audio toggle button
   */
  private drawToggle(
    x: number,
    y: number,
    width: number,
    height: number,
    enabled: boolean
  ): void {
    // Draw button background
    this.ctx.fillStyle = enabled ? '#00AA00' : '#AA0000';
    this.ctx.fillRect(x, y, width, height);

    // Draw button border
    this.ctx.strokeStyle = '#FFFFFF';
    this.ctx.lineWidth = 2;
    this.ctx.strokeRect(x, y, width, height);

    // Draw button text
    this.ctx.fillStyle = '#FFFFFF';
    this.ctx.font = 'bold 14px Arial';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillText(
      enabled ? 'Audio: ON' : 'Audio: OFF',
      x + width / 2,
      y + height / 2
    );
  }

  /**
   * Calculate total height of audio controls
   */
  private calculateTotalHeight(
    config: AudioControlsConfig,
    controlHeight: number,
    spacing: number
  ): number {
    let count = 0;
    if (config.showMasterVolume) count++;
    if (config.showSFXVolume) count++;
    if (config.showMusicVolume) count++;
    if (config.showToggle) count++;
    return count * controlHeight + (count - 1) * spacing;
  }

  /**
   * Set callback for master volume changes
   */
  onMasterVolumeChange(volume: number): void {
    if (this.callbacks.onMasterVolumeChange) {
      this.callbacks.onMasterVolumeChange(volume);
    }
  }

  /**
   * Set callback for SFX volume changes
   */
  onSFXVolumeChange(volume: number): void {
    if (this.callbacks.onSFXVolumeChange) {
      this.callbacks.onSFXVolumeChange(volume);
    }
  }

  /**
   * Set callback for music volume changes
   */
  onMusicVolumeChange(volume: number): void {
    if (this.callbacks.onMusicVolumeChange) {
      this.callbacks.onMusicVolumeChange(volume);
    }
  }

  /**
   * Set callback for audio toggle
   */
  onAudioToggle(enabled: boolean): void {
    if (this.callbacks.onAudioToggle) {
      this.callbacks.onAudioToggle(enabled);
    }
  }

  /**
   * Clear the canvas
   */
  clear(): void {
    // Audio controls are typically overlaid, so we don't clear the entire canvas
    // Instead, we just don't render anything
  }

  /**
   * Register callbacks for audio control events
   */
  setCallbacks(callbacks: {
    onMasterVolumeChange?: (volume: number) => void;
    onSFXVolumeChange?: (volume: number) => void;
    onMusicVolumeChange?: (volume: number) => void;
    onAudioToggle?: (enabled: boolean) => void;
  }): void {
    this.callbacks = callbacks;
  }

  /**
   * Handle mouse events for interactive controls
   * This should be called from your main event handler
   */
  handleMouseEvent(
    event: MouseEvent,
    state: AudioControlsState,
    config: AudioControlsConfig
  ): boolean {
    const rect = this.canvas.getBoundingClientRect();
    const mouseX = event.clientX - rect.left;
    const mouseY = event.clientY - rect.top;

    const { position } = config;
    const padding = 20;
    const controlWidth = 200;
    const controlHeight = 30;
    const spacing = 10;

    // Calculate position
    let x = padding;
    let y = padding;

    if (position === 'top-right' || position === 'bottom-right') {
      x = this.canvas.width - controlWidth - padding;
    }

    if (position === 'bottom-left' || position === 'bottom-right') {
      const totalHeight = this.calculateTotalHeight(config, controlHeight, spacing);
      y = this.canvas.height - totalHeight - padding;
    }

    let currentY = y;

    // Check master volume slider
    if (config.showMasterVolume) {
      if (this.isInSlider(mouseX, mouseY, x, currentY, controlWidth, controlHeight)) {
        const volume = this.calculateVolumeFromMouse(mouseX, x, controlWidth);
        this.onMasterVolumeChange(volume);
        return true;
      }
      currentY += controlHeight + spacing;
    }

    // Check SFX volume slider
    if (config.showSFXVolume) {
      if (this.isInSlider(mouseX, mouseY, x, currentY, controlWidth, controlHeight)) {
        const volume = this.calculateVolumeFromMouse(mouseX, x, controlWidth);
        this.onSFXVolumeChange(volume);
        return true;
      }
      currentY += controlHeight + spacing;
    }

    // Check music volume slider
    if (config.showMusicVolume) {
      if (this.isInSlider(mouseX, mouseY, x, currentY, controlWidth, controlHeight)) {
        const volume = this.calculateVolumeFromMouse(mouseX, x, controlWidth);
        this.onMusicVolumeChange(volume);
        return true;
      }
      currentY += controlHeight + spacing;
    }

    // Check audio toggle
    if (config.showToggle) {
      if (this.isInToggle(mouseX, mouseY, x, currentY, controlWidth, controlHeight)) {
        this.onAudioToggle(!state.enabled);
        return true;
      }
    }

    return false;
  }

  /**
   * Check if mouse is in slider area
   */
  private isInSlider(
    mouseX: number,
    mouseY: number,
    x: number,
    y: number,
    width: number,
    height: number
  ): boolean {
    return mouseX >= x && mouseX <= x + width && mouseY >= y && mouseY <= y + height;
  }

  /**
   * Check if mouse is in toggle area
   */
  private isInToggle(
    mouseX: number,
    mouseY: number,
    x: number,
    y: number,
    width: number,
    height: number
  ): boolean {
    return mouseX >= x && mouseX <= x + width && mouseY >= y && mouseY <= y + height;
  }

  /**
   * Calculate volume from mouse position
   */
  private calculateVolumeFromMouse(mouseX: number, x: number, width: number): number {
    const labelWidth = 60;
    const sliderWidth = width - labelWidth - 10;
    const sliderX = x + labelWidth;
    const relativeX = Math.max(0, Math.min(mouseX - sliderX, sliderWidth));
    return relativeX / sliderWidth;
  }
}
