import test from "node:test";
import assert from "node:assert/strict";
import { labels, languageFor, ui } from "../src/ui.js";
import { createHomeTip, needsHomeTip } from "../src/home-screen.js";
import { setupFullscreen } from "../src/fullscreen.js";
import { readFileSync } from "node:fs";

test("installed game requests full screen and allows a manual retry after fallback", async () => {
  const manifest = JSON.parse(
    readFileSync(
      new URL("../public/site.webmanifest", import.meta.url),
      "utf8",
    ),
  );
  assert.equal(manifest.display, "fullscreen");
  const mode = Object.assign(new EventTarget(), { matches: true });
  const doc = Object.assign(new EventTarget(), {
    fullscreenEnabled: true,
    documentElement: {
      requestFullscreen: () => Promise.reject(new Error("blocked")),
    },
  });
  const win = {
    document: doc,
    navigator: { userAgent: "Android" },
    matchMedia: () => mode,
  };
  const button = Object.assign(new EventTarget(), {
    hidden: true,
    classList: { toggle() {} },
    setAttribute() {},
  });
  const controls = new AbortController();
  const notices = [];
  setupFullscreen(win, button, controls.signal, (text) => notices.push(text));
  assert.equal(button.hidden, true);
  mode.matches = false;
  mode.dispatchEvent(new Event("change"));
  assert.equal(button.hidden, false);
  assert.equal(button.title, ui.enterScreen);
  assert.deepEqual(notices, []);
  button.dispatchEvent(new Event("click"));
  await Promise.resolve();
  assert.deepEqual(notices, [ui.screenError]);
  assert.equal(button.hidden, false);
  doc.fullscreenElement = doc.documentElement;
  doc.dispatchEvent(new Event("fullscreenchange"));
  assert.equal(button.title, ui.exitScreen);
  doc.fullscreenElement = null;
  doc.dispatchEvent(new Event("fullscreenchange"));
  assert.equal(button.title, ui.enterScreen);
  controls.abort();
  mode.matches = true;
  mode.dispatchEvent(new Event("change"));
  assert.equal(button.hidden, false);
});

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

test("English and Italian show 8× for gold in the rules and the reward", () => {
  for (const language of [labels.en, labels.it]) {
    assert.match(language.rules, /×8/);
    assert.match(language.goldKill, /×8$/);
    assert.match(language.headshot, /×2$/);
  }
});
