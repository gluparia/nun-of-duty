import test from "node:test";
import assert from "node:assert/strict";
import { setupControls } from "../src/motion.js";

function setup(
  motion,
  orientation,
  navigator = { maxTouchPoints: 1, userAgent: "iPhone" },
) {
  const win = Object.assign(new EventTarget(), {
    DeviceMotionEvent: motion,
    DeviceOrientationEvent: orientation,
    navigator,
  });
  const allow = new EventTarget();
  const manual = new EventTarget();
  const dialog = Object.assign(new EventTarget(), {
    open: false,
    showModal() {
      this.open = true;
    },
    close() {
      this.open = false;
    },
    querySelector: (selector) =>
      selector === "#allow-motion"
        ? allow
        : selector === "#manual"
          ? manual
          : {},
  });
  const controller = new AbortController();
  const received = [],
    notices = [];
  const update = setupControls(
    win,
    dialog,
    controller.signal,
    (e) => received.push(e.type),
    (text) => notices.push(text),
  );
  return {
    update,
    dialog,
    controller,
    received,
    notices,
    allow,
    select: (button = manual) => button.dispatchEvent(new Event("click")),
    emit: (type) => win.dispatchEvent(new Event(type)),
  };
}

test("the controls wait for landscape and a deliberate choice before listening", () => {
  const s = setup({}, {});
  s.update(false);
  assert.equal(s.dialog.open, false);
  s.update(true);
  s.emit("devicemotion");
  s.emit("click");
  s.emit("touchend");
  assert.equal(s.dialog.open, true);
  assert.deepEqual(s.received, []);
  s.select(s.allow);
  s.emit("devicemotion");
  s.emit("deviceorientation");
  s.controller.abort();
  s.emit("devicemotion");
  assert.deepEqual(s.received, ["devicemotion", "deviceorientation"]);
});

test("manual play or Escape dismisses the guide without authorizing sensors", () => {
  for (const cancel of [false, true]) {
    let calls = 0;
    const s = setup({
      requestPermission() {
        calls++;
        return "granted";
      },
    });
    s.update(true);
    s.update(false);
    s.update(true);
    if (cancel) s.dialog.dispatchEvent(new Event("cancel"));
    else s.select();
    s.update(true);
    s.emit("touchend");
    s.emit("click");
    s.emit("devicemotion");
    assert.equal(s.dialog.open, false);
    assert.equal(calls, 0);
    assert.deepEqual(s.received, []);
  }
});

test("the motion button requests access once during the click and enables both sensors", async () => {
  for (const nav of [
    { userAgent: "iPhone" },
    { userAgent: "Macintosh", maxTouchPoints: 5 },
    { userAgent: "Android", maxTouchPoints: 1 },
  ]) {
    let calls = 0;
    const api = {
      requestPermission: async () => {
        calls++;
        return "granted";
      },
    };
    const s = setup(api, api, nav);
    s.update(true);
    s.emit("click");
    assert.equal(calls, 0);
    s.select(s.allow);
    assert.equal(calls, 1);
    s.select(s.allow);
    await Promise.resolve();
    s.emit("deviceorientation");
    s.emit("devicemotion");
    s.update(true);
    assert.equal(s.dialog.open, false);
    assert.equal(calls, 1);
    assert.deepEqual(s.received, ["deviceorientation", "devicemotion"]);
  }
});

test("denied or failed access falls back to drag without a second request", async () => {
  for (const result of ["denied", "error"]) {
    let calls = 0;
    const s = setup({
      requestPermission: async () => {
        calls++;
        if (result === "error")
          throw new DOMException("Blocked", "NotAllowedError");
        return result;
      },
    });
    s.update(true);
    s.select(s.allow);
    await Promise.resolve();
    s.emit("devicemotion");
    s.emit("click");
    assert.equal(calls, 1);
    assert.match(s.notices[0], /drag to aim/i);
    assert.deepEqual(s.received, []);
  }
});

test("no motion button on unsupported devices and non-touch desktops", () => {
  for (const s of [
    setup(),
    setup({}, {}, { maxTouchPoints: 0, userAgent: "Desktop" }),
  ]) {
    s.update(true);
    assert.equal(s.allow.hidden, true);
    s.select();
    assert.equal(s.dialog.open, false);
  }
});

test("an orientation-only device supports tilt and ignores grants after teardown", async () => {
  for (const abort of [true, false]) {
    const s = setup(undefined, { requestPermission: async () => "granted" });
    s.update(true);
    s.select(s.allow);
    if (abort) s.controller.abort();
    await Promise.resolve();
    s.emit("deviceorientation");
    assert.deepEqual(s.received, abort ? [] : ["deviceorientation"]);
  }
});
