// main.js — boots Komodo Volcano Kart: canvas letterboxing, keyboard and
// touch input, the race loop, rocket starts, pause, and the deterministic
// ?shot= poses used for the entry screenshots.

import { createRace, stepRace, playerPlace } from './world.js';
import { draw, VIEW, START_BUTTON, TOUCH_BUTTONS } from './render.js';
import { KartAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const audio = new KartAudio();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 7);

let state = createRace(seed);
let paused = false;
let gasHeldFor = 0;
let lastStatus = '';

const keys = new Set();
state.touchHeld = new Set();
state.touchMode = 'ontouchstart' in window;

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

function playerInput() {
  const t = state.touchHeld;
  const left = keys.has('ArrowLeft') || keys.has('KeyA') || t.has('left');
  const right = keys.has('ArrowRight') || keys.has('KeyD') || t.has('right');
  return {
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    throttle: keys.has('ArrowUp') || keys.has('KeyW') || t.has('gas') ? 1 : 0,
    brake: keys.has('ArrowDown') || keys.has('KeyS') || t.has('brake'),
    drift: keys.has('Space') || keys.has('ShiftLeft') || keys.has('ShiftRight') || t.has('drift'),
    useItem: false,
    pace: 1,
  };
}

// A gentle autopilot, only for posing screenshots and the attract sim.
function autopilot(kart) {
  const p = state.track[(kart.idx + 24) % state.N];
  const lane = Math.sin(state.time * 0.35) * 34;
  const want = Math.atan2(p.y + p.ny * lane - kart.y, p.x + p.nx * lane - kart.x);
  let diff = want - kart.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const speed = Math.hypot(kart.vx, kart.vy);
  return {
    steer: Math.max(-1, Math.min(1, diff * 2.4)),
    throttle: 1,
    brake: Math.abs(diff) > 1.3 && speed > 330,
    drift: Math.abs(diff) > 0.66 && speed > 280,
    useItem: false,
    pace: 1,
  };
}

function simulate(seconds) {
  state.phase = 'race';
  state.time = 0;
  for (const k of state.karts) k.lapStart = 0;
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) {
    stepRace(state, autopilot(state.karts[0]), 1 / 60);
    if (state.phase === 'finished') break;
  }
  state.events.length = 0;
  state.camX = undefined; state.camY = undefined;
}

function poseShot() {
  if (shot === 'start') {
    state.phase = 'title';
  } else if (shot === 'play') {
    simulate(16);
    state.floaters.length = 0;
    const player = state.karts[0];
    player.item = 'coconut';
    player.boost = Math.max(player.boost, 0.8);
    state.floaters.push({ x: player.x, y: player.y - 92, text: 'CHILI BOOST!', life: 1.4, color: '#ff5964' });
  } else if (shot === 'drift') {
    simulate(18.2);
    state.floaters.length = 0;
    const player = state.karts[0];
    player.drifting = true;
    player.drift = 1.28;
    player.item = 'shield';
    for (let i = 0; i < 42; i++) {
      const back = i * 7;
      state.particles.push({
        x: player.x - Math.cos(player.angle) * back + (Math.sin(i * 12.9) * 16),
        y: player.y - Math.sin(player.angle) * back + (Math.cos(i * 7.7) * 16),
        vx: 0, vy: 0, life: 0.55, max: 0.55, r: 4 + (i % 5),
        color: i % 3 ? '#4cc9f0' : '#ffd23f',
      });
    }
    state.floaters.push({ x: player.x, y: player.y - 96, text: 'DRIFT BOOST READY!', life: 1.5, color: '#4cc9f0' });
  } else if (shot === 'end') {
    simulate(240);
    if (state.phase !== 'finished') {
      // Autopilot dawdled: hand the player the flag so the podium still poses.
      const player = state.karts[0];
      player.finished = true;
      player.finishTime = state.time;
      state.phase = 'finished';
      state.standings = [...state.karts].sort((a, b) => b.total - a.total);
    }
  }
  state.camX = undefined; state.camY = undefined;
}
if (shot) poseShot();

function startRace() {
  const keepTouch = state.touchMode;
  state = createRace(seed + Math.floor(Math.random() * 1000));
  state.touchHeld = new Set();
  state.touchMode = keepTouch;
  state.phase = 'countdown';
  state.count = 3.999;
  gasHeldFor = 0;
  paused = false;
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  audio.unlock();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'KeyM') {
    const muted = audio.toggleMute();
    status.textContent = muted ? 'Sound off' : 'Sound on';
  }
  if (e.code === 'KeyP' && (state.phase === 'race' || state.phase === 'countdown')) paused = !paused;
  if (e.code === 'KeyR' && state.phase !== 'title') startRace();
  if ((e.code === 'Enter' || e.code === 'Space') && state.phase === 'title') startRace();
  else if (e.code === 'Enter' && state.phase === 'finished') startRace();
  if ((e.code === 'KeyE' || e.code === 'KeyF') && state.phase === 'race') {
    stepRaceItem();
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

function stepRaceItem() {
  // Queue the item for the next physics step via a one-shot flag.
  pendingItem = true;
}
let pendingItem = false;

function toLogical(e) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / VIEW.w, rect.height / VIEW.h);
  const ox = (rect.width - VIEW.w * scale) / 2;
  const oy = (rect.height - VIEW.h * scale) / 2;
  return { x: (e.clientX - rect.left - ox) / scale, y: (e.clientY - rect.top - oy) / scale };
}

canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  if (e.pointerType === 'touch') state.touchMode = true;
  const p = toLogical(e);
  if (state.phase === 'title') {
    if (p.x >= START_BUTTON.x && p.x <= START_BUTTON.x + START_BUTTON.w &&
        p.y >= START_BUTTON.y && p.y <= START_BUTTON.y + START_BUTTON.h) startRace();
    return;
  }
  if (state.phase === 'finished') { startRace(); return; }
  for (const b of TOUCH_BUTTONS) {
    if (Math.hypot(p.x - b.x, p.y - b.y) <= b.r + 8) {
      state.touchMode = true;
      if (b.id === 'item') pendingItem = true;
      else state.touchHeld.add(b.id);
      canvas.setPointerCapture(e.pointerId);
    }
  }
});
function releasePointer(e) {
  const p = toLogical(e);
  for (const b of TOUCH_BUTTONS) {
    if (Math.hypot(p.x - b.x, p.y - b.y) <= b.r + 26) state.touchHeld.delete(b.id);
  }
}
canvas.addEventListener('pointerup', releasePointer);
canvas.addEventListener('pointercancel', () => state.touchHeld.clear());

let last = performance.now();
function frame(nowMs) {
  requestAnimationFrame(frame);
  const now = nowMs / 1000;
  let dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;

  if (!paused && !shot) {
    const input = playerInput();
    if (state.phase === 'countdown') {
      gasHeldFor = input.throttle ? gasHeldFor + dt : 0;
    }
    input.useItem = pendingItem;
    pendingItem = false;
    // Two substeps keep kart-on-kart shoving stable at low frame rates.
    const wasCountdown = state.phase === 'countdown';
    stepRace(state, input, dt / 2);
    const firstEvents = [...state.events];
    input.useItem = false;
    stepRace(state, input, dt / 2);
    state.events.unshift(...firstEvents);
    if (wasCountdown && state.phase === 'race') {
      state.goFlash = 0.9;
      // Rocket start: gas caught in the last second beats gas held all along.
      if (gasHeldFor > 0.12 && gasHeldFor < 1.15) {
        state.karts[0].boost = 1.1;
        state.floaters.push({ x: state.karts[0].x, y: state.karts[0].y - 84, text: 'ROCKET START!', life: 1.4, color: '#2ec4b6' });
      } else if (gasHeldFor >= 1.15) {
        state.karts[0].boost = 0.35;
      }
    }
    for (const event of state.events) audio.play(event);
    if (state.goFlash > 0) state.goFlash -= dt;
  }

  const player = state.karts[0];
  const speedRatio = Math.min(1, Math.hypot(player.vx, player.vy) / 600);
  audio.drive(speedRatio, player.drifting, state.phase === 'race' && !paused);

  const label = state.phase === 'race'
    ? `Position ${playerPlace(state)} of 6, lap ${player.lap} of 3`
    : state.phase;
  if (label !== lastStatus) { lastStatus = label; status.textContent = label; }

  const scale = Math.min(canvas.width / VIEW.w, canvas.height / VIEW.h);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#06283d';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale,
    (canvas.width - VIEW.w * scale) / 2, (canvas.height - VIEW.h * scale) / 2);
  draw(ctx, shot ? state : state, shot ? 12.5 : now);
  if (paused) {
    ctx.fillStyle = 'rgba(10,14,24,0.55)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 italic 64px "Trebuchet MS", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.w / 2, 350);
    ctx.font = '700 22px "Trebuchet MS", system-ui, sans-serif';
    ctx.fillText('P to resume · R to restart', VIEW.w / 2, 396);
  }
}
requestAnimationFrame(frame);
