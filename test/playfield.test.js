import test from "node:test";
import assert from "node:assert/strict";
import { createAimTracker } from "../src/aim.js";
import { setupPlayfield } from "../src/playfield.js";

function play() {
  const canvas = new EventTarget();
  const controller = new AbortController();
  const captures = [];
  canvas.setPointerCapture = (id) => captures.push(id);
  const tracker = createAimTracker();
  let view = { yaw: 0, pitch: 0 };
  let blocked = false;
  const shots = [];
  const field = setupPlayfield(canvas, controller.signal, {
    blocked: () => blocked,
    aim(dx, dy) {
      view = tracker.pointer(view.yaw, view.pitch, dx, dy, 0.002);
    },
    fire() {
      shots.push([view.yaw, view.pitch]);
    },
  });
  return {
    field,
    captures,
    shots,
    pointer(
      type,
      pointerId,
      clientX,
      clientY,
      pointerType = "touch",
      button = 0,
    ) {
      canvas.dispatchEvent(
        Object.assign(new Event(type), {
          pointerId,
          clientX,
          clientY,
          pointerType,
          button,
        }),
      );
    },
    tilt(alpha) {
      view = tracker.sample(
        { type: "deviceorientation", alpha, beta: 80, gamma: 0 },
        90,
        view.yaw,
        view.pitch,
      );
    },
    block(value) {
      blocked = value;
    },
    abort() {
      controller.abort();
    },
    view: () => view,
    gesture(type) {
      return canvas.dispatchEvent(new Event(type, { cancelable: true }));
    },
  };
}

test("repeated second-finger taps fire at the current aim during one continuous drag", () => {
  const { pointer, field, shots, captures, view } = play();
  pointer("pointerdown", 5, 20, 80);
  pointer("pointermove", 5, 40, 90);
  for (const id of [6, 7, 6]) {
    pointer("pointerdown", id, 620, 220);
    pointer("pointermove", id, 621, 222);
    pointer("pointermove", 5, 40 + (shots.length + 1) * 10, 90);
    pointer("pointerup", id, 620, 221);
    pointer("lostpointercapture", id, 0, 0);
    assert.equal(field.dragging, true);
  }
  assert.deepEqual(captures, [5, 6, 7, 6]);
  assert.deepEqual(shots, [
    [-0.06, -0.02],
    [-0.08, -0.02],
    [-0.1, -0.02],
  ]);
  pointer("pointermove", 5, 20, 80);
  pointer("pointerup", 5, 20, 80);
  assert.deepEqual(view(), { yaw: 0, pitch: 0 });
  assert.equal(shots.length, 3);
  assert.equal(field.active, false);
});

test("one shot in either release order while the aiming finger holds still and tilt continues", () => {
  for (const aimFirst of [true, false]) {
    const { pointer, field, shots, tilt, view } = play();
    tilt(0);
    pointer("pointerdown", 3, 70, 190);
    pointer("pointerdown", 4, 600, 40);
    if (aimFirst) pointer("pointerup", 3, 70, 190);
    assert.equal(shots.length, 0);
    assert.equal(field.active, true);
    tilt(4);
    pointer("pointerup", 4, 600, 40);
    assert.ok(Math.abs(shots[0][0] - ((4 * Math.PI) / 180) * 1.2) < 1e-8);
    if (!aimFirst) pointer("pointerup", 3, 70, 190);
    assert.equal(shots.length, 1);
    assert.equal(field.active, false);
    tilt(0);
    assert.ok(Math.abs(view().yaw) < 1e-8);
  }
});

test("cancelled taps and second-finger drags neither fire nor change aim", () => {
  const { pointer, shots, view, field } = play();
  pointer("pointerdown", 1, 10, 20);
  pointer("pointermove", 1, 25, 40);
  const before = view();
  for (const end of ["pointercancel", "lostpointercapture", "pointerup"]) {
    pointer("pointerdown", 2, 100, 100);
    pointer("pointerdown", 3, 70, 70);
    pointer("pointerup", 3, 70, 70);
    if (end === "pointerup") pointer("pointermove", 2, 118, 120);
    pointer(end, 2, 100, 100);
    pointer("pointerup", 2, 100, 100);
    assert.equal(field.dragging, true);
  }
  assert.equal(view(), before);
  assert.deepEqual(shots, []);
  pointer("pointerdown", 2, 200, 200);
  pointer("pointerup", 2, 201, 200);
  assert.equal(shots.length, 1);
  pointer("pointerup", 1, 25, 40);
  assert.equal(shots.length, 1);
});

test("clearing a gesture discards both touches and subsequent taps still work", () => {
  const { pointer, shots, field, block, abort, gesture } = play();
  pointer("pointerdown", 1, 10, 10);
  pointer("pointerdown", 2, 500, 30);
  block(true);
  field.reset();
  pointer("pointerdown", 3, 60, 30);
  block(false);
  pointer("pointerup", 1, 10, 10);
  pointer("pointerup", 2, 500, 30);
  pointer("pointerup", 3, 60, 30);
  assert.deepEqual(shots, []);
  pointer("pointerdown", 4, 30, 30);
  pointer("pointerup", 4, 31, 30);
  assert.equal(shots.length, 1);
  assert.equal(gesture("touchstart"), false);
  assert.equal(gesture("gesturestart"), false);
  abort();
  assert.equal(gesture("touchstart"), true);
  pointer("pointerdown", 5, 30, 30);
  pointer("pointerup", 5, 30, 30);
  assert.equal(shots.length, 1);
});

test("mouse and pen input retain single-pointer aiming and tap behavior", () => {
  for (const type of ["mouse", "pen"]) {
    const { pointer, view, shots } = play();
    pointer("pointerdown", 1, 60, 40, type, 2);
    pointer("pointerup", 1, 60, 40, type, 2);
    pointer("pointerdown", 1, 60, 40, type);
    pointer("pointermove", 1, 80, 60, type);
    pointer("pointerdown", 2, 200, 200);
    pointer("pointerup", 2, 200, 200);
    pointer("pointerup", 1, 80, 60, type);
    assert.deepEqual(view(), { yaw: -0.04, pitch: -0.04 });
    assert.equal(shots.length, 0);
    pointer("pointerdown", 1, 50, 40, type);
    pointer("pointerup", 1, 50, 40, type);
    assert.equal(shots.length, 1);
  }
});
