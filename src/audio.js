import { makeEffects, sampleRate } from "./effects.js";
import { voicePlayer } from "./voices.js";

// Leave headroom for rapid taps and soften coincident transients when a
// shot, impact and automatic reload all overlap.
function effectBus(audio) {
  const input = audio.createGain();
  input.gain.value = 1 / 3;
  const limiter = audio.createWaveShaper();
  limiter.curve = Float32Array.from({ length: 1025 }, (_, i) =>
    Math.tanh(2.85 * (i / 512 - 1)),
  );
  input.connect(limiter);
  limiter.connect(audio.destination);
  return input;
}

// iOS can leave an apparently running AudioContext attached to an inactive
// output after an app switch. Retire that session and unlock a fresh one on
// the returning gesture, even if that gesture only dismisses the pause menu.
export function gameAudio(target, signal, voices, alternate = () => null) {
  const doc = target.document;
  const Context = target.AudioContext ?? target.webkitAudioContext;
  const effects = Context && makeEffects();
  const voice = voicePlayer(voices);
  const buffers = new Map();
  let variation = 0;
  let context,
    bus,
    muted = false,
    played = false;
  function retire() {
    voice.stop();
    const old = context;
    context = undefined;
    bus = undefined;
    if (old && old.state !== "closed") old.close().catch(() => {});
  }
  function wake(gesture = false) {
    if (!Context || signal.aborted || muted || doc.hidden) return;
    if (
      gesture &&
      (context?.state === "interrupted" || context?.state === "closed")
    )
      retire();
    if (!context && gesture) {
      try {
        context = new Context();
      } catch {
        // Audio may still be unavailable during an incoming phone call.
        return;
      }
    }
    if (context && ["suspended", "interrupted"].includes(context.state)) {
      const current = context;
      current.resume().catch(() => {
        if (context === current && current.state !== "running") retire();
      });
    }
    return context;
  }
  const foreground = () => (doc.hidden ? retire() : wake());
  const unlock = () => {
    if (played) wake(true);
  };
  doc.addEventListener("visibilitychange", foreground, { signal });
  target.addEventListener("pagehide", retire, { signal });
  for (const name of ["pageshow", "focus"])
    target.addEventListener(name, foreground, { signal });
  for (const name of ["pointerup", "touchend", "keydown", "click"])
    target.addEventListener(name, unlock, {
      signal,
      capture: true,
      passive: true,
    });
  signal.addEventListener("abort", retire, { once: true });

  function play(name, delay = 0, speaker) {
    played = true;
    const audio = wake(true);
    if (!audio) return;
    const data = alternate(name) ?? effects[name];
    if (!buffers.has(data)) {
      const buffer = audio.createBuffer(1, data.length, sampleRate);
      buffer.getChannelData(0).set(data);
      buffers.set(data, buffer);
    }
    const source = audio.createBufferSource();
    source.buffer = buffers.get(data);
    variation = (variation + 0.618) % 1;
    const range = name === "brass" ? 0.23 : 0.09;
    source.playbackRate.value = 1 + range * (variation - 0.5);
    bus ??= effectBus(audio);
    source.connect(bus);
    source.start(audio.currentTime + delay);
    if (speaker !== null && (name === "impact" || name === "critical"))
      voice.shout(audio, bus, speaker);
  }

  function tone(freq, to, length, gain, type = "sine") {
    played = true;
    const audio = wake(true);
    if (!audio) return;
    const o = audio.createOscillator(),
      v = audio.createGain(),
      t = audio.currentTime;
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(to, t + length);
    v.gain.setValueAtTime(gain, t);
    v.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(v).connect(audio.destination);
    o.start();
    o.stop(t + length);
  }
  return {
    play,
    stopVoice: voice.stop,
    tone,
    toggle() {
      muted = !muted;
      if (muted) retire();
      else tone(530, 730, 0.2, 0.09);
      return muted;
    },
  };
}
