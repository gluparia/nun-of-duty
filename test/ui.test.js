import test from "node:test";
import assert from "node:assert/strict";
import { labels, languageFor } from "../src/ui.js";
import { createHomeTip, needsHomeTip } from "../src/home-screen.js";

test("the first supported browser language wins, including regional preferences", () => {
  for (const [languages, expected] of [
    [["it-IT"], "it"],
    [["fr-CH", "it-CH", "en"], "it"],
    [["en-GB", "it-IT"], "en"],
    [["fr", "de"], "en"],
    [[], "en"],
  ])
    assert.equal(languageFor({ languages }), expected);
  assert.equal(languageFor({ language: "it" }), "it");
  assert.deepEqual(
    Object.keys(labels.it).sort(),
    Object.keys(labels.en).sort(),
  );
  assert.match(labels.it.damage(4), /4 danni/);
  assert.match(labels.it.hearts(1), /1 cuore su 3/);
});

function safari() {
  return {
    navigator: {
      userAgent: "Mozilla/5.0 (iPhone) Version/26.0 Mobile/15E148 Safari/604.1",
    },
    screen: { width: 390, height: 844 },
    innerWidth: 844,
    innerHeight: 390,
    visualViewport: { height: 302 },
    matchMedia: () => ({ matches: false }),
  };
}

test("the iPhone tip uses the visible landscape height, with or without VisualViewport", () => {
  const win = safari();
  assert.ok(needsHomeTip(win));
  win.visualViewport.height = 351;
  assert.equal(needsHomeTip(win), false);
  win.visualViewport.height = 350;
  assert.ok(needsHomeTip(win));
  win.visualViewport = null;
  assert.equal(needsHomeTip(win), false);
  win.innerHeight = 280;
  win.screen = { width: 844, height: 390 };
  assert.ok(needsHomeTip(win));
});

test("the tip excludes portrait, other browsers, other devices and standalone launches", () => {
  const win = safari();
  assert.equal(
    needsHomeTip({ ...win, innerWidth: 390, innerHeight: 660 }),
    false,
  );
  assert.equal(
    needsHomeTip({ ...win, matchMedia: () => ({ matches: true }) }),
    false,
  );
  win.navigator.standalone = true;
  assert.equal(needsHomeTip(win), false);
  for (const userAgent of [
    "iPad Version/17 Safari/604",
    "iPhone CriOS/140 Mobile Safari/605",
    "Android Chrome/140 Safari/537",
  ]) {
    assert.equal(needsHomeTip({ ...win, navigator: { userAgent } }), false);
  }
});

test("the tip stays dismissed when storage is blocked and never interrupts play", () => {
  const win = safari();
  Object.defineProperty(win, "sessionStorage", {
    get() {
      throw Error("disabled");
    },
  });
  const dialog = new EventTarget();
  const button = new EventTarget();
  dialog.querySelector = () => button;
  dialog.open = false;
  dialog.showModal = () => {
    dialog.open = true;
  };
  dialog.close = () => {
    dialog.open = false;
  };
  let dismissals = 0;
  const update = createHomeTip(
    win,
    dialog,
    new AbortController().signal,
    () => dismissals++,
  );
  update(false);
  assert.equal(dialog.open, false);
  update(true);
  assert.equal(dialog.open, true);
  button.dispatchEvent(new Event("click"));
  update(true);
  assert.equal(dialog.open, false);
  assert.equal(dismissals, 1);
});
