// shots.js — deterministic screenshot scenes behind ?shot=cover|map|reward|boss.
// Each scene is reached by really playing the game with the engine's
// autopilot (same functions a player's clicks call) until the wanted moment
// arrives, so every screenshot is an honest frame of a real run. A seed
// search keeps the scenes robust: if the autopilot dies before the boss on
// one seed, the next seed is tried, deterministically.

import {
  createRun, chooseBlessing, availableNodes, travelTo, autopilotTurn,
  autopilotReward, backToMap, buyShopItem, shopRemoveCard, restHeal,
  restUpgrade, chooseEvent, playCard, canPlay, livingEnemies,
} from './engine.js';
import { CARDS } from './cards.js';

function bestBlessingIndex(state) {
  const rank = ['heirloom', 'arsenal', 'vitality', 'temper', 'purge', 'warChest'];
  return state.blessings.map((b, i) => [rank.indexOf(b.id), i]).sort((a, b) => a[0] - b[0])[0][1];
}

/** One autopilot decision outside combat, mirroring engine.autopilotRun. */
function autopilotStep(state) {
  if (state.screen === 'map') {
    const options = availableNodes(state);
    if (!options.length) return false;
    const hurt = state.hp < state.maxHp * 0.6;
    const pick = options.find((n) => n.type === 'boss')
      ?? (hurt ? options.find((n) => n.type === 'rest') : null)
      ?? options.find((n) => n.type === 'elite' && state.hp > state.maxHp * 0.62)
      ?? options.find((n) => n.type === 'shop' && state.gold >= 110)
      ?? options.find((n) => n.type === 'event')
      ?? options.find((n) => n.type === 'battle')
      ?? options[0];
    travelTo(state, pick);
  } else if (state.screen === 'combat') {
    autopilotTurn(state);
  } else if (state.screen === 'reward') {
    autopilotReward(state);
    backToMap(state);
  } else if (state.screen === 'shop') {
    buyShopItem(state, 'relics', 0);
    const starter = state.deck.find((c) => CARDS[c.id].rarity === 'starter' && !c.up);
    if (starter && state.gold >= state.removeCost + 40) shopRemoveCard(state, starter);
    backToMap(state);
  } else if (state.screen === 'rest') {
    if (state.hp < state.maxHp * 0.62) restHeal(state);
    else {
      const card = state.deck.find((c) => !c.up && CARDS[c.id].type === 'attack')
        ?? state.deck.find((c) => !c.up);
      if (card) restUpgrade(state, card);
    }
    backToMap(state);
  } else if (state.screen === 'event') {
    chooseEvent(state, 0);
    if (state.screen === 'reward') { autopilotReward(state); backToMap(state); }
  } else {
    return false;
  }
  return true;
}

/**
 * Drive a run until `stop(state)` is true (checked before each step) or the
 * run ends. Returns the state, or null when the moment never arrived.
 */
function driveUntil(seed, stop, maxSteps = 300) {
  const state = createRun(seed);
  chooseBlessing(state, bestBlessingIndex(state));
  for (let step = 0; step < maxSteps; step += 1) {
    if (stop(state)) return state;
    if (state.screen === 'victory' || state.screen === 'gameover') return null;
    if (!autopilotStep(state)) return null;
  }
  return stop(state) ? state : null;
}

/** Play a couple of turns so the frame shows a fight in progress. */
function fightForward(state, turns) {
  for (let i = 0; i < turns; i += 1) {
    if (state.screen !== 'combat' || state.combat.over) break;
    autopilotTurn(state);
  }
  // Spend a little energy on a block/power so Block and statuses show,
  // while keeping a full-looking hand.
  if (state.screen === 'combat' && !state.combat.over) {
    const card = state.combat.hand.find((c) => canPlay(state, c)
      && (CARDS[c.id].type === 'power' || CARDS[c.id].block));
    if (card && state.combat.hand.length >= 5) {
      playCard(state, card, livingEnemies(state)[0]);
    }
    state.fx = state.fx.slice(-2);
    state.fx.forEach((fx, i) => {
      fx.t = 0.12 + i * 0.22;
      fx.jitter = i === 0 ? -46 : 52;
      fx.dy = i * -34;
    });
    for (const enemy of state.combat.enemies) enemy.flash = 0;
  }
  return state;
}

const SCENES = {
  // Cover: an elite fight mid-run — hand, energy, intents, relics, deck.
  cover(seed) {
    return driveUntil(seed, (s) => s.screen === 'combat'
      && (s.combat.nodeType === 'elite' || (s.floor >= 8 && s.combat.enemies.length >= 2))
      && s.relics.length >= 1);
  },
  // Map: several floors cleared, a real path behind, choices ahead.
  map(seed) {
    return driveUntil(seed, (s) => s.screen === 'map' && s.floor >= 6 && s.relics.length >= 1);
  },
  // Reward: the deckbuilding moment after an elite — relic plus card draft.
  reward(seed) {
    return driveUntil(seed, (s) => s.screen === 'reward' && s.reward.isElite && s.reward.cards.length === 3);
  },
  // Boss: the Hollow King, reached with a built deck.
  boss(seed) {
    return driveUntil(seed, (s) => s.screen === 'combat' && s.combat.nodeType === 'boss' && s.hp >= 34);
  },
};

/**
 * Stage the named scene (cover, map, reward or boss). Tries the given seed,
 * then deterministic variants, until the autopilot reaches the moment.
 * Returns a live game state the player could keep playing from.
 */
export function stageShot(name, seedText) {
  const scene = SCENES[name] ?? SCENES.cover;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const seed = attempt === 0 ? seedText : `${seedText}-${attempt}`;
    const state = scene(seed);
    if (!state) continue;
    if (name === 'cover') fightForward(state, 1);
    if (name === 'boss') fightForward(state, 2);
    if (state.screen === 'gameover') continue;
    // Cover quality gate: a drafted (non-starter) card in hand and a hero
    // who is hurt but standing, so the frame shows a real mid-run deck.
    if (name === 'cover') {
      const drafted = state.combat.hand.some((c) => CARDS[c.id].rarity !== 'starter');
      const attacking = state.combat.enemies.some((e) => e.hp > 0
        && (e.move.kind === 'attack' || e.move.kind === 'attackDebuff'));
      if (!drafted || !attacking || state.hp < 26) continue;
    }
    if (name === 'boss') {
      const attacking = state.combat.enemies.some((e) => e.hp > 0
        && (e.move.kind === 'attack' || e.move.kind === 'attackDebuff'));
      if (!attacking || state.hp < 24) continue;
    }
    state.message = name === 'cover'
      ? (state.combat.nodeType === 'elite'
        ? 'An elite bars the stair — read its intent!'
        : 'Ambush on the stair — read their intents!')
      : name === 'boss' ? 'The Hollow King rises from his cold throne.'
        : state.message;
    return state;
  }
  // Fallback: a fresh run on the map (never expected; keeps the page alive).
  const state = createRun(seedText);
  chooseBlessing(state, 0);
  return state;
}
