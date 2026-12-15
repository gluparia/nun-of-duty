import { test } from "node:test";
import assert from "node:assert/strict";
import { mouseCapture, setupMouse } from "../src/mouse.js";
import { setupMenuEscape, setupPlayControls, ui } from "../src/ui.js";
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

function pauseFixture(useMouse = true) {
  const { signal } = new AbortController();
  const win = new EventTarget(),
    doc = new EventTarget();
  const frames = [];
  doc.defaultView = win;
  win.requestAnimationFrame = (f) => frames.push(f);
  const node = () =>
    Object.assign(new EventTarget(), {
      ownerDocument: doc,
      setAttribute(key, value) {
        this[key] = value;
      },
      replaceWith() {},
      focus() {},
      valueAsNumber: 100,
      append(el) {
        el.parentElement = this;
      },
      before(el) {
        el.parentElement = this.parentElement;
      },
    });
  const canvas = node(),
    nav = node(),
    title = node(),
    menu = node();
  const sound = node(),
    pauseButton = node(),
    hint = node(),
    button = node();
  sound.parentElement = pauseButton.parentElement = nav;
  sound.querySelector = node;
  const elements = {
    menu,
    sound,
    pause: pauseButton,
    "pause-hint": hint,
    resume: button,
  };
  doc.getElementById = (id) => (elements[id] ??= node());
  doc.querySelector = (selector) =>
    selector === "#menu .game-title" ? title : node();
  function change(element) {
    doc.pointerLockElement = element;
    doc.dispatchEvent(new Event("pointerlockchange"));
  }
  doc.exitPointerLock = () => change(null);
  const state = {
    captures: 0,
    pauses: 0,
    resumes: 0,
    muted: true,
    board: false,
  };
  canvas.requestPointerLock = () => {
    state.captures++;
    change(canvas);
  };
  const mouse = setupMouse(canvas, signal, {
    aim() {},
    fire() {},
    notify: assert.fail,
    pause() {
      state.pauses++;
      menu.open = true;
      setPaused(true);
      mouse.release();
    },
  });
  const setPaused = setupPlayControls(
    canvas,
    signal,
    () => (state.muted = !state.muted),
  );
  const resume = () =>
    mouse.resume(() => {
      state.resumes++;
      menu.open = false;
      setPaused(false);
    });
  const scores = {
    back() {
      if (!state.board) return false;
      state.board = false;
      return true;
    },
  };
  setupMenuEscape(menu, signal, { mouse, scores, resume });
  button.addEventListener("click", resume, { signal });
  const key = (type, repeat = false) =>
    win.dispatchEvent(
      Object.assign(new Event(type, { cancelable: true }), {
        key: "Escape",
        repeat,
      }),
    );
  mouse.start(useMouse ? mouse.play : doc.getElementById("manual"));
  if (useMouse) doc.exitPointerLock();
  else {
    menu.open = true;
    setPaused(true);
  }
  key("keyup"); // The browser handled the opening keydown.
  assert.equal(sound.parentElement, title);
  sound.dispatchEvent(new Event("click"));
  assert.equal(state.muted, false);
  return {
    key,
    menu,
    canvas,
    doc,
    mouse,
    button,
    hint,
    state,
    click: () => button.dispatchEvent(new Event("click")),
    frame: () => frames.splice(0).forEach((f) => f()),
  };
}

test("mouse pause shows Click to resume immediately and repeated Esc never recaptures", () => {
  const { key, menu, mouse, button, hint, state, click, doc, frame } =
    pauseFixture();
  assert.equal(button.textContent, ui.clickToResume);
  assert.equal(menu.closedby, "none");
  for (let i = 0; i < 3; i++) {
    assert.equal(key("keydown"), false);
    key("keydown", true);
    menu.dispatchEvent(new Event("cancel", { cancelable: true }));
    key("keyup");
    frame();
  }
  assert.equal(
    menu.dispatchEvent(new Event("cancel", { cancelable: true })),
    false,
  );
  assert.equal(menu.open, true);
  assert.equal(mouse.locked(), false);
  assert.equal(state.captures, 1);
  assert.equal(state.resumes, 0);
  click();
  assert.equal(menu.open, true);
  frame();
  assert.equal(menu.open, false);
  assert.equal(hint.hidden, false);
  assert.equal(mouse.mode, "mouse");
  assert.equal(state.captures, 2);
  assert.equal(state.resumes, 1);
  assert.equal(state.muted, false);
  doc.exitPointerLock();
  assert.equal(menu.open, true);
  assert.equal(button.textContent, ui.clickToResume);
});

test("drag keeps its normal Resume button and Escape behavior", () => {
  const { key, menu, mouse, button, state } = pauseFixture(false);
  assert.equal(button.textContent, ui.resume);
  assert.equal(menu.closedby, "closerequest");
  key("keydown");
  key("keyup");
  assert.equal(mouse.mode, "drag");
  assert.equal(menu.open, false);
  assert.equal(state.resumes, 1);
  assert.equal(state.captures, 0);
});

test("an immediate unlock or refused resume preserves mouse mode and lets a click retry", async () => {
  const { menu, mouse, doc, canvas, button, state, click, frame } =
    pauseFixture();
  click();
  doc.exitPointerLock();
  frame();
  assert.equal(state.pauses, 1);
  assert.equal(state.resumes, 0);
  assert.equal(button.textContent, ui.clickToResume);
  const grant = canvas.requestPointerLock;
  canvas.requestPointerLock = () =>
    Promise.reject(new Error("Gesture required"));
  click();
  await Promise.resolve();
  doc.dispatchEvent(new Event("pointerlockerror"));
  assert.equal(mouse.mode, "mouse");
  assert.equal(menu.open, true);
  assert.equal(state.resumes, 0);
  canvas.requestPointerLock = grant;
  click();
  frame();
  assert.equal(mouse.locked(), true);
  assert.equal(button.textContent, ui.clickToResume);
  assert.equal(menu.open, false);
  assert.equal(state.resumes, 1);
  assert.equal(state.muted, false);
});

test("Esc on scores goes back once without capturing, and leaving the page cancels a pending resume", () => {
  const { key, menu, mouse, state, click, frame } = pauseFixture();
  state.board = true;
  key("keydown");
  key("keyup");
  assert.equal(state.board, false);
  assert.equal(mouse.locked(), false);
  assert.equal(menu.open, true);
  click();
  mouse.release();
  frame();
  assert.equal(state.resumes, 0);
  assert.equal(menu.open, true);
});
