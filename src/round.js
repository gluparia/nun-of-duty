import { looks } from "./roster.js";

export const route = [
  { id: "cemetery", title: "Cemetery", time: "Midnight" },
  { id: "front", title: "Church Front", time: "Dawn" },
  { id: "nave", title: "Inside the Church", time: "Morning" },
  { id: "garden", title: "Garden", time: "Afternoon" },
  { id: "town", title: "Town", time: "Dusk" },
];
export const rulesVersion = 5;
export const goldenMultiplier = 8;
export const sceneSeconds = 30;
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
const retreatSeconds = 0.78;
function exposure({ nun, version }) {
  if (!nun.golden) return 4;
  const extra = nun.maxHits - 1;
  const reloading = Math.floor(extra / 6) * reloadSeconds;
  // Preserve the old deadline when replaying an already signed game.
  if (version === 3) return 4 + 0.29 * extra + reloading;
  // One full second per starting hit point before she begins to retreat.
  // Losing health must never move the deadline closer.
  return nun.maxHits + reloading + retreatSeconds;
}
const reach = 0.87;
const epsilon = 1e-9;

// Random spacing around the desired mean prevents long droughts. Round
// fractional means stochastically so a 45% target stays distinct from 50%.
export function zombieGap(rate, random) {
  const mean = 100 / rate;
  const spread = Math.round(0.4 * mean);
  const offset = Math.floor(random() * (2 * spread + 1)) - spread;
  const fraction = mean % 1;
  return Math.floor(mean) + offset + (fraction && random() < fraction ? 1 : 0);
}

function appearance(random, previous, stage = 0, allowGold = false) {
  // Split off 5% of the uniform look roll only after a full circuit.
  const chance = allowGold && stage >= route.length ? 0.05 : 0;
  const roll = random();
  const golden = roll < chance;
  const look = golden
    ? "Golden"
    : looks[Math.floor(((roll - chance) / (1 - chance)) * looks.length)];
  const entry = previous ? 0.85 : 0;
  const rate = Math.min(50, 10 + 5 * stage);
  let untilZombie;
  if (!previous) untilZombie = Math.floor(random() * 10);
  else if (previous.zombie) {
    untilZombie = zombieGap(rate, random) - 1;
  } else {
    untilZombie = Math.round(
      ((previous.untilZombie - 1) * previous.rate) / rate,
    );
  }
  // If a zombie was due, keep it due for the next non-gold appearance.
  if (golden && untilZombie === 0) untilZombie = 1;
  const zombie = untilZombie === 0;
  const extra = Math.min(8, stage);
  const base = zombie || golden ? 2 + Math.floor(random() * 9) : 1;
  const maxHits = zombie || golden ? base + extra : 1;
  // Compare the same base roll across stages. Reserve time for reloads
  // without slowing the charge when an extra hit crosses a magazine boundary.
  const pace = 0.72 + 0.28 * (6 / 7) ** stage;
  const charge = zombie
    ? (3.15 + 0.32 * (base - 2) + Math.floor((base - 1) / 6) * reloadSeconds) *
      pace
    : 0;
  return {
    look,
    zombie,
    golden,
    rate,
    weave: zombie ? 0.72 + 0.06 * extra : 0,
    maxHits,
    remaining: maxHits,
    entry,
    charge,
    untilZombie,
  };
}

export function killPoints(
  seconds,
  headshot,
  golden = false,
  version = rulesVersion,
) {
  const base = Math.round(100 / (1 + Math.round(seconds * 1e6) / 2e6));
  // Earlier signed games keep their original Golden Nun reward.
  if (golden) return base * (version >= 5 ? goldenMultiplier : 4);
  return headshot ? base * 2 : base;
}

function headshotDamage(roll) {
  if (roll < 0.6) return 2;
  if (roll < 0.9) return 3;
  return 4;
}

export function canHit(s) {
  return !!s.hearts && !s.paused && pose(s).visible;
}

export function hit(s, headshot = false, random = Math.random) {
  if (!canHit(s) || (s.nun.golden && !headshot)) return 0;
  const damage = headshot && !s.nun.golden ? headshotDamage(random()) : 1;
  s.nun.remaining = Math.max(0, s.nun.remaining - damage);
  if (s.nun.remaining > 0) {
    s.flinch = 0.22;
    return 0;
  }
  const points = killPoints(s.age, headshot, s.nun.golden, s.version);
  s.score += points;
  s.fall = 0.001;
  s.fatalHeadshot = headshot;
  if (s.sceneElapsed === sceneSeconds) startWalk(s);
  return points;
}

export function round(random = Math.random, version = rulesVersion) {
  return {
    version,
    hearts: 3,
    score: 0,
    stage: 0,
    place: 0,
    sceneElapsed: 0,
    travel: null,
    ammo: 6,
    misses: 0,
    reload: 0,
    running: false,
    paused: false,
    // The opening character is already out when the player takes control.
    nun: appearance(random),
    flinch: 0,
    spot: 0,
    age: 0,
    fall: 0,
    fatalHeadshot: false,
    recovery: 0,
  };
}

function next(s, random) {
  s.spot =
    (s.spot + 1 + Math.floor(random() * (spots.length - 1))) % spots.length;
  s.nun = appearance(random, s.nun, s.stage, s.version >= 3);
  s.flinch = s.age = s.fall = s.recovery = 0;
  s.fatalHeadshot = false;
}

function startWalk(s) {
  s.travel = { destination: (s.place + 1) % route.length, elapsed: 0 };
}

// Closing the spawn window never cuts off a live appearance. A normal nun
// is gone once she retreats, before the gap that precedes the next spawn.
function timeToExit(s) {
  if (s.fall || s.recovery) return 0;
  return s.nun.entry + (s.nun.zombie ? s.nun.charge : exposure(s)) - s.age;
}

export function step(s, dt, random = Math.random) {
  if (!s.running || s.paused || !s.hearts) return;
  if (s.reload > 0) {
    s.reload = s.reload <= dt + epsilon ? 0 : s.reload - dt;
    if (!s.reload) {
      s.ammo = 6;
      s.misses = 0;
    }
  }
  s.flinch = Math.max(0, s.flinch - dt);
  // Carry the unused part of a frame across both boundaries. The tolerance
  // avoids an extra frame after sums such as 1800 × 1/60.
  while (dt > epsilon) {
    if (!s.travel) {
      const left = Math.max(sceneSeconds - s.sceneElapsed, timeToExit(s));
      const leaving = dt + epsilon >= left;
      s.sceneElapsed =
        s.sceneElapsed + dt + epsilon >= sceneSeconds
          ? sceneSeconds
          : s.sceneElapsed + dt;
      advanceNun(s, leaving ? left : dt, random, leaving);
      if (!leaving || !s.hearts) return;
      startWalk(s);
      dt = Math.max(0, dt - left);
    }
    const remaining = travelSeconds - s.travel.elapsed;
    if (s.fall) s.fall += dt;
    if (dt + epsilon < remaining) {
      s.travel.elapsed += dt;
      return;
    }
    dt -= remaining;
    s.place = s.travel.destination;
    s.stage++;
    s.travel = null;
    s.sceneElapsed = 0;
    next(s, random);
  }
}

function advanceNun(s, dt, random, leaving) {
  if (s.fall) {
    s.fall += dt;
    if (!leaving && s.fall > 1.12 + epsilon) next(s, random);
    return;
  }
  if (s.recovery) {
    if (leaving) return;
    s.recovery -= dt;
    if (s.recovery <= epsilon) next(s, random);
    return;
  }
  s.age += dt;
  const exposed = s.age - s.nun.entry;
  if (s.nun.zombie) {
    if (exposed + epsilon >= s.nun.charge) {
      s.hearts--;
      s.recovery = 0.85;
      if (!s.hearts) s.running = false;
    }
  } else if (!leaving && exposed + epsilon >= exposure(s) + 0.88) {
    next(s, random);
  }
}

function smooth(t) {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}

export function pose(s) {
  const [start, end, z] = spots[s.spot];
  const { entry, zombie, golden, charge } = s.nun;
  const exposed = s.age - entry;
  const u = Math.max(
    0,
    Math.min(
      1,
      entry ? s.age / entry : 1,
      zombie ? 1 : (exposure(s) - exposed) / retreatSeconds,
    ),
  );
  // Rise behind the cover before moving sideways.
  const lateral = Math.max(0, (u - 0.26) / 0.74);
  const mix = smooth(lateral);
  const rise = Math.min(1, u * 1.4);
  // Zombies clear the outer graves, then accelerate down the open path.
  const limit = golden ? 0.84 : zombie ? 1.32 : Infinity;
  const lane = Math.max(-limit, Math.min(limit, end));
  const progress = zombie ? Math.max(0, Math.min(1, exposed / charge)) : 0;
  const travel = progress * (0.72 + 0.28 * progress);
  const straight = (start + (lane - start) * mix) * (1 - travel);
  // Clear cover before weaving. Blend back to a direct approach at contact.
  // Both paths stay inside the open lane, including on the tightest turns.
  const blend =
    0.65 * smooth((progress - 0.15) / 0.24) * smooth((1 - progress) / 0.3);
  // Golden Nuns sidestep only after leaving cover, without charging.
  const phase = golden ? 2.15 * exposed : (exposed - 0.24 * charge) * 3.2;
  const sway = golden
    ? 0.46 *
      smooth(exposed / 0.6) *
      smooth((exposure(s) - exposed - retreatSeconds) / 0.6)
    : s.nun.weave * blend;
  const swing = -Math.sign(lane) * sway;
  const run = Math.min(1, progress * 10);
  const gait = Math.sin(exposed * 12);
  const bounce = 0.035 * Math.abs(gait) * run;
  return {
    x: straight * (1 - blend) + swing * Math.sin(phase),
    turn: swing * Math.cos(phase),
    z: z + (-reach - z) * travel,
    y: -((1 - rise) ** 2) * 2.5 + bounce,
    stride: 4 * lateral * (1 - lateral),
    run,
    gait,
    // Only the live target participates in aiming. Its previous pose now
    // belongs to an independent body, even if the same look spawns next.
    visible: !s.travel && !s.recovery && !s.fall && u > 0,
  };
}
