// world.js — Komodo Volcano Kart simulation: a closed volcanic-island circuit,
// arcade kart physics with drift-boost, five animal AI rivals, pickups and
// projectiles. Pure logic, no DOM: the same code runs the headless balance
// sims that tuned it.

export const WORLD = { w: 2600, h: 1700, roadHalf: 94, laps: 3 };

// Control points of the circuit centreline, clockwise from the start line.
const CONTROL = [
  [430, 860], [710, 430], [1160, 305], [1660, 385], [2050, 300],
  [2290, 625], [2055, 905], [2255, 1225], [1855, 1455], [1355, 1325],
  [955, 1485], [565, 1325], [335, 1125],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack() {
  const pts = [];
  const per = 36;
  for (let i = 0; i < CONTROL.length; i++) {
    const p0 = CONTROL[(i - 1 + CONTROL.length) % CONTROL.length];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % CONTROL.length];
    const p3 = CONTROL[(i + 2) % CONTROL.length];
    for (let j = 0; j < per; j++) {
      const [x, y] = catmull(p0, p1, p2, p3, j / per);
      pts.push({ x, y });
    }
  }
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    a.tx = b.x - a.x; a.ty = b.y - a.y;
    const m = Math.hypot(a.tx, a.ty) || 1;
    a.tx /= m; a.ty /= m;
    a.nx = -a.ty; a.ny = a.tx; // left normal
  }
  return pts;
}

export const RACERS = [
  { name: 'Komodo', tag: 'YOU', body: '#e33f4e', skin: '#58b368', accent: '#ffd23f', top: 448, accel: 355 },
  { name: 'Cendrawasih', tag: 'CEN', body: '#ffb703', skin: '#fb8500', accent: '#219ebc', top: 442, accel: 348 },
  { name: 'Anoa', tag: 'ANO', body: '#4361ee', skin: '#6c5849', accent: '#f1fa8c', top: 455, accel: 340 },
  { name: 'Kancil', tag: 'KAN', body: '#2ec4b6', skin: '#c68b59', accent: '#ffffff', top: 438, accel: 362 },
  { name: 'Harimau', tag: 'HAR', body: '#fb8500', skin: '#ffb703', accent: '#22223b', top: 450, accel: 350 },
  { name: 'Kelelawar', tag: 'KEL', body: '#7209b7', skin: '#3a0ca3', accent: '#f72585', top: 440, accel: 358 },
];

const ITEMS = ['chili', 'shield', 'coconut'];

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRace(seed = 1) {
  const track = buildTrack();
  const N = track.length;
  const rng = mulberry(seed * 7919 + 13);
  const at = (idx, lane) => {
    const p = track[((idx % N) + N) % N];
    return { x: p.x + p.nx * lane, y: p.y + p.ny * lane, angle: Math.atan2(p.ty, p.tx) };
  };

  const karts = RACERS.map((r, i) => {
    const row = Math.floor(i / 2), col = i % 2;
    const back = 10 + row * 9;
    const spot = at(-back, col === 0 ? -38 : 38);
    return {
      ...r, id: i, isPlayer: i === 0,
      x: spot.x, y: spot.y, angle: spot.angle, vx: 0, vy: 0,
      idx: ((N - back) % N), total: -back, lap: 1,
      drift: 0, drifting: false, boost: 0, spin: 0, shield: 0,
      item: null, itemTimer: 2 + rng() * 5, offroad: false, inMud: false,
      finished: false, finishTime: 0, lapStart: 0, lastLap: 0, bestLap: 0,
      lane: (rng() - 0.5) * 90, laneTimer: rng() * 6, skill: 0.94 + rng() * 0.09,
      wheelSpin: 0, steerVis: 0,
    };
  });

  // Pickups and hazards pinned to centreline samples so they always sit on
  // the road the player actually drives.
  const chilis = [], boxes = [], muds = [], pads = [], rocks = [];
  for (let s = 30; s < N; s += 47) {
    const lane = [-52, 0, 52][Math.floor(rng() * 3)];
    const p = at(s, lane); chilis.push({ x: p.x, y: p.y, taken: 0 });
  }
  for (let s = 55; s < N; s += 78) {
    for (const lane of [-46, 46]) {
      const p = at(s, lane); boxes.push({ x: p.x, y: p.y, taken: 0, spin: rng() * 6 });
    }
  }
  for (const s of [96, 210, 318, 402]) {
    const p = at(s, (rng() - 0.5) * 60); muds.push({ x: p.x, y: p.y, r: 52 });
  }
  for (const s of [150, 268, 440]) {
    const p = track[s]; pads.push({ x: p.x, y: p.y, angle: Math.atan2(p.ty, p.tx) });
  }
  for (let s = 20; s < N; s += 31) {
    const side = rng() < 0.5 ? -1 : 1;
    const p = at(s, side * (WORLD.roadHalf + 34 + rng() * 60));
    rocks.push({ x: p.x, y: p.y, r: 20 + rng() * 22, shade: rng() });
  }

  return {
    track, N, karts, chilis, boxes, muds, pads, rocks,
    shells: [], particles: [], floaters: [], events: [],
    phase: 'title', count: 3.999, time: 0, rng,
    standings: [...karts],
  };
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function nearestIdx(state, kart) {
  const { track, N } = state;
  let best = kart.idx, bestD = Infinity;
  for (let o = -34; o <= 64; o++) {
    const i = (((kart.idx + o) % N) + N) % N;
    const dx = kart.x - track[i].x, dy = kart.y - track[i].y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  return { idx: best, dist: Math.sqrt(bestD) };
}

function aiInput(state, kart, dt) {
  const { track, N } = state;
  kart.laneTimer -= dt;
  if (kart.laneTimer <= 0) {
    kart.laneTimer = 3 + state.rng() * 5;
    kart.lane = (state.rng() - 0.5) * 96;
  }
  const speed = Math.hypot(kart.vx, kart.vy);
  const look = Math.round(14 + speed * 0.055);
  const p = track[(kart.idx + look) % N];
  const tx = p.x + p.nx * kart.lane, ty = p.y + p.ny * kart.lane;
  const want = Math.atan2(ty - kart.y, tx - kart.x);
  const diff = angleDiff(want, kart.angle);
  // Mild rubber-banding keeps the pack honest without teleporting anyone.
  const player = state.karts[0];
  const gap = kart.total - player.total;
  const pace = clamp(1 - gap * 0.00045, 0.93, 1.07);
  kart.itemTimer -= dt;
  const useItem = kart.item && kart.itemTimer <= 0;
  if (useItem) kart.itemTimer = 3 + state.rng() * 6;
  return {
    steer: clamp(diff * 2.4, -1, 1),
    throttle: Math.abs(diff) > 1.15 && speed > 300 ? 0.25 : 1,
    brake: Math.abs(diff) > 1.35 && speed > 330,
    drift: Math.abs(diff) > 0.62 && speed > 270,
    useItem, pace,
  };
}

function fireItem(state, kart) {
  if (!kart.item || kart.spin > 0) return;
  const item = kart.item;
  kart.item = null;
  if (item === 'chili') {
    kart.boost = Math.max(kart.boost, 1.25);
    state.events.push({ type: 'boost', x: kart.x, y: kart.y, who: kart.id });
  } else if (item === 'shield') {
    kart.shield = 7;
    state.events.push({ type: 'shield', x: kart.x, y: kart.y, who: kart.id });
  } else if (item === 'coconut') {
    const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
    state.shells.push({
      x: kart.x + fx * 40, y: kart.y + fy * 40,
      vx: fx * 640 + kart.vx * 0.35, vy: fy * 640 + kart.vy * 0.35,
      owner: kart.id, life: 4.5, age: 0,
    });
    state.events.push({ type: 'throw', x: kart.x, y: kart.y, who: kart.id });
  }
}

function stepKart(state, kart, input, dt) {
  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  const fwdSpeed = kart.vx * fx + kart.vy * fy;
  const speed = Math.hypot(kart.vx, kart.vy);

  if (kart.spin > 0) {
    kart.spin -= dt;
    kart.angle += dt * 11;
    kart.vx *= Math.pow(0.12, dt); kart.vy *= Math.pow(0.12, dt);
    kart.drifting = false; kart.drift = 0;
  } else {
    const wantDrift = input.drift && Math.abs(input.steer) > 0.25 && fwdSpeed > 235;
    if (wantDrift && !kart.drifting) kart.drifting = true;
    if (!input.drift && kart.drifting) {
      kart.drifting = false;
      if (kart.drift > 0.42) {
        kart.boost = Math.max(kart.boost, Math.min(1.5, 0.45 + kart.drift * 0.75));
        state.events.push({ type: 'driftboost', x: kart.x, y: kart.y, who: kart.id, tier: kart.drift > 1.1 ? 2 : 1 });
      }
      kart.drift = 0;
    }
    if (kart.drifting) {
      kart.drift += dt;
      if (state.rng() < 0.85) {
        state.particles.push({
          x: kart.x - fx * 24, y: kart.y - fy * 24,
          vx: -kart.vx * 0.12 + (state.rng() - 0.5) * 60,
          vy: -kart.vy * 0.12 + (state.rng() - 0.5) * 60,
          life: 0.55, max: 0.55, r: 5 + state.rng() * 7,
          color: kart.drift > 1.1 ? '#4cc9f0' : kart.drift > 0.42 ? '#ffd23f' : '#e8e8e8',
        });
      }
    }

    const turnBase = kart.drifting ? 3.55 : 2.55;
    const gripTurn = clamp(Math.abs(fwdSpeed) / 170, 0, 1);
    kart.angle += input.steer * turnBase * gripTurn * dt * (fwdSpeed < -8 ? -1 : 1);
    kart.steerVis = input.steer;

    const near = nearestIdx(state, kart);
    kart.offroad = near.dist > WORLD.roadHalf - 6;
    kart.inMud = state.muds.some((m) => Math.hypot(kart.x - m.x, kart.y - m.y) < m.r);

    let top = kart.top * (input.pace || 1) * (kart.isPlayer ? 1 : kart.skill);
    if (kart.boost > 0) top = 600;
    else if (kart.inMud) top = Math.min(top, 165);
    else if (kart.offroad) top = Math.min(top, 225);

    if (input.throttle > 0 && fwdSpeed < top) {
      const push = kart.accel * input.throttle * (kart.boost > 0 ? 1.7 : 1);
      kart.vx += Math.cos(kart.angle) * push * dt;
      kart.vy += Math.sin(kart.angle) * push * dt;
    }
    if (input.brake) {
      if (fwdSpeed > 30) { kart.vx -= fx * 520 * dt; kart.vy -= fy * 520 * dt; }
      else if (fwdSpeed > -150) { kart.vx -= fx * 240 * dt; kart.vy -= fy * 240 * dt; }
    }
    if (kart.boost > 0) {
      kart.boost -= dt;
      kart.vx += Math.cos(kart.angle) * 620 * dt;
      kart.vy += Math.sin(kart.angle) * 620 * dt;
      state.particles.push({
        x: kart.x - Math.cos(kart.angle) * 30, y: kart.y - Math.sin(kart.angle) * 30,
        vx: -kart.vx * 0.25, vy: -kart.vy * 0.25,
        life: 0.32, max: 0.32, r: 9 + state.rng() * 8, color: '#ff8500',
      });
    }
    // Grip: kill lateral velocity, less of it while drifting so the kart slides.
    const nfx = Math.cos(kart.angle), nfy = Math.sin(kart.angle);
    const f = kart.vx * nfx + kart.vy * nfy;
    const l = -kart.vx * nfy + kart.vy * nfx;
    const keepLat = Math.pow(kart.drifting ? 0.32 : 0.0015, dt);
    const drag = kart.offroad ? 0.55 : 0.86;
    const nf = f * Math.pow(drag, dt * (f > top ? 2.6 : 0.35));
    const nl = l * keepLat;
    kart.vx = nfx * nf - nfy * nl;
    kart.vy = nfy * nf + nfx * nl;
  }

  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.x = clamp(kart.x, 40, WORLD.w - 40);
  kart.y = clamp(kart.y, 40, WORLD.h - 40);
  kart.wheelSpin += speed * dt * 0.09;
  if (kart.shield > 0) kart.shield -= dt;

  // Rocks are scenery with opinions.
  for (const rock of state.rocks) {
    const dx = kart.x - rock.x, dy = kart.y - rock.y;
    const d = Math.hypot(dx, dy), min = rock.r + 22;
    if (d > 0.01 && d < min) {
      kart.x = rock.x + (dx / d) * min;
      kart.y = rock.y + (dy / d) * min;
      const dot = (kart.vx * dx + kart.vy * dy) / d;
      if (dot < 0) {
        kart.vx -= (dx / d) * dot * 1.45;
        kart.vy -= (dy / d) * dot * 1.45;
        if (kart.isPlayer && speed > 180) state.events.push({ type: 'bump', x: kart.x, y: kart.y, who: kart.id });
      }
    }
  }

  // Progress along the centreline, windowed so shortcuts cannot farm laps.
  const near = nearestIdx(state, kart);
  let delta = (near.idx - kart.idx + state.N) % state.N;
  if (delta > state.N / 2) delta -= state.N;
  const prevLap = kart.lap;
  kart.total += delta;
  kart.idx = near.idx;
  kart.lap = clamp(Math.floor(kart.total / state.N) + 1, 1, WORLD.laps);
  if (kart.lap > prevLap && !kart.finished) {
    kart.lastLap = state.time - kart.lapStart;
    kart.lapStart = state.time;
    if (!kart.bestLap || kart.lastLap < kart.bestLap) kart.bestLap = kart.lastLap;
    state.events.push({ type: 'lap', x: kart.x, y: kart.y, who: kart.id, lap: kart.lap });
    if (kart.isPlayer) {
      state.floaters.push({ x: kart.x, y: kart.y - 60, text: kart.lap === WORLD.laps ? 'FINAL LAP!' : `LAP ${kart.lap}`, life: 1.6, color: '#ffd23f' });
    }
  }
  if (!kart.finished && kart.total >= WORLD.laps * state.N) {
    kart.finished = true;
    kart.finishTime = state.time;
    kart.lastLap = state.time - kart.lapStart;
    if (!kart.bestLap || kart.lastLap < kart.bestLap) kart.bestLap = kart.lastLap;
    state.events.push({ type: 'finish', x: kart.x, y: kart.y, who: kart.id });
  }

  // Pickups.
  for (const chili of state.chilis) {
    if (chili.taken > 0) continue;
    if (Math.hypot(kart.x - chili.x, kart.y - chili.y) < 34) {
      chili.taken = 7;
      kart.boost = Math.max(kart.boost, 0.95);
      state.events.push({ type: 'chili', x: chili.x, y: chili.y, who: kart.id });
      if (kart.isPlayer) state.floaters.push({ x: kart.x, y: kart.y - 52, text: 'CHILI BOOST!', life: 1.1, color: '#ff5964' });
    }
  }
  for (const box of state.boxes) {
    if (box.taken > 0 || kart.item) continue;
    if (Math.hypot(kart.x - box.x, kart.y - box.y) < 36) {
      box.taken = 6;
      kart.item = ITEMS[Math.floor(state.rng() * ITEMS.length)];
      state.events.push({ type: 'item', x: box.x, y: box.y, who: kart.id, item: kart.item });
      if (kart.isPlayer) state.floaters.push({ x: kart.x, y: kart.y - 52, text: kart.item.toUpperCase() + '!', life: 1.1, color: '#4cc9f0' });
    }
  }
  for (const pad of state.pads) {
    if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 62 && kart.boost < 0.55) {
      kart.boost = 0.85;
      state.events.push({ type: 'pad', x: pad.x, y: pad.y, who: kart.id });
    }
  }
  if (input.useItem) fireItem(state, kart);
}

export function stepRace(state, playerInput, dt) {
  state.events.length = 0;
  if (state.phase === 'countdown') {
    const before = Math.ceil(state.count);
    state.count -= dt;
    const after = Math.ceil(state.count);
    if (after !== before && after >= 0) state.events.push({ type: 'count', n: after });
    if (state.count <= 0) {
      state.phase = 'race';
      state.time = 0;
      for (const k of state.karts) k.lapStart = 0;
      state.events.push({ type: 'go' });
    }
    return;
  }
  if (state.phase !== 'race') return;
  state.time += dt;

  for (const kart of state.karts) {
    const input = kart.finished
      ? aiInput(state, kart, dt)
      : kart.isPlayer ? playerInput : aiInput(state, kart, dt);
    stepKart(state, kart, input, dt);
  }

  // Kart-on-kart shoving.
  for (let i = 0; i < state.karts.length; i++) {
    for (let j = i + 1; j < state.karts.length; j++) {
      const a = state.karts[i], b = state.karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 52) {
        const push = (52 - d) / 2, ux = dx / d, uy = dy / d;
        a.x -= ux * push; a.y -= uy * push;
        b.x += ux * push; b.y += uy * push;
        const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
        if (rel < 0) {
          a.vx += ux * rel * 0.55; a.vy += uy * rel * 0.55;
          b.vx -= ux * rel * 0.55; b.vy -= uy * rel * 0.55;
          if ((a.isPlayer || b.isPlayer) && Math.abs(rel) > 150) {
            state.events.push({ type: 'bump', x: a.x, y: a.y, who: 0 });
          }
        }
      }
    }
  }

  // Coconut shells.
  for (const shell of state.shells) {
    shell.age += dt; shell.life -= dt;
    shell.x += shell.vx * dt; shell.y += shell.vy * dt;
    for (const rock of state.rocks) {
      const dx = shell.x - rock.x, dy = shell.y - rock.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < rock.r + 12) {
        const dot = (shell.vx * dx + shell.vy * dy) / d;
        shell.vx -= (dx / d) * dot * 2; shell.vy -= (dy / d) * dot * 2;
        shell.x = rock.x + (dx / d) * (rock.r + 13);
        shell.y = rock.y + (dy / d) * (rock.r + 13);
      }
    }
    for (const kart of state.karts) {
      if (shell.life <= 0) break;
      if (kart.id === shell.owner && shell.age < 0.6) continue;
      if (Math.hypot(kart.x - shell.x, kart.y - shell.y) < 34) {
        shell.life = 0;
        if (kart.shield > 0) {
          kart.shield = 0;
          state.events.push({ type: 'shieldblock', x: kart.x, y: kart.y, who: kart.id });
          state.floaters.push({ x: kart.x, y: kart.y - 54, text: 'BLOCKED!', life: 1.1, color: '#4cc9f0' });
        } else {
          kart.spin = 1.15;
          kart.boost = 0; kart.drifting = false; kart.drift = 0;
          state.events.push({ type: 'spin', x: kart.x, y: kart.y, who: kart.id });
          state.floaters.push({ x: kart.x, y: kart.y - 54, text: 'COCONUTED!', life: 1.2, color: '#ffffff' });
        }
      }
    }
  }
  state.shells = state.shells.filter((s) => s.life > 0 && s.x > 0 && s.y > 0 && s.x < WORLD.w && s.y < WORLD.h);

  for (const c of state.chilis) if (c.taken > 0) c.taken -= dt;
  for (const b of state.boxes) { if (b.taken > 0) b.taken -= dt; b.spin += dt * 2.4; }
  for (const p of state.particles) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const f of state.floaters) { f.life -= dt; f.y -= dt * 34; }
  state.floaters = state.floaters.filter((f) => f.life > 0);

  state.standings = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.total - a.total;
  });

  if (state.karts[0].finished && state.phase === 'race') {
    state.phase = 'finished';
    state.events.push({ type: 'podium' });
  }
}

export function playerPlace(state) {
  return state.standings.findIndex((k) => k.isPlayer) + 1;
}

export function formatTime(sec) {
  if (!sec || sec <= 0) return '--:--.-';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
