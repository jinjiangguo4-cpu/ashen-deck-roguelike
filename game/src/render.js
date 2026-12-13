// render.js — draws every screen of Ashen Deck on one canvas and reports
// the clickable regions it drew, so input.js can dispatch real clicks.
// Screens: title, blessing, map, combat, reward, shop, rest, event,
// victory, gameover, plus deck/help/card-picker overlays on top.

import { VIEW, PALETTE, FONT, CARD } from './config.js';
import { CARDS, RELICS, POTIONS, cardDef, cardName, cardText } from './cards.js';
import { intentLabel } from './enemies.js';
import { availableNodes, canPlay, incomingDamage, livingEnemies } from './engine.js';
import { drawBackdrop, drawHero, drawEnemy, drawCardArt, drawIcon } from './art.js';

const W = VIEW.width;
const H = VIEW.height;

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill = 'rgba(36,23,34,0.92)') {
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function text(ctx, str, x, y, font, color, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

/** Word-wrap `str` into lines that fit `maxWidth` in the current font. */
export function wrapText(ctx, str, maxWidth) {
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function button(ctx, hits, x, y, w, h, label, action, opts = {}) {
  const hover = opts.hover;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fillStyle = opts.disabled ? '#3a2c3a' : hover ? '#8c4a2a' : '#6b3a2a';
  ctx.fill();
  ctx.strokeStyle = opts.disabled ? '#54455a' : PALETTE.ember;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.font ?? FONT.hud,
    opts.disabled ? PALETTE.muted : PALETTE.bone, 'center');
  if (!opts.disabled) hits.push({ x, y, w, h, action, data: opts.data });
}

const RARITY_COLOR = { starter: '#8a7f8a', common: '#b8a6b8', uncommon: '#3ec6b8', rare: '#f2c14e' };
const TYPE_COLOR = { attack: PALETTE.attack, skill: PALETTE.skill, power: PALETTE.power };

/** Draw one card face. (x,y) is its top-left; scale 1 = 158x222. */
export function drawCard(ctx, instance, x, y, scale = 1, opts = {}) {
  const def = cardDef(instance);
  const w = CARD.width * scale;
  const h = CARD.height * scale;
  ctx.save();
  if (opts.dim) ctx.globalAlpha = 0.55;
  // Shadow + body.
  roundRect(ctx, x + 4, y + 7, w, h, 12 * scale);
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fill();
  const body = ctx.createLinearGradient(x, y, x, y + h);
  body.addColorStop(0, '#f7e8c8');
  body.addColorStop(1, '#e3cda3');
  roundRect(ctx, x, y, w, h, 12 * scale);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = opts.selected ? PALETTE.emberHot : TYPE_COLOR[def.type];
  ctx.lineWidth = (opts.selected ? 5 : 3.5) * scale;
  ctx.stroke();
  // Name banner.
  roundRect(ctx, x + 6 * scale, y + 6 * scale, w - 12 * scale, 30 * scale, 7 * scale);
  ctx.fillStyle = TYPE_COLOR[def.type];
  ctx.fill();
  text(ctx, cardName(instance), x + w / 2 + 8 * scale, y + 22 * scale,
    `700 ${15.5 * scale}px Georgia, serif`, '#fff7e8', 'center');
  // Cost orb.
  ctx.beginPath();
  ctx.arc(x + 17 * scale, y + 19 * scale, 15 * scale, 0, Math.PI * 2);
  ctx.fillStyle = opts.unaffordable ? '#7a3b3b' : '#2e5f8a';
  ctx.fill();
  ctx.strokeStyle = '#ffd9a0';
  ctx.lineWidth = 2.4 * scale;
  ctx.stroke();
  text(ctx, String(def.cost), x + 17 * scale, y + 20 * scale,
    `700 ${19 * scale}px Georgia, serif`, '#ffffff', 'center');
  // Art window.
  drawCardArt(ctx, def.art, x + 10 * scale, y + 42 * scale, w - 20 * scale, 74 * scale, TYPE_COLOR[def.type]);
  ctx.strokeStyle = 'rgba(90,60,40,0.6)';
  ctx.lineWidth = 1.6 * scale;
  ctx.strokeRect(x + 10 * scale, y + 42 * scale, w - 20 * scale, 74 * scale);
  // Type + rarity line.
  text(ctx, `${def.type.toUpperCase()} · ${def.rarity.toUpperCase()}`,
    x + w / 2, y + 128 * scale, `700 ${11 * scale}px Georgia, serif`,
    RARITY_COLOR[def.rarity] === '#b8a6b8' ? '#7a6a7a' : RARITY_COLOR[def.rarity], 'center');
  // Rules text.
  ctx.font = `${14 * scale}px Georgia, serif`;
  const lines = wrapText(ctx, cardText(instance), w - 22 * scale);
  lines.slice(0, 5).forEach((line, i) => {
    text(ctx, line, x + w / 2, y + (150 + i * 17) * scale,
      `${14 * scale}px Georgia, serif`, '#33241f', 'center');
  });
  // Key hint.
  if (opts.keyHint) {
    ctx.beginPath();
    ctx.arc(x + w - 15 * scale, y + h - 15 * scale, 11 * scale, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(23,16,25,0.75)';
    ctx.fill();
    text(ctx, opts.keyHint, x + w - 15 * scale, y + h - 14 * scale,
      `700 ${12 * scale}px Georgia, serif`, PALETTE.bone, 'center');
  }
  if (opts.sold) {
    text(ctx, 'SOLD', x + w / 2, y + h / 2, `700 ${34 * scale}px Georgia, serif`, PALETTE.blood, 'center');
  }
  ctx.restore();
}

function hpBar(ctx, x, y, w, hp, maxHp, label) {
  roundRect(ctx, x, y, w, 20, 6);
  ctx.fillStyle = 'rgba(10,6,12,0.85)';
  ctx.fill();
  const frac = Math.max(0, hp / maxHp);
  if (frac > 0) {
    roundRect(ctx, x + 2, y + 2, (w - 4) * frac, 16, 5);
    ctx.fillStyle = frac > 0.35 ? '#c9403d' : '#ff7a33';
    ctx.fill();
  }
  text(ctx, label ?? `${hp} / ${maxHp}`, x + w / 2, y + 11, '700 14px Georgia, serif', '#fff7e8', 'center');
}

function statusChips(ctx, chips, cx, y) {
  if (!chips.length) return;
  ctx.font = '700 13px Georgia, serif';
  const widths = chips.map(([label]) => ctx.measureText(label).width + 18);
  const total = widths.reduce((a, b) => a + b, 0) + (chips.length - 1) * 6;
  let x = cx - total / 2;
  chips.forEach(([label, color], i) => {
    roundRect(ctx, x, y, widths[i], 24, 12);
    ctx.fillStyle = 'rgba(18,11,20,0.9)';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    text(ctx, label, x + widths[i] / 2, y + 13, '700 13px Georgia, serif', color, 'center');
    x += widths[i] + 6;
  });
}

/** Top bar shown on every run screen: HP, gold, floor, deck, relics, potions. */
function drawHud(ctx, state, ui, hits) {
  ctx.fillStyle = 'rgba(14,9,17,0.92)';
  ctx.fillRect(0, 0, W, 54);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, 54, W, 2);
  drawIcon(ctx, 'heart', 30, 27, 26, PALETTE.blood);
  text(ctx, `${state.hp} / ${state.maxHp}`, 50, 28, FONT.hud, PALETTE.bone);
  ellipseCoin(ctx, 168, 27);
  text(ctx, `${state.gold}`, 186, 28, FONT.hud, PALETTE.gold);
  text(ctx, `Floor ${Math.max(1, state.floor)} / 14`, 252, 28, FONT.hud, PALETTE.bone);
  text(ctx, `Seed ${state.seed}`, 392, 28, FONT.small, PALETTE.muted);
  // Relics.
  let rx = 560;
  for (const id of state.relics.slice(0, 9)) {
    roundRect(ctx, rx, 9, 38, 38, 8);
    ctx.fillStyle = 'rgba(74,44,58,0.65)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    drawIcon(ctx, RELICS[id].icon, rx + 19, 28, 27, PALETTE.gold);
    hits.push({ x: rx, y: 9, w: 38, h: 38, action: 'relicInfo', data: id });
    rx += 44;
  }
  // Potions.
  let px = 984;
  state.potions.forEach((id, i) => {
    roundRect(ctx, px, 9, 38, 38, 8);
    ctx.fillStyle = ui.selectedPotion === i ? 'rgba(255,122,51,0.5)' : 'rgba(46,95,138,0.55)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.teal;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    drawIcon(ctx, POTIONS[id].icon, px + 19, 28, 27, PALETTE.teal);
    hits.push({ x: px, y: 9, w: 38, h: 38, action: 'potion', data: i });
    px += 44;
  });
  button(ctx, hits, 1128, 9, 66, 38, `Deck ${state.deck.length}`, 'deck',
    { font: '700 14px Georgia, serif' });
  button(ctx, hits, 1202, 9, 66, 38, ui.muted ? 'Muted' : 'Sound', 'mute',
    { font: '700 14px Georgia, serif' });
}

function ellipseCoin(ctx, x, y) {
  ctx.beginPath();
  ctx.arc(x, y, 11, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.gold;
  ctx.fill();
  ctx.strokeStyle = '#a87c1f';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'g', x, y + 1, '700 13px Georgia, serif', '#6b4a00', 'center');
}

function intentBubble(ctx, enemy, cx, y, time) {
  const move = enemy.move;
  if (!move) return;
  const label = intentLabel(move, enemy.strength, enemy.weak);
  const icons = { attack: '⚔', attackDebuff: '⚔', block: '🛡', buff: '▲', debuff: '▼', heal: '✚' };
  const colors = {
    attack: PALETTE.blood, attackDebuff: '#ff8fa3', block: PALETTE.teal,
    buff: PALETTE.gold, debuff: PALETTE.violet, heal: PALETTE.good,
  };
  ctx.font = FONT.intent;
  const w = ctx.measureText(`${icons[move.kind]} ${label}`).width + 30;
  const bob = Math.sin(time * 2.4 + cx * 0.01) * 3;
  roundRect(ctx, cx - w / 2, y + bob, w, 38, 19);
  ctx.fillStyle = 'rgba(16,9,18,0.94)';
  ctx.fill();
  ctx.strokeStyle = colors[move.kind];
  ctx.lineWidth = 2.4;
  ctx.stroke();
  text(ctx, `${icons[move.kind]} ${label}`, cx, y + bob + 20, FONT.intent, colors[move.kind], 'center');
  // Little tail.
  ctx.fillStyle = 'rgba(16,9,18,0.94)';
  ctx.beginPath();
  ctx.moveTo(cx - 8, y + bob + 36);
  ctx.lineTo(cx + 8, y + bob + 36);
  ctx.lineTo(cx, y + bob + 48);
  ctx.closePath();
  ctx.fill();
}

function enemyChips(enemy) {
  const chips = [];
  if (enemy.block > 0) chips.push([`🛡 ${enemy.block}`, PALETTE.teal]);
  if (enemy.burn > 0) chips.push([`🔥 Burn ${enemy.burn}`, PALETTE.ember]);
  if (enemy.strength !== 0) chips.push([`Str ${enemy.strength > 0 ? '+' : ''}${enemy.strength}`, PALETTE.gold]);
  if (enemy.weak > 0) chips.push([`Weak ${enemy.weak}`, PALETTE.violet]);
  if (enemy.vuln > 0) chips.push([`Vuln ${enemy.vuln}`, '#ff8fa3']);
  return chips;
}

function heroChips(state) {
  const c = state.combat;
  const chips = [];
  if (c.block > 0) chips.push([`🛡 Block ${c.block}`, PALETTE.teal]);
  if (c.strength !== 0) chips.push([`Str ${c.strength > 0 ? '+' : ''}${c.strength}`, PALETTE.gold]);
  if (c.thorns > 0) chips.push([`Thorns ${c.thorns}`, PALETTE.good]);
  if (c.weak > 0) chips.push([`Weak ${c.weak}`, PALETTE.violet]);
  if (c.frail > 0) chips.push([`Frail ${c.frail}`, PALETTE.violet]);
  if (c.vuln > 0) chips.push([`Vuln ${c.vuln}`, '#ff8fa3']);
  const powerNames = {
    ashForm: 'Ash Form', emberHeart: 'Ember Heart', stoneSkin: 'Stone Skin',
    thousandCuts: 'Thousand Cuts', phoenixRite: 'Phoenix Rite', cinderForm: 'Cinder Form',
  };
  for (const power of Object.keys(c.powers)) chips.push([`✦ ${powerNames[power] ?? power}`, PALETTE.emberHot]);
  return chips;
}

export function enemyPositions(state) {
  const enemies = state.combat.enemies;
  const xs = enemies.length === 1 ? [930] : enemies.length === 2 ? [800, 1050] : [720, 930, 1120];
  return enemies.map((enemy, i) => ({
    enemy, x: xs[i], y: enemy.boss ? 298 : 312,
    scale: enemy.boss ? 1.46 : enemy.elite ? 1.24 : 1.08,
  }));
}

function drawCombat(ctx, state, ui, hits) {
  const c = state.combat;
  const time = ui.time;
  // Floor line.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(0, 420, W, 4);
  // Hero.
  const heroX = 248;
  const heroY = 312;
  if (c.block > 0) {
    ctx.beginPath();
    ctx.arc(heroX, heroY - 6, 104, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(62,198,184,0.55)';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = 'rgba(62,198,184,0.08)';
    ctx.fill();
  }
  drawHero(ctx, heroX, heroY, 1.18, time, ui.heroHurt);
  text(ctx, 'THE CLIMBER', heroX, heroY + 128, '700 14px Georgia, serif', PALETTE.parchment, 'center');
  hpBar(ctx, heroX - 86, heroY + 140, 172, state.hp, state.maxHp);
  statusChips(ctx, heroChips(state), heroX, heroY + 166);
  const incoming = incomingDamage(state);
  if (incoming > 0 && !c.over) {
    const net = Math.max(0, incoming - c.block);
    text(ctx, `Incoming ${incoming}${net > 0 ? ` — ${net} through Block!` : ' — fully blocked'}`,
      heroX, 128, '700 17px Georgia, serif', net > 0 ? PALETTE.blood : PALETTE.good, 'center');
  }
  // Enemies.
  for (const { enemy, x, y, scale } of enemyPositions(state)) {
    if (enemy.hp <= 0) continue;
    const targeted = ui.selectedCard !== null || ui.selectedPotion !== null;
    if (targeted) {
      ctx.beginPath();
      ctx.arc(x, y - 10, 96 * scale, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,179,71,0.75)';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    drawEnemy(ctx, enemy.kind, x, y, scale, time, enemy.flash);
    intentBubble(ctx, enemy, x, y - 152 * scale, time);
    text(ctx, enemy.name.toUpperCase(), x, y + 112 * scale, '700 15px Georgia, serif',
      enemy.boss || enemy.elite ? PALETTE.gold : PALETTE.parchment, 'center');
    hpBar(ctx, x - 84, y + 120 * scale, 168, enemy.hp, enemy.maxHp);
    statusChips(ctx, enemyChips(enemy), x, y + 120 * scale + 25);
    hits.push({ x: x - 92, y: y - 150, w: 184, h: 300, action: 'enemy', data: enemy });
  }
  // Turn + message.
  text(ctx, `Turn ${c.turn}`, 640, 84, '700 20px Georgia, serif', PALETTE.muted, 'center');
  if (state.message) {
    text(ctx, state.message, 640, 112, FONT.body, PALETTE.parchmentDim, 'center');
  }
  // Energy orb.
  const ex = 86;
  const ey = 612;
  const orb = ctx.createRadialGradient(ex - 12, ey - 14, 6, ex, ey, 52);
  orb.addColorStop(0, '#ffe0ae');
  orb.addColorStop(0.55, PALETTE.ember);
  orb.addColorStop(1, '#9c3d12');
  ctx.beginPath();
  ctx.arc(ex, ey, 50, 0, Math.PI * 2);
  ctx.fillStyle = orb;
  ctx.fill();
  ctx.strokeStyle = '#ffd9a0';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, `${c.energy}/${c.maxEnergy}`, ex, ey - 6, '700 30px Georgia, serif', '#ffffff', 'center');
  text(ctx, 'ENERGY', ex, ey + 20, '700 12px Georgia, serif', '#fff3cf', 'center');
  // Piles.
  pile(ctx, 168, 664, c.drawPile.length, 'DRAW');
  pile(ctx, 1046, 664, c.discardPile.length, 'DISCARD');
  pile(ctx, 1128, 664, c.exhaustPile.length, 'EXHAUST');
  // End turn.
  button(ctx, hits, 1062, 548, 184, 58, 'End Turn  ⏎', 'endTurn', { font: '700 21px Georgia, serif' });
  text(ctx, 'Keys 1-9 play · Space ends turn · D deck', 1154, 626, FONT.small, PALETTE.muted, 'center');
  // Hand.
  const hand = c.hand;
  const spacing = hand.length <= 5 ? 141 : Math.max(98, 660 / hand.length);
  const totalW = CARD.width + spacing * (hand.length - 1);
  const startX = 632 - totalW / 2;
  hand.forEach((card, i) => {
    const isHover = ui.hoverCard === i;
    const isSelected = ui.selectedCard === i;
    const lift = isSelected ? 54 : isHover ? 34 : 0;
    const x = startX + i * spacing;
    const y = H - CARD.height - 2 - lift;
    drawCard(ctx, card, x, y, 1, {
      selected: isSelected,
      dim: !canPlay(state, card),
      unaffordable: cardDef(card).cost > c.energy,
      keyHint: String(i + 1),
    });
    hits.push({ x, y, w: CARD.width, h: CARD.height, action: 'card', data: i });
  });
  if (ui.selectedCard !== null && hand[ui.selectedCard]) {
    text(ctx, 'Choose a target — click an enemy (Esc to cancel)', 640, 486,
      '700 19px Georgia, serif', PALETTE.emberHot, 'center');
  }
}

function pile(ctx, x, y, count, label) {
  roundRect(ctx, x - 34, y - 34, 68, 56, 8);
  ctx.fillStyle = 'rgba(36,23,34,0.92)';
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, String(count), x, y - 8, '700 24px Georgia, serif', PALETTE.bone, 'center');
  text(ctx, label, x, y + 14, '700 10.5px Georgia, serif', PALETTE.muted, 'center');
}

const NODE_STYLE = {
  battle: { icon: '⚔', color: '#e5484d', label: 'Battle' },
  elite: { icon: '★', color: '#f2c14e', label: 'Elite — relic' },
  rest: { icon: '🔥', color: '#7ed491', label: 'Rest — heal/upgrade' },
  shop: { icon: '$', color: '#3ec6b8', label: 'Shop' },
  event: { icon: '?', color: '#9b7ede', label: 'Event' },
  boss: { icon: '♛', color: '#ff7a33', label: 'THE HOLLOW KING' },
};

function mapNodePos(node) {
  const x = 430 + node.x * 760;
  const y = 660 - node.row * 42;
  return { x, y };
}

function drawMap(ctx, state, ui, hits) {
  panel(ctx, 28, 76, 330, 616);
  text(ctx, 'THE HOLLOW SPIRE', 193, 112, '700 25px Georgia, serif', PALETTE.parchment, 'center');
  text(ctx, 'Fourteen floors. One cold crown.', 193, 142, FONT.small, PALETTE.muted, 'center');
  let ly = 186;
  for (const type of ['battle', 'elite', 'rest', 'shop', 'event', 'boss']) {
    const style = NODE_STYLE[type];
    ctx.beginPath();
    ctx.arc(66, ly, 17, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(18,11,20,0.95)';
    ctx.fill();
    ctx.strokeStyle = style.color;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    text(ctx, style.icon, 66, ly + 1, '700 17px Georgia, serif', style.color, 'center');
    text(ctx, style.label, 96, ly + 1, FONT.body, PALETTE.bone);
    ly += 46;
  }
  text(ctx, `Deck: ${state.deck.length} cards`, 48, ly + 14, FONT.body, PALETTE.parchmentDim);
  text(ctx, `Relics: ${state.relics.length}   Kills: ${state.stats.kills}`, 48, ly + 40, FONT.body, PALETTE.parchmentDim);
  ctx.font = FONT.small;
  wrapText(ctx, state.message || 'Choose your road.', 290).slice(0, 2).forEach((line, i) => {
    text(ctx, line, 48, ly + 68 + i * 19, FONT.small, PALETTE.emberHot);
  });
  text(ctx, 'Your deck (Deck button for all)', 48, 596, FONT.small, PALETTE.muted);
  const deckPreview = state.deck.slice(0, 6);
  deckPreview.forEach((card, i) => {
    drawCard(ctx, card, 44 + i * 52, 612, 0.32, {});
  });

  const available = availableNodes(state);
  // Edges first.
  for (const row of state.map) {
    for (const node of row) {
      const from = mapNodePos(node);
      for (const col of node.next) {
        const to = mapNodePos(state.map[node.row + 1][col]);
        const onPath = node.done && state.map[node.row + 1][col].done;
        const open = available.includes(state.map[node.row + 1][col])
          && state.position && state.position.row === node.row && state.position.col === node.col;
        ctx.strokeStyle = onPath ? PALETTE.ember : open ? 'rgba(255,179,71,0.9)' : 'rgba(184,166,184,0.4)';
        ctx.lineWidth = onPath || open ? 4 : 2.4;
        ctx.setLineDash(onPath || open ? [] : [6, 7]);
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }
  for (const row of state.map) {
    for (const node of row) {
      const { x, y } = mapNodePos(node);
      const style = NODE_STYLE[node.type];
      const isAvailable = available.includes(node);
      const isCurrent = state.position && state.position.row === node.row && state.position.col === node.col;
      const r = node.type === 'boss' ? 27 : isAvailable ? 21 + Math.sin(ui.time * 4) * 2.4 : 18;
      if (isAvailable) {
        ctx.beginPath();
        ctx.arc(x, y, r + 9, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,179,71,0.22)';
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = node.done ? '#4a2c3a' : 'rgba(18,11,20,0.96)';
      ctx.fill();
      ctx.strokeStyle = isCurrent ? '#ffffff' : style.color;
      ctx.lineWidth = isAvailable || isCurrent ? 3.6 : 2.2;
      ctx.stroke();
      text(ctx, node.done && !isCurrent ? '✓' : style.icon, x, y + 1,
        `700 ${node.type === 'boss' ? 24 : 18}px Georgia, serif`,
        node.done && !isCurrent ? PALETTE.muted : style.color, 'center');
      if (node.type === 'boss') {
        text(ctx, 'THE HOLLOW KING', x, y - 44, '700 17px Georgia, serif', PALETTE.gold, 'center');
      }
      if (isAvailable) {
        hits.push({ x: x - 26, y: y - 26, w: 52, h: 52, action: 'node', data: node });
      }
    }
  }
  text(ctx, 'Click a glowing room to climb', 810, 700, FONT.small, PALETTE.muted, 'center');
}

function drawTitle(ctx, ui, hits) {
  drawHero(ctx, 300, 392, 1.5, ui.time, 0);
  drawEnemy(ctx, 'king', 1010, 380, 1.45, ui.time, 0);
  drawEnemy(ctx, 'hound', 830, 452, 0.95, ui.time, 0);
  text(ctx, 'ASHEN DECK', 640, 128, '700 86px Georgia, serif', PALETTE.parchment, 'center');
  text(ctx, 'Cinders of the Hollow Spire', 640, 188, 'italic 700 30px Georgia, serif', PALETTE.emberHot, 'center');
  text(ctx, 'A roguelike deckbuilder: draft cards, hoard relics, read enemy intents,', 640, 238, FONT.body, PALETTE.bone, 'center');
  text(ctx, 'and climb fourteen floors to unmake the Hollow King.', 640, 264, FONT.body, PALETTE.bone, 'center');
  panel(ctx, 430, 300, 420, 252);
  text(ctx, 'HOW TO PLAY', 640, 330, '700 19px Georgia, serif', PALETTE.gold, 'center');
  const lines = [
    '⚔  Spend Energy to play cards from your hand.',
    '🛡  Block fades each turn — time it to the intent.',
    '🔥  Burn, Weak and Vulnerable stack and combine.',
    '✦  Pick your road: elites pay relics, rests heal.',
    '♛  Every run is seeded — share the seed, same spire.',
  ];
  lines.forEach((line, i) => text(ctx, line, 462, 366 + i * 32, FONT.body, PALETTE.bone));
  text(ctx, `Seed: ${ui.seedText}${ui.editingSeed ? '▌' : ''}   (click to edit, Enter to start)`,
    640, 586, FONT.body, PALETTE.muted, 'center');
  hits.push({ x: 440, y: 566, w: 400, h: 40, action: 'editSeed' });
  button(ctx, hits, 520, 618, 240, 62, '▶  New Run', 'newRun', { font: '700 24px Georgia, serif' });
}

function drawBlessing(ctx, state, ui, hits) {
  text(ctx, 'A BLESSING OF ASHES', 640, 130, '700 42px Georgia, serif', PALETTE.parchment, 'center');
  text(ctx, 'The spire offers one gift before the climb. Choose.', 640, 176, FONT.body, PALETTE.bone, 'center');
  drawHero(ctx, 640, 330, 1.05, ui.time, 0);
  state.blessings.forEach((blessing, i) => {
    const x = 190 + i * 310;
    panel(ctx, x, 440, 280, 176);
    drawIcon(ctx, ['heart', 'crown', 'flask', 'feather', 'purse', 'mirror'][i % 6], x + 140, 486, 44, PALETTE.gold);
    text(ctx, blessing.name, x + 140, 528, '700 24px Georgia, serif', PALETTE.parchment, 'center');
    ctx.font = FONT.body;
    wrapText(ctx, blessing.text, 240).forEach((line, j) => {
      text(ctx, line, x + 140, 560 + j * 22, FONT.body, PALETTE.bone, 'center');
    });
    hits.push({ x, y: 440, w: 280, h: 176, action: 'blessing', data: i });
  });
}

function drawReward(ctx, state, ui, hits) {
  const reward = state.reward;
  text(ctx, reward.fromEvent ? 'THE BURNED LIBRARY' : reward.isElite ? 'ELITE SLAIN' : 'VICTORY',
    640, 104, '700 44px Georgia, serif', PALETTE.parchment, 'center');
  if (reward.gold > 0) {
    ellipseCoin(ctx, 560, 148);
    text(ctx, `+${reward.gold} gold`, 584, 149, FONT.hud, PALETTE.gold);
  }
  if (reward.relics.length && !reward.relicTaken) {
    text(ctx, 'Choose a relic', 640, 196, '700 21px Georgia, serif', PALETTE.gold, 'center');
    reward.relics.forEach((id, i) => {
      const x = 640 + (i - (reward.relics.length - 1) / 2) * 300 - 140;
      panel(ctx, x, 220, 280, 118);
      drawIcon(ctx, RELICS[id].icon, x + 44, 279, 52, PALETTE.gold);
      text(ctx, RELICS[id].name, x + 84, 252, '700 19px Georgia, serif', PALETTE.parchment);
      ctx.font = FONT.small;
      wrapText(ctx, RELICS[id].text, 182).forEach((line, j) => {
        text(ctx, line, x + 84, 280 + j * 19, FONT.small, PALETTE.bone);
      });
      hits.push({ x, y: 220, w: 280, h: 118, action: 'rewardRelic', data: i });
    });
  }
  if (reward.cards.length) {
    text(ctx, 'Add a card to your deck — or skip', 640, 380, '700 21px Georgia, serif', PALETTE.parchment, 'center');
    reward.cards.forEach((card, i) => {
      const x = 640 + (i - 1) * 196 - CARD.width / 2;
      const lift = ui.hoverReward === i ? 14 : 0;
      drawCard(ctx, card, x, 404 - lift, 1, { selected: ui.hoverReward === i });
      hits.push({ x, y: 404 - lift, w: CARD.width, h: CARD.height, action: 'rewardCard', data: i });
    });
  } else {
    text(ctx, 'Your deck grows stronger.', 640, 470, FONT.body, PALETTE.bone, 'center');
    drawHero(ctx, 640, 330, 0.95, ui.time, 0);
  }
  if (reward.potion && !reward.potionTaken) {
    button(ctx, hits, 470, 640, 340, 46,
      `Take ${POTIONS[reward.potion].name} (${POTIONS[reward.potion].text})`, 'rewardPotion',
      { font: '700 15px Georgia, serif' });
  }
  button(ctx, hits, 1010, 640, 210, 58, reward.cards.length ? 'Skip card ▸' : 'Climb on ▸', 'rewardDone',
    { font: '700 20px Georgia, serif' });
}

function drawShop(ctx, state, ui, hits) {
  const shop = state.shop;
  text(ctx, 'THE ASH MERCHANT', 640, 100, '700 40px Georgia, serif', PALETTE.parchment, 'center');
  text(ctx, '"Everything burns, climber. Spend it before it does."', 640, 140,
    'italic 17px Georgia, serif', PALETTE.muted, 'center');
  shop.cards.forEach((item, i) => {
    const x = 96 + i * 222;
    drawCard(ctx, item.card, x, 168, 0.94, { sold: item.sold, dim: item.sold || state.gold < item.price });
    ellipseCoin(ctx, x + 52, 404);
    text(ctx, `${item.price}`, x + 74, 405, FONT.hud, state.gold >= item.price ? PALETTE.gold : PALETTE.blood);
    if (!item.sold) hits.push({ x, y: 168, w: 150, h: 240, action: 'buyCard', data: i });
  });
  let x = 96;
  shop.relics.forEach((item, i) => {
    panel(ctx, x, 448, 330, 104);
    drawIcon(ctx, RELICS[item.id].icon, x + 44, 500, 52, PALETTE.gold);
    text(ctx, item.sold ? 'SOLD' : RELICS[item.id].name, x + 84, 478, '700 19px Georgia, serif', PALETTE.parchment);
    ctx.font = FONT.small;
    wrapText(ctx, RELICS[item.id].text, 230).forEach((line, j) => {
      text(ctx, line, x + 84, 504 + j * 19, FONT.small, PALETTE.bone);
    });
    ellipseCoin(ctx, x + 284, 478);
    text(ctx, `${item.price}`, x + 302, 479, FONT.hud, PALETTE.gold);
    if (!item.sold) hits.push({ x, y: 448, w: 330, h: 104, action: 'buyRelic', data: i });
    x += 352;
  });
  shop.potions.forEach((item, i) => {
    panel(ctx, x, 448, 150, 104);
    drawIcon(ctx, POTIONS[item.id].icon, x + 40, 492, 44, PALETTE.teal);
    text(ctx, item.sold ? 'SOLD' : POTIONS[item.id].name.split(' ')[0], x + 76, 478, '700 16px Georgia, serif', PALETTE.parchment);
    text(ctx, `${item.price} gold`, x + 76, 506, FONT.small, PALETTE.gold);
    if (!item.sold) hits.push({ x, y: 448, w: 150, h: 104, action: 'buyPotion', data: i });
    x += 170;
  });
  button(ctx, hits, 96, 584, 380, 58,
    shop.removeUsed ? 'Card removal used' : `Remove a card — ${state.removeCost} gold`, 'shopRemove',
    { disabled: shop.removeUsed || state.gold < state.removeCost, font: '700 19px Georgia, serif' });
  button(ctx, hits, 1010, 584, 210, 58, 'Leave ▸', 'leaveShop', { font: '700 20px Georgia, serif' });
  if (state.message) text(ctx, state.message, 640, 676, FONT.body, PALETTE.emberHot, 'center');
}

function drawRest(ctx, state, ui, hits) {
  text(ctx, 'A QUIET LANDING', 640, 116, '700 42px Georgia, serif', PALETTE.parchment, 'center');
  drawHero(ctx, 640, 330, 1.15, ui.time, 0);
  glowCampfire(ctx, 640, 452, ui.time);
  const healAmt = Math.round(state.maxHp * 0.3 * (state.relics.includes('phoenixFeather') ? 1.5 : 1));
  const options = [
    { action: 'restHeal', title: 'Rest', detail: `Heal ${healAmt} HP (${state.hp} → ${Math.min(state.maxHp, state.hp + healAmt)}).`, icon: 'heart' },
    { action: 'restUpgrade', title: 'Temper', detail: 'Upgrade a card in your deck (+).', icon: 'crown' },
  ];
  options.forEach((opt, i) => {
    const x = 300 + i * 380;
    panel(ctx, x, 500, 340, 132);
    drawIcon(ctx, opt.icon, x + 170, 540, 44, i === 0 ? PALETTE.blood : PALETTE.gold);
    text(ctx, opt.title, x + 170, 578, '700 25px Georgia, serif', PALETTE.parchment, 'center');
    text(ctx, opt.detail, x + 170, 606, FONT.small, PALETTE.bone, 'center');
    if (!state.restUsed) hits.push({ x, y: 500, w: 340, h: 132, action: opt.action });
  });
  if (state.restUsed) {
    button(ctx, hits, 535, 652, 210, 54, 'Climb on ▸', 'leaveRest', { font: '700 20px Georgia, serif' });
  }
  if (state.message) text(ctx, state.message, 640, 480, FONT.body, PALETTE.emberHot, 'center');
}

function glowCampfire(ctx, x, y, time) {
  for (let i = 0; i < 3; i += 1) {
    const flicker = Math.sin(time * 7 + i * 2.1) * 5;
    ctx.beginPath();
    ctx.ellipse(x + (i - 1) * 18, y - 18 - i * 7 + flicker * 0.4, 15 - i * 3, 30 - i * 6 + flicker, 0, 0, Math.PI * 2);
    ctx.fillStyle = ['rgba(255,122,51,0.85)', 'rgba(255,179,71,0.9)', 'rgba(255,227,170,0.95)'][i];
    ctx.fill();
  }
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - 44, y + 12); ctx.lineTo(x + 40, y - 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 44, y + 12); ctx.lineTo(x - 40, y - 2); ctx.stroke();
}

function drawEvent(ctx, state, ui, hits) {
  const event = state.event;
  panel(ctx, 340, 120, 600, 470);
  text(ctx, event.title.toUpperCase(), 640, 172, '700 34px Georgia, serif', PALETTE.parchment, 'center');
  ctx.font = 'italic 18px Georgia, serif';
  wrapText(ctx, event.text, 520).forEach((line, i) => {
    text(ctx, line, 640, 222 + i * 26, 'italic 18px Georgia, serif', PALETTE.bone, 'center');
  });
  event.choices.forEach((choice, i) => {
    const y = 310 + i * 88;
    const can = !choice.can || choice.can(state);
    panel(ctx, 400, y, 480, 72, can ? 'rgba(74,44,58,0.9)' : 'rgba(40,30,44,0.9)');
    text(ctx, choice.label, 640, y + 24, '700 20px Georgia, serif', can ? PALETTE.parchment : PALETTE.muted, 'center');
    text(ctx, choice.detail, 640, y + 50, FONT.small, can ? PALETTE.bone : PALETTE.muted, 'center');
    if (can) hits.push({ x: 400, y, w: 480, h: 72, action: 'eventChoice', data: i });
  });
}

function drawEnd(ctx, state, ui, hits, won) {
  drawHero(ctx, won ? 640 : 640, 300, 1.3, ui.time, won ? 0 : 1);
  if (won) drawEnemy(ctx, 'king', 980, 420, 1.0, ui.time, 1);
  text(ctx, won ? 'THE SPIRE EXHALES' : 'THE ASHES CLAIM YOU', 640, 104,
    '700 52px Georgia, serif', won ? PALETTE.gold : PALETTE.blood, 'center');
  text(ctx, won
    ? 'The Hollow King is unmade. Dawn finds the stairs empty.'
    : `You fell on floor ${state.floor} of 14. The spire keeps your deck.`,
  640, 152, FONT.body, PALETTE.bone, 'center');
  panel(ctx, 440, 442, 400, 182);
  const rows = [
    ['Seed', state.seed], ['Floors climbed', `${state.floor} / 14`],
    ['Enemies slain', state.stats.kills], ['Elites beaten', state.stats.elites],
    ['Cards played', state.stats.cardsPlayed], ['Deck size', state.deck.length],
    ['Relics held', state.relics.length], ['Gold earned', state.stats.goldEarned],
  ];
  rows.forEach(([label, value], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    text(ctx, label, 472 + col * 196, 468 + row * 42, FONT.small, PALETTE.muted);
    text(ctx, String(value), 472 + col * 196, 490 + row * 42, FONT.hud, PALETTE.parchment);
  });
  button(ctx, hits, 520, 640, 240, 58, '▶  Climb Again', 'newRun', { font: '700 22px Georgia, serif' });
}

function drawDeckOverlay(ctx, state, ui, hits) {
  ctx.fillStyle = 'rgba(8,5,10,0.88)';
  ctx.fillRect(0, 0, W, H);
  const picker = ui.picker; // 'upgrade' | 'remove' | null (view only)
  text(ctx, picker === 'upgrade' ? 'CHOOSE A CARD TO TEMPER'
    : picker === 'remove' ? 'CHOOSE A CARD TO REMOVE' : `YOUR DECK — ${state.deck.length} CARDS`,
  640, 52, '700 30px Georgia, serif', PALETTE.parchment, 'center');
  const cols = 8;
  const scale = 0.62;
  const cw = CARD.width * scale;
  const ch = CARD.height * scale;
  state.deck.forEach((card, i) => {
    const x = 640 - (cols * (cw + 12) - 12) / 2 + (i % cols) * (cw + 12);
    const y = 86 + Math.floor(i / cols) * (ch + 14);
    const selectable = picker === 'remove' || (picker === 'upgrade' && !card.up);
    drawCard(ctx, card, x, y, scale, { dim: picker === 'upgrade' && card.up });
    if (selectable) hits.push({ x, y, w: cw, h: ch, action: 'pickerCard', data: card });
  });
  button(ctx, hits, 565, 652, 150, 48, 'Close', 'closeOverlay', { font: '700 18px Georgia, serif' });
}

function drawTooltip(ctx, ui) {
  if (!ui.tooltip) return;
  ctx.font = FONT.small;
  const lines = wrapText(ctx, ui.tooltip, 300);
  const w = 324;
  const h = 24 + lines.length * 19;
  const x = Math.min(W - w - 12, Math.max(12, ui.mouse.x + 16));
  const y = Math.min(H - h - 12, ui.mouse.y + 18);
  panel(ctx, x, y, w, h, 'rgba(16,9,18,0.97)');
  lines.forEach((line, i) => text(ctx, line, x + 14, y + 22 + i * 19, FONT.small, PALETTE.bone));
}

/**
 * Draw the whole frame. Returns hit regions in draw order (later = on top).
 * `ui` carries mouse position, selection, overlays and animation time.
 */
export function drawFrame(ctx, state, ui) {
  const hits = [];
  drawBackdrop(ctx, W, H, ui.time, state && state.combat && state.combat.nodeType === 'boss' ? 'boss' : 'spire');
  if (!state || ui.screen === 'title') {
    drawTitle(ctx, ui, hits);
    drawTooltip(ctx, ui);
    return hits;
  }
  drawHud(ctx, state, ui, hits);
  switch (state.screen) {
    case 'blessing': drawBlessing(ctx, state, ui, hits); break;
    case 'map': drawMap(ctx, state, ui, hits); break;
    case 'combat': drawCombat(ctx, state, ui, hits); break;
    case 'reward': drawReward(ctx, state, ui, hits); break;
    case 'shop': drawShop(ctx, state, ui, hits); break;
    case 'rest': drawRest(ctx, state, ui, hits); break;
    case 'event': drawEvent(ctx, state, ui, hits); break;
    case 'victory': drawEnd(ctx, state, ui, hits, true); break;
    case 'gameover': drawEnd(ctx, state, ui, hits, false); break;
    default: drawMap(ctx, state, ui, hits);
  }
  if (state.screen === 'combat') drawFx(ctx, state, ui);
  if (ui.showDeck || ui.picker) drawDeckOverlay(ctx, state, ui, hits);
  drawTooltip(ctx, ui);
  return hits;
}

/** Floating combat text from state.fx, aged by main.js. */
function drawFx(ctx, state, ui) {
  for (const fx of state.fx) {
    if (!fx.text) continue;
    const pos = fxPosition(state, fx);
    if (!pos) continue;
    const rise = fx.t * 46;
    const alpha = Math.max(0, 1 - fx.t / 1.3);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.shadowColor = 'rgba(0,0,0,0.9)';
    ctx.shadowBlur = 6;
    const big = fx.kind === 'damage' || fx.kind === 'heroDamage';
    text(ctx, fx.text, pos.x + (fx.jitter ?? 0), pos.y - rise + (fx.dy ?? 0),
      `700 ${big ? 30 : 19}px Georgia, serif`,
      fx.kind === 'damage' ? '#ffd9a0' : fx.kind === 'heroDamage' ? PALETTE.blood
        : fx.kind === 'heal' ? PALETTE.good : fx.kind === 'burn' ? PALETTE.ember : PALETTE.bone,
      'center');
    ctx.restore();
  }
  void ui;
}

function fxPosition(state, fx) {
  if (fx.target === 'hero') return { x: 248, y: 268 };
  if (fx.target && typeof fx.target === 'object' && state.combat) {
    const found = enemyPositions(state).find((p) => p.enemy === fx.target);
    if (found) return { x: found.x, y: found.y - 90 };
  }
  return { x: 640, y: 300 };
}



