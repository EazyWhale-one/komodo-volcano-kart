// render.js — canvas painting for Komodo Volcano Kart: a volcanic island
// circuit at golden hour, kerbs and lava, six animal karts drawn from code,
// HUD with minimap, title grid and podium. No images, no network.

import { WORLD, formatTime, playerPlace } from './world.js';

export const VIEW = { w: 1280, h: 720 };
export const START_BUTTON = { x: 490, y: 548, w: 300, h: 64 };
export const TOUCH_BUTTONS = [
  { id: 'left', x: 34, y: 566, r: 52, label: '◀' },
  { id: 'right', x: 164, y: 566, r: 52, label: '▶' },
  { id: 'brake', x: 918, y: 580, r: 46, label: '▼' },
  { id: 'drift', x: 1032, y: 580, r: 46, label: 'DRIFT' },
  { id: 'gas', x: 1158, y: 552, r: 60, label: 'GAS' },
  { id: 'item', x: 1158, y: 420, r: 42, label: 'ITEM' },
];

const ORDINAL = ['1st', '2nd', '3rd', '4th', '5th', '6th'];

function hash(n) {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function decor(state) {
  if (state._decor) return state._decor;
  const palms = [], flowers = [], tufts = [];
  const farFromTrack = (x, y, d) => state.track.every((p) => {
    const dx = p.x - x, dy = p.y - y;
    return dx * dx + dy * dy > d * d;
  });
  for (let i = 0; i < 900 && palms.length < 130; i++) {
    const x = 90 + hash(i * 3 + 1) * (WORLD.w - 180);
    const y = 90 + hash(i * 3 + 2) * (WORLD.h - 180);
    if (Math.hypot(x - 1310, y - 860) < 300) continue;
    if (farFromTrack(x, y, WORLD.roadHalf + 56)) palms.push({ x, y, s: 0.75 + hash(i) * 0.7, lean: hash(i + 9) * 6.28 });
  }
  for (let i = 0; i < 500; i++) {
    const x = 70 + hash(i * 5 + 40) * (WORLD.w - 140);
    const y = 70 + hash(i * 5 + 41) * (WORLD.h - 140);
    if (farFromTrack(x, y, WORLD.roadHalf + 18)) {
      flowers.push({ x, y, c: ['#ffd23f', '#ff5964', '#f9f7f3', '#ff9f1c'][i % 4] });
    }
    if (i % 2 === 0 && farFromTrack(x, y, WORLD.roadHalf + 10)) tufts.push({ x, y, a: hash(i) * 6.28 });
  }
  state._decor = { palms, flowers, tufts };
  return state._decor;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawIsland(ctx, state, now) {
  // Sea.
  const sea = ctx.createLinearGradient(0, 0, 0, WORLD.h);
  sea.addColorStop(0, '#0d5e7a'); sea.addColorStop(1, '#083b57');
  ctx.fillStyle = sea;
  ctx.fillRect(-500, -500, WORLD.w + 1000, WORLD.h + 1000);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 70; i++) {
    const x = hash(i * 7) * WORLD.w, y = hash(i * 7 + 3) * WORLD.h;
    if (x > 40 && x < WORLD.w - 40 && y > 40 && y < WORLD.h - 40) continue;
    ctx.beginPath();
    ctx.arc(x, y, 16 + hash(i) * 22, Math.PI * 1.08, Math.PI * 1.72);
    ctx.stroke();
  }
  // Sand rim, then jungle.
  ctx.fillStyle = '#e9c98a';
  roundRect(ctx, 26, 26, WORLD.w - 52, WORLD.h - 52, 150); ctx.fill();
  const jungle = ctx.createRadialGradient(1300, 820, 200, 1300, 850, 1500);
  jungle.addColorStop(0, '#3d7a44'); jungle.addColorStop(0.65, '#2d6338'); jungle.addColorStop(1, '#1f4d2c');
  ctx.fillStyle = jungle;
  roundRect(ctx, 74, 74, WORLD.w - 148, WORLD.h - 148, 120); ctx.fill();

  const d = decor(state);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  for (const t of d.tufts) {
    ctx.beginPath(); ctx.ellipse(t.x, t.y, 13, 5, t.a, 0, 6.29); ctx.fill();
  }
  for (const f of d.flowers) {
    ctx.fillStyle = f.c;
    ctx.beginPath(); ctx.arc(f.x, f.y, 3.4, 0, 6.29); ctx.fill();
  }

  drawVolcano(ctx, now);

  // Palms: shadow, curved trunk, frond star.
  for (const p of d.palms) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(p.x + 14, p.y + 16, 26 * p.s, 9 * p.s, 0.5, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 7 * p.s; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.quadraticCurveTo(p.x + Math.cos(p.lean) * 12, p.y - 16 * p.s, p.x + Math.cos(p.lean) * 22, p.y - 30 * p.s);
    ctx.stroke();
    const cx = p.x + Math.cos(p.lean) * 22, cy = p.y - 30 * p.s;
    ctx.strokeStyle = '#2f9e44'; ctx.lineWidth = 5 * p.s;
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + p.lean;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.quadraticCurveTo(cx + Math.cos(a) * 26 * p.s, cy + Math.sin(a) * 20 * p.s - 8,
        cx + Math.cos(a) * 42 * p.s, cy + Math.sin(a) * 34 * p.s + 10);
      ctx.stroke();
    }
    ctx.fillStyle = '#5c3d21';
    ctx.beginPath(); ctx.arc(cx, cy, 5 * p.s, 0, 6.29); ctx.fill();
  }
}

function drawVolcano(ctx, now) {
  const x = 1310, y = 865;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(x + 26, y + 120, 300, 62, 0, 0, 6.29); ctx.fill();
  const cone = ctx.createLinearGradient(x, y - 190, x, y + 150);
  cone.addColorStop(0, '#8a6a55'); cone.addColorStop(0.55, '#6b4f3d'); cone.addColorStop(1, '#4c3628');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(x - 305, y + 145);
  ctx.quadraticCurveTo(x - 130, y - 60, x - 62, y - 150);
  ctx.lineTo(x + 62, y - 150);
  ctx.quadraticCurveTo(x + 140, y - 55, x + 305, y + 145);
  ctx.closePath(); ctx.fill();
  // Lava cap and glowing cracks running down the cone.
  ctx.fillStyle = '#ff6d00';
  ctx.beginPath(); ctx.ellipse(x, y - 150, 64, 19, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath(); ctx.ellipse(x, y - 152, 38, 11, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(255,109,0,0.85)';
  ctx.lineCap = 'round';
  for (const [off, len, w] of [[-46, 190, 7], [-12, 250, 9], [30, 215, 7], [58, 150, 5]]) {
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x + off, y - 142);
    ctx.quadraticCurveTo(x + off * 1.7, y - 40, x + off * 2.5, y - 142 + len);
    ctx.stroke();
  }
  // Smoke puffs drifting up-left.
  for (let i = 0; i < 6; i++) {
    const t = ((now * 0.07 + i / 6) % 1);
    ctx.fillStyle = `rgba(235,235,240,${0.34 * (1 - t)})`;
    ctx.beginPath();
    ctx.arc(x - t * 150, y - 185 - t * 190, 20 + t * 46, 0, 6.29);
    ctx.fill();
  }
}

function trackPath(ctx, track) {
  ctx.beginPath();
  ctx.moveTo(track[0].x, track[0].y);
  for (let i = 1; i < track.length; i++) ctx.lineTo(track[i].x, track[i].y);
  ctx.closePath();
}

function drawTrack(ctx, state) {
  const { track } = state;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // Kerbs: white bed, red dashes over it.
  trackPath(ctx, track);
  ctx.strokeStyle = '#f4f1ea'; ctx.lineWidth = WORLD.roadHalf * 2 + 20; ctx.stroke();
  trackPath(ctx, track);
  ctx.strokeStyle = '#d62828'; ctx.lineWidth = WORLD.roadHalf * 2 + 20;
  ctx.setLineDash([52, 52]); ctx.stroke(); ctx.setLineDash([]);
  // Asphalt with a warm worn centre.
  trackPath(ctx, track);
  ctx.strokeStyle = '#3a3f4a'; ctx.lineWidth = WORLD.roadHalf * 2; ctx.stroke();
  trackPath(ctx, track);
  ctx.strokeStyle = 'rgba(255,214,165,0.10)'; ctx.lineWidth = WORLD.roadHalf * 1.25; ctx.stroke();
  trackPath(ctx, track);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 4;
  ctx.setLineDash([30, 42]); ctx.stroke(); ctx.setLineDash([]);

  // Start/finish checkers across the road at sample 0.
  const p = track[0];
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.atan2(p.ty, p.tx));
  const cell = (WORLD.roadHalf * 2) / 8;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 8; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#14161c' : '#f8f9fa';
      ctx.fillRect(-cell + r * cell, -WORLD.roadHalf + c * cell, cell, cell);
    }
  }
  ctx.restore();
  // Start gantry posts and banner.
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.atan2(p.ty, p.tx));
  ctx.fillStyle = '#22223b';
  ctx.fillRect(-8, -WORLD.roadHalf - 34, 16, 34);
  ctx.fillRect(-8, WORLD.roadHalf, 16, 34);
  ctx.fillStyle = '#e33f4e';
  roundRect(ctx, -17, -WORLD.roadHalf - 30, 34, WORLD.roadHalf * 2 + 60, 8); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 25px "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.save(); ctx.rotate(Math.PI / 2);
  ctx.fillText('★ KOMODO VOLCANO KART ★', 0, 1);
  ctx.restore();
  ctx.restore();
}

function drawPickups(ctx, state, now) {
  for (const pad of state.pads) {
    ctx.save();
    ctx.translate(pad.x, pad.y); ctx.rotate(pad.angle);
    const pulse = 0.75 + Math.sin(now * 6) * 0.25;
    ctx.fillStyle = `rgba(255,133,0,${pulse})`;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 30 - 16, -44); ctx.lineTo(i * 30 + 14, 0); ctx.lineTo(i * 30 - 16, 44);
      ctx.lineTo(i * 30 - 2, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  for (const mud of state.muds) {
    ctx.fillStyle = 'rgba(92,61,33,0.88)';
    ctx.beginPath(); ctx.ellipse(mud.x, mud.y, mud.r, mud.r * 0.72, 0.4, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(140,98,57,0.8)';
    ctx.beginPath(); ctx.ellipse(mud.x - 14, mud.y - 8, mud.r * 0.45, mud.r * 0.3, 0.4, 0, 6.29); ctx.fill();
  }
  for (const chili of state.chilis) {
    if (chili.taken > 0) continue;
    const bob = Math.sin(now * 4 + chili.x * 0.02) * 4;
    ctx.save();
    ctx.translate(chili.x, chili.y + bob);
    ctx.rotate(0.7 + Math.sin(now * 3 + chili.y) * 0.15);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(3, 14 - bob, 15, 5, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#e63946';
    ctx.beginPath();
    ctx.moveTo(-6, -16);
    ctx.quadraticCurveTo(20, -8, 12, 18);
    ctx.quadraticCurveTo(8, 26, 2, 20);
    ctx.quadraticCurveTo(-12, 2, -6, -16);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.ellipse(1, -4, 3.4, 9, 0.35, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#2f9e44'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-5, -15); ctx.quadraticCurveTo(-12, -24, -4, -28); ctx.stroke();
    ctx.restore();
  }
  for (const box of state.boxes) {
    if (box.taken > 0) continue;
    const bob = Math.sin(now * 3.4 + box.x * 0.03) * 5;
    ctx.save();
    ctx.translate(box.x, box.y + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(2, 24 - bob, 20, 6, 0, 0, 6.29); ctx.fill();
    ctx.rotate(Math.sin(box.spin) * 0.22);
    const grad = ctx.createLinearGradient(-20, -20, 20, 20);
    grad.addColorStop(0, '#4cc9f0'); grad.addColorStop(1, '#7209b7');
    ctx.fillStyle = grad;
    roundRect(ctx, -21, -21, 42, 42, 9); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    roundRect(ctx, -21, -21, 42, 42, 9); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 30px "Trebuchet MS", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);
    ctx.restore();
  }
  for (const rock of state.rocks) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(rock.x + 6, rock.y + 10, rock.r, rock.r * 0.45, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = rock.shade > 0.5 ? '#6c757d' : '#5a626c';
    ctx.beginPath();
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + rock.shade * 3;
      const rr = rock.r * (0.78 + hash(rock.x + k) * 0.34);
      const px = rock.x + Math.cos(a) * rr, py = rock.y + Math.sin(a) * rr * 0.86;
      if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.ellipse(rock.x - rock.r * 0.3, rock.y - rock.r * 0.35, rock.r * 0.42, rock.r * 0.22, -0.5, 0, 6.29); ctx.fill();
  }
  for (const shell of state.shells) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(shell.x + 3, shell.y + 8, 13, 5, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#7a4a21';
    ctx.beginPath(); ctx.arc(shell.x, shell.y, 14, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#4c2c12';
    for (const [dx, dy] of [[-4, -4], [5, -3], [0, 5]]) {
      ctx.beginPath(); ctx.arc(shell.x + dx, shell.y + dy, 2.6, 0, 6.29); ctx.fill();
    }
  }
}

function drawKart(ctx, kart, now) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Shadow and boost flames sit under the body.
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(5, 10, 34, 20, kart.angle, 0, 6.29); ctx.fill();
  ctx.rotate(kart.angle);
  if (kart.boost > 0) {
    const flick = 34 + Math.sin(now * 42 + kart.id) * 12;
    for (const side of [-13, 13]) {
      const grad = ctx.createLinearGradient(-30, side, -30 - flick, side);
      grad.addColorStop(0, '#fff3b0'); grad.addColorStop(0.45, '#ff8500'); grad.addColorStop(1, 'rgba(230,57,70,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-28, side - 7); ctx.lineTo(-30 - flick, side); ctx.lineTo(-28, side + 7);
      ctx.closePath(); ctx.fill();
    }
  }
  // Tail / wings behind the seat, per animal.
  if (kart.name === 'Komodo') {
    ctx.strokeStyle = kart.skin; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-24, 0);
    ctx.quadraticCurveTo(-46, Math.sin(now * 7) * 7, -62, Math.sin(now * 7 + 1) * 11);
    ctx.stroke();
  }
  if (kart.name === 'Kelelawar') {
    ctx.fillStyle = '#3a0ca3';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-8, s * 14); ctx.lineTo(-34, s * 42); ctx.lineTo(-16, s * 30); ctx.lineTo(-30, s * 20);
      ctx.closePath(); ctx.fill();
    }
  }
  // Wheels.
  ctx.fillStyle = '#14161c';
  for (const [wx, wy, front] of [[20, -24, 1], [20, 24, 1], [-20, -25, 0], [-20, 25, 0]]) {
    ctx.save();
    ctx.translate(wx, wy);
    if (front) ctx.rotate(kart.steerVis * 0.42);
    roundRect(ctx, -11, -6, 22, 12, 5); ctx.fill();
    ctx.fillStyle = '#ced4da';
    ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#14161c';
    ctx.restore();
  }
  // Body shell with a tapered nose.
  const body = ctx.createLinearGradient(0, -24, 0, 24);
  body.addColorStop(0, kart.body); body.addColorStop(1, shade(kart.body, -38));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(36, 0);
  ctx.quadraticCurveTo(34, -19, 12, -22);
  ctx.lineTo(-22, -22);
  ctx.quadraticCurveTo(-33, -22, -33, -10);
  ctx.lineTo(-33, 10);
  ctx.quadraticCurveTo(-33, 22, -22, 22);
  ctx.lineTo(12, 22);
  ctx.quadraticCurveTo(34, 19, 36, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  // Racing stripe and nose number roundel.
  ctx.fillStyle = kart.accent;
  ctx.fillRect(-30, -4, 58, 8);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(24, 0, 9, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#22223b';
  ctx.font = '900 12px "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.id + 1), 24, 1);
  // Seat and driver.
  ctx.fillStyle = '#22223b';
  roundRect(ctx, -24, -15, 26, 30, 8); ctx.fill();
  ctx.fillStyle = kart.skin;
  ctx.beginPath(); ctx.arc(-9, 0, 13, 0, 6.29); ctx.fill(); // shoulders
  ctx.beginPath(); ctx.arc(4, 0, 11.5, 0, 6.29); ctx.fill(); // head
  drawAnimalHead(ctx, kart);
  // Steering wheel.
  ctx.strokeStyle = '#14161c'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(15, 0, 7, 0, 6.29); ctx.stroke();
  ctx.restore();

  if (kart.shield > 0) {
    ctx.strokeStyle = `rgba(76,201,240,${0.55 + Math.sin(now * 7) * 0.25})`;
    ctx.fillStyle = 'rgba(76,201,240,0.13)';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(kart.x, kart.y, 44, 0, 6.29); ctx.fill(); ctx.stroke();
  }
  // Name plate.
  ctx.font = '800 14px "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const label = kart.isPlayer ? 'YOU · KOMODO' : kart.name.toUpperCase();
  const w = ctx.measureText(label).width + 16;
  ctx.fillStyle = kart.isPlayer ? 'rgba(227,63,78,0.92)' : 'rgba(20,22,28,0.66)';
  roundRect(ctx, kart.x - w / 2, kart.y - 62, w, 21, 10); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, kart.x, kart.y - 51);
  if (kart.isPlayer) {
    const bounce = Math.sin(now * 6) * 4;
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(kart.x - 10, kart.y - 84 + bounce);
    ctx.lineTo(kart.x + 10, kart.y - 84 + bounce);
    ctx.lineTo(kart.x, kart.y - 70 + bounce);
    ctx.closePath(); ctx.fill();
  }
}

function drawAnimalHead(ctx, kart) {
  ctx.save();
  ctx.translate(4, 0);
  if (kart.name === 'Komodo') {
    ctx.fillStyle = kart.skin;
    ctx.beginPath(); ctx.ellipse(11, 0, 9, 6.5, 0, 0, 6.29); ctx.fill(); // snout
    ctx.fillStyle = '#2d6a4f';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(-8 + i * 5, -3); ctx.lineTo(-5 + i * 5, -11); ctx.lineTo(-2 + i * 5, -3);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ff5964';
    ctx.fillRect(17, -1.4, 8, 2.8); // forked tongue hint
  } else if (kart.name === 'Cendrawasih') {
    ctx.strokeStyle = '#219ebc'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(-3, i * 3);
      ctx.quadraticCurveTo(-16, i * 7, -26, i * 10);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffb703';
    ctx.beginPath(); ctx.moveTo(9, -4); ctx.lineTo(20, 0); ctx.lineTo(9, 4); ctx.closePath(); ctx.fill();
  } else if (kart.name === 'Anoa') {
    ctx.strokeStyle = '#e9e4d8'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, s * 9);
      ctx.quadraticCurveTo(10, s * 19, 19, s * 15);
      ctx.stroke();
    }
    ctx.fillStyle = '#4a3b30';
    ctx.beginPath(); ctx.ellipse(11, 0, 7, 6, 0, 0, 6.29); ctx.fill();
  } else if (kart.name === 'Kancil') {
    ctx.fillStyle = kart.skin;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(-3, s * 12, 8, 4.4, s * 0.7, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = '#f1e3d3';
    ctx.beginPath(); ctx.ellipse(10, 0, 6.5, 5, 0, 0, 6.29); ctx.fill();
  } else if (kart.name === 'Harimau') {
    ctx.strokeStyle = '#22223b'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(-7 + i * 6, -9); ctx.lineTo(-5 + i * 6, 9); ctx.stroke();
    }
    ctx.fillStyle = kart.skin;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(-4, s * 10, 5, 0, 6.29); ctx.fill(); }
  } else if (kart.name === 'Kelelawar') {
    ctx.fillStyle = kart.skin;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-5, s * 7); ctx.lineTo(-11, s * 19); ctx.lineTo(3, s * 10);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#f72585';
    ctx.beginPath(); ctx.ellipse(10, 0, 5.5, 4.4, 0, 0, 6.29); ctx.fill();
  }
  // Eyes, always looking where the kart points.
  ctx.fillStyle = '#ffffff';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(6, s * 5.4, 3.6, 0, 6.29); ctx.fill(); }
  ctx.fillStyle = '#14161c';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(7.6, s * 5.4, 1.9, 0, 6.29); ctx.fill(); }
  ctx.restore();
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

// Item icons drawn as shapes so they read in any font environment.
function drawItemIcon(ctx, item, x, y) {
  ctx.save();
  ctx.translate(x, y);
  if (item === 'chili') {
    ctx.rotate(0.7);
    ctx.fillStyle = '#e63946';
    ctx.beginPath();
    ctx.moveTo(-5, -14);
    ctx.quadraticCurveTo(17, -7, 10, 15);
    ctx.quadraticCurveTo(7, 22, 2, 17);
    ctx.quadraticCurveTo(-10, 2, -5, -14);
    ctx.fill();
    ctx.strokeStyle = '#2f9e44'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-4, -13); ctx.quadraticCurveTo(-10, -21, -3, -24); ctx.stroke();
  } else if (item === 'shield') {
    ctx.fillStyle = '#4cc9f0';
    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.quadraticCurveTo(13, -12, 15, -11);
    ctx.quadraticCurveTo(15, 8, 0, 18);
    ctx.quadraticCurveTo(-15, 8, -15, -11);
    ctx.quadraticCurveTo(-13, -12, 0, -17);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.moveTo(0, -11);
    ctx.quadraticCurveTo(8, -7, 9, -7);
    ctx.quadraticCurveTo(9, 5, 0, 12);
    ctx.quadraticCurveTo(-9, 5, -9, -7);
    ctx.quadraticCurveTo(-8, -7, 0, -11);
    ctx.fill();
  } else if (item === 'coconut') {
    ctx.fillStyle = '#7a4a21';
    ctx.beginPath(); ctx.arc(0, 1, 15, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#4c2c12';
    for (const [dx, dy] of [[-4.5, -4], [5.5, -3], [0, 6]]) {
      ctx.beginPath(); ctx.arc(dx, dy, 2.8, 0, 6.29); ctx.fill();
    }
    ctx.strokeStyle = '#2f9e44'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(2, -13); ctx.quadraticCurveTo(9, -20, 15, -18); ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, 6.29); ctx.fill();
  }
  ctx.restore();
}

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(16,20,28,${alpha})`;
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, 16); ctx.stroke();
}

function drawMinimap(ctx, state) {
  const x = VIEW.w - 252, y = 18, w = 234, h = 156;
  panel(ctx, x, y, w, h, 0.55);
  const sx = (w - 24) / WORLD.w, sy = (h - 24) / WORLD.h;
  ctx.beginPath();
  state.track.forEach((p, i) => {
    const px = x + 12 + p.x * sx, py = y + 12 + p.y * sy;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = '#3a3f4a'; ctx.lineWidth = 2.6; ctx.stroke();
  for (const kart of state.karts) {
    ctx.fillStyle = kart.isPlayer ? '#ffd23f' : kart.body;
    ctx.strokeStyle = '#14161c'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x + 12 + kart.x * sx, y + 12 + kart.y * sy, kart.isPlayer ? 6 : 4.6, 0, 6.29);
    ctx.fill(); ctx.stroke();
  }
}

function drawHud(ctx, state, now) {
  const player = state.karts[0];
  const place = playerPlace(state);
  // Position + lap, top-left.
  panel(ctx, 18, 18, 196, 104);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 italic 52px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText(ORDINAL[place - 1], 34, 74);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '800 19px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText('/ 6', 128, 74);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 21px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText(`LAP ${player.lap} / ${WORLD.laps}`, 34, 106);
  // Standings chips under it.
  state.standings.forEach((kart, i) => {
    const y = 134 + i * 27;
    ctx.fillStyle = kart.isPlayer ? 'rgba(227,63,78,0.9)' : 'rgba(16,20,28,0.52)';
    roundRect(ctx, 18, y, 150, 23, 7); ctx.fill();
    ctx.fillStyle = kart.body;
    ctx.beginPath(); ctx.arc(34, y + 11.5, 6, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 14px "Trebuchet MS", system-ui, sans-serif';
    ctx.fillText(`${i + 1}  ${kart.tag}`, 48, y + 16);
  });
  // Clock, top-centre.
  panel(ctx, VIEW.w / 2 - 118, 18, 236, 76);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText(formatTime(state.time), VIEW.w / 2, 58);
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '700 15px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText(`LAST ${formatTime(player.lastLap)}   BEST ${formatTime(player.bestLap)}`, VIEW.w / 2, 82);

  drawMinimap(ctx, state);

  // Speed + item, bottom-right.
  const speed = Math.hypot(player.vx, player.vy);
  const kmh = Math.round(speed * 0.24);
  panel(ctx, VIEW.w - 252, VIEW.h - 128, 234, 110);
  ctx.textAlign = 'right';
  ctx.fillStyle = player.boost > 0 ? '#ff8500' : '#ffffff';
  ctx.font = '900 italic 46px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText(String(kmh), VIEW.w - 92, VIEW.h - 62);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '800 15px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText('km/h', VIEW.w - 92, VIEW.h - 36);
  // Drift charge bar.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, VIEW.w - 232, VIEW.h - 46, 104, 12, 6); ctx.fill();
  const charge = Math.min(1, player.drift / 1.15);
  if (charge > 0) {
    ctx.fillStyle = player.drift > 1.1 ? '#4cc9f0' : player.drift > 0.42 ? '#ffd23f' : '#e8e8e8';
    roundRect(ctx, VIEW.w - 232, VIEW.h - 46, 104 * charge, 12, 6); ctx.fill();
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '800 13px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText('DRIFT', VIEW.w - 232, VIEW.h - 54);
  // Item slot.
  const ix = VIEW.w - 70, iy = VIEW.h - 118;
  ctx.fillStyle = player.item ? 'rgba(76,201,240,0.28)' : 'rgba(255,255,255,0.08)';
  roundRect(ctx, ix, iy, 52, 52, 12); ctx.fill();
  ctx.strokeStyle = player.item ? '#4cc9f0' : 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 2.4;
  roundRect(ctx, ix, iy, 52, 52, 12); ctx.stroke();
  ctx.textAlign = 'center';
  drawItemIcon(ctx, player.item, ix + 26, iy + 26);
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '800 12px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText(player.item ? player.item.toUpperCase() + ' [E]' : 'NO ITEM', ix + 26, iy + 68);

  if (!state.touchMode) {
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.font = '700 15px "Trebuchet MS", system-ui, sans-serif';
    ctx.fillText('WASD / arrows drive · SPACE drift · E item · M mute · R restart', 20, VIEW.h - 20);
  }

  // Wrong-way warning.
  const p = state.track[player.idx];
  const dot = Math.cos(player.angle) * p.tx + Math.sin(player.angle) * p.ty;
  if (dot < -0.35 && speed > 90 && state.phase === 'race') {
    ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(230,57,70,${0.75 + Math.sin(now * 9) * 0.25})`;
    ctx.font = '900 italic 40px "Trebuchet MS", system-ui, sans-serif';
    ctx.fillText('⚠ WRONG WAY!', VIEW.w / 2, 168);
  }
  if (player.offroad && speed > 60 && state.phase === 'race') {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,210,63,0.9)';
    ctx.font = '800 18px "Trebuchet MS", system-ui, sans-serif';
    ctx.fillText(player.inMud ? 'MUD! SO SLOW…' : 'OFFROAD — BACK TO THE ASPHALT!', VIEW.w / 2, 196);
  }
}

function drawTitle(ctx, state, now) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, 'rgba(10,14,24,0.42)');
  grad.addColorStop(0.55, 'rgba(10,14,24,0.12)');
  grad.addColorStop(1, 'rgba(10,14,24,0.66)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 24px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText('★ 3 LAPS · 6 RACERS · ONE VOLCANO ★', VIEW.w / 2, 74);
  ctx.font = '900 italic 104px "Trebuchet MS", system-ui, sans-serif';
  ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(20,22,28,0.85)';
  ctx.strokeText('KOMODO', VIEW.w / 2, 172);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('KOMODO', VIEW.w / 2, 172);
  ctx.font = '900 italic 82px "Trebuchet MS", system-ui, sans-serif';
  ctx.strokeText('VOLCANO KART', VIEW.w / 2, 256);
  const fire = ctx.createLinearGradient(0, 190, 0, 262);
  fire.addColorStop(0, '#ffd23f'); fire.addColorStop(0.6, '#ff8500'); fire.addColorStop(1, '#e63946');
  ctx.fillStyle = fire;
  ctx.fillText('VOLCANO KART', VIEW.w / 2, 256);
  ctx.fillStyle = 'rgba(255,255,255,0.94)';
  ctx.font = '700 21px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText('Drift the kerbs, grab the chilis, coconut your rivals — mind the mud.', VIEW.w / 2, 302);

  // Racer cards.
  state.karts.forEach((kart, i) => {
    const x = VIEW.w / 2 - 450 + i * 154, y = 336;
    panel(ctx, x, y, 140, 108, kart.isPlayer ? 0.82 : 0.6);
    ctx.fillStyle = kart.body;
    ctx.beginPath(); ctx.arc(x + 70, y + 38, 24, 0, 6.29); ctx.fill();
    ctx.fillStyle = kart.skin;
    ctx.beginPath(); ctx.arc(x + 70, y + 38, 15, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#14161c';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(x + 76, y + 38 + s * 6, 2.6, 0, 6.29); ctx.fill(); }
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 16px "Trebuchet MS", system-ui, sans-serif';
    ctx.fillText(kart.name.toUpperCase(), x + 70, y + 84);
    ctx.fillStyle = kart.isPlayer ? '#ffd23f' : 'rgba(255,255,255,0.65)';
    ctx.font = '800 13px "Trebuchet MS", system-ui, sans-serif';
    ctx.fillText(kart.isPlayer ? '★ THAT\'S YOU' : 'RIVAL', x + 70, y + 102);
  });

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '700 19px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText('WASD / arrows — drive      SPACE — drift for boost      E — use item', VIEW.w / 2, 502);
  ctx.fillText('Chili = boost      Shield blocks one coconut      Coconut spins a rival', VIEW.w / 2, 532);
  drawItemIcon(ctx, 'chili', VIEW.w / 2 - 318, 524);
  drawItemIcon(ctx, 'shield', VIEW.w / 2 - 108, 524);
  drawItemIcon(ctx, 'coconut', VIEW.w / 2 + 178, 524);

  const pulse = 1 + Math.sin(now * 4.5) * 0.025;
  ctx.save();
  ctx.translate(VIEW.w / 2, START_BUTTON.y + START_BUTTON.h / 2);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#e33f4e';
  roundRect(ctx, -START_BUTTON.w / 2, -START_BUTTON.h / 2, START_BUTTON.w, START_BUTTON.h, 32); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.4;
  roundRect(ctx, -START_BUTTON.w / 2, -START_BUTTON.h / 2, START_BUTTON.w, START_BUTTON.h, 32); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 italic 30px "Trebuchet MS", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('🏁 START RACE', 0, 2);
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
}

function drawPodium(ctx, state, now) {
  ctx.fillStyle = 'rgba(10,14,24,0.55)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const place = playerPlace(state);
  panel(ctx, VIEW.w / 2 - 330, 92, 660, 500, 0.88);
  ctx.textAlign = 'center';
  ctx.font = '64px system-ui, sans-serif';
  ctx.fillText(place === 1 ? '🏆' : place <= 3 ? '🏅' : '🏁', VIEW.w / 2, 182);
  ctx.fillStyle = place === 1 ? '#ffd23f' : '#ffffff';
  ctx.font = '900 italic 54px "Trebuchet MS", system-ui, sans-serif';
  ctx.fillText(place === 1 ? 'VOLCANO CHAMPION!' : `YOU FINISHED ${ORDINAL[place - 1].toUpperCase()}`, VIEW.w / 2, 240);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '700 19px "Trebuchet MS", system-ui, sans-serif';
  const player = state.karts[0];
  ctx.fillText(`Your time ${formatTime(player.finishTime)} · best lap ${formatTime(player.bestLap)}`, VIEW.w / 2, 272);

  state.standings.forEach((kart, i) => {
    const y = 300 + i * 44;
    ctx.fillStyle = kart.isPlayer ? 'rgba(227,63,78,0.85)' : i === 0 ? 'rgba(255,210,63,0.24)' : 'rgba(255,255,255,0.07)';
    roundRect(ctx, VIEW.w / 2 - 290, y, 580, 38, 10); ctx.fill();
    ctx.fillStyle = kart.body;
    ctx.beginPath(); ctx.arc(VIEW.w / 2 - 252, y + 19, 11, 0, 6.29); ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 20px "Trebuchet MS", system-ui, sans-serif';
    ctx.fillText(`${i + 1}.  ${kart.name}${kart.isPlayer ? ' (you)' : ''}`, VIEW.w / 2 - 228, y + 26);
    ctx.textAlign = 'right';
    ctx.font = '800 19px "Trebuchet MS", system-ui, sans-serif';
    const gap = kart.finished
      ? formatTime(kart.finishTime)
      : `+${Math.max(0, Math.round((state.standings[0].total - kart.total) * 0.24))} m`;
    ctx.fillText(gap, VIEW.w / 2 + 262, y + 26);
    ctx.textAlign = 'center';
  });

  if (Math.sin(now * 3.4) > -0.35) {
    ctx.fillStyle = '#ffd23f';
    ctx.font = '900 22px "Trebuchet MS", system-ui, sans-serif';
    ctx.fillText('Press R or tap to race again', VIEW.w / 2, 578);
  }
}

export function draw(ctx, state, now) {
  const player = state.karts[0];
  let camX, camY, zoom;
  if (state.phase === 'title') {
    zoom = Math.min(VIEW.w / (WORLD.w + 120), VIEW.h / (WORLD.h + 120));
    camX = WORLD.w / 2; camY = WORLD.h / 2;
  } else {
    zoom = 0.92;
    const lookX = player.x + Math.cos(player.angle) * 90;
    const lookY = player.y + Math.sin(player.angle) * 90;
    if (state.camX === undefined) { state.camX = lookX; state.camY = lookY; }
    state.camX += (lookX - state.camX) * 0.14;
    state.camY += (lookY - state.camY) * 0.14;
    camX = state.camX; camY = state.camY;
  }
  // Golden-hour wash behind everything.
  ctx.fillStyle = '#083b57';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  ctx.save();
  ctx.translate(VIEW.w / 2, VIEW.h / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);
  drawIsland(ctx, state, now);
  drawTrack(ctx, state);
  drawPickups(ctx, state, now);
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max) * 0.75;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const order = [...state.karts].sort((a, b) => a.y - b.y);
  for (const kart of order) drawKart(ctx, kart, now);
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.font = '900 italic 30px "Trebuchet MS", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(20,22,28,0.8)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Warm vignette.
  const vig = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.42, VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.95);
  vig.addColorStop(0, 'rgba(255,170,60,0)');
  vig.addColorStop(1, 'rgba(40,16,40,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  if (state.phase === 'title') {
    drawTitle(ctx, state, now);
    return;
  }
  drawHud(ctx, state, now);

  if (state.phase === 'countdown') {
    const n = Math.ceil(state.count);
    const frac = state.count - Math.floor(state.count);
    ctx.textAlign = 'center';
    ctx.save();
    ctx.translate(VIEW.w / 2, 330);
    const scale = 1.35 - frac * 0.35;
    ctx.scale(scale, scale);
    ctx.font = '900 italic 150px "Trebuchet MS", system-ui, sans-serif';
    ctx.lineWidth = 18; ctx.strokeStyle = 'rgba(20,22,28,0.85)';
    const label = n >= 1 ? String(n) : 'GO!';
    ctx.strokeText(label, 0, 52);
    ctx.fillStyle = n >= 1 ? '#ffd23f' : '#2ec4b6';
    ctx.fillText(label, 0, 52);
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '800 22px "Trebuchet MS", system-ui, sans-serif';
    ctx.fillText('Hold GAS… release on GO for a rocket start!', VIEW.w / 2, 452);
  }
  if (state.goFlash > 0) {
    ctx.textAlign = 'center';
    ctx.globalAlpha = Math.min(1, state.goFlash);
    ctx.font = '900 italic 130px "Trebuchet MS", system-ui, sans-serif';
    ctx.lineWidth = 16; ctx.strokeStyle = 'rgba(20,22,28,0.85)';
    ctx.strokeText('GO!', VIEW.w / 2, 380);
    ctx.fillStyle = '#2ec4b6';
    ctx.fillText('GO!', VIEW.w / 2, 380);
    ctx.globalAlpha = 1;
  }
  if (state.phase === 'finished') drawPodium(ctx, state, now);

  if (state.touchMode && state.phase !== 'finished') {
    for (const b of TOUCH_BUTTONS) {
      const active = state.touchHeld && state.touchHeld.has(b.id);
      ctx.fillStyle = active ? 'rgba(255,210,63,0.55)' : 'rgba(16,20,28,0.42)';
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.29); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.29); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${b.label.length > 2 ? 17 : 26}px "Trebuchet MS", system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(b.label, b.x, b.y);
      ctx.textBaseline = 'alphabetic';
    }
  }
}
