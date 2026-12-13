import test from "node:test";
import assert from "node:assert/strict";
import { gameAudio } from "../src/audio.js";
import { makeEffects, sampleRate } from "../src/effects.js";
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
  return { sessions, controls, audio, visible, fire, send };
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

test("body hits and headshots trigger speech, misses and reloads do not", async () => {
  const track = {};
  const { audio, sessions, visible } = phone(Promise.resolve(track));
  const shouts = () =>
    sessions.flatMap((s) =>
      s.sources.filter((source) => source.buffer === track),
    );
  for (const name of ["shot", "release", "brass", "latch"]) audio.play(name);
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
  const { audio, sessions } = phone(waiting);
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
