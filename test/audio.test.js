import test from "node:test";
import assert from "node:assert/strict";
import { gameAudio } from "../src/audio.js";

function phone() {
  const window = new EventTarget();
  const sessions = [];
  window.document = new EventTarget();
  window.AudioContext = class {
    constructor() {
      sessions.push(this);
    }
    state = "suspended";
    notes = 0;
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
    createGain() {
      return {
        gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect: (node) => node,
      };
    }
  };
  const controls = new AbortController();
  const audio = gameAudio(window, controls.signal);
  function visible(value) {
    window.document.hidden = !value;
    window.document.dispatchEvent(new Event("visibilitychange"));
  }
  const fire = () => audio.tone(250, 100, 0.2, 0.5);
  const send = (name) => window.dispatchEvent(new Event(name));
  return { sessions, controls, audio, visible, fire, send };
}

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
