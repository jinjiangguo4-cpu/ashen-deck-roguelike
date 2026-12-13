// art.js — every visual in Ashen Deck is drawn here with canvas shapes.
// No image files, no fonts, no network: silhouettes, gradients and emblems
// only, so the game is fully self-contained under game/.

import { PALETTE } from './config.js';

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function poly(ctx, points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  ctx.fill();
}

function glowDot(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r * 3, 0, Math.PI * 2);
  ctx.fill();
  ellipse(ctx, x, y, r, r, color);
}

/** Layered backdrop: dusk gradient, spire silhouettes, drifting embers. */
export function drawBackdrop(ctx, w, h, time, variant = 'spire') {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, variant === 'boss' ? '#2a0f1e' : '#1d1428');
  sky.addColorStop(0.55, '#33203a');
  sky.addColorStop(1, '#171019');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  // A huge low moon behind the spire, clear of the combat stage.
  glowDot(ctx, w * 0.90, h * 0.15, 40, 'rgba(255,214,170,0.5)');
  ellipse(ctx, w * 0.90, h * 0.15, 38, 38, '#f6dfba');
  ellipse(ctx, w * 0.885, h * 0.135, 32, 32, 'rgba(51,32,58,0.35)');
  // Far towers.
  ctx.fillStyle = '#241830';
  const towers = [[0.02, 0.34, 70], [0.16, 0.22, 46], [0.55, 0.18, 58], [0.86, 0.30, 84], [0.95, 0.42, 52]];
  for (const [fx, top, tw] of towers) {
    const x = fx * w;
    ctx.fillRect(x, top * h, tw, h);
    poly(ctx, [[x - 6, top * h], [x + tw / 2, top * h - 64], [x + tw + 6, top * h]], '#241830');
    ctx.fillStyle = 'rgba(255,179,71,0.75)';
    for (let i = 0; i < 5; i += 1) ctx.fillRect(x + 10 + (i % 2) * 22, top * h + 26 + i * 34, 6, 9);
    ctx.fillStyle = '#241830';
  }
  // The Hollow Spire itself, centre stage.
  poly(ctx, [[w * 0.40, h], [w * 0.47, h * 0.16], [w * 0.50, h * 0.05], [w * 0.53, h * 0.16], [w * 0.60, h]], '#1a1022');
  ctx.fillStyle = 'rgba(255,122,51,0.8)';
  for (let i = 0; i < 7; i += 1) {
    const y = h * (0.22 + i * 0.1);
    ctx.fillRect(w * 0.495 + Math.sin(i * 2.4) * 14, y, 7, 11);
  }
  // Ground ash.
  const ground = ctx.createLinearGradient(0, h * 0.72, 0, h);
  ground.addColorStop(0, 'rgba(23,16,25,0)');
  ground.addColorStop(1, '#120b14');
  ctx.fillStyle = ground;
  ctx.fillRect(0, h * 0.72, w, h * 0.28);
  // Drifting embers (deterministic from time, no state).
  for (let i = 0; i < 46; i += 1) {
    const speed = 12 + (i % 7) * 5;
    const x = ((i * 173.3 + time * speed * 0.35) % (w + 40)) - 20;
    const y = h - ((i * 97.7 + time * speed) % (h + 30));
    const r = 1.2 + (i % 3);
    ctx.fillStyle = i % 4 === 0 ? 'rgba(255,179,71,0.9)' : 'rgba(255,122,51,0.55)';
    ctx.beginPath();
    ctx.arc(x + Math.sin(time * 1.7 + i) * 8, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The climber: hooded figure with a lantern and a short ember blade. */
export function drawHero(ctx, x, y, scale = 1, time = 0, hurt = 0) {
  ctx.save();
  ctx.translate(x, y + Math.sin(time * 2.1) * 3);
  ctx.scale(scale, scale);
  ellipse(ctx, 0, 96, 58, 13, 'rgba(0,0,0,0.45)');
  // Cloak.
  const cloak = ctx.createLinearGradient(0, -70, 0, 95);
  cloak.addColorStop(0, hurt > 0 ? '#8c3b4a' : '#4a2c5a');
  cloak.addColorStop(1, '#241722');
  poly(ctx, [[-16, -58], [18, -58], [42, 92], [14, 82], [-4, 94], [-26, 80], [-44, 92]], cloak);
  // Hood and face shadow.
  ellipse(ctx, 1, -66, 27, 30, '#5a3668');
  ellipse(ctx, 4, -62, 18, 21, '#170f1c');
  glowDot(ctx, 0, -64, 3.2, PALETTE.emberHot);
  glowDot(ctx, 11, -64, 3.2, PALETTE.emberHot);
  // Scarf.
  poly(ctx, [[-18, -40], [20, -40], [26, -24], [-12, -22]], PALETTE.ember);
  // Arm + ember blade pointing right.
  ctx.strokeStyle = '#3a2347';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(16, -28); ctx.lineTo(48, -6); ctx.stroke();
  ctx.strokeStyle = '#d9c49c'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(48, -6); ctx.lineTo(56, -12); ctx.stroke();
  const blade = ctx.createLinearGradient(56, -12, 112, -36);
  blade.addColorStop(0, '#f4f6fb'); blade.addColorStop(0.7, '#ffd9a0'); blade.addColorStop(1, PALETTE.ember);
  poly(ctx, [[56, -14], [114, -40], [108, -30], [58, -5]], blade);
  glowDot(ctx, 104, -31, 5, 'rgba(255,150,60,0.8)');
  // Lantern in the left hand.
  ctx.strokeStyle = '#3a2347'; ctx.lineWidth = 12;
  ctx.beginPath(); ctx.moveTo(-16, -26); ctx.lineTo(-44, 4); ctx.stroke();
  glowDot(ctx, -48, 22, 13, 'rgba(255,179,71,0.75)');
  ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = 3;
  ctx.strokeRect(-58, 8, 20, 28);
  ellipse(ctx, -48, 22, 6, 9, '#ffd9a0');
  // Belt + pouch.
  ctx.fillStyle = '#171019'; ctx.fillRect(-24, 22, 50, 9);
  ellipse(ctx, 0, 26, 7, 6, PALETTE.gold);
  ctx.restore();
}

const ENEMY_LOOK = {
  hound: { body: '#3d2b33', accent: '#ff7a33', eye: '#ffb347' },
  cultist: { body: '#2e4038', accent: '#3ec6b8', eye: '#b8fff4' },
  moth: { body: '#5a4668', accent: '#f2c14e', eye: '#ffe9a8' },
  golem: { body: '#4c3a34', accent: '#ff7a33', eye: '#ffb347' },
  knight: { body: '#33394d', accent: '#9b7ede', eye: '#d9ccff' },
  wraith: { body: '#274b52', accent: '#3ec6b8', eye: '#eafffb' },
  serpent: { body: '#5a2e22', accent: '#ffb347', eye: '#ffe9a8' },
  acolyte: { body: '#63354a', accent: '#ff8fa3', eye: '#ffe3ea' },
  saint: { body: '#54443a', accent: '#f2c14e', eye: '#fff3cf' },
  widow: { body: '#2c2438', accent: '#c9b8ff', eye: '#efe9ff' },
  king: { body: '#241722', accent: '#f2c14e', eye: '#ffb347' },
};

/** One enemy silhouette per kind, all facing left toward the hero. */
export function drawEnemy(ctx, kind, x, y, scale = 1, time = 0, flash = 0) {
  const look = ENEMY_LOOK[kind] ?? ENEMY_LOOK.hound;
  const body = flash > 0.4 ? '#f3e2c2' : look.body;
  ctx.save();
  ctx.translate(x, y + Math.sin(time * 1.9 + x * 0.01) * 4);
  ctx.scale(scale, scale);
  ellipse(ctx, 0, 92, 62, 13, 'rgba(0,0,0,0.45)');
  ctx.lineCap = 'round';

  if (kind === 'hound') {
    ellipse(ctx, 8, 34, 62, 34, body);
    poly(ctx, [[-78, 6], [-38, -22], [-18, 16], [-52, 34]], body); // head
    poly(ctx, [[-44, -20], [-34, -52], [-18, -18]], body); // ear
    poly(ctx, [[62, 12], [102, -26], [96, 20], [66, 34]], body); // tail
    ctx.strokeStyle = body; ctx.lineWidth = 15;
    for (const lx of [-38, -8, 34, 58]) { ctx.beginPath(); ctx.moveTo(lx, 56); ctx.lineTo(lx - 4, 92); ctx.stroke(); }
    glowDot(ctx, -52, 2, 4, look.eye);
    ctx.fillStyle = '#efe6d5';
    for (let i = 0; i < 3; i += 1) poly(ctx, [[-72 + i * 9, 24], [-68 + i * 9, 36], [-63 + i * 9, 24]], '#efe6d5');
    for (let i = 0; i < 4; i += 1) glowDot(ctx, -6 + i * 20, 16 + (i % 2) * 14, 3, look.accent);
  } else if (kind === 'moth') {
    const flap = Math.sin(time * 9) * 16;
    ellipse(ctx, -34, -26 - flap * 0.4, 52, 26, 'rgba(155,126,222,0.75)');
    ellipse(ctx, 38, -30 - flap * 0.4, 56, 28, 'rgba(155,126,222,0.6)');
    ellipse(ctx, -26, 26, 40, 20, 'rgba(242,193,78,0.5)');
    ellipse(ctx, 32, 28, 42, 20, 'rgba(242,193,78,0.42)');
    ellipse(ctx, 0, 6, 20, 46, body);
    ellipse(ctx, 0, -44, 19, 19, body);
    glowDot(ctx, -8, -46, 5, look.eye); glowDot(ctx, 9, -46, 5, look.eye);
    ctx.strokeStyle = look.accent; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-8, -60); ctx.quadraticCurveTo(-30, -86, -44, -80); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, -60); ctx.quadraticCurveTo(30, -86, 44, -80); ctx.stroke();
  } else if (kind === 'golem' || kind === 'saint') {
    poly(ctx, [[-52, -34], [50, -40], [62, 52], [34, 92], [-38, 92], [-62, 40]], body);
    ellipse(ctx, 0, -62, 27, 25, body);
    glowDot(ctx, -10, -64, 4.5, look.eye); glowDot(ctx, 11, -64, 4.5, look.eye);
    ctx.strokeStyle = look.accent; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-40, -6); ctx.lineTo(-12, 22); ctx.lineTo(-30, 52); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(38, -16); ctx.lineTo(14, 16); ctx.lineTo(34, 46); ctx.stroke();
    glowDot(ctx, 0, 18, 10, 'rgba(255,140,50,0.85)');
    ctx.strokeStyle = body; ctx.lineWidth = 24;
    ctx.beginPath(); ctx.moveTo(-52, -22); ctx.lineTo(-84, 42); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(52, -22); ctx.lineTo(86, 38); ctx.stroke();
    if (kind === 'saint') {
      ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, -66, 42, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      poly(ctx, [[-88, 30], [-58, 30], [-64, 78], [-82, 78]], '#6b5546'); // anvil
    }
  } else if (kind === 'serpent') {
    ctx.strokeStyle = body; ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.moveTo(74, 88);
    ctx.quadraticCurveTo(-16, 96, -22, 44);
    ctx.quadraticCurveTo(-26, -4, 22, -18);
    ctx.quadraticCurveTo(58, -28, 44, -66);
    ctx.stroke();
    poly(ctx, [[16, -88], [66, -76], [58, -44], [18, -46]], body);
    glowDot(ctx, 34, -68, 4.5, look.eye);
    ctx.strokeStyle = '#e5484d'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(16, -60); ctx.lineTo(-12, -54); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-12, -54); ctx.lineTo(-22, -64); ctx.moveTo(-12, -54); ctx.lineTo(-20, -44); ctx.stroke();
    for (let i = 0; i < 5; i += 1) glowDot(ctx, -14 + i * 16, 66 - i * 20, 3.4, look.accent);
  } else if (kind === 'king') {
    poly(ctx, [[-40, -40], [42, -40], [66, 92], [20, 80], [-6, 94], [-34, 80], [-64, 92]], body);
    ellipse(ctx, 1, -66, 26, 29, '#efe6d5'); // bone mask
    ellipse(ctx, -10, -70, 7, 10, '#171019'); ellipse(ctx, 13, -70, 7, 10, '#171019');
    glowDot(ctx, -10, -70, 3, look.eye); glowDot(ctx, 13, -70, 3, look.eye);
    ctx.strokeStyle = '#171019'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-12, -44); ctx.lineTo(14, -44); ctx.stroke();
    for (let i = 0; i < 4; i += 1) { ctx.beginPath(); ctx.moveTo(-8 + i * 7, -44); ctx.lineTo(-8 + i * 7, -36); ctx.stroke(); }
    // Crown.
    poly(ctx, [[-30, -92], [-30, -118], [-14, -100], [0, -126], [15, -100], [31, -118], [31, -92]], PALETTE.gold);
    glowDot(ctx, 0, -104, 5, PALETTE.blood);
    // Greatsword planted point-down.
    ctx.strokeStyle = '#c9cfdd'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(-72, -52); ctx.lineTo(-72, 84); ctx.stroke();
    poly(ctx, [[-79, 84], [-65, 84], [-72, 104]], '#c9cfdd');
    ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(-90, -46); ctx.lineTo(-54, -46); ctx.stroke();
    ctx.strokeStyle = body; ctx.lineWidth = 15;
    ctx.beginPath(); ctx.moveTo(-30, -26); ctx.lineTo(-70, -40); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(34, -26); ctx.lineTo(66, 18); ctx.stroke();
    glowDot(ctx, 4, 6, 9, 'rgba(255,140,50,0.8)'); // hollow heart
  } else {
    // Robed humanoids: cultist, knight, wraith, acolyte, widow.
    const robe = ctx.createLinearGradient(0, -70, 0, 94);
    robe.addColorStop(0, body); robe.addColorStop(1, '#171019');
    poly(ctx, [[-22, -46], [24, -46], [48, 92], [12, 80], [-8, 94], [-34, 80], [-50, 92]], robe);
    ellipse(ctx, 1, -64, 24, 27, body);
    ellipse(ctx, -2, -60, 16, 19, '#120b14');
    glowDot(ctx, -8, -62, 3.4, look.eye); glowDot(ctx, 6, -62, 3.4, look.eye);
    ctx.strokeStyle = body; ctx.lineWidth = 13;
    ctx.beginPath(); ctx.moveTo(-18, -30); ctx.lineTo(-52, 12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(20, -30); ctx.lineTo(50, 4); ctx.stroke();
    if (kind === 'knight') {
      poly(ctx, [[-24, -88], [26, -88], [22, -58], [-20, -58]], '#59637e');
      ctx.fillStyle = '#171019'; ctx.fillRect(-18, -72, 38, 6);
      poly(ctx, [[0, -88], [34, -116], [26, -84]], look.accent); // plume
      poly(ctx, [[-66, -16], [-38, -24], [-36, 34], [-52, 58], [-66, 34]], '#59637e'); // shield
      glowDot(ctx, -51, 8, 6, look.accent);
      ctx.strokeStyle = '#c9cfdd'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(50, 4); ctx.lineTo(88, -34); ctx.stroke();
    } else if (kind === 'widow') {
      ctx.strokeStyle = look.accent; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, -58, 40, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
      glowDot(ctx, -52, 22, 9, 'rgba(201,184,255,0.8)'); // bell
      poly(ctx, [[-62, 14], [-42, 14], [-38, 34], [-66, 34]], '#8f86ad');
      glowDot(ctx, 52, 12, 9, 'rgba(201,184,255,0.8)');
      poly(ctx, [[42, 4], [62, 4], [66, 24], [38, 24]], '#8f86ad');
    } else if (kind === 'wraith') {
      ctx.strokeStyle = 'rgba(62,198,184,0.55)'; ctx.lineWidth = 5;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(-30 + i * 28, 70);
        ctx.quadraticCurveTo(-44 + i * 28, 96, -24 + i * 28, 104);
        ctx.stroke();
      }
      glowDot(ctx, -54, 16, 8, 'rgba(62,198,184,0.85)');
      poly(ctx, [[-64, 8], [-44, 8], [-40, 28], [-68, 28]], '#3d6a72');
    } else {
      // Cultist / acolyte staff with a burning orb.
      ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(52, -64); ctx.lineTo(58, 88); ctx.stroke();
      glowDot(ctx, 51, -74, 11, look.accent);
      ellipse(ctx, 51, -74, 7, 9, '#fff3cf');
      poly(ctx, [[-26, -84], [0, -112], [28, -84], [14, -72], [-14, -72]], body); // pointed hood
    }
  }
  ctx.restore();
}

/** Small emblem drawn in a card's art window, keyed by the card's `art`. */
export function drawCardArt(ctx, art, x, y, w, h, accent) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const bg = ctx.createLinearGradient(x, y, x, y + h);
  bg.addColorStop(0, '#33203a');
  bg.addColorStop(1, '#1d1428');
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  const cx = x + w / 2;
  const cy = y + h / 2;
  glowDot(ctx, cx, cy, 22, 'rgba(255,150,60,0.35)');
  ctx.strokeStyle = accent;
  ctx.fillStyle = accent;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  const flame = (fx, fy, s) => {
    poly(ctx, [[fx, fy - 26 * s], [fx + 13 * s, fy + 4 * s], [fx + 6 * s, fy + 20 * s], [fx - 7 * s, fy + 20 * s], [fx - 14 * s, fy + 2 * s]], PALETTE.ember);
    poly(ctx, [[fx, fy - 12 * s], [fx + 7 * s, fy + 8 * s], [fx, fy + 18 * s], [fx - 7 * s, fy + 8 * s]], PALETTE.emberHot);
  };
  const sword = (angle) => {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle);
    poly(ctx, [[-5, 22], [5, 22], [3, -30], [0, -40], [-3, -30]], '#e8ecf4');
    ctx.fillRect(-16, 20, 32, 6);
    ctx.fillRect(-3, 26, 6, 14);
    ctx.restore();
  };
  const shield = () => {
    poly(ctx, [[cx - 26, cy - 30], [cx + 26, cy - 30], [cx + 26, cy + 6], [cx, cy + 36], [cx - 26, cy + 6]], '#59637e');
    poly(ctx, [[cx - 18, cy - 22], [cx + 18, cy - 22], [cx + 18, cy + 4], [cx, cy + 27], [cx - 18, cy + 4]], accent);
  };
  switch (art) {
    case 'sword': case 'cut': case 'echo': sword(-0.6); if (art === 'echo') sword(0.5); break;
    case 'shield': case 'brace': case 'iron': case 'bulwark': case 'kingsguard': case 'slam': shield(); break;
    case 'flame': case 'stoke': case 'immolate': case 'heart': case 'phoenix': flame(cx, cy, 1.25); break;
    case 'cinder': case 'flurry': case 'meteor':
      for (let i = 0; i < 7; i += 1) glowDot(ctx, cx - 36 + i * 12, cy - 22 + (i % 3) * 20, 4.5, PALETTE.emberHot);
      break;
    case 'fangs': case 'cuts':
      for (let i = 0; i < 3; i += 1) poly(ctx, [[cx - 34 + i * 26, cy - 30], [cx - 20 + i * 26, cy - 30], [cx - 27 + i * 26, cy + 32]], '#efe6d5');
      break;
    case 'maul': case 'axe': case 'judgment': case 'reckless':
      ctx.strokeStyle = '#8a5a33';
      ctx.beginPath(); ctx.moveTo(cx - 24, cy + 36); ctx.lineTo(cx + 16, cy - 22); ctx.stroke();
      ctx.fillStyle = '#c9cfdd';
      ctx.beginPath();
      ctx.moveTo(cx + 2, cy - 40);
      ctx.quadraticCurveTo(cx + 46, cy - 34, cx + 42, cy + 2);
      ctx.quadraticCurveTo(cx + 24, cy - 10, cx + 6, cy - 8);
      ctx.closePath();
      ctx.fill();
      glowDot(ctx, cx + 34, cy - 18, 4, PALETTE.emberHot);
      break;
    case 'arc': case 'dart': case 'nerve':
      ctx.beginPath(); ctx.arc(cx, cy + 26, 44, Math.PI * 1.15, Math.PI * 1.9); ctx.stroke();
      glowDot(ctx, cx + 34, cy - 24, 5, PALETTE.emberHot);
      break;
    case 'wind': case 'smoke': case 'trance': case 'ashform':
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(cx - 40, cy - 18 + i * 18);
        ctx.quadraticCurveTo(cx, cy - 34 + i * 18, cx + 40, cy - 14 + i * 18);
        ctx.stroke();
      }
      break;
    case 'dressing': case 'cauterize': case 'blood':
      ctx.fillRect(cx - 8, cy - 32, 16, 64);
      ctx.fillRect(cx - 32, cy - 8, 64, 16);
      break;
    case 'briar': case 'stone': case 'demon': case 'flex': case 'surge':
      poly(ctx, [[cx, cy - 38], [cx + 30, cy + 26], [cx - 30, cy + 26]], accent);
      glowDot(ctx, cx, cy + 4, 7, '#fff3cf');
      break;
    default:
      flame(cx, cy, 1);
  }
  ctx.restore();
}

/** Tiny relic/potion/node icons, drawn in a 28px box centred at x,y. */
export function drawIcon(ctx, icon, x, y, size = 28, color = PALETTE.gold) {
  ctx.save();
  ctx.translate(x, y);
  const s = size / 28;
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  switch (icon) {
    case 'lantern': case 'flask': case 'vial': case 'tonic': case 'salve': case 'swift': case 'giant':
      ctx.strokeRect(-7, -6, 14, 17);
      ctx.beginPath(); ctx.moveTo(-4, -6); ctx.lineTo(-4, -12); ctx.lineTo(4, -12); ctx.lineTo(4, -6); ctx.stroke();
      glowDot(ctx, 0, 3, 4, PALETTE.emberHot);
      break;
    case 'heart':
      ctx.beginPath();
      ctx.moveTo(0, 11);
      ctx.bezierCurveTo(-15, -2, -9, -13, 0, -5);
      ctx.bezierCurveTo(9, -13, 15, -2, 0, 11);
      ctx.fill();
      break;
    case 'crown':
      poly(ctx, [[-12, 8], [-12, -8], [-5, 0], [0, -12], [6, 0], [12, -8], [12, 8]], color);
      break;
    case 'feather':
      ctx.beginPath(); ctx.moveTo(-8, 12); ctx.quadraticCurveTo(-12, -10, 10, -13); ctx.quadraticCurveTo(12, 6, -8, 12); ctx.fill();
      break;
    case 'purse': case 'seal':
      ellipse(ctx, 0, 3, 10, 11, color);
      poly(ctx, [[-5, -8], [5, -8], [3, -13], [-3, -13]], color);
      break;
    case 'drum':
      ctx.strokeRect(-11, -8, 22, 16);
      ctx.beginPath(); ctx.moveTo(-11, -8); ctx.lineTo(11, 8); ctx.moveTo(11, -8); ctx.lineTo(-11, 8); ctx.stroke();
      break;
    case 'hourglass':
      poly(ctx, [[-9, -12], [9, -12], [0, 0]], color);
      poly(ctx, [[-9, 12], [9, 12], [0, 0]], color);
      break;
    case 'mirror':
      ellipse(ctx, 0, -3, 9, 11, color);
      ctx.fillRect(-2, 7, 4, 7);
      break;
    case 'cloak': case 'spikes': case 'stone':
      poly(ctx, [[0, -13], [12, 11], [-12, 11]], color);
      break;
    default:
      ellipse(ctx, 0, 0, 8, 8, color);
  }
  ctx.restore();
}

