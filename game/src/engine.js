// engine.js — the complete rules of Ashen Deck, with no DOM in sight.
// main.js renders this state and feeds it clicks; shots.js and the balance
// sweep drive the same functions with an autopilot, so what is tested is
// exactly what a player plays.
//
// Screens: title -> blessing -> map -> combat -> reward -> map ... -> boss
//          map -> shop | rest | event ; combat defeat -> gameover,
//          boss victory -> victory.

import { Rng } from './random.js';
import { CARDS, RELICS, POTIONS, STARTER_DECK, cardDef, cardName, rewardPool } from './cards.js';
import { ENEMIES, encounterFor, intentLabel } from './enemies.js';
import { RUN_TUNING } from './config.js';

let uidCounter = 1;
export function makeCard(id, up = false) {
  return { id, up, uid: uidCounter++ };
}

export function createRun(seedText) {
  const rng = new Rng(seedText);
  const state = {
    seed: String(seedText),
    rng,
    screen: 'blessing',
    hp: RUN_TUNING.heroMaxHp,
    maxHp: RUN_TUNING.heroMaxHp,
    gold: RUN_TUNING.startingGold,
    deck: STARTER_DECK.map((id) => makeCard(id)),
    relics: [],
    potions: ['fireFlask'],
    potionSlots: 3,
    map: generateMap(rng),
    position: null, // {row, col} of the node last cleared
    floor: 0,
    blessings: rollBlessings(rng),
    combat: null,
    reward: null,
    shop: null,
    event: null,
    restUsed: false,
    removeCost: 75,
    log: [],
    stats: { kills: 0, cardsPlayed: 0, damageDealt: 0, damageTaken: 0, goldEarned: 0, elites: 0, turns: 0 },
    fx: [], // transient effects for the renderer: {kind, text, target, t}
    message: '',
  };
  return state;
}

function rollBlessings(rng) {
  const all = [
    { id: 'vitality', name: 'Vitality', text: '+10 Max HP and heal 10.' },
    { id: 'heirloom', name: 'Heirloom', text: 'Gain a random relic.' },
    { id: 'purge', name: 'Purge', text: 'Remove 2 starting cards. Gain 60 gold.' },
    { id: 'temper', name: 'Temper', text: 'Upgrade 2 random cards in your deck.' },
    { id: 'warChest', name: 'War Chest', text: 'Gain 140 gold and a random potion.' },
    { id: 'arsenal', name: 'Arsenal', text: 'Add a random rare card to your deck.' },
  ];
  return rng.sample(all, 3);
}

export function chooseBlessing(state, index) {
  const blessing = state.blessings[index];
  if (!blessing) return;
  const rng = state.rng;
  if (blessing.id === 'vitality') { state.maxHp += 10; state.hp += 10; }
  if (blessing.id === 'heirloom') gainRelic(state, rng.pick(Object.keys(RELICS).filter((r) => r !== 'crownOfCinders')));
  if (blessing.id === 'purge') {
    const removable = state.deck.filter((c) => CARDS[c.id].rarity === 'starter');
    for (const card of rng.sample(removable, 2)) removeFromDeck(state, card);
    gainGold(state, 60);
  }
  if (blessing.id === 'temper') {
    for (const card of rng.sample(state.deck.filter((c) => !c.up), 2)) card.up = true;
  }
  if (blessing.id === 'warChest') { gainGold(state, 140); gainPotion(state, rng.pick(Object.keys(POTIONS))); }
  if (blessing.id === 'arsenal') state.deck.push(makeCard(rng.pick(rewardPool('rare'))));
  state.message = `Blessing taken: ${blessing.name}. Choose your road.`;
  state.screen = 'map';
}

/** A branching map: 14 rows, the last a single boss node. */
export function generateMap(rng) {
  const rows = [];
  const totalRows = RUN_TUNING.floors;
  for (let row = 0; row < totalRows; row += 1) {
    if (row === totalRows - 1) {
      rows.push([{ row, col: 0, x: 0.5, type: 'boss', next: [], done: false }]);
      continue;
    }
    const count = row === 0 ? 3 : rng.int(3, 4);
    const nodes = [];
    for (let col = 0; col < count; col += 1) {
      nodes.push({
        row, col,
        x: count === 1 ? 0.5 : 0.14 + (0.72 * col) / (count - 1) + rng.next() * 0.05 - 0.025,
        type: nodeTypeFor(rng, row),
        next: [], done: false,
      });
    }
    rows.push(nodes);
  }
  // Guarantee the shape of a good run: a rest before the boss, shops and
  // elites reachable in the middle, no elites in the opening rows.
  rows[totalRows - 2].forEach((n) => { n.type = 'rest'; });
  rows[5][0].type = 'shop';
  rows[9][rows[9].length - 1].type = 'shop';
  if (!rows.flat().some((n) => n.type === 'elite')) rows[7][1].type = 'elite';
  // Edges: each node links to the one or two nearest nodes in the next row,
  // and every next-row node keeps at least one incoming edge.
  for (let row = 0; row < totalRows - 1; row += 1) {
    const here = rows[row];
    const next = rows[row + 1];
    for (const node of here) {
      const sorted = [...next].sort((a, b) => Math.abs(a.x - node.x) - Math.abs(b.x - node.x));
      node.next = [sorted[0].col];
      if (sorted[1] && rng.chance(0.55)) node.next.push(sorted[1].col);
      node.next.sort((a, b) => a - b);
    }
    for (const target of next) {
      if (!here.some((n) => n.next.includes(target.col))) {
        const nearest = [...here].sort((a, b) => Math.abs(a.x - target.x) - Math.abs(b.x - target.x))[0];
        nearest.next = [...new Set([...nearest.next, target.col])].sort((a, b) => a - b);
      }
    }
  }
  return rows;
}

function nodeTypeFor(rng, row) {
  if (row === 0) return 'battle';
  if (row === 1) return rng.weighted([['battle', 7], ['event', 3]]);
  return rng.weighted([
    ['battle', 46], ['event', 16], ['elite', row >= 4 ? 13 : 0],
    ['rest', 12], ['shop', row >= 3 ? 11 : 0],
  ]);
}

/** Nodes the player may travel to right now. */
export function availableNodes(state) {
  if (!state.position) return state.map[0];
  const { row, col } = state.position;
  if (row >= state.map.length - 1) return [];
  const current = state.map[row][col];
  return current.next.map((c) => state.map[row + 1][c]);
}

export function hasRelic(state, id) {
  return state.relics.includes(id);
}

export function gainGold(state, amount) {
  state.gold += amount;
  state.stats.goldEarned += amount;
}

export function gainRelic(state, id) {
  if (state.relics.includes(id)) { gainGold(state, 40); return; }
  state.relics.push(id);
  if (id === 'ironHeart') { state.maxHp += 12; state.hp = Math.min(state.maxHp, state.hp + 12); }
  state.message = `Relic gained: ${RELICS[id].name}.`;
}

export function gainPotion(state, id) {
  if (state.potions.length < state.potionSlots) state.potions.push(id);
}

export function removeFromDeck(state, card) {
  const i = state.deck.indexOf(card);
  if (i >= 0) state.deck.splice(i, 1);
}

// ---------------------------------------------------------------- travel

export function travelTo(state, node) {
  if (!availableNodes(state).includes(node)) return false;
  state.position = { row: node.row, col: node.col };
  state.floor = node.row + 1;
  node.done = true;
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    startCombat(state, node);
  } else if (node.type === 'shop') {
    state.shop = rollShop(state);
    state.screen = 'shop';
    state.message = 'The Ash Merchant tends a brazier of wares.';
  } else if (node.type === 'rest') {
    state.restUsed = false;
    state.screen = 'rest';
    state.message = 'A quiet landing. The spire breathes below you.';
  } else {
    state.event = rollEvent(state);
    state.screen = 'event';
  }
  return true;
}

export function backToMap(state) {
  state.fx = [];
  state.combat = null;
  state.reward = null;
  state.shop = null;
  state.event = null;
  state.screen = 'map';
  state.message = 'Choose your road.';
}

// ---------------------------------------------------------------- combat

function makeEnemy(state, id, row) {
  const def = ENEMIES[id];
  // Ordinary enemies toughen with height; elites and the boss are tuned
  // as written, wherever the road meets them.
  const scale = def.elite || def.boss ? 1 : 1 + Math.min(0.18, Math.max(0, row - 4) * 0.03);
  const hp = Math.round(state.rng.int(def.hp[0], def.hp[1]) * scale);
  const enemy = {
    id, name: def.name, kind: def.kind, elite: !!def.elite, boss: !!def.boss,
    hp, maxHp: hp, block: 0, strength: hasRelic(state, 'crownOfCinders') ? 1 : 0,
    burn: 0, weak: 0, vuln: 0, move: null, lastMoveKind: null, flash: 0,
  };
  enemy.move = chooseMove(state, enemy, true);
  return enemy;
}

function chooseMove(state, enemy, first = false) {
  const def = ENEMIES[enemy.id];
  let moves = def.moves;
  if (first) {
    const opener = moves.find((m) => m.first);
    if (opener) return opener;
  }
  // Avoid three identical intents in a row; the telegraph stays honest.
  const pool = moves.filter((m) => !(m.kind === enemy.lastMoveKind && state.rng.chance(0.7)));
  return state.rng.weighted(pool.map((m) => [m, m.weight ?? 1]));
}

export function startCombat(state, node) {
  const ids = encounterFor(state.rng, node.row, node.type);
  const drawPile = state.rng.shuffle(state.deck.map((c) => ({ ...c })));
  state.combat = {
    nodeType: node.type,
    row: node.row,
    enemies: ids.map((id) => makeEnemy(state, id, node.row)),
    drawPile, hand: [], discardPile: [], exhaustPile: [],
    energy: 0, maxEnergy: RUN_TUNING.baseEnergy + (hasRelic(state, 'crownOfCinders') ? 1 : 0),
    block: hasRelic(state, 'ashCloak') ? 8 : 0,
    strength: hasRelic(state, 'whetstone') ? 1 : 0,
    weak: 0, frail: 0, vuln: 0, thorns: hasRelic(state, 'spikedPauldrons') ? 3 : 0,
    powers: {}, turn: 0, cardsThisTurn: 0, mirrorUsed: false,
    over: false, won: false,
  };
  state.screen = 'combat';
  state.message = node.type === 'boss'
    ? 'The Hollow King rises from his cold throne.'
    : node.type === 'elite' ? 'An elite bars the stair.' : 'Ambush on the stair!';
  beginPlayerTurn(state);
}

export function drawCards(state, n) {
  const c = state.combat;
  for (let i = 0; i < n; i += 1) {
    if (c.hand.length >= 10) return;
    if (c.drawPile.length === 0) {
      if (c.discardPile.length === 0) return;
      c.drawPile = state.rng.shuffle(c.discardPile);
      c.discardPile = [];
      pushFx(state, 'banner', 'Discard reshuffled', 'hero');
    }
    c.hand.push(c.drawPile.pop());
  }
}

function beginPlayerTurn(state) {
  const c = state.combat;
  c.turn += 1;
  state.stats.turns += 1;
  c.cardsThisTurn = 0;
  if (c.turn > 1 && !c.retainBlock) c.block = 0;
  c.retainBlock = false;
  c.energy = c.maxEnergy + (c.turn === 1 && hasRelic(state, 'lantern') ? 1 : 0);
  if (c.powers.ashForm) c.block += 4;
  if (c.powers.stoneSkin) c.block += c.powers.stoneSkin;
  if (c.powers.cinderForm) c.strength += 2;
  const extra = c.turn === 1 && hasRelic(state, 'hourglass') ? 1 : 0;
  drawCards(state, RUN_TUNING.baseDraw + extra);
}

export function pushFx(state, kind, text, target) {
  state.fx.push({ kind, text, target, t: 0 });
  if (state.fx.length > 24) state.fx.shift();
}

export function livingEnemies(state) {
  return state.combat.enemies.filter((e) => e.hp > 0);
}

/** Damage one enemy through block, Vulnerable and Thorns bookkeeping. */
export function damageEnemy(state, enemy, raw) {
  if (enemy.hp <= 0) return 0;
  let dmg = Math.max(0, Math.floor(raw * (enemy.vuln > 0 ? 1.5 : 1)));
  const blocked = Math.min(enemy.block, dmg);
  enemy.block -= blocked;
  dmg -= blocked;
  enemy.hp -= dmg;
  enemy.flash = 1;
  state.stats.damageDealt += dmg;
  pushFx(state, dmg > 0 ? 'damage' : 'blocked', dmg > 0 ? `-${dmg}` : 'Blocked', enemy);
  if (enemy.hp <= 0) {
    enemy.hp = 0;
    state.stats.kills += 1;
    pushFx(state, 'kill', `${enemy.name} falls`, enemy);
  }
  return dmg;
}

export function damageHero(state, raw, ignoreBlock = false) {
  const c = state.combat;
  let dmg = Math.max(0, Math.floor(raw * (!ignoreBlock && c && c.vuln > 0 ? 1.5 : 1)));
  if (!ignoreBlock && c) {
    const blocked = Math.min(c.block, dmg);
    c.block -= blocked;
    dmg -= blocked;
    if (dmg === 0 && raw > 0) pushFx(state, 'blocked', 'Blocked', 'hero');
  }
  if (dmg > 0) {
    state.hp -= dmg;
    state.stats.damageTaken += dmg;
    pushFx(state, 'heroDamage', `-${dmg}`, 'hero');
  }
  if (state.hp <= 0) {
    state.hp = 0;
    if (c) { c.over = true; c.won = false; }
    state.screen = 'gameover';
  }
  return dmg;
}

export function gainBlock(state, amount) {
  const c = state.combat;
  const gained = Math.floor(amount * (c.frail > 0 ? 0.75 : 1));
  c.block += gained;
  pushFx(state, 'block', `+${gained} Block`, 'hero');
  return gained;
}

/** Can this hand card be played right now (energy, combat live)? */
export function canPlay(state, instance) {
  const c = state.combat;
  return !!c && !c.over && cardDef(instance).cost <= c.energy;
}

/**
 * Play a card from hand. `target` is an enemy object for single-target
 * cards; returns true when the card was played.
 */
export function playCard(state, instance, target = null) {
  const c = state.combat;
  if (!canPlay(state, instance)) return false;
  const def = cardDef(instance);
  if (def.target === 'enemy' && (!target || target.hp <= 0)) return false;
  const handIndex = c.hand.indexOf(instance);
  if (handIndex < 0) return false;
  c.hand.splice(handIndex, 1);
  c.energy -= def.cost;
  c.cardsThisTurn += 1;
  state.stats.cardsPlayed += 1;
  state.message = `Played ${cardName(instance)}.`;
  pushFx(state, 'card', cardName(instance), 'hero');

  const targets = def.target === 'all' ? livingEnemies(state)
    : def.target === 'enemy' ? [target] : [];

  if (def.power) {
    c.powers[def.power] = def.power === 'stoneSkin' ? (def.powerAmt ?? 3) : true;
    pushFx(state, 'power', `${def.name}!`, 'hero');
  }
  if (def.dmgFromBlock) {
    damageEnemy(state, target, c.block + (def.block ?? 0));
    if (def.block) gainBlock(state, def.block);
  }
  if (def.dmg) {
    const hits = def.hits ?? 1;
    for (let h = 0; h < hits; h += 1) {
      if (def.target === 'random') {
        const alive = livingEnemies(state);
        if (!alive.length) break;
        damageEnemy(state, state.rng.pick(alive), def.dmg + c.strength);
      } else {
        for (const enemy of targets) {
          if (enemy.hp > 0) damageEnemy(state, enemy, def.dmg + c.strength);
        }
      }
    }
  }
  for (const enemy of targets) {
    if (enemy.hp <= 0) continue;
    if (def.burn) { enemy.burn += def.burn; pushFx(state, 'burn', `Burn ${enemy.burn}`, enemy); }
    if (def.weak) enemy.weak += def.weak;
    if (def.vuln) enemy.vuln += def.vuln;
  }
  if (def.block && !def.dmgFromBlock) gainBlock(state, def.block);
  if (def.strength) { c.strength += def.strength; pushFx(state, 'power', `+${def.strength} Strength`, 'hero'); }
  if (def.thorns) c.thorns += def.thorns;
  if (def.energy) c.energy += def.energy;
  if (def.heal) {
    state.hp = Math.min(state.maxHp, state.hp + def.heal);
    pushFx(state, 'heal', `+${def.heal} HP`, 'hero');
  }
  if (def.draw) drawCards(state, def.draw);
  if (def.selfDmg) damageHero(state, def.selfDmg, true);
  if (c.powers.thousandCuts) {
    for (const enemy of livingEnemies(state)) damageEnemy(state, enemy, 2);
  }
  if (hasRelic(state, 'warDrum') && c.cardsThisTurn % 3 === 0) drawCards(state, 1);

  if (def.type === 'power') {
    // Powers leave the deck for this combat.
  } else if (def.exhaust) {
    if (hasRelic(state, 'soulMirror') && !c.mirrorUsed) {
      c.mirrorUsed = true;
      c.hand.push(instance);
      pushFx(state, 'power', 'Soul Mirror returns it', 'hero');
    } else {
      c.exhaustPile.push(instance);
    }
  } else {
    c.discardPile.push(instance);
  }
  checkCombatEnd(state);
  return true;
}

export function usePotion(state, index, target = null) {
  const c = state.combat;
  const id = state.potions[index];
  if (!c || c.over || !id) return false;
  const def = POTIONS[id];
  if (def.target === 'enemy' && (!target || target.hp <= 0)) return false;
  state.potions.splice(index, 1);
  state.message = `Used ${def.name}.`;
  if (id === 'fireFlask') damageEnemy(state, target, 20);
  if (id === 'ironTonic') gainBlock(state, 14);
  if (id === 'swiftDraught') { c.energy += 2; drawCards(state, 2); }
  if (id === 'mendingSalve') state.hp = Math.min(state.maxHp, state.hp + 16);
  if (id === 'giantStrength') c.strength += 2;
  checkCombatEnd(state);
  return true;
}

function checkCombatEnd(state) {
  const c = state.combat;
  if (!c || c.over) return;
  if (livingEnemies(state).length === 0) {
    c.over = true;
    c.won = true;
    finishCombat(state);
  }
}

/** End the player's turn: discard, then every living enemy acts. */
export function endTurn(state) {
  const c = state.combat;
  if (!c || c.over) return;
  if (c.powers.phoenixRite) state.hp = Math.min(state.maxHp, state.hp + 3);
  const kept = [];
  for (const card of c.hand) {
    const def = cardDef(card);
    if (def.retain) kept.push(card);
    else if (def.ethereal) c.exhaustPile.push(card);
    else c.discardPile.push(card);
  }
  c.hand = kept;
  if (c.weak > 0) c.weak -= 1;
  if (c.frail > 0) c.frail -= 1;
  if (c.vuln > 0) c.vuln -= 1;

  for (const enemy of livingEnemies(state)) {
    // Burn ticks before the enemy acts; Phoenix Rite stops the decay.
    if (enemy.burn > 0) {
      const tick = enemy.burn + (c.powers.emberHeart ? 2 : 0);
      pushFx(state, 'burn', `Burn ${tick}`, enemy);
      enemy.hp -= tick;
      state.stats.damageDealt += tick;
      if (!c.powers.phoenixRite) enemy.burn = Math.max(0, enemy.burn - 1);
      if (enemy.hp <= 0) {
        enemy.hp = 0;
        state.stats.kills += 1;
        pushFx(state, 'kill', `${enemy.name} burns away`, enemy);
        continue;
      }
    }
    enemy.block = 0;
    actEnemy(state, enemy);
    if (state.screen === 'gameover') return;
    if (enemy.weak > 0) enemy.weak -= 1;
    if (enemy.vuln > 0) enemy.vuln -= 1;
    enemy.lastMoveKind = enemy.move.kind;
    enemy.move = chooseMove(state, enemy);
  }
  checkCombatEnd(state);
  if (!c.over) beginPlayerTurn(state);
}

function actEnemy(state, enemy) {
  const c = state.combat;
  const move = enemy.move;
  pushFx(state, 'enemyAct', `${enemy.name}: ${intentLabel(move, enemy.strength, enemy.weak)}`, enemy);
  const hitDamage = (d) => Math.max(0, Math.floor((d + enemy.strength) * (enemy.weak > 0 ? 0.75 : 1)));
  if (move.kind === 'attack' || move.kind === 'attackDebuff') {
    const hits = move.hits ?? 1;
    for (let h = 0; h < hits; h += 1) {
      const before = state.hp;
      damageHero(state, hitDamage(move.dmg));
      if (c.thorns > 0 && enemy.hp > 0) damageEnemy(state, enemy, c.thorns);
      if (state.hp < before) pushFx(state, 'shake', '', 'hero');
      if (state.screen === 'gameover' || enemy.hp <= 0) break;
    }
  }
  if (move.kind === 'block') enemy.block += move.block;
  if (move.kind === 'buff') enemy.strength += move.strength;
  if (move.kind === 'heal') enemy.hp = Math.min(enemy.maxHp, enemy.hp + move.heal);
  if (move.kind === 'debuff' || move.kind === 'attackDebuff') {
    if (move.weak) c.weak += move.weak;
    if (move.frail) c.frail += move.frail;
    if (move.vuln) { c.vuln += move.vuln; pushFx(state, 'debuff', `Vulnerable ${c.vuln}`, 'hero'); }
  }
}

// ---------------------------------------------------------------- rewards

function rollCardChoices(state, count = 3) {
  const choices = [];
  const seen = new Set();
  while (choices.length < count) {
    const roll = state.rng.next();
    const rarity = roll < 0.08 ? 'rare' : roll < 0.38 ? 'uncommon' : 'common';
    const id = state.rng.pick(rewardPool(rarity));
    if (seen.has(id)) continue;
    seen.add(id);
    choices.push(makeCard(id));
  }
  return choices;
}

function finishCombat(state) {
  const c = state.combat;
  const isBoss = c.nodeType === 'boss';
  const isElite = c.nodeType === 'elite';
  if (isElite) state.stats.elites += 1;
  let gold = isBoss ? 120 : isElite ? state.rng.int(55, 75) : state.rng.int(16, 30);
  if (hasRelic(state, 'greedyPurse')) gold = Math.round(gold * 1.3);
  gainGold(state, gold);
  if (hasRelic(state, 'bloodVial')) state.hp = Math.min(state.maxHp, state.hp + 3);
  if (isElite && hasRelic(state, 'everfullFlask')) gainPotion(state, state.rng.pick(Object.keys(POTIONS)));
  const potion = state.rng.chance(isElite ? 0.8 : 0.35) ? state.rng.pick(Object.keys(POTIONS)) : null;
  const relicChoices = isElite || isBoss
    ? state.rng.sample(Object.keys(RELICS).filter((r) => !state.relics.includes(r)), isBoss ? 3 : 1)
    : [];
  state.reward = {
    gold, potion, potionTaken: false,
    cards: isBoss ? [] : rollCardChoices(state),
    relics: relicChoices, relicTaken: false,
    isBoss, isElite,
  };
  state.fx = [];
  state.screen = isBoss ? 'victory' : 'reward';
  state.message = isBoss ? 'The Hollow King is unmade. The spire exhales.'
    : `Victory. ${gold} gold among the ashes.`;
}

export function takeRewardCard(state, index) {
  const reward = state.reward;
  if (!reward || !reward.cards[index]) return;
  state.deck.push(reward.cards[index]);
  state.message = `${cardName(reward.cards[index])} added to your deck (${state.deck.length} cards).`;
  reward.cards = [];
}

export function takeRewardPotion(state) {
  const reward = state.reward;
  if (!reward || !reward.potion || reward.potionTaken) return;
  gainPotion(state, reward.potion);
  reward.potionTaken = true;
}

export function takeRewardRelic(state, index) {
  const reward = state.reward;
  if (!reward || reward.relicTaken || !reward.relics[index]) return;
  gainRelic(state, reward.relics[index]);
  reward.relicTaken = true;
}

// ---------------------------------------------------------------- shop

function rollShop(state) {
  const discount = hasRelic(state, 'merchantSeal') ? 0.75 : 1;
  const price = (base) => Math.round(base * discount);
  const cards = rollCardChoices(state, 5).map((card) => ({
    card, sold: false,
    price: price(CARDS[card.id].rarity === 'rare' ? 150 : CARDS[card.id].rarity === 'uncommon' ? 95 : 55),
  }));
  const relicPool = Object.keys(RELICS).filter((r) => !state.relics.includes(r));
  const relics = state.rng.sample(relicPool, 2).map((id) => ({ id, sold: false, price: price(160) }));
  const potions = state.rng.sample(Object.keys(POTIONS), 2).map((id) => ({ id, sold: false, price: price(45) }));
  return { cards, relics, potions, removeUsed: false };
}

export function buyShopItem(state, kind, index) {
  const shop = state.shop;
  if (!shop) return false;
  const item = shop[kind][index];
  if (!item || item.sold || state.gold < item.price) return false;
  state.gold -= item.price;
  item.sold = true;
  if (kind === 'cards') { state.deck.push(item.card); state.message = `Bought ${cardName(item.card)}.`; }
  if (kind === 'relics') gainRelic(state, item.id);
  if (kind === 'potions') { gainPotion(state, item.id); state.message = `Bought ${POTIONS[item.id].name}.`; }
  return true;
}

export function shopRemoveCard(state, card) {
  const shop = state.shop;
  if (!shop || shop.removeUsed || state.gold < state.removeCost) return false;
  state.gold -= state.removeCost;
  state.removeCost += 25;
  shop.removeUsed = true;
  removeFromDeck(state, card);
  state.message = `${cardName(card)} burned out of your deck.`;
  return true;
}

// ---------------------------------------------------------------- rest

export function restHeal(state) {
  if (state.restUsed) return false;
  const base = Math.round(state.maxHp * 0.3);
  const amount = Math.round(base * (hasRelic(state, 'phoenixFeather') ? 1.5 : 1));
  state.hp = Math.min(state.maxHp, state.hp + amount);
  state.restUsed = true;
  state.message = `You rest and recover ${amount} HP.`;
  return true;
}

export function restUpgrade(state, card) {
  if (state.restUsed || card.up) return false;
  card.up = true;
  state.restUsed = true;
  state.message = `${cardName(card)} tempered in the coals.`;
  return true;
}

// ---------------------------------------------------------------- events

const EVENTS = [
  {
    id: 'shrine', title: 'Shrine of Cinders',
    text: 'A shrine of fused coins. The ash here is warm, and listening.',
    choices: [
      { label: 'Offer 40 gold', detail: 'Gain a random relic.', can: (s) => s.gold >= 40,
        apply: (s) => { s.gold -= 40; gainRelic(s, s.rng.pick(Object.keys(RELICS).filter((r) => !s.relics.includes(r)))); } },
      { label: 'Pray', detail: 'Heal 14 HP.', apply: (s) => { s.hp = Math.min(s.maxHp, s.hp + 14); } },
      { label: 'Leave', detail: 'Nothing happens.', apply: () => {} },
    ],
  },
  {
    id: 'forge', title: 'The Cold Forge',
    text: 'A forge with one last breath of heat in its belly.',
    choices: [
      { label: 'Temper a card', detail: 'Upgrade a random card.', apply: (s) => { const c = s.rng.pick(s.deck.filter((x) => !x.up)); if (c) c.up = true; } },
      { label: 'Melt slag', detail: 'Gain 70 gold, lose 6 HP.', apply: (s) => { gainGold(s, 70); s.hp = Math.max(1, s.hp - 6); } },
      { label: 'Leave', detail: 'Nothing happens.', apply: () => {} },
    ],
  },
  {
    id: 'gambler', title: 'The Ash Gambler',
    text: '"Double or nothing, climber. The spire loves a wager."',
    choices: [
      { label: 'Wager 50 gold', detail: '50%: gain 120 gold. Else lose the 50.', can: (s) => s.gold >= 50,
        apply: (s) => { s.gold -= 50; if (s.rng.chance(0.5)) gainGold(s, 120); } },
      { label: 'Buy a card', detail: 'Pay 60 gold for a rare card.', can: (s) => s.gold >= 60,
        apply: (s) => { s.gold -= 60; s.deck.push(makeCard(s.rng.pick(rewardPool('rare')))); } },
      { label: 'Leave', detail: 'Nothing happens.', apply: () => {} },
    ],
  },
  {
    id: 'library', title: 'Burned Library',
    text: 'One shelf survived. Its pages whisper tactics.',
    choices: [
      { label: 'Study', detail: 'Add 1 of 3 cards (choose next).', apply: (s) => { s.reward = { gold: 0, potion: null, potionTaken: true, cards: rollCardChoices(s), relics: [], relicTaken: true, isBoss: false, isElite: false, fromEvent: true }; s.screen = 'reward'; } },
      { label: 'Tear out pages', detail: 'Remove a random starting card.', apply: (s) => { const c = s.rng.pick(s.deck.filter((x) => CARDS[x.id].rarity === 'starter')); if (c) removeFromDeck(s, c); } },
      { label: 'Leave', detail: 'Nothing happens.', apply: () => {} },
    ],
  },
  {
    id: 'well', title: 'The Mirror Well',
    text: 'Your reflection holds a card you do not own. It is smiling.',
    choices: [
      { label: 'Reach in', detail: 'Lose 8 HP. Duplicate a random card in your deck.', apply: (s) => { s.hp = Math.max(1, s.hp - 8); const c = s.rng.pick(s.deck); s.deck.push(makeCard(c.id, c.up)); } },
      { label: 'Drink', detail: 'Heal to full, gain a Weak curse of ash (add Ash Guard).', apply: (s) => { s.hp = s.maxHp; s.deck.push(makeCard('ashGuard')); } },
      { label: 'Leave', detail: 'Nothing happens.', apply: () => {} },
    ],
  },
];

function rollEvent(state) {
  return state.rng.pick(EVENTS);
}

export function chooseEvent(state, index) {
  const event = state.event;
  if (!event) return;
  const choice = event.choices[index];
  if (!choice || (choice.can && !choice.can(state))) return;
  choice.apply(state);
  if (state.screen === 'event') {
    state.message = `${event.title}: ${choice.label}.`;
    backToMap(state);
  } else {
    state.event = null;
  }
}

/** Incoming damage next enemy phase, for the HUD warning. */
export function incomingDamage(state) {
  const c = state.combat;
  if (!c) return 0;
  let total = 0;
  for (const enemy of livingEnemies(state)) {
    const move = enemy.move;
    if (move && (move.kind === 'attack' || move.kind === 'attackDebuff')) {
      const per = Math.max(0, Math.floor((move.dmg + enemy.strength) * (enemy.weak > 0 ? 0.75 : 1)));
      total += Math.floor(per * (c.vuln > 0 ? 1.5 : 1)) * (move.hits ?? 1);
    }
  }
  return total;
}

// ---------------------------------------------------------------- autopilot
// A greedy pilot used by shots.js to stage real screenshots and by the
// balance sweep. It plays the same public functions a player triggers.

function cardScore(state, instance) {
  const def = cardDef(instance);
  const c = state.combat;
  const incoming = incomingDamage(state);
  let score = 0;
  if (def.power) score += 26;
  if (def.energy) score += def.energy * 9;
  if (def.draw) score += def.draw * 6;
  if (def.dmg) score += def.dmg * (def.hits ?? 1) * (def.target === 'all' ? livingEnemies(state).length : 1);
  if (def.dmgFromBlock) score += c.block;
  if (def.burn) score += def.burn * 2.2;
  if (def.block) score += def.block * (incoming > c.block ? 1.15 : 0.45);
  if (def.weak) score += 7;
  if (def.vuln) score += 7;
  if (def.strength) score += 11;
  if (def.thorns) score += 6;
  if (def.heal) score += state.hp < state.maxHp * 0.6 ? def.heal : 1;
  if (def.selfDmg) score -= def.selfDmg * 1.4;
  return score / (def.cost + 0.6);
}

/** Play one full player turn greedily, then end it. */
export function autopilotTurn(state) {
  const c = state.combat;
  if (!c || c.over) return;
  // Spend a fire flask on a near-death elite/boss, tonic when in danger.
  const flask = state.potions.indexOf('fireFlask');
  const big = livingEnemies(state).find((e) => (e.elite || e.boss) && e.hp <= 22);
  if (flask >= 0 && big) usePotion(state, flask, big);
  let guard = 0;
  while (!c.over && guard < 24) {
    guard += 1;
    const playable = c.hand.filter((card) => canPlay(state, card));
    if (!playable.length) break;
    playable.sort((a, b) => cardScore(state, b) - cardScore(state, a));
    const card = playable[0];
    if (cardScore(state, card) <= 0.5 && cardDef(card).cost > 0) break;
    const alive = livingEnemies(state).sort((a, b) => a.hp - b.hp);
    if (!playCard(state, card, alive[0])) break;
  }
  if (!c.over) endTurn(state);
}

const REWARD_PRIORITY = ['meteorCall', 'echoBlade', 'judgment', 'thousandCuts', 'cinderForm', 'immolate', 'executioner', 'flurryOfSparks', 'emberHeart', 'ashForm', 'battleTrance', 'surge', 'flex', 'heavyMaul', 'twinFangs', 'stokeFlames', 'sweepingArc', 'bulwark', 'kingsguard', 'bloodPrice', 'phoenixRite', 'stoneSkin', 'shieldSlam'];

export function autopilotReward(state) {
  const reward = state.reward;
  if (!reward) return;
  if (reward.potion && !reward.potionTaken) takeRewardPotion(state);
  if (reward.relics.length && !reward.relicTaken) takeRewardRelic(state, 0);
  if (reward.cards.length && state.deck.length < 24) {
    let best = 0;
    let bestRank = Infinity;
    reward.cards.forEach((card, i) => {
      const rank = REWARD_PRIORITY.indexOf(card.id);
      const value = rank === -1 ? 60 + (CARDS[card.id].rarity === 'common' ? 10 : 0) : rank;
      if (value < bestRank) { bestRank = value; best = i; }
    });
    takeRewardCard(state, best);
  }
}

/** Drive a whole run with the autopilot; returns the finished state. */
export function autopilotRun(seedText, maxSteps = 400) {
  const state = createRun(seedText);
  const blessingRank = ['heirloom', 'arsenal', 'vitality', 'temper', 'purge', 'warChest'];
  const bestBlessing = state.blessings
    .map((b, i) => [blessingRank.indexOf(b.id), i])
    .sort((a, b) => a[0] - b[0])[0][1];
  chooseBlessing(state, bestBlessing);
  let steps = 0;
  while (steps < maxSteps && state.screen !== 'victory' && state.screen !== 'gameover') {
    steps += 1;
    if (state.screen === 'map') {
      const options = availableNodes(state);
      if (!options.length) break;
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
      const ranked = state.shop.cards
        .map((item, i) => [REWARD_PRIORITY.indexOf(item.card.id), i])
        .filter(([rank]) => rank >= 0 && rank < 16)
        .sort((a, b) => a[0] - b[0]);
      for (const [, i] of ranked) buyShopItem(state, 'cards', i);
      const starter = state.deck.find((c) => CARDS[c.id].rarity === 'starter' && !c.up);
      if (starter && state.gold >= state.removeCost + 40) shopRemoveCard(state, starter);
      backToMap(state);
    } else if (state.screen === 'rest') {
      if (state.hp < state.maxHp * 0.62) restHeal(state);
      else {
        const card = state.deck.find((c) => !c.up && CARDS[c.id].type === 'attack') ?? state.deck.find((c) => !c.up);
        if (card) restUpgrade(state, card);
      }
      backToMap(state);
    } else if (state.screen === 'event') {
      chooseEvent(state, 0);
      if (state.screen === 'reward') { autopilotReward(state); backToMap(state); }
    } else {
      break;
    }
  }
  return state;
}

export function runSummary(state) {
  return {
    seed: state.seed, screen: state.screen, floor: state.floor,
    hp: state.hp, maxHp: state.maxHp, gold: state.gold,
    deckSize: state.deck.length, relics: state.relics.length,
    ...state.stats,
  };
}


