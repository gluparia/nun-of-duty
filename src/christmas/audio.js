import { clip } from "../effects.js";

function crunch(seed, level, delay = 0) {
  const sound = clip(0.35 + delay, seed);
  sound.burst(delay, 0.047, 70, 1050, 3, 0.004);
  sound.burst(delay + 0.016, 0.074, 970, 5800, 0.93, 0.007);
  for (let i = 0; i < 12; i++)
    sound.burst(delay + i * 0.005, 0.004, 550, 1950 + i * 220, 1);
  sound.ring(delay, 0.029, 74, 0.6, 64);
  return sound.finish(level);
}

export function snowSounds() {
  const air = clip(0.22, 6875);
  air.burst(0, 0.064, 110, 1250, 2.4, 0.05);
  air.burst(0.047, 0.041, 600, 5400, 0.68, 0.025);
  const hit = crunch(401, 0.75);
  return {
    shot: air.finish(0.62),
    release: crunch(396, 0.29),
    brass: crunch(45, 0.14),
    latch: crunch(779, 0.4),
    jam: crunch(826, 0.51, 0.38),
    impact: hit,
    critical: crunch(891, 0.89),
    clang: hit,
  };
}
