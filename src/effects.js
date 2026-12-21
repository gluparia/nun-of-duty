// Original game foley. Render short clips once, then reuse them at subtly
// different speeds. The private noise generator never changes spawn rolls.
export const sampleRate = 44100;
const tau = Math.PI * 2;
const index = (time) => Math.round(time * sampleRate);

export function clip(seconds, seed) {
  const samples = new Float32Array(index(seconds));

  // A burst of noise between two low-pass cutoffs. Short attacks make
  // transients and longer ones give the impression of distant reflections.
  function burst(start, decay, low, high, gain, attack = 0.0004) {
    const lo = 1 - Math.exp((-tau * low) / sampleRate);
    const hi = 1 - Math.exp((-tau * high) / sampleRate);
    const offset = index(start);
    const end = Math.min(samples.length, offset + index(decay * 7));
    let bass = 0,
      treble = 0;
    for (let i = offset; i < end; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const white = seed / 2147483648 - 1;
      bass += lo * (white - bass);
      treble += hi * (white - treble);
      const t = (i - offset) / sampleRate;
      const envelope = Math.min(1, t / attack) * Math.exp(-t / decay);
      samples[i] += gain * (treble - bass) * envelope;
    }
  }

  function ring(start, decay, hz, gain, bend = 0) {
    const offset = index(start);
    const end = Math.min(samples.length, offset + index(decay * 7));
    let phase = 0;
    for (let i = offset; i < end; i++) {
      const t = (i - offset) / sampleRate;
      const energy = Math.exp(-t / decay);
      phase += (tau * (hz + bend * energy * energy)) / sampleRate;
      samples[i] += gain * Math.sin(phase) * energy;
    }
  }

  function finish(level) {
    for (let i = 0; i < samples.length; i++) {
      const fade = Math.min(1, (samples.length - i - 1) / 256);
      samples[i] = level * Math.tanh(samples[i]) * fade;
    }
    return samples;
  }
  return { burst, ring, finish };
}

function shot() {
  const { burst, ring, finish } = clip(0.72, 215);
  burst(0, 0.007, 1800, 15800, 4.8, 0.00007);
  burst(0.001, 0.023, 520, 7600, 2.75);
  burst(0.003, 0.042, 65, 1250, 5.9);
  ring(0, 0.026, 86, 1.17, 195);
  ring(0.007, 0.046, 58, 0.63, 66);
  burst(0.014, 0.082, 32, 285, 3.85);
  // Reflections from nearby stone surfaces and a diffuse outdoor tail.
  for (const [at, gain] of [
    [0.033, 0.93],
    [0.072, 0.61],
    [0.134, 0.36],
    [0.225, 0.15],
  ]) {
    burst(at, 0.021, 150, 5100, gain);
    burst(at + 0.003, 0.057, 72, 790, gain * 1.8);
  }
  burst(0.037, 0.158, 92, 2600, 0.69, 0.046);
  return finish(0.79);
}

function impact(critical) {
  const { burst, ring, finish } = clip(0.32, critical ? 84 : 75);
  burst(0, 0.012, 530, 5300, 2.7);
  burst(0.002, 0.035, 70, 820, 5.1);
  ring(0.001, 0.031, 74, 0.86, 142);
  for (const at of [0.009, 0.017, 0.038, 0.051]) {
    burst(at, 0.009, 240, 2800, 1.35);
  }
  if (critical) {
    burst(0.012, 0.016, 1800, 11200, 1.8);
    ring(0.013, 0.055, 1745, 0.33, 25);
    ring(0.013, 0.038, 2848, 0.21);
  }
  return finish(critical ? 0.68 : 0.59);
}

function goldImpact(fatal) {
  const { burst, ring, finish } = clip(fatal ? 1.65 : 0.57, 483);
  burst(0, 0.009, 980, 14700, 3.6);
  burst(0.003, 0.024, 307, 3650, 2.2);
  for (const [pitch, strength] of [
    [510, 0.67],
    [1198, 0.51],
    [2110, 0.33],
    [3885, 0.21],
    [6407, 0.12],
  ])
    ring(0, 0.076, pitch, strength, 16);
  if (fatal) {
    burst(0.015, 0.17, 490, 8950, 0.72, 0.034);
    for (const [i, pitch] of [659, 988, 1318, 1661, 1976, 2637].entries()) {
      ring(0.018 + i * 0.039, 0.31, pitch, 0.29);
      ring(0.018 + i * 0.039, 0.23, pitch * 2.002, 0.085);
    }
  }
  return finish(0.66);
}

function jam() {
  const { burst, ring, finish } = clip(0.51, 747);
  // A short scrape stops abruptly, followed by two dry, uneven clicks.
  burst(0, 0.018, 880, 11400, 1.35, 0.006);
  burst(0.031, 0.008, 180, 5100, 3.8);
  ring(0.031, 0.016, 275, 0.85, 128);
  ring(0.032, 0.028, 1280, 0.4, 47);
  for (const [at, strength] of [
    [0.148, 1],
    [0.307, 0.76],
  ]) {
    burst(at, 0.003, 1400, 15200, 3.7 * strength, 0.00006);
    burst(at + 0.002, 0.011, 230, 3400, 2.8 * strength);
    ring(at, 0.009, 534, 0.86 * strength, 86);
    ring(at, 0.016, 1980, 0.53 * strength);
    ring(at + 0.003, 0.022, 3215, 0.23 * strength);
    burst(at + 0.018, 0.005, 675, 8500, 1.2 * strength);
  }
  return finish(0.78);
}

function metal(name) {
  const { burst, ring, finish } = clip(0.26, 338);
  function clack(at, pitch, strength) {
    burst(at, 0.004, 1120, 15700, 2.4 * strength, 0.00006);
    burst(at, 0.012, 240, 4200, 2.3 * strength);
    ring(at, 0.011, pitch * 0.36, 0.64 * strength, 33);
    ring(at, 0.022, pitch, 0.49 * strength);
    ring(at, 0.037, pitch * 2.41, 0.31 * strength);
    ring(at, 0.029, pitch * 3.67, 0.17 * strength);
  }
  if (name === "release") {
    clack(0.035, 930, 1);
    burst(0.05, 0.042, 800, 10900, 0.71, 0.022);
    clack(0.105, 1730, 0.59);
    clack(0.152, 2560, 0.38);
    clack(0.176, 1930, 0.24);
  } else if (name === "brass") {
    clack(0, 2090, 0.64);
    clack(0.014, 1480, 0.42);
    burst(0.024, 0.013, 450, 6800, 0.34);
  } else {
    clack(0, 683, 1.1);
    ring(0, 0.019, 151, 0.94, 126);
    clack(0.024, 1190, 0.78);
    burst(0.029, 0.038, 150, 1800, 0.88);
  }
  return finish(name === "brass" ? 0.36 : 0.61);
}

export function makeEffects() {
  return {
    shot: shot(),
    impact: impact(false),
    critical: impact(true),
    jam: jam(),
    clang: goldImpact(false),
    radiance: goldImpact(true),
    release: metal("release"),
    brass: metal("brass"),
    latch: metal("latch"),
  };
}
