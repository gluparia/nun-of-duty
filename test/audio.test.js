import test from "node:test";
import assert from "node:assert/strict";
import { gameAudio } from "../src/audio.js";
import { setupPlayControls } from "../src/ui.js";
import { makeEffects, sampleRate } from "../src/effects.js";
import { magazine } from "../src/magazine.js";
import { miss, record, refill } from "../src/replay.js";
import { chooseLine, lines } from "../src/voices.js";

function phone(voices) {
  const window = new EventTarget();
  const sessions = [];
  window.document = new EventTarget();
  window.AudioContext = class {
    constructor() {
      sessions.push(this);
    }
    state = "suspended";
    notes = 0;
    sources = [];
    currentTime = 1;
    async resume() {
      if (this.blocked) throw new Error("Interruption");
      this.state = "running";
    }
    async close() {
      this.state = "closed";
    }
    createOscillator() {
      const node = this.createGain();
      node.frequency = node.gain;
      node.start = () => this.notes++;
      node.stop = () => {};
      return node;
    }
    createBuffer(channels, length, rate) {
      assert.equal(rate, sampleRate);
      assert.equal(channels, 1);
      const data = new Float32Array(length);
      return { getChannelData: () => data };
    }
    createWaveShaper() {
      return this.createGain();
    }
    createBufferSource() {
      const node = this.createGain();
      node.playbackRate = {};
      node.stop = () => {
        node.stopped = true;
      };
      node.start = (when, offset, duration) => {
        this.notes++;
        this.sources.push({
          node,
          offset,
          duration,
          when,
          buffer: node.buffer,
          rate: node.playbackRate.value,
        });
      };
      return node;
    }
    createGain() {
      return {
        gain: {
          setValueAtTime() {},
          exponentialRampToValueAtTime() {},
          setTargetAtTime() {},
        },
        connect: (node) => node,
      };
    }
  };
  const controls = new AbortController();
  const audio = gameAudio(window, controls.signal, voices);
  function visible(value) {
    window.document.hidden = !value;
    window.document.dispatchEvent(new Event("visibilitychange"));
  }
  const fire = () => audio.play("shot");
  const send = (name) => window.dispatchEvent(new Event(name));
  return {
    sessions,
    controls,
    audio,
    visible,
    fire,
    send,
    doc: window.document,
  };
}

test("all 30 lines are reachable, without repeating the last shout", () => {
  assert.equal(new Set(lines.map(([text]) => text)).size, 30);
  let end = 0;
  for (const [, start, duration] of lines) {
    assert.ok(start >= end && duration > 0);
    end = start + duration;
  }
  for (let last = -1; last < lines.length; last++) {
    const allowed = lines.map((_, i) => i).filter((i) => i !== last);
    const picked = allowed.map((_, i) =>
      chooseLine(last, () => (i + 0.5) / allowed.length),
    );
    assert.deepEqual(picked, allowed);
  }
});

test("ordinary impacts trigger speech, gold impacts, misses and reloads do not", async () => {
  const track = {};
  const { audio, sessions, visible } = phone({ nuns: Promise.resolve(track) });
  const shouts = () =>
    sessions.flatMap((s) =>
      s.sources.filter((source) => source.buffer === track),
    );
  for (const name of [
    "shot",
    "jam",
    "clang",
    "radiance",
    "release",
    "brass",
    "latch",
  ])
    audio.play(name);
  await Promise.resolve();
  assert.equal(shouts().length, 0);
  audio.play("impact");
  await Promise.resolve();
  audio.play("critical");
  await Promise.resolve();
  assert.equal(shouts().length, 2);
  const [a, b] = shouts();
  assert.notEqual(a.offset, b.offset);
  assert.ok(a.node.stopped);
  assert.ok(
    lines.some(
      ([, start, duration]) => start === b.offset && duration === b.duration,
    ),
  );
  audio.stopVoice();
  assert.ok(b.node.stopped);
  audio.toggle();
  audio.play("critical");
  await Promise.resolve();
  assert.equal(shouts().length, 2);
  audio.toggle();
  audio.play("impact");
  await Promise.resolve();
  visible(false);
  assert.ok(shouts()[2].node.stopped);
});

test("a delayed voice download cannot start speech after pausing", async () => {
  let finish;
  const waiting = new Promise((resolve) => {
    finish = resolve;
  });
  const { audio, sessions } = phone({ nuns: waiting });
  audio.play("impact");
  audio.stopVoice();
  finish({});
  await Promise.resolve();
  assert.equal(sessions[0].sources.length, 1);
});

test("effect clips have distinct transients, bounded levels and silent tails", () => {
  const clips = makeEffects();
  for (const samples of Object.values(clips)) {
    const peak = samples.reduce((p, x) => Math.max(p, Math.abs(x)), 0);
    assert.ok(peak > 0.1 && peak < 1);
    assert.ok(Math.abs(samples.at(-1)) < 0.0001);
  }
  assert.notDeepEqual(clips.impact, clips.critical);
  assert.notDeepEqual(clips.jam, clips.release);
  assert.notDeepEqual(clips.clang, clips.radiance);
  assert.notDeepEqual(clips.clang, clips.impact);
});

test("the gold count replaces the reload control for six shots", (t) => {
  const media = globalThis.matchMedia;
  globalThis.matchMedia = () => ({ matches: true });
  t.after(() => {
    if (media) globalThis.matchMedia = media;
    else delete globalThis.matchMedia;
  });
  const button = {
    querySelector: () => ({ style: {} }),
    querySelectorAll: () => [],
    classList: { toggle() {} },
    dataset: {},
    setAttribute(name, value) {
      this[name] = value;
    },
  };
  const sounds = [];
  const update = magazine(button, { children: [] }, (name) =>
    sounds.push(name),
  );
  for (let ammo = 6; ammo > 0; ammo--) {
    update({ reload: 0, ammo, goldenAmmo: true });
    assert.ok(button.disabled);
    assert.equal(button.dataset.count, String(ammo));
    assert.ok(button["aria-label"].endsWith(String(ammo)));
  }
  update({ reload: 0.95, ammo: 0, goldenAmmo: false });
  assert.equal(button.disabled, false);
  assert.equal(button.dataset.count, "");
  assert.ok(button.title.endsWith("(R)"));
  assert.deepEqual(sounds, ["release"]);
});

test("the jam sounds once before the normal reload, even across a pause", (t) => {
  const media = globalThis.matchMedia;
  globalThis.matchMedia = () => ({ matches: false });
  t.after(() => {
    if (media) globalThis.matchMedia = media;
    else delete globalThis.matchMedia;
  });
  const drum = { style: {} };
  const button = {
    querySelector: () => drum,
    querySelectorAll: () => [],
    classList: { toggle() {} },
  };
  const sounds = [];
  const update = magazine(button, { children: [] }, (name) =>
    sounds.push(name),
  );
  const game = record({ seed: 1 });
  game.s.running = true;
  game.act(miss);
  update(game.s);
  assert.deepEqual(sounds, []);
  game.act(miss);
  update(game.s);
  game.s.paused = true;
  game.tick(2);
  update(game.s);
  game.s.paused = false;
  game.tick(0.949);
  update(game.s);
  assert.deepEqual(sounds, ["jam"]);
  assert.equal(drum.style.transform, "");
  game.tick(0.001);
  update(game.s);
  assert.deepEqual(sounds, ["jam", "release"]);
  game.tick(0.95);
  update(game.s);
  game.act(miss);
  game.act(refill);
  update(game.s);
  assert.deepEqual(sounds, ["jam", "release", "release"]);
});

test("shots reuse their audio data with variation and impacts follow the initial report", () => {
  const { audio, fire, sessions } = phone();
  fire();
  audio.play("impact", 0.075);
  fire();
  const [first, impact, second] = sessions[0].sources;
  assert.equal(impact.when, first.when + 0.075);
  assert.notEqual(impact.buffer, first.buffer);
  assert.equal(first.buffer, second.buffer);
  assert.notEqual(first.rate, second.rate);
});

test("switching apps retires stale audio even when iOS still reports running", () => {
  const { sessions, controls, visible, fire, send } = phone();
  fire();
  visible(false);
  fire();
  assert.equal(sessions[0].state, "closed");
  visible(true);
  send("pageshow");
  assert.equal(sessions.length, 1);
  send("touchend");
  assert.equal(sessions[1].state, "running");
  fire();
  assert.equal(sessions[1].notes, 1);
  controls.abort();
  send("pointerup");
  assert.equal(sessions[1].state, "closed");
  assert.equal(sessions.length, 2);
});
test("focus retries interruptions and a rejected resume recovers on gesture", async () => {
  const { sessions, fire, send } = phone();
  fire();
  sessions[0].state = "interrupted";
  send("focus");
  assert.equal(sessions[0].state, "running");
  sessions[0].state = "suspended";
  sessions[0].blocked = true;
  send("focus");
  await Promise.resolve();
  send("click");
  fire();
  assert.equal(sessions[1].notes, 1);
});
test("mute survives app switching and restoring from the page cache", () => {
  const { sessions, audio, fire, send } = phone();
  fire();
  audio.toggle();
  send("pagehide");
  send("pageshow");
  send("keydown");
  fire();
  assert.equal(sessions.length, 1);
  audio.toggle();
  assert.equal(sessions[1].notes, 1);
});

test("the crossing plays just the assigned Take B clip and respects mute and pause", async () => {
  const priest = { duration: 1.87 },
    boy = { duration: 1 },
    nuns = { duration: 60 };
  const { audio, sessions } = phone({ priest, boy, nuns });
  audio.play("impact", 0.075, null);
  await Promise.resolve();
  for (const role of ["priest", "boy"]) {
    audio.play("impact", 0.075, role);
    await Promise.resolve();
  }
  const sources = sessions[0].sources.filter((s) => s.offset !== undefined);
  assert.deepEqual(
    sources.map((s) => s.buffer),
    [priest, boy],
  );
  assert.deepEqual(
    sources.map((s) => s.duration),
    [1.87, 1],
  );
  assert.ok(sources[0].node.stopped);
  audio.stopVoice();
  assert.ok(sources[1].node.stopped);
  audio.toggle();
  audio.play("impact", 0.075, "boy");
  await Promise.resolve();
  assert.equal(sessions[0].sources.length, 5);
});

test("the pause speaker keeps the audio state across mouse capture and drag fallback", () => {
  const { doc, controls, sessions, audio, fire } = phone();
  const canvas = { ownerDocument: doc };
  const nav = {},
    hint = {},
    attributes = {};
  const title = {
    append(button) {
      button.parentElement = this;
    },
  };
  const pause = {
    parentElement: nav,
    before(button) {
      button.parentElement = nav;
    },
  };
  const setAttribute = (key, value) => {
    attributes[key] = value;
  };
  const sound = Object.assign(new EventTarget(), {
    parentElement: nav,
    setAttribute,
    querySelector: (selector) => selector === "use" && { setAttribute },
  });
  doc.getElementById = (id) => ({ sound, pause, "pause-hint": hint })[id];
  doc.querySelector = (selector) => selector === "#menu .game-title" && title;
  const setPaused = setupPlayControls(canvas, controls.signal, audio.toggle);
  function capture(element) {
    doc.pointerLockElement = element;
    doc.dispatchEvent(new Event("pointerlockchange"));
  }

  assert.equal(nav.hidden, false);
  assert.equal(hint.hidden, true);
  capture(canvas);
  assert.equal(hint.hidden, false);
  assert.equal(nav.hidden, true);
  setPaused(true);
  capture(null);
  assert.equal(hint.hidden, true);
  assert.equal(nav.hidden, true);
  assert.equal(sound.parentElement, title);
  sound.dispatchEvent(new Event("click"));
  assert.deepEqual(attributes, { "aria-pressed": "false", href: "#silent" });
  setPaused(false);
  capture(canvas);
  assert.equal(hint.hidden, false);
  assert.equal(sound.parentElement, nav);
  fire();
  assert.equal(sessions.length, 0);

  capture(null);
  setPaused(true);
  sound.dispatchEvent(new Event("click"));
  assert.deepEqual(attributes, { "aria-pressed": "true", href: "#audio" });
  setPaused(false);
  assert.equal(hint.hidden, true);
  assert.equal(nav.hidden, false);
  assert.equal(sound.parentElement, nav);
  fire();
  assert.equal(sessions[0].sources.length, 1);
  controls.abort();
  capture(canvas);
  assert.equal(hint.hidden, true);
});
