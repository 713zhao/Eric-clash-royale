/**
 * CardHandManager class implementation
 * Manages card hand and cycle system for players during battle
 */

import { Card } from '../types/card.js';
import { PlayerId } from '../types/common.js';

/**
 * Player hand state
 */
export interface PlayerHandState {
  hand: Card[]; // Always 4 cards
  deck: Card[]; // Full 8-card deck
  nextCardIndex: number; // Index of next card to draw from deck
}

/**
 * CardHandManager handles card hand and cycle mechanics
 * - Initializes hand with 4 random cards from deck
 * - Replaces deployed card with next card in cycle
 * - Maintains hand size invariant of 4 cards
 */
export class CardHandManager {
  private playerHands: Map<PlayerId, PlayerHandState>;

  constructor() {
    this.playerHands = new Map();
  }

  /**
   * Initialize a player's hand with 4 random cards from their deck
   * @param playerId - The player to initialize
   * @param deck - The player's 8-card deck
   */
  initializeHand(playerId: PlayerId, deck: Card[]): void {
    if (deck.length !== 8) {
      throw new Error('Deck must contain exactly 8 cards');
    }

    // Shuffle deck to randomize initial hand
    const shuffledDeck = this.shuffleDeck([...deck]);
    
    // Take first 4 cards as initial hand
    const hand = shuffledDeck.slice(0, 4);
    
    // Next card to draw is at index 4
    const nextCardIndex = 4;

    this.playerHands.set(playerId, {
      hand,
      deck: shuffledDeck,
      nextCardIndex
    });
  }

  /**
   * Get a player's current hand
   * @param playerId - The player to query
   * @returns Array of 4 cards in hand
   */
  getHand(playerId: PlayerId): Card[] {
    const state = this.playerHands.get(playerId);
    if (!state) {
      throw new Error(`Player ${playerId} hand not initialized`);
    }
    return [...state.hand];
  }

  /**
   * Replace a deployed card with the next card in the cycle
   * @param playerId - The player who deployed a card
   * @param deployedCard - The card that was deployed
   * @returns The new card added to hand
   */
  cycleCard(playerId: PlayerId, deployedCard: Card): Card {
    const state = this.playerHands.get(playerId);
    if (!state) {
      throw new Error(`Player ${playerId} hand not initialized`);
    }

    // Find and remove the deployed card from hand
    const cardIndex = state.hand.findIndex(card => card.id === deployedCard.id);
    if (cardIndex === -1) {
      throw new Error(`Card ${deployedCard.id} not found in player's hand`);
    }

    // Get next card from deck cycle
    const nextCard = state.deck[state.nextCardIndex % state.deck.length];
    
    // Replace deployed card with next card
    state.hand[cardIndex] = nextCard;
    
    // Advance to next card in cycle
    state.nextCardIndex = (state.nextCardIndex + 1) % state.deck.length;

    return nextCard;
  }

  /**
   * Get the next card that will be drawn (for UI preview)
   * @param playerId - The player to query
   * @returns The next card in the cycle
   */
  getNextCard(playerId: PlayerId): Card {
    const state = this.playerHands.get(playerId);
    if (!state) {
      throw new Error(`Player ${playerId} hand not initialized`);
    }

    return state.deck[state.nextCardIndex % state.deck.length];
  }

  /**
   * Check if a card is in the player's hand
   * @param playerId - The player to check
   * @param cardId - The card ID to look for
   * @returns true if card is in hand
   */
  hasCardInHand(playerId: PlayerId, cardId: string): boolean {
    const state = this.playerHands.get(playerId);
    if (!state) {
      return false;
    }

    return state.hand.some(card => card.id === cardId);
  }

  /**
   * Get player hand state (for testing and debugging)
   * @param playerId - The player to query
   * @returns Complete hand state
   */
  getHandState(playerId: PlayerId): PlayerHandState | undefined {
    const state = this.playerHands.get(playerId);
    if (!state) {
      return undefined;
    }

    return {
      hand: [...state.hand],
      deck: [...state.deck],
      nextCardIndex: state.nextCardIndex
    };
  }

  /**
   * Shuffle a deck using Fisher-Yates algorithm
   * @param deck - The deck to shuffle
   * @returns Shuffled deck
   */
  private shuffleDeck(deck: Card[]): Card[] {
    const shuffled = [...deck];
    
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    
    return shuffled;
  }
}
