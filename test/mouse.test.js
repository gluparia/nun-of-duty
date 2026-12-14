import { test } from "node:test";
import assert from "node:assert/strict";
import { mouseCapture } from "../src/mouse.js";
import { desktopControls } from "../src/motion.js";

test("mouse controls on desktops and touch laptops keep phone and tablet controls intact", () => {
  const pc = (userAgent, maxTouchPoints, fine = true) =>
    desktopControls({
      navigator: { userAgent, maxTouchPoints },
      matchMedia: () => ({ matches: fine }),
    });
  assert.equal(pc("Linux", 0), true);
  assert.equal(pc("Windows", 10), true);
  assert.equal(pc("Linux", 5, false), false);
  for (const ua of ["Android", "iPhone", "iPad", "Macintosh"])
    assert.equal(pc(ua, 5), false);
});

function fixture() {
  const doc = new EventTarget();
  const canvas = Object.assign(new EventTarget(), { ownerDocument: doc });
  const controls = new AbortController();
  const seen = [];
  function change(element) {
    doc.pointerLockElement = element;
    doc.dispatchEvent(new Event("pointerlockchange"));
  }
  doc.exitPointerLock = () => change(null);
  canvas.requestPointerLock = () => change(canvas);
  const lock = mouseCapture(canvas, controls.signal, {
    aim: (x, y) => seen.push([x, y]),
    fire: () => seen.push("fire"),
    failed: () => seen.push("failed"),
    pause: () => seen.push("pause"),
  });
  function move() {
    doc.dispatchEvent(
      Object.assign(new Event("mousemove"), { movementX: 8, movementY: -6 }),
    );
    for (const button of [0, 1, 2])
      canvas.dispatchEvent(Object.assign(new Event("mousedown"), { button }));
  }
  return { doc, canvas, seen, controls, change, lock, move };
}

test("only the active canvas receives movement and primary clicks, Escape pauses once", () => {
  const { lock, seen, move, change, controls } = fixture();
  move();
  lock.capture();
  move();
  lock.release();
  move();
  assert.deepEqual(seen, [[8, -6], "fire"]);
  lock.capture();
  change(null);
  change(null);
  assert.equal(seen.length, 3);
  assert.equal(seen[2], "pause");
  lock.capture();
  controls.abort();
  move();
  assert.equal(lock.locked(), false);
  assert.equal(seen.length, 3);
});

test("loss of permission and late pointer lock grants cannot capture a menu", async () => {
  const { canvas, doc, seen, change, lock } = fixture();
  canvas.requestPointerLock = () => Promise.reject(new Error("denied"));
  lock.capture();
  await Promise.resolve();
  doc.dispatchEvent(new Event("pointerlockerror"));
  assert.deepEqual(seen, ["failed"]);
  canvas.requestPointerLock = () => {};
  lock.capture();
  lock.release();
  change(canvas);
  assert.equal(lock.locked(), false);
  assert.deepEqual(seen, ["failed"]);
});

test("a rapid unlock after resume opens the menu even if both events arrive late", () => {
  const { canvas, doc, lock, seen } = fixture();
  canvas.requestPointerLock = () => {
    doc.pointerLockElement = canvas;
  };
  lock.capture();
  doc.exitPointerLock();
  doc.dispatchEvent(new Event("pointerlockchange"));
  assert.deepEqual(seen, ["pause"]);
});
