// cards.js — the card pool, relics and potions of Ashen Deck.
// A card definition is pure data: the engine (engine.js) interprets the
// effect fields, render.js draws the `art` motif, and `up` overrides fields
// when the card is upgraded at a rest site or by an event.
//
// Effect fields the engine understands:
//   dmg/hits   damage per hit and number of hits (target: enemy|all|random)
//   block      block gained        draw     cards drawn
//   energy     energy gained       burn     Burn stacks applied
//   weak/vuln  Weak / Vulnerable   strength Strength gained
//   heal       HP restored         selfDmg  HP lost (ignores block)
//   exhaust    exhaust after play  ethereal exhausts if left in hand
//   retain     stays in hand at end of turn
//   power      a named persistent power (see engine.js applyPower)
//   thorns     Thorns this combat  gold     gold gained (once, on play)

export const CARDS = {
  // ---- starting deck ----
  emberStrike: { name: 'Ember Strike', cost: 1, type: 'attack', rarity: 'starter', target: 'enemy', art: 'sword', dmg: 7, up: { dmg: 10 } },
  ashGuard: { name: 'Ash Guard', cost: 1, type: 'skill', rarity: 'starter', target: 'self', art: 'shield', block: 6, up: { block: 9 } },
  kindle: { name: 'Kindle', cost: 0, type: 'skill', rarity: 'starter', target: 'self', art: 'flame', energy: 1, exhaust: true, up: { energy: 1, draw: 1 } },
  cinderToss: { name: 'Cinder Toss', cost: 1, type: 'attack', rarity: 'starter', target: 'enemy', art: 'cinder', dmg: 4, burn: 2, up: { dmg: 6, burn: 3 } },

  // ---- common attacks ----
  twinFangs: { name: 'Twin Fangs', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', art: 'fangs', dmg: 4, hits: 2, up: { dmg: 5 } },
  heavyMaul: { name: 'Heavy Maul', cost: 2, type: 'attack', rarity: 'common', target: 'enemy', art: 'maul', dmg: 14, up: { dmg: 19 } },
  sweepingArc: { name: 'Sweeping Arc', cost: 1, type: 'attack', rarity: 'common', target: 'all', art: 'arc', dmg: 5, up: { dmg: 8 } },
  ashDart: { name: 'Ash Dart', cost: 0, type: 'attack', rarity: 'common', target: 'enemy', art: 'dart', dmg: 3, up: { dmg: 5 } },
  sappingCut: { name: 'Sapping Cut', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', art: 'cut', dmg: 5, weak: 1, up: { dmg: 7, weak: 2 } },
  exposedNerve: { name: 'Exposed Nerve', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', art: 'nerve', dmg: 4, vuln: 2, up: { dmg: 6, vuln: 3 } },
  recklessBlow: { name: 'Reckless Blow', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', art: 'reckless', dmg: 12, selfDmg: 3, up: { dmg: 16 } },
  stokeFlames: { name: 'Stoke the Flames', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', art: 'stoke', dmg: 3, burn: 4, up: { dmg: 5, burn: 6 } },

  // ---- common skills ----
  brace: { name: 'Brace', cost: 1, type: 'skill', rarity: 'common', target: 'self', art: 'brace', block: 8, up: { block: 12 } },
  secondWind: { name: 'Second Wind', cost: 1, type: 'skill', rarity: 'common', target: 'self', art: 'wind', draw: 2, up: { draw: 3 } },
  smokescreen: { name: 'Smokescreen', cost: 1, type: 'skill', rarity: 'common', target: 'all', art: 'smoke', weak: 1, block: 4, up: { weak: 2, block: 6 } },
  ironStance: { name: 'Iron Stance', cost: 2, type: 'skill', rarity: 'common', target: 'self', art: 'iron', block: 14, retain: true, up: { block: 19 } },
  fieldDressing: { name: 'Field Dressing', cost: 1, type: 'skill', rarity: 'common', target: 'self', art: 'dressing', heal: 6, exhaust: true, up: { heal: 10 } },
  briarMail: { name: 'Briar Mail', cost: 1, type: 'skill', rarity: 'common', target: 'self', art: 'briar', block: 5, thorns: 3, up: { block: 7, thorns: 5 } },

  // ---- uncommon ----
  immolate: { name: 'Immolate', cost: 2, type: 'attack', rarity: 'uncommon', target: 'all', art: 'immolate', dmg: 10, burn: 3, up: { dmg: 14, burn: 4 } },
  flurryOfSparks: { name: 'Flurry of Sparks', cost: 1, type: 'attack', rarity: 'uncommon', target: 'random', art: 'flurry', dmg: 3, hits: 4, up: { hits: 6 } },
  executioner: { name: 'Executioner', cost: 2, type: 'attack', rarity: 'uncommon', target: 'enemy', art: 'axe', dmg: 16, vuln: 1, up: { dmg: 22 } },
  shieldSlam: { name: 'Shield Slam', cost: 1, type: 'attack', rarity: 'uncommon', target: 'enemy', art: 'slam', dmgFromBlock: true, up: { dmgFromBlock: true, block: 4 } },
  battleTrance: { name: 'Battle Trance', cost: 0, type: 'skill', rarity: 'uncommon', target: 'self', art: 'trance', draw: 3, exhaust: true, up: { draw: 4 } },
  surge: { name: 'Surge', cost: 0, type: 'skill', rarity: 'uncommon', target: 'self', art: 'surge', energy: 2, exhaust: true, up: { energy: 2, draw: 1 } },
  bulwark: { name: 'Bulwark', cost: 2, type: 'skill', rarity: 'uncommon', target: 'self', art: 'bulwark', block: 16, up: { block: 22 } },
  flex: { name: 'Flex', cost: 0, type: 'skill', rarity: 'uncommon', target: 'self', art: 'flex', strength: 2, exhaust: true, up: { strength: 3 } },
  cauterize: { name: 'Cauterize', cost: 1, type: 'skill', rarity: 'uncommon', target: 'self', art: 'cauterize', heal: 8, burnSelf: 0, exhaust: true, up: { heal: 13 } },
  ashForm: { name: 'Ash Form', cost: 2, type: 'power', rarity: 'uncommon', target: 'self', art: 'ashform', power: 'ashForm', up: { cost: 1 } },
  emberHeart: { name: 'Ember Heart', cost: 1, type: 'power', rarity: 'uncommon', target: 'self', art: 'heart', power: 'emberHeart', up: { cost: 0 } },
  stoneSkin: { name: 'Stone Skin', cost: 1, type: 'power', rarity: 'uncommon', target: 'self', art: 'stone', power: 'stoneSkin', up: { powerAmt: 5 } },

  // ---- rare ----
  meteorCall: { name: 'Meteor Call', cost: 3, type: 'attack', rarity: 'rare', target: 'all', art: 'meteor', dmg: 24, burn: 4, exhaust: true, up: { dmg: 32 } },
  thousandCuts: { name: 'Thousand Cuts', cost: 1, type: 'power', rarity: 'rare', target: 'self', art: 'cuts', power: 'thousandCuts', up: { cost: 0 } },
  phoenixRite: { name: 'Phoenix Rite', cost: 2, type: 'power', rarity: 'rare', target: 'self', art: 'phoenix', power: 'phoenixRite', up: { cost: 1 } },
  kingsguard: { name: 'Kingsguard', cost: 2, type: 'skill', rarity: 'rare', target: 'self', art: 'kingsguard', block: 18, draw: 2, up: { block: 24, draw: 3 } },
  bloodPrice: { name: 'Blood Price', cost: 0, type: 'skill', rarity: 'rare', target: 'self', art: 'blood', energy: 2, draw: 2, selfDmg: 4, exhaust: true, up: { selfDmg: 2 } },
  demonForm: { name: 'Cinder Form', cost: 3, type: 'power', rarity: 'rare', target: 'self', art: 'demon', power: 'cinderForm', up: { cost: 2 } },
  echoBlade: { name: 'Echo Blade', cost: 1, type: 'attack', rarity: 'rare', target: 'enemy', art: 'echo', dmg: 7, hits: 2, up: { dmg: 9, hits: 3 } },
  judgment: { name: 'Judgment', cost: 2, type: 'attack', rarity: 'rare', target: 'enemy', art: 'judgment', dmg: 20, up: { dmg: 28 } },
};

export const POWER_TEXT = {
  ashForm: 'At the start of your turn, gain 4 Block.',
  emberHeart: 'Your Burn deals +2 damage.',
  stoneSkin: 'At the start of your turn, gain 3 Block.',
  thousandCuts: 'Whenever you play a card, deal 2 damage to ALL enemies.',
  phoenixRite: 'At the end of your turn, heal 3 HP. Burn on enemies does not decay.',
  cinderForm: 'At the start of your turn, gain 2 Strength.',
};

/** The effective definition of a card instance (upgrade applied). */
export function cardDef(instance) {
  const base = CARDS[instance.id];
  if (!instance.up || !base.up) return base;
  return { ...base, ...base.up };
}

export function cardName(instance) {
  return CARDS[instance.id].name + (instance.up ? '+' : '');
}

/** Rules text generated from the effect fields, so text can never drift. */
export function cardText(instance) {
  const d = cardDef(instance);
  const parts = [];
  if (d.power) parts.push(POWER_TEXT[d.power].replace('gain 3 Block', `gain ${d.powerAmt ?? 3} Block`));
  if (d.dmgFromBlock) parts.push('Deal damage equal to your Block.');
  if (d.dmg) {
    const who = d.target === 'all' ? ' to ALL enemies' : d.target === 'random' ? ' to a random enemy' : '';
    parts.push(`Deal ${d.dmg} damage${d.hits > 1 ? ` ${d.hits} times` : ''}${who}.`);
  }
  if (d.block) parts.push(`Gain ${d.block} Block.`);
  if (d.burn) parts.push(`Apply ${d.burn} Burn.`);
  if (d.weak) parts.push(`Apply ${d.weak} Weak${d.target === 'all' ? ' to ALL enemies' : ''}.`);
  if (d.vuln) parts.push(`Apply ${d.vuln} Vulnerable.`);
  if (d.strength) parts.push(`Gain ${d.strength} Strength.`);
  if (d.thorns) parts.push(`Gain ${d.thorns} Thorns.`);
  if (d.draw) parts.push(`Draw ${d.draw} card${d.draw > 1 ? 's' : ''}.`);
  if (d.energy) parts.push(`Gain ${d.energy} Energy.`);
  if (d.heal) parts.push(`Heal ${d.heal} HP.`);
  if (d.selfDmg) parts.push(`Lose ${d.selfDmg} HP.`);
  if (d.retain) parts.push('Retain.');
  if (d.exhaust) parts.push('Exhaust.');
  return parts.join(' ');
}

export const RELICS = {
  lantern: { name: 'Ember Lantern', icon: 'lantern', text: 'Start each combat with 1 extra Energy on turn 1.' },
  whetstone: { name: 'Whetstone', icon: 'stone', text: 'Start each combat with 1 Strength.' },
  ironHeart: { name: 'Iron Heart', icon: 'heart', text: '+12 Max HP. Heal 12 now.' },
  ashCloak: { name: 'Ash Cloak', icon: 'cloak', text: 'Start each combat with 8 Block.' },
  greedyPurse: { name: 'Greedy Purse', icon: 'purse', text: 'Gain 30% more gold from battles.' },
  merchantSeal: { name: 'Merchant Seal', icon: 'seal', text: 'Shop prices are 25% lower.' },
  phoenixFeather: { name: 'Phoenix Feather', icon: 'feather', text: 'Rest sites heal 50% more.' },
  warDrum: { name: 'War Drum', icon: 'drum', text: 'Every 3rd card you play each turn draws 1 card.' },
  bloodVial: { name: 'Blood Vial', icon: 'vial', text: 'Heal 3 HP after each battle.' },
  spikedPauldrons: { name: 'Spiked Pauldrons', icon: 'spikes', text: 'Start each combat with 3 Thorns.' },
  everfullFlask: { name: 'Everfull Flask', icon: 'flask', text: 'Gain a random potion after each elite battle.' },
  crownOfCinders: { name: 'Crown of Cinders', icon: 'crown', text: '+1 Energy every turn. Enemies start with 1 Strength.' },
  hourglass: { name: 'Ashen Hourglass', icon: 'hourglass', text: 'Draw 1 extra card on turn 1 of each combat.' },
  soulMirror: { name: 'Soul Mirror', icon: 'mirror', text: 'The first card you exhaust each combat returns to your hand.' },
};

export const POTIONS = {
  fireFlask: { name: 'Fire Flask', icon: 'flask', target: 'enemy', text: 'Deal 20 damage.' },
  ironTonic: { name: 'Iron Tonic', icon: 'tonic', target: 'self', text: 'Gain 14 Block.' },
  swiftDraught: { name: 'Swift Draught', icon: 'swift', target: 'self', text: 'Gain 2 Energy. Draw 2.' },
  mendingSalve: { name: 'Mending Salve', icon: 'salve', target: 'self', text: 'Heal 16 HP.' },
  giantStrength: { name: 'Giant Strength', icon: 'giant', target: 'self', text: 'Gain 2 Strength.' },
};

export const STARTER_DECK = [
  'emberStrike', 'emberStrike', 'emberStrike', 'emberStrike',
  'ashGuard', 'ashGuard', 'ashGuard', 'ashGuard',
  'kindle', 'cinderToss',
];

export function rewardPool(rarity) {
  return Object.keys(CARDS).filter((id) => CARDS[id].rarity === rarity);
}

