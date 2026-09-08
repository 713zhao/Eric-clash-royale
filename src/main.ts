/**
 * Browser entry point — wires all client systems to the DOM
 */
import { GameClient } from './client/GameClient.js';
import { CanvasRenderContext } from './rendering/CanvasRenderContext.js';
import { CanvasUIContext } from './ui/CanvasUIContext.js';
import { CanvasEffectContext } from './effects/CanvasEffectContext.js';
import { WebAudioContext } from './audio/WebAudioContext.js';
import { Card } from './types/card.js';
import { CardType, Rarity } from './types/enums.js';

// ── DOM refs ──────────────────────────────────────────────────────────────────
const gameCanvas  = document.getElementById('game-canvas')  as HTMLCanvasElement;
const uiCanvas    = document.getElementById('ui-canvas')    as HTMLCanvasElement;
const statusEl    = document.getElementById('status')       as HTMLElement;
const logEl       = document.getElementById('message-log')  as HTMLElement;
const btnConnect  = document.getElementById('btn-connect')  as HTMLButtonElement;
const btnMatchmake= document.getElementById('btn-matchmake')as HTMLButtonElement;
const btnDeploy   = document.getElementById('btn-deploy')   as HTMLButtonElement;
const btnForfeit  = document.getElementById('btn-forfeit')  as HTMLButtonElement;

// ── Helpers ───────────────────────────────────────────────────────────────────
function setStatus(msg: string) { statusEl.textContent = msg; }

function log(msg: string, cls: 'info' | 'warn' | 'error' = 'info') {
  const p = document.createElement('p');
  p.className = cls;
  p.textContent = `[${new Date().toLocaleTimeString()}] ${msg}`;
  logEl.appendChild(p);
  logEl.scrollTop = logEl.scrollHeight;
}

function setButtons(connected: boolean, inBattle: boolean) {
  btnConnect.disabled   = connected;
  btnMatchmake.disabled = !connected || inBattle;
  btnDeploy.disabled    = !inBattle;
  btnForfeit.disabled   = !inBattle;
}

// ── Sample deck (8 cards) ─────────────────────────────────────────────────────
function makeDeck(): Card[] {
  const base = { level: 1, rarity: Rarity.COMMON, stats: {} };
  const cards: Card[] = [
    { id: 'c1', name: 'Knight',   type: CardType.TROOP,    elixirCost: 3, ...base },
    { id: 'c2', name: 'Archer',   type: CardType.TROOP,    elixirCost: 3, ...base },
    { id: 'c3', name: 'Giant',    type: CardType.TROOP,    elixirCost: 5, ...base },
    { id: 'c4', name: 'Fireball', type: CardType.SPELL,    elixirCost: 4, ...base },
    { id: 'c5', name: 'Fireball', type: CardType.SPELL,    elixirCost: 4, ...base },
    { id: 'c6', name: 'Goblin',   type: CardType.TROOP,    elixirCost: 2, ...base },
    { id: 'c7', name: 'Minion',   type: CardType.TROOP,    elixirCost: 3, ...base },
    { id: 'c8', name: 'Cannon',   type: CardType.BUILDING, elixirCost: 3, ...base },
  ];
  return cards;
}

// ── Build client ──────────────────────────────────────────────────────────────
const playerId = `player_${Math.random().toString(36).slice(2, 8)}`;

const client = new GameClient({
  serverUrl: 'ws://localhost:8080',
  playerId,
  renderContext: new CanvasRenderContext(gameCanvas),
  uiContext:     new CanvasUIContext(uiCanvas),
  effectContext: new CanvasEffectContext(uiCanvas),
  audioContext:  new WebAudioContext(),
  enablePrediction: true,
  onUserError: (title, message, severity) => {
    log(`${title}: ${message}`, severity === 'warning' ? 'warn' : severity);
    setStatus(`${title}: ${message}`);
  }
});

client.setDeck(makeDeck());

// ── Button handlers ───────────────────────────────────────────────────────────
btnConnect.addEventListener('click', async () => {
  setStatus('Connecting…');
  log('Connecting to server…');
  try {
    await client.connect();
    setStatus('Connected');
    log('Connected to server', 'info');
    setButtons(true, false);
  } catch (err) {
    setStatus('Connection failed');
    log(`Connection failed: ${err}`, 'error');
  }
});

btnMatchmake.addEventListener('click', () => {
  client.joinMatchmaking();
  setStatus('Searching for opponent…');
  log('Joined matchmaking queue', 'info');
});

btnDeploy.addEventListener('click', () => {
  const state = client.getBattleState();
  if (!state) return;
  const myId = client.getPlayerId();
  const playerState = state.players.find(p => p.playerId === myId);
  if (!playerState || playerState.hand.length === 0) {
    log(`No cards in hand (myId=${myId}, players=${state.players.map(p=>p.playerId).join(',')})`, 'warn');
    return;
  }
  const card = playerState.hand[0];
  if (playerState.elixir < card.elixirCost) {
    log(`Not enough elixir (need ${card.elixirCost}, have ${Math.floor(playerState.elixir)})`, 'warn');
    return;
  }
  // Deploy at centre of player's deployment half (bottom half for player1)
  client.deployCard(0, { x: 9, y: 8 });
  log(`Deploying ${card.name} (${card.elixirCost}💧) — elixir: ${Math.floor(playerState.elixir)}`, 'info');
});

btnForfeit.addEventListener('click', () => {
  log('Forfeiting battle…', 'warn');
  client.forfeitBattle();
});

// ── Battle lifecycle feedback ─────────────────────────────────────────────────
// Poll state changes to update UI (lightweight — no extra events needed)
let lastInBattle = false;
setInterval(() => {
  const inBattle = client.isInBattle();
  if (inBattle !== lastInBattle) {
    lastInBattle = inBattle;
    setButtons(true, inBattle);
    if (inBattle) {
      setStatus('Battle in progress!');
      log('Battle started!', 'info');
    } else if (client.getState() === 'CONNECTED' as any) {
      setStatus('Connected — find a match to play');
      log('Battle ended', 'info');
    }
  }
}, 500);

setButtons(false, false);
setStatus('Not connected — click Connect to start');
