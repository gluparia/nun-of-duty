import test from "node:test";
import assert from "node:assert/strict";
import { labels, languageFor, ui } from "../src/ui.js";
import { displayTipFor, showDisplayTip } from "../src/home-screen.js";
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

function startup(userAgent = "iPhone") {
  const elements = {
    rotate: { hidden: true },
    "home-steps": { hidden: false },
    "home-reason": {},
    "start-fullscreen": Object.assign(new EventTarget(), { hidden: true }),
    "dismiss-display": new EventTarget(),
    "home-tip": Object.assign(new EventTarget(), {
      open: false,
      showModal() {
        this.open = true;
      },
      close() {
        this.open = false;
        this.dispatchEvent(new Event("close"));
      },
    }),
  };
  const requests = [];
  const win = {
    navigator: { userAgent },
    innerWidth: 390,
    innerHeight: 844,
    matchMedia: () => ({ matches: false }),
    document: {
      fullscreenEnabled: true,
      documentElement: {
        async requestFullscreen(options) {
          requests.push(options);
        },
      },
      getElementById: (id) => elements[id],
    },
  };
  return {
    win,
    requests,
    rotate: elements.rotate,
    dialog: elements["home-tip"],
    steps: elements["home-steps"],
    reason: elements["home-reason"],
    enter: elements["start-fullscreen"],
    dismiss: elements["dismiss-display"],
  };
}

test("Home Screen steps precede rotation on iPhone and iPad, even with desktop browsing", () => {
  for (const userAgent of [
    "iPhone Version/26 Safari/604",
    "iPhone CriOS/140",
    "iPad",
    "Macintosh",
  ]) {
    const { win, dialog, rotate, steps, enter, dismiss } = startup(userAgent);
    win.navigator.maxTouchPoints = 5;
    showDisplayTip(win);
    assert.ok(dialog.open && rotate.hidden);
    assert.ok(enter.hidden && !steps.hidden);
    win.innerWidth = 930;
    assert.equal(displayTipFor(win), "ios");
    dismiss.dispatchEvent(new Event("click"));
    assert.ok(!dialog.open && !rotate.hidden);
  }
});

test("full screen, standalone, desktop and unsupported Android skip the tip", () => {
  for (const [userAgent, configure] of [
    [
      "iPhone",
      (win) => {
        win.navigator.standalone = true;
      },
    ],
    [
      "iPad",
      (win) => {
        win.document.webkitFullscreenElement = {};
      },
    ],
    [
      "Android",
      (win) => {
        win.document.fullscreenElement = {};
      },
    ],
    [
      "Android",
      (win) => {
        win.matchMedia = (query) => ({ matches: query.includes("fullscreen") });
      },
    ],
    [
      "iPhone",
      (win) => {
        win.matchMedia = (query) => ({ matches: query.includes("standalone") });
      },
    ],
    [
      "Android",
      (win) => {
        win.document.fullscreenEnabled = false;
      },
    ],
    [
      "Android",
      (win) => {
        delete win.document.documentElement.requestFullscreen;
      },
    ],
    ["Macintosh", () => {}],
    ["Windows", () => {}],
  ]) {
    const { win, dialog, rotate } = startup(userAgent);
    configure(win);
    showDisplayTip(win);
    assert.ok(!dialog.open && !rotate.hidden);
  }
});

test("Android offers Full screen and Dismiss before rotation and requests directly on tap", async () => {
  const { win, requests, dialog, rotate, steps, enter, dismiss } =
    startup("Android");
  showDisplayTip(win);
  assert.ok(dialog.open && rotate.hidden);
  assert.ok(!enter.hidden && steps.hidden);
  assert.equal(dismiss.textContent, ui.dismiss);
  assert.deepEqual(requests, []);
  enter.dispatchEvent(new Event("click"));
  assert.deepEqual(requests, [{ navigationUI: "hide" }]);
  await Promise.resolve();
  assert.ok(!dialog.open && !rotate.hidden);
});

test("Android can dismiss in landscape without a fullscreen request", () => {
  const { win, requests, dialog, rotate, dismiss } = startup("Linux");
  win.navigator.userAgentData = { platform: "Android" };
  win.innerWidth = 900;
  showDisplayTip(win);
  assert.ok(dialog.open && rotate.hidden);
  dismiss.dispatchEvent(new Event("click"));
  assert.ok(!dialog.open && !rotate.hidden);
  assert.deepEqual(requests, []);
});

test("blocked Android full screen keeps retry and dismissal available", async () => {
  const { win, dialog, rotate, reason, enter, dismiss } = startup("Android");
  win.document.documentElement.requestFullscreen = async () => {
    throw Error("blocked");
  };
  showDisplayTip(win);
  enter.dispatchEvent(new Event("click"));
  await Promise.resolve();
  assert.equal(reason.textContent, ui.screenError);
  assert.ok(dialog.open && rotate.hidden && !enter.disabled);
  dismiss.dispatchEvent(new Event("click"));
  assert.ok(!dialog.open && !rotate.hidden);
});

test("English and Italian show 8× for gold in the rules and the reward", () => {
  for (const language of [labels.en, labels.it]) {
    assert.match(language.rules, /×8/);
    assert.match(language.goldKill, /×8$/);
    assert.match(language.headshot, /×2$/);
  }
});
