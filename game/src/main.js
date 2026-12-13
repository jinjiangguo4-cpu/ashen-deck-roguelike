// main.js — bootstrap and interaction for Ashen Deck.
// Owns the live run state and the UI state (selection, overlays, hover),
// dispatches clicks/keys into engine.js rules, ages floating combat text,
// and redraws the canvas every animation frame.

import {
  createRun, chooseBlessing, travelTo, playCard, usePotion, endTurn,
  takeRewardCard, takeRewardPotion, takeRewardRelic, backToMap,
  buyShopItem, shopRemoveCard, restHeal, restUpgrade, chooseEvent,
} from './engine.js';
import { CARDS, RELICS, POTIONS, cardDef, cardName, cardText } from './cards.js';
import { drawFrame } from './render.js';
import { attachInput, hitAt } from './input.js';
import { stageShot } from './shots.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = params.get('seed') || 'ashen-1';

const ui = {
  screen: shotName ? 'game' : 'title',
  seedText: seedParam,
  editingSeed: false,
  mouse: { x: 0, y: 0 },
  hoverCard: null,
  hoverReward: null,
  selectedCard: null,
  selectedPotion: null,
  showDeck: false,
  picker: null,
  tooltip: null,
  time: 0,
  heroHurt: 0,
  muted: false,
};

let state = shotName ? stageShot(shotName, seedParam) : null;
let hits = [];
let lastScreen = state ? state.screen : 'title';

function announce(message) {
  if (message) statusEl.textContent = message;
}

function newRun() {
  state = createRun(ui.seedText.trim() || 'ashen-1');
  ui.screen = 'game';
  ui.editingSeed = false;
  ui.selectedCard = null;
  ui.selectedPotion = null;
  ui.showDeck = false;
  ui.picker = null;
  announce('A new climb begins. Choose a blessing.');
  sfx('power');
}

function clearSelection() {
  ui.selectedCard = null;
  ui.selectedPotion = null;
}

/** Try to play the hand card at `index`; select it first if it needs a target. */
function activateCard(index) {
  const card = state.combat.hand[index];
  if (!card) return;
  const def = cardDef(card);
  if (def.cost > state.combat.energy) {
    state.message = `Not enough Energy for ${cardName(card)} (needs ${def.cost}).`;
    sfx('click');
    return;
  }
  if (def.target === 'enemy') {
    ui.selectedCard = ui.selectedCard === index ? null : index;
    ui.selectedPotion = null;
    sfx('click');
    return;
  }
  if (playCard(state, card, null)) {
    sfx(def.type === 'attack' ? 'hit' : def.type === 'power' ? 'power' : 'card');
    clearSelection();
    announce(state.message);
  }
}

function activatePotion(index) {
  if (!state.combat || state.screen !== 'combat') {
    state.message = `${POTIONS[state.potions[index]].name}: ${POTIONS[state.potions[index]].text} (use in combat)`;
    return;
  }
  const def = POTIONS[state.potions[index]];
  if (def.target === 'enemy') {
    ui.selectedPotion = ui.selectedPotion === index ? null : index;
    ui.selectedCard = null;
    sfx('click');
    return;
  }
  if (usePotion(state, index, null)) {
    sfx('heal');
    clearSelection();
    announce(state.message);
  }
}

function clickEnemy(enemy) {
  if (ui.selectedCard !== null) {
    const card = state.combat.hand[ui.selectedCard];
    if (card && playCard(state, card, enemy)) {
      sfx('hit');
      clearSelection();
      announce(state.message);
    }
  } else if (ui.selectedPotion !== null) {
    if (usePotion(state, ui.selectedPotion, enemy)) {
      sfx('burn');
      clearSelection();
      announce(state.message);
    }
  }
}

/** Dispatch one clicked hit region into the engine. */
function dispatch(hit) {
  if (!hit) {
    clearSelection();
    return;
  }
  const { action, data } = hit;
  switch (action) {
    case 'newRun': newRun(); break;
    case 'editSeed': ui.editingSeed = true; break;
    case 'blessing': chooseBlessing(state, data); sfx('power'); announce(state.message); break;
    case 'node': travelTo(state, data); clearSelection(); sfx('click'); announce(state.message); break;
    case 'card': activateCard(data); break;
    case 'enemy': clickEnemy(data); break;
    case 'potion': activatePotion(data); break;
    case 'endTurn':
      clearSelection();
      endTurn(state);
      sfx(state.hp > 0 ? 'click' : 'lose');
      announce(state.screen === 'combat' ? `Turn ${state.combat.turn}.` : state.message);
      break;
    case 'rewardCard': takeRewardCard(state, data); sfx('card'); announce(state.message); break;
    case 'rewardPotion': takeRewardPotion(state); sfx('coin'); break;
    case 'rewardRelic': takeRewardRelic(state, data); sfx('power'); announce(state.message); break;
    case 'rewardDone': backToMap(state); sfx('click'); break;
    case 'buyCard': if (buyShopItem(state, 'cards', data)) sfx('coin'); break;
    case 'buyRelic': if (buyShopItem(state, 'relics', data)) sfx('power'); break;
    case 'buyPotion': if (buyShopItem(state, 'potions', data)) sfx('coin'); break;
    case 'shopRemove': ui.picker = 'remove'; break;
    case 'leaveShop': backToMap(state); sfx('click'); break;
    case 'restHeal': if (restHeal(state)) sfx('heal'); announce(state.message); break;
    case 'restUpgrade': ui.picker = 'upgrade'; break;
    case 'leaveRest': backToMap(state); sfx('click'); break;
    case 'eventChoice': chooseEvent(state, data); sfx('click'); announce(state.message); break;
    case 'deck': ui.showDeck = !ui.showDeck; ui.picker = null; break;
    case 'closeOverlay': ui.showDeck = false; ui.picker = null; break;
    case 'pickerCard':
      if (ui.picker === 'upgrade' && restUpgrade(state, data)) sfx('power');
      if (ui.picker === 'remove' && shopRemoveCard(state, data)) sfx('burn');
      ui.picker = null;
      announce(state.message);
      break;
    case 'mute':
      ui.muted = !ui.muted;
      setMuted(ui.muted);
      break;
    case 'relicInfo':
      state.message = `${RELICS[data].name}: ${RELICS[data].text}`;
      break;
    default: break;
  }
}

function tooltipFor(hit) {
  if (!hit || !state) return null;
  if (hit.action === 'relicInfo') return `${RELICS[hit.data].name} — ${RELICS[hit.data].text}`;
  if (hit.action === 'potion') {
    const def = POTIONS[state.potions[hit.data]];
    return def ? `${def.name} — ${def.text}` : null;
  }
  if (hit.action === 'node') {
    const labels = {
      battle: 'Battle — win gold and draft a card.',
      elite: 'Elite — a hard fight that pays a relic.',
      rest: 'Rest — heal 30% or upgrade a card.',
      shop: 'Shop — cards, relics, potions, card removal.',
      event: 'Event — a strange room with a choice.',
      boss: 'The Hollow King — end the run, one way or another.',
    };
    return labels[hit.data.type] ?? null;
  }
  if (hit.action === 'card' && state.combat) {
    const card = state.combat.hand[hit.data];
    return card ? `${cardName(card)} (${CARDS[card.id].type}) — ${cardText(card)}` : null;
  }
  return null;
}

function onMove(point) {
  ui.mouse = point;
  const hit = hitAt(hits, point);
  ui.hoverCard = hit && hit.action === 'card' ? hit.data : null;
  ui.hoverReward = hit && hit.action === 'rewardCard' ? hit.data : null;
  ui.tooltip = tooltipFor(hit);
  canvas.style.cursor = hit ? 'pointer' : 'default';
}

function onClick(point) {
  ui.mouse = point;
  dispatch(hitAt(hits, point));
}

function onKey(key) {
  if (ui.screen === 'title') {
    if (ui.editingSeed) {
      if (key === 'Enter') newRun();
      else if (key === 'Backspace') ui.seedText = ui.seedText.slice(0, -1);
      else if (key === 'Escape') ui.editingSeed = false;
      else if (key.length === 1 && ui.seedText.length < 24) ui.seedText += key;
      return;
    }
    if (key === 'Enter' || key === ' ') newRun();
    return;
  }
  if (!state) return;
  if (key === 'Escape') {
    clearSelection();
    ui.showDeck = false;
    ui.picker = null;
  } else if (key === 'd' || key === 'D') {
    ui.showDeck = !ui.showDeck;
  } else if (key === 'm' || key === 'M') {
    ui.muted = !ui.muted;
    setMuted(ui.muted);
  } else if (state.screen === 'combat' && !ui.showDeck && !ui.picker) {
    if (key === ' ' || key === 'e' || key === 'E') {
      clearSelection();
      endTurn(state);
      sfx('click');
    } else if (/^[1-9]$/.test(key)) {
      activateCard(Number(key) - 1);
    }
  } else if ((state.screen === 'victory' || state.screen === 'gameover') && key === 'Enter') {
    ui.screen = 'title';
    state = null;
  }
}

attachInput(canvas, { onMove, onClick, onKey });

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  ui.time += dt;
  if (state) {
    for (const fx of state.fx) fx.t += dt;
    state.fx = state.fx.filter((fx) => fx.t < 1.3);
    if (state.combat) {
      for (const enemy of state.combat.enemies) enemy.flash = Math.max(0, enemy.flash - dt * 2.4);
    }
    ui.heroHurt = state.fx.some((fx) => fx.kind === 'heroDamage' && fx.t < 0.35) ? 1 : 0;
    if (state.screen !== lastScreen) {
      if (state.screen === 'victory') sfx('win');
      if (state.screen === 'gameover') sfx('lose');
      if (state.screen === 'reward') sfx('coin');
      lastScreen = state.screen;
      announce(state.message);
    }
  }
  hits = drawFrame(ctx, state, ui);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A small handle for automated play-testing in a headless browser.
window.AshenDeck = {
  get state() { return state; },
  get ui() { return ui; },
  newRun,
  dispatchAt(x, y) { onClick({ x, y }); },
  hits: () => hits.map((h) => ({ action: h.action, x: h.x + h.w / 2, y: h.y + h.h / 2 })),
  muted: isMuted,
};

