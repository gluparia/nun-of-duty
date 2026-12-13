import { looks } from "./roster.js";

export const route = [
  { id: "cemetery", title: "Cemetery", time: "Midnight" },
  { id: "front", title: "Church Front", time: "Dawn" },
  { id: "nave", title: "Inside the Church", time: "Morning" },
  { id: "garden", title: "Garden", time: "Afternoon" },
  { id: "town", title: "Town", time: "Dusk" },
];
export const stagePoints = 1250;
export const travelSeconds = 4.4;
export const reloadSeconds = 0.95;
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
const exposure = 4;
const reach = 0.87;

function appearance(random, previous) {
  const look = looks[Math.floor(random() * looks.length)];
  // Guarantee an early encounter. Later gaps are uniformly 12–28
  // appearances apart, averaging one zombie per 20 appearances.
  const entry = previous ? 0.85 : 0;
  let untilZombie;
  if (!previous) untilZombie = Math.floor(random() * 5);
  else if (previous.zombie) untilZombie = 11 + Math.floor(random() * 17);
  else untilZombie = previous.untilZombie - 1;
  const zombie = untilZombie === 0;
  const maxHits = zombie ? 2 + Math.floor(random() * 9) : 1;
  // Tougher zombies leave time for more taps and, if needed, a reload.
  const charge = zombie
    ? 3.15 + 0.32 * (maxHits - 2) + (maxHits > 6 ? 0.95 : 0)
    : 0;
  return {
    look,
    zombie,
    maxHits,
    remaining: maxHits,
    entry,
    charge,
    untilZombie,
  };
}

export function killPoints(seconds, headshot) {
  const base = Math.round(100 / (1 + seconds / 2));
  return headshot ? base * 2 : base;
}

function headshotDamage(roll) {
  if (roll < 0.6) return 2;
  if (roll < 0.9) return 3;
  return 4;
}

export function hit(s, headshot = false, random = Math.random) {
  if (!s.hearts || s.paused || s.fall || !pose(s).visible) return 0;
  const damage = headshot ? headshotDamage(random()) : 1;
  s.nun.remaining = Math.max(0, s.nun.remaining - damage);
  if (s.nun.remaining > 0) {
    s.flinch = 0.22;
    return 0;
  }
  const points = killPoints(s.age, headshot);
  s.score += points;
  s.fall = 0.001;
  const destination = Math.floor(s.score / stagePoints) % route.length;
  if (destination !== s.place) s.travel = { destination, elapsed: 0 };
  return points;
}

export function round(random = Math.random) {
  return {
    hearts: 3,
    score: 0,
    place: 0,
    travel: null,
    ammo: 6,
    reload: 0,
    running: false,
    paused: false,
    // The opening character is already out when the player takes control.
    nun: appearance(random),
    flinch: 0,
    spot: 0,
    age: 0,
    fall: 0,
    recovery: 0,
  };
}

function next(s, random) {
  s.spot =
    (s.spot + 1 + Math.floor(random() * (spots.length - 1))) % spots.length;
  s.nun = appearance(random, s.nun);
  s.flinch = s.age = s.fall = s.recovery = 0;
}

export function step(s, dt, random = Math.random) {
  if (!s.running || s.paused || !s.hearts) return;
  if (s.reload > 0) {
    s.reload = Math.max(0, s.reload - dt);
    if (!s.reload) s.ammo = 6;
  }
  s.flinch = Math.max(0, s.flinch - dt);
  if (s.fall) {
    s.fall += dt;
    if (s.travel) {
      s.travel.elapsed += dt;
      if (s.travel.elapsed >= travelSeconds) {
        s.place = s.travel.destination;
        s.travel = null;
        next(s, random);
      }
    } else if (s.fall > 1.12) next(s, random);
    return;
  }
  if (s.recovery) {
    s.recovery -= dt;
    if (s.recovery <= 0) next(s, random);
    return;
  }
  s.age += dt;
  const exposed = s.age - s.nun.entry;
  if (s.nun.zombie) {
    if (exposed >= s.nun.charge) {
      s.hearts--;
      s.recovery = 0.85;
      if (!s.hearts) s.running = false;
    }
  } else if (exposed >= exposure + 0.88) {
    next(s, random);
  }
}

export function pose(s) {
  const [start, end, z] = spots[s.spot];
  const { entry, zombie, charge } = s.nun;
  const exposed = s.age - entry;
  const u = Math.max(
    0,
    Math.min(
      1,
      entry ? s.age / entry : 1,
      zombie ? 1 : (exposure - exposed) / 0.78,
    ),
  );
  // Rise behind the cover before moving sideways.
  const lateral = Math.max(0, (u - 0.26) / 0.74);
  const mix = lateral * lateral * (3 - 2 * lateral);
  const rise = Math.min(1, u * 1.4);
  const fall = Math.min(1, s.fall * 1.8);
  // Zombies clear the outer graves, then accelerate down the open path.
  const lane = zombie ? Math.max(-1.32, Math.min(1.32, end)) : end;
  const progress = zombie ? Math.max(0, Math.min(1, exposed / charge)) : 0;
  const travel = progress * (0.72 + 0.28 * progress);
  const run = Math.min(1, progress * 10) * (1 - fall);
  const gait = Math.sin(exposed * 12);
  const bounce = 0.035 * Math.abs(gait) * run;
  return {
    x: (start + (lane - start) * mix) * (1 - travel),
    z: z + (-reach - z) * travel,
    y: -((1 - rise) ** 2) * 2.5 + bounce - fall * 0.45,
    stride: 4 * lateral * (1 - lateral) * (1 - fall),
    run,
    gait,
    angle: -fall * fall * 1.65,
    visible: !s.recovery && s.fall < 0.61 && u > 0,
  };
}
