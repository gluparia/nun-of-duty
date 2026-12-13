import test from "node:test";
import assert from "node:assert/strict";
import { startMotion } from "../src/motion.js";

async function setup(api) {
  const target = new EventTarget();
  target.DeviceMotionEvent = api;
  const controller = new AbortController();
  const received = [];
  const notices = [];
  await startMotion(
    target,
    controller.signal,
    (e) => received.push(e.type),
    (text) => notices.push(text),
  );
  return {
    emit: (type) => target.dispatchEvent(new Event(type)),
    received,
    notices,
    controller,
  };
}

test("starts listening on load when no permission method is required", async () => {
  const { emit, received, controller } = await setup({});
  emit("devicemotion");
  controller.abort();
  emit("devicemotion");
  assert.deepEqual(received, ["devicemotion"]);
});

test("requests access immediately and never prompts again after a decision", async () => {
  for (const response of ["granted", "denied"]) {
    let calls = 0;
    const { emit, received } = await setup({
      requestPermission: async () => {
        calls++;
        return response;
      },
    });
    emit("devicemotion");
    emit("click");
    emit("touchend");
    assert.equal(calls, 1);
    assert.equal(received.length, response === "granted" ? 1 : 0);
  }
});

test("gesture-only permission retries once for a tap, even when it also fires click", async () => {
  for (const gesture of ["touchend", "click"]) {
    let calls = 0;
    const { emit, received } = await setup({
      requestPermission: async () => {
        if (++calls === 1)
          throw new DOMException("Gesture required", "NotAllowedError");
        return "granted";
      },
    });
    emit("devicemotion");
    assert.deepEqual(received, []);
    emit(gesture);
    emit("click");
    await Promise.resolve();
    emit("devicemotion");
    assert.equal(calls, 2);
    assert.deepEqual(received, ["devicemotion"]);
  }
});

test("unavailable sensors do not register a handler", async () => {
  const { emit, received } = await setup(undefined);
  emit("devicemotion");
  assert.deepEqual(received, []);
});
