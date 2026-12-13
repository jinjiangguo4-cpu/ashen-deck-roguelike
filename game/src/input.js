// input.js — mouse and keyboard for Ashen Deck.
// The canvas is a fixed 1280x720 stage scaled to fit the window; this module
// converts pointer events back into stage coordinates and forwards them to
// main.js, which owns the game state and the hit regions render.js drew.

import { VIEW } from './config.js';

/** Fit the 1280x720 stage into the window, centred, keeping aspect. */
export function fitCanvas(canvas) {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
  return scale;
}

function stagePoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
    y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
  };
}

/**
 * Wire pointer and keyboard events.
 * handlers: onMove(point), onClick(point), onKey(key, event)
 */
export function attachInput(canvas, handlers) {
  canvas.addEventListener('pointermove', (event) => {
    handlers.onMove(stagePoint(canvas, event));
  });
  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    canvas.focus();
    handlers.onClick(stagePoint(canvas, event));
  });
  window.addEventListener('keydown', (event) => {
    if ([' ', 'ArrowUp', 'ArrowDown'].includes(event.key)) event.preventDefault();
    handlers.onKey(event.key, event);
  });
  window.addEventListener('resize', () => fitCanvas(canvas));
  fitCanvas(canvas);
}

/** Topmost hit region containing the point (hits are in draw order, so the
 * last matching region is the one the player sees on top). */
export function hitAt(hits, point) {
  for (let i = hits.length - 1; i >= 0; i -= 1) {
    const h = hits[i];
    if (point.x >= h.x && point.x <= h.x + h.w && point.y >= h.y && point.y <= h.y + h.h) {
      return h;
    }
  }
  return null;
}
