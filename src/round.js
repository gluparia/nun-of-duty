import { looks } from "./roster.js";
// Hiding place, exposed position, depth.
const spots = [
  [3.17, 1.02, -6.23],
  [-3.07, -0.82, -6.57],
  [2.13, 0.39, -10.11],
  [-3.28, -1.15, -9.76],
  [2.83, 1.34, -5.93],
  [-2.81, -0.26, -5.88],
  [6.54, 2.54, -8.42],
  [-6.6, -2.31, -8.28],
];
function appearance(random) {
  const look = looks[Math.floor(random() * looks.length)];
  const zombie = random() < 0.05;
  const maxHits = zombie ? 2 + Math.floor(random() * 9) : 1;
  return { look, zombie, maxHits, remaining: maxHits };
}

export function hit(s) {
  if (s.paused || !pose(s).visible || s.fall) return;
  if (--s.nun.remaining === 0) {
    s.score += 100;
    s.fall = 0.001;
  } else {
    s.flinch = 0.22;
  }
}

export function round(random = Math.random) {
  return {
    time: 60,
    elapsed: 0,
    score: 0,
    ammo: 6,
    reload: 0,
    running: false,
    paused: false,
    nun: appearance(random),
    flinch: 0,
    spot: 0,
    age: 1,
    fall: 0,
  };
}
export function step(s, dt, random = Math.random) {
  if (!s.running || s.paused) return;
  s.time = Math.max(0, s.time - dt);
  s.elapsed += dt;
  if (s.reload > 0) {
    s.reload = Math.max(0, s.reload - dt);
    if (!s.reload) s.ammo = 6;
  }
  s.flinch = Math.max(0, s.flinch - dt);
  if (s.fall) s.fall += dt;
  else s.age += dt;
  if (s.fall ? s.fall > 1.12 : s.age > duration(s) + 0.88) {
    s.spot =
      (s.spot + 1 + Math.floor(random() * (spots.length - 1))) % spots.length;
    s.nun = appearance(random);
    s.flinch = 0;
    s.age = 0;
    s.fall = 0;
  }
}
function duration(s) {
  // Leave room for follow-up hits and an automatic reload.
  const extra = (s.nun.maxHits - 1) * 0.48 + (s.nun.maxHits > 6 ? 1 : 0);
  return 4.85 - (1.54 * s.elapsed) / 60 + extra;
}
export function pose(s) {
  const [start, end, z] = spots[s.spot];
  const u = Math.max(
    0,
    Math.min(1, s.age / 0.85, (duration(s) - s.age) / 0.78),
  );
  // Rise behind the cover before moving sideways.
  const lateral = Math.max(0, (u - 0.26) / 0.74);
  const mix = lateral * lateral * (3 - 2 * lateral);
  const rise = Math.min(1, u * 1.4);
  const fall = Math.min(1, s.fall * 1.8);
  return {
    x: start + (end - start) * mix,
    z,
    y: -((1 - rise) ** 2) * 2.5 + 0.035 * Math.sin(s.age * 3) - fall * 0.45,
    stride: 4 * lateral * (1 - lateral) * (1 - fall),
    angle: -fall * fall * 1.65,
    visible: s.fall < 0.61 && u > 0,
  };
}
