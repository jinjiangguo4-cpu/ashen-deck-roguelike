// config.js — layout, palette and tuning constants shared by render and input.

export const VIEW = { width: 1280, height: 720 };

export const PALETTE = {
  ink: '#171019',
  panel: '#241722',
  panelEdge: '#4a2c3a',
  parchment: '#f3e2c2',
  parchmentDim: '#d9c49c',
  ember: '#ff7a33',
  emberHot: '#ffb347',
  blood: '#e5484d',
  teal: '#3ec6b8',
  violet: '#9b7ede',
  gold: '#f2c14e',
  bone: '#efe6d5',
  muted: '#b8a6b8',
  good: '#7ed491',
  attack: '#c9403d',
  skill: '#2e7f86',
  power: '#7a4fa3',
};

export const FONT = {
  title: '700 64px Georgia, "Times New Roman", serif',
  heading: '700 30px Georgia, "Times New Roman", serif',
  body: '16px Georgia, "Times New Roman", serif',
  small: '13px Georgia, "Times New Roman", serif',
  cardName: '700 17px Georgia, "Times New Roman", serif',
  cardText: '14.5px Georgia, "Times New Roman", serif',
  hud: '700 17px Georgia, "Times New Roman", serif',
  intent: '700 20px Georgia, "Times New Roman", serif',
};

export const CARD = { width: 158, height: 222, overlap: 118 };

// Balance-tested with the engine autopilot over hundreds of seeds:
// a greedy pilot wins roughly a quarter of runs, a careful human more.
export const RUN_TUNING = {
  heroMaxHp: 72,
  baseEnergy: 3,
  baseDraw: 5,
  floors: 14,
  startingGold: 60,
};
