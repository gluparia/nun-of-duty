import test from "node:test";
import assert from "node:assert/strict";
import { startMotion } from "../src/motion.js";

async function setup(api, navigator, orientation) {
  const target = new EventTarget();
  target.DeviceMotionEvent = api;
  target.DeviceOrientationEvent = orientation;
  target.navigator = navigator;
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

test("iPhone and desktop-mode iPad never probe before the first tap", async () => {
  for (const navigator of [
    { userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)" },
    { userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X)", maxTouchPoints: 5 },
  ]) {
    let calls = 0;
    let activated = false;
    const { emit, received, notices } = await setup(
      {
        requestPermission: async () => {
          calls++;
          return activated ? "granted" : "denied";
        },
      },
      navigator,
    );
    assert.equal(calls, 0);
    assert.deepEqual(notices, ["Tap anywhere to enable tilt"]);
    activated = true;
    emit("touchend");
    assert.equal(calls, 1);
    activated = false;
    emit("click");
    await Promise.resolve();
    emit("devicemotion");
    assert.equal(calls, 1);
    assert.deepEqual(received, ["devicemotion"]);
  }
});

test("waits for activation and respects an iPhone denial", async () => {
  let calls = 0;
  const userActivation = { isActive: false };
  const { emit, received, notices } = await setup(
    {
      requestPermission: async () => {
        calls++;
        return "denied";
      },
    },
    { userAgent: "iPhone", userActivation },
  );
  emit("touchend");
  assert.equal(calls, 0);
  userActivation.isActive = true;
  emit("click");
  await Promise.resolve();
  emit("devicemotion");
  emit("click");
  assert.equal(calls, 1);
  assert.match(notices.at(-1), /blocked/);
  assert.deepEqual(received, []);
});

test("one iOS grant enables both sensors and teardown removes both", async () => {
  let requests = 0;
  const api = {
    requestPermission: async () => {
      requests++;
      return "granted";
    },
  };
  const { emit, received, controller } = await setup(
    api,
    { userAgent: "iPhone" },
    api,
  );
  emit("deviceorientation");
  assert.equal(requests, 0);
  emit("touchend");
  emit("click");
  await Promise.resolve();
  emit("deviceorientation");
  emit("devicemotion");
  controller.abort();
  emit("deviceorientation");
  emit("devicemotion");
  assert.equal(requests, 1);
  assert.deepEqual(received, ["deviceorientation", "devicemotion"]);
});

test("orientation alone works without a motion API", async () => {
  const { emit, received } = await setup(undefined, {}, {});
  emit("deviceorientation");
  assert.deepEqual(received, ["deviceorientation"]);
});
