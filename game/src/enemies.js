// enemies.js — the inhabitants of the Hollow Spire and what they intend.
// Each move is telegraphed exactly: the intent bubble over an enemy shows
// the move it will make when you end your turn, numbers included.
// Move kinds: attack (dmg x hits), block, buff (strength), debuff
// (weak/vuln/frail on you), attackDebuff (both), heal.

export const ENEMIES = {
  ashHound: {
    name: 'Ash Hound', kind: 'hound', tier: 1, hp: [24, 30],
    moves: [
      { kind: 'attack', dmg: 6, weight: 3 },
      { kind: 'attack', dmg: 4, hits: 2, weight: 2 },
      { kind: 'buff', strength: 2, weight: 1 },
    ],
  },
  sootCultist: {
    name: 'Soot Cultist', kind: 'cultist', tier: 1, hp: [26, 32],
    moves: [
      { kind: 'debuff', weak: 1, weight: 2, first: true },
      { kind: 'attack', dmg: 7, weight: 3 },
      { kind: 'buff', strength: 2, weight: 1 },
    ],
  },
  cinderMoth: {
    name: 'Cinder Moth', kind: 'moth', tier: 1, hp: [20, 25],
    moves: [
      { kind: 'attack', dmg: 5, weight: 3 },
      { kind: 'debuff', frail: 1, weight: 2 },
      { kind: 'attack', dmg: 3, hits: 3, weight: 2 },
    ],
  },
  slagGolem: {
    name: 'Slag Golem', kind: 'golem', tier: 1, hp: [38, 46],
    moves: [
      { kind: 'attack', dmg: 9, weight: 3 },
      { kind: 'block', block: 10, weight: 2 },
      { kind: 'attack', dmg: 13, weight: 1 },
    ],
  },
  hollowKnight: {
    name: 'Hollow Knight', kind: 'knight', tier: 2, hp: [40, 47],
    moves: [
      { kind: 'attack', dmg: 8, hits: 2, weight: 3 },
      { kind: 'block', block: 12, weight: 2 },
      { kind: 'attackDebuff', dmg: 7, weak: 1, weight: 2 },
    ],
  },
  bellWraith: {
    name: 'Bell Wraith', kind: 'wraith', tier: 2, hp: [36, 42],
    moves: [
      { kind: 'debuff', vuln: 2, weight: 2, first: true },
      { kind: 'attack', dmg: 10, weight: 3 },
      { kind: 'attack', dmg: 6, hits: 2, weight: 2 },
    ],
  },
  furnaceSerpent: {
    name: 'Furnace Serpent', kind: 'serpent', tier: 2, hp: [43, 50],
    moves: [
      { kind: 'attack', dmg: 11, weight: 3 },
      { kind: 'buff', strength: 3, weight: 1 },
      { kind: 'attack', dmg: 5, hits: 3, weight: 2 },
    ],
  },
  pyreAcolyte: {
    name: 'Pyre Acolyte', kind: 'acolyte', tier: 2, hp: [34, 40],
    moves: [
      { kind: 'attackDebuff', dmg: 6, frail: 1, weight: 2 },
      { kind: 'heal', heal: 8, weight: 1 },
      { kind: 'attack', dmg: 9, weight: 3 },
    ],
  },
  // ---- elites ----
  anvilSaint: {
    name: 'The Anvil Saint', kind: 'saint', tier: 3, hp: [84, 92], elite: true,
    moves: [
      { kind: 'attack', dmg: 12, weight: 3 },
      { kind: 'block', block: 16, weight: 2 },
      { kind: 'attack', dmg: 7, hits: 3, weight: 2 },
      { kind: 'buff', strength: 3, weight: 1 },
    ],
  },
  widowOfBells: {
    name: 'Widow of Bells', kind: 'widow', tier: 3, hp: [70, 78], elite: true,
    moves: [
      { kind: 'debuff', weak: 2, frail: 1, weight: 2, first: true },
      { kind: 'attack', dmg: 9, hits: 2, weight: 3 },
      { kind: 'attackDebuff', dmg: 11, vuln: 1, weight: 2 },
    ],
  },
  // ---- boss ----
  hollowKing: {
    name: 'The Hollow King', kind: 'king', tier: 4, hp: [158, 168], boss: true,
    moves: [
      { kind: 'attack', dmg: 13, weight: 3 },
      { kind: 'attack', dmg: 7, hits: 3, weight: 2 },
      { kind: 'debuff', weak: 1, frail: 1, weight: 1 },
      { kind: 'buff', strength: 3, weight: 1 },
      { kind: 'block', block: 18, weight: 1 },
    ],
  },
};

/** Encounter tables by map row: lists of enemy ids fought together. */
export function encounterFor(rng, row, nodeType) {
  if (nodeType === 'boss') return ['hollowKing'];
  if (nodeType === 'elite') return [rng.pick(['anvilSaint', 'widowOfBells'])];
  const early = [['ashHound'], ['sootCultist'], ['cinderMoth', 'cinderMoth'], ['slagGolem'], ['ashHound', 'cinderMoth']];
  const mid = [['hollowKnight'], ['bellWraith', 'ashHound'], ['pyreAcolyte', 'sootCultist'], ['slagGolem', 'cinderMoth'], ['furnaceSerpent']];
  const late = [['hollowKnight', 'bellWraith'], ['furnaceSerpent', 'cinderMoth'], ['pyreAcolyte', 'hollowKnight'], ['slagGolem', 'slagGolem']];
  if (row <= 2) return [...rng.pick(early)];
  if (row <= 7) return [...rng.pick(mid)];
  return [...rng.pick(late)];
}

/** Human-readable intent, e.g. "Attack 8x2", used in tooltips and logs. */
export function intentLabel(move, strength, weak) {
  if (!move) return '';
  const hit = (d) => Math.max(0, Math.floor((d + strength) * (weak > 0 ? 0.75 : 1)));
  switch (move.kind) {
    case 'attack': return `Attack ${hit(move.dmg)}${move.hits > 1 ? `x${move.hits}` : ''}`;
    case 'attackDebuff': return `Attack ${hit(move.dmg)} + debuff`;
    case 'block': return `Block ${move.block}`;
    case 'buff': return `Buff +${move.strength} Str`;
    case 'debuff': return 'Debuff';
    case 'heal': return `Heal ${move.heal}`;
    default: return move.kind;
  }
}

