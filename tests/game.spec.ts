import { test, expect, type Page } from "@playwright/test";
import { fieldOfView } from "../src/renderer.ts";

function landscape(page: Page) {
  const { width, height } = page.viewportSize()!;
  return { width: Math.max(width, height), height: Math.min(width, height) };
}

async function rotate(page: Page, toPortrait: boolean) {
  const { width, height } = landscape(page);
  await page.setViewportSize(
    toPortrait ? { width: height, height: width } : { width, height },
  );
  await expect(page.locator("#rotate")).toBeVisible({ visible: toPortrait });
  await expect(page.locator("#reticle")).toBeVisible({ visible: !toPortrait });
  await expect(page.locator("canvas")).toHaveAttribute(
    "data-orientation",
    toPortrait ? "portrait" : "landscape",
  );
  await page.clock.fastForward(100);
}

async function dismissDisplayTip(page: Page) {
  const tip = page.locator("#home-tip");
  if (await tip.isVisible()) {
    await page.locator("#dismiss-display").click();
    await expect(tip).toBeHidden();
  }
}

async function chooseManual(page: Page) {
  await dismissDisplayTip(page);
  const guide = page.locator("#guide");
  await expect(guide).toBeVisible({ timeout: 30000 });
  await page.locator("#manual").click();
  await expect(guide).toBeHidden();
}

async function freezeClock(page: Page) {
  // Draw each orientation at a known simulation time. On software WebGL,
  // continuous redraws can otherwise swamp the browser during a resize.
  const now = new Date("2026-01-01T12:00:00Z");
  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(now.getTime() + 1000));
}

test("portrait pauses play and landscape fills the viewport and restores WebGL", async ({
  page,
}, info) => {
  await freezeClock(page);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("./");
  await expect(page).toHaveTitle("Nun of duty");
  const alert = page.getByRole("alert");
  test.skip(
    (await alert.isVisible()) &&
      (await alert.innerText()).includes("WebGL 2 is unavailable"),
    "WebGL unavailable",
  );
  const canvas = page.locator("canvas");
  await expect(canvas).toHaveAttribute("data-engine", /three/i, {
    timeout: 30000,
  });
  await dismissDisplayTip(page);
  for (const portrait of [true, false]) {
    await rotate(page, portrait);
    await expect(page.locator("#home-tip")).toBeHidden();
    await expect
      .poll(() =>
        canvas.evaluate((el: HTMLCanvasElement) =>
          Math.abs(el.width / el.height - innerWidth / innerHeight),
        ),
      )
      .toBeLessThan(0.02);
    if (portrait) {
      await expect(page.locator("#rotate")).toContainText("Turn to landscape");
      const mark = page.locator("#rotate .phone image");
      await expect(mark).toBeVisible();
      expect(await mark.getAttribute("href")).toEqual(
        await page.locator("#menu img").getAttribute("src"),
      );
      await page.keyboard.press("Space");
      await page.mouse.click(80, 130);
      await expect(page.locator("#ammo .empty")).toHaveCount(0);
    } else {
      const box = await canvas.boundingBox();
      expect(box).toEqual({ x: 0, y: 0, ...landscape(page) });
    }
    await page.screenshot({
      path: info.outputPath(page.viewportSize()!.width + ".png"),
      scale: "css",
    });
  }
  await chooseManual(page);
  await expect(page.locator("#ammo .empty")).toHaveCount(0);
  await expect(page.locator("#fire")).toHaveCount(0);
  await expect(page.locator("#pause-hint")).toBeHidden();
  await page.locator("#sound").click();
  await page.mouse.move(80, 130);
  await page.mouse.down();
  await page.mouse.move(125, 150);
  await page.clock.fastForward(120);
  await page.mouse.move(80, 130);
  await page.mouse.up();
  await expect(page.locator("#ammo .empty")).toHaveCount(0);
  const position = { x: 63, y: 93 };
  if (info.project.use.hasTouch) await canvas.tap({ position });
  else await canvas.click({ position });
  await expect(page.locator("#ammo .empty")).toHaveCount(1);
  await page.clock.fastForward(1100);
  await expect(page.locator("#time, #timer")).toHaveCount(0);
  await expect(page.locator("#hearts svg:not(.empty)")).toHaveCount(3);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      value: true,
      configurable: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.getByRole("dialog")).toContainText("Nun of duty");
  await expect(page.locator("#menu .game-title")).toBeVisible();
  await expect(page.locator("#menu img")).toHaveJSProperty("naturalWidth", 192);
  await expect(page.locator("#menu img")).toBeVisible();
  const speaker = page.locator("#menu #sound");
  await expect(speaker).toBeVisible();
  await expect(speaker).toHaveAttribute("aria-pressed", "false");
  await speaker.click();
  await expect(speaker).toHaveAttribute("aria-pressed", "true");
  await page.screenshot({ path: info.outputPath("pause.png"), scale: "css" });
  await page.evaluate(() => {
    Reflect.deleteProperty(document, "hidden");
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await rotate(page, true);
  await expect(page.locator("#menu")).toBeHidden();
  await rotate(page, false);
  await expect(page.getByRole("dialog")).toContainText("Paused");
  await page.locator("#restart").click();
  await expect(page.locator("#hud #sound")).toBeVisible();
  await expect(page.locator("#hud #sound")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("#guide")).toBeHidden();
  await expect(page.locator("#ammo .empty")).toHaveCount(0);
  const ext = await canvas.evaluateHandle((c: HTMLCanvasElement) =>
    c.getContext("webgl2")!.getExtension("WEBGL_lose_context"),
  );
  if (await ext.evaluate((e) => !!e)) {
    await ext.evaluate((e) => e!.loseContext());
    await expect(alert).toContainText("Graphics paused");
    await ext.evaluate((e) => e!.restoreContext());
    await expect(alert).toBeHidden();
  }
  expect(errors).toEqual([]);
});
test("explains missing WebGL", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: () => null,
    }),
  );
  await page.goto("./");
  await expect(page.getByRole("alert")).toContainText("WebGL 2 is unavailable");
});

test.describe("Italian interface", () => {
  test.use({ locale: "it-IT" });

  test("mobile display options come before the rotation reminder", async ({
    page,
  }, info) => {
    await freezeClock(page);
    await page.setViewportSize({ width: 390, height: 660 });
    await page.goto("./");
    test.skip(
      await page.getByText(/WebGL 2 non disponibile/).isVisible(),
      "WebGL unavailable",
    );
    await expect(page.locator("html")).toHaveAttribute("lang", "it");
    await expect(page.locator("#rotate-title")).toHaveText(
      "Ruota in orizzontale",
    );
    const tip = page.locator("#home-tip");
    if (info.project.use.hasTouch) {
      await expect(tip).toBeVisible();
      await expect(page.locator("#rotate")).toBeHidden();
      await expect(page.locator("#guide")).toBeHidden();
      expect(
        await tip.evaluate((el) => el.scrollHeight <= el.clientHeight),
      ).toBe(true);
      await page.screenshot({
        path: info.outputPath("home-tip.png"),
        scale: "css",
      });
      if (info.project.name === "android") {
        await expect(page.locator("#home-steps")).toBeHidden();
        await expect(tip.getByRole("button", { name: "Chiudi" })).toBeVisible();
        await tip.getByRole("button", { name: "Schermo intero" }).tap();
        await expect
          .poll(() =>
            page.evaluate(
              () => document.fullscreenElement === document.documentElement,
            ),
          )
          .toBe(true);
        await page.evaluate(() => document.exitFullscreen());
      } else {
        await expect(tip).toContainText("Aggiungi alla schermata Home");
        await expect(page.locator("#start-fullscreen")).toBeHidden();
        await tip.getByRole("button", { name: "Continua nel browser" }).tap();
      }
    }
    await expect(tip).toBeHidden();
    await expect(page.locator("#rotate")).toBeVisible();
    const canvas = page.locator("canvas");
    await expect(canvas).toHaveAttribute("data-orientation", "portrait", {
      timeout: 30000,
    });
    await page.setViewportSize({ width: 844, height: 280 });
    await page.clock.fastForward(100);
    await expect(canvas).toHaveAttribute("data-orientation", "landscape");
    await expect(tip).toBeHidden();
    await expect(page.locator("#guide")).toBeVisible();
    if (!info.project.use.hasTouch) {
      await expect(page.locator("#pc-help")).toContainText("Muovi il mouse");
      await expect(page.locator("#sensitivity")).toHaveAccessibleName(
        "Sensibilità del mouse",
      );
      expect(
        await page
          .locator("#guide")
          .evaluate((el) => el.scrollHeight <= el.clientHeight),
      ).toBe(true);
      await page.screenshot({
        path: info.outputPath("pc-italian.png"),
        scale: "css",
      });
    }
    if (info.project.name !== "ios") await chooseManual(page);
    const fullscreen = page.locator("#fullscreen");
    if (info.project.name === "android") {
      await expect(fullscreen).toHaveAccessibleName("Schermo intero");
      await fullscreen.tap();
      await expect(fullscreen).toHaveAccessibleName("Esci da schermo intero");
      expect(
        await page.evaluate(
          () => document.fullscreenElement === document.documentElement,
        ),
      ).toBe(true);
      await expect(page.locator("#hearts")).toBeVisible();
      await fullscreen.tap();
      await expect(fullscreen).toHaveAccessibleName("Schermo intero");
      expect(await page.evaluate(() => !!document.fullscreenElement)).toBe(
        false,
      );
    } else if (
      !info.project.use.hasTouch &&
      (await page.evaluate(() => document.fullscreenEnabled))
    ) {
      await expect(fullscreen).toHaveAccessibleName("Schermo intero");
    } else await expect(fullscreen).toBeHidden();
    if (info.project.name === "ios") {
      await page.setViewportSize({ width: 667, height: 245 });
      await page.clock.fastForward(100);
      const guide = page.locator("#guide");
      await expect(guide).toContainText("accelerometro");
      const lines = guide.getByRole("listitem");
      await expect(lines.nth(2)).toHaveText(
        "Tocca ovunque per sparare. Mentre trascini, tocca con un altro dito.",
      );
      await expect(lines.nth(3)).toHaveText("Tocca il tamburo per ricaricare.");
      expect(
        await guide.evaluate((el) => el.scrollHeight <= el.clientHeight),
      ).toBe(true);
      await chooseManual(page);
    }
    await expect(tip).toBeHidden();
    await expect(page.locator("#points span")).toHaveText("Punteggio");
    await expect(page.locator("#ammo .empty")).toHaveCount(0);
    await page.getByRole("button", { name: "Pausa" }).click();
    await expect(page.locator("#menu h1")).toHaveText("In pausa");
    await page.locator("#show-scores").click();
    await expect(page.locator("#score-filters button")).toHaveText([
      "Tutti",
      "Inclina",
      "Trascina",
      "Mouse",
    ]);
    await expect(
      page.locator('#score-filters [aria-pressed="true"]'),
    ).toHaveText("Trascina");
    if (!process.env.TEST_URL)
      await expect(page.locator("#score-list li")).toHaveCount(5);
    await page.screenshot({
      path: info.outputPath("italian-board.png"),
      scale: "css",
    });
    await page.getByRole("button", { name: "Riprendi" }).click();
    await expect(page.locator("#menu")).toBeHidden();
  });
});

// Use a predictable first target for hosted aiming checks only. These
// two checks never send a score to a hosted leaderboard.
async function useOpeningBaker(page: Page) {
  if (!process.env.TEST_URL) return;
  await page.route("**/api/scores/session", async (route) => {
    const response = await route.fetch();
    expect(response.status()).toBe(200);
    await route.fulfill({
      response,
      json: { ...(await response.json()), seed: 117718 },
    });
  });
}

test("motion starts only after the player selects Enable tilt", async ({
  page,
}, info) => {
  await useOpeningBaker(page);
  await freezeClock(page);
  await page.setViewportSize(landscape(page));
  await page.addInitScript(() => {
    // Run this motion-permission case with a mobile profile on desktop engines too.
    if (!navigator.maxTouchPoints) {
      Object.defineProperty(navigator, "userAgent", { value: "Android" });
      Object.defineProperty(navigator, "maxTouchPoints", { value: 5 });
    }
    let calls = 0;
    let inGesture = false;
    window.addEventListener(
      "click",
      (e) => {
        inGesture = e.isTrusted;
        setTimeout(() => {
          inGesture = false;
        }, 0);
      },
      true,
    );
    for (const name of ["DeviceMotionEvent", "DeviceOrientationEvent"])
      Object.defineProperty(window, name, {
        configurable: true,
        value: {
          requestPermission: async () => {
            document.documentElement.dataset.motionRequested = String(++calls);
            return inGesture ? "granted" : "denied";
          },
        },
      });
  });
  await page.goto("./");
  test.skip(
    await page.getByText(/WebGL 2 is unavailable/).isVisible(),
    "WebGL unavailable",
  );
  const html = page.locator("html");
  await expect(page.locator("canvas")).toHaveAttribute(
    "data-engine",
    /three/i,
    { timeout: 30000 },
  );
  await page.clock.fastForward(100);
  await expect(page.locator("#health")).toHaveText("2 / 2");
  await expect(html).not.toHaveAttribute("data-motion-requested", /.+/);
  await dismissDisplayTip(page);
  await expect(page.locator("#guide")).toBeVisible();
  await expect(page.locator("#guide")).toContainText("accelerometer");
  await expect(html).not.toHaveAttribute("data-motion-requested", /.+/);
  const allow = page.locator("#allow-motion");
  if (info.project.use.hasTouch) await allow.tap();
  else await allow.click();
  await expect(page.locator("#guide")).toBeHidden();
  await expect(html).toHaveAttribute("data-motion-requested", "1");
  await expect(page.locator("#ammo .empty")).toHaveCount(0);
  await expect(page.locator("#tilt")).toHaveCount(0);
  // Keep the pointer down through calibration and the first turn. Motion
  // must keep working both before and after the drag threshold.
  const position = { x: 53, y: 115 };
  await page.mouse.move(position.x, position.y);
  await page.mouse.down();
  await page.evaluate(() => {
    const orient = (alpha: number, beta: number) =>
      window.dispatchEvent(
        Object.assign(new Event("deviceorientation"), {
          alpha,
          beta,
          gamma: 0,
        }),
      );
    // Pan right through 0 degrees and lower the camera slightly. Returning
    // to stationary gravity and resizing Safari must leave this view intact.
    orient(2, 80);
    orient(354, 73);
    window.dispatchEvent(new Event("resize"));
    window.dispatchEvent(
      Object.assign(new Event("devicemotion"), {
        accelerationIncludingGravity: { x: 0, y: 9.8, z: 0 },
      }),
    );
  });
  // Cancel a small rightward drag with an equal turn of the phone. A
  // dropped reading or a lost drag correction will leave the target.
  const width = 40;
  await page.mouse.move(position.x + width, position.y);
  const size = landscape(page);
  const turn =
    (width * fieldOfView(size.width / size.height)) / size.height / 1.2;
  const updateTilt = () =>
    page.evaluate((degrees) => {
      window.dispatchEvent(
        Object.assign(new Event("deviceorientation"), {
          alpha: (354 + degrees) % 360,
          beta: 73,
          gamma: 0,
        }),
      );
    }, turn);
  await updateTilt();
  await page.mouse.up();
  await updateTilt();
  await expect(page.locator("#ammo .empty")).toHaveCount(0);
  // Let the camera settle after the turn.
  await page.clock.fastForward(350);
  await page.clock.fastForward(200);
  const reticle = page.locator("#reticle");
  await expect(reticle).toHaveClass(/lock/);
  const offset = await reticle.evaluate((el) => {
    const box = el.getBoundingClientRect();
    return Math.hypot(
      box.x + box.width / 2 - innerWidth / 2,
      box.y + box.height / 2 - innerHeight / 2,
    );
  });
  expect(offset).toBeLessThan(1);
  const playfield = page.locator("canvas");
  if (info.project.use.hasTouch) await playfield.tap({ position });
  else await playfield.click({ position });
  await page.clock.fastForward(180);
  await expect(page.locator("#health")).toHaveText("1 / 2");
  await expect(page.locator("#score")).toHaveText("000000");
  await page.keyboard.press("Space");
  const points = Number(await page.locator("#score").textContent());
  expect(points).toBeGreaterThan(0);
  expect(points).toBeLessThan(100);
  await expect(page.locator("#earned")).toHaveText("+" + points);
  await expect(page.locator("#bonus")).toBeEmpty();
  await page.clock.fastForward(90);
  await expect(page.locator("#health")).toBeHidden();
  if (info.project.use.hasTouch) {
    const geometry = () =>
      playfield.evaluate((canvas) => {
        const view = window.visualViewport!;
        const { x, y, width, height } = canvas.getBoundingClientRect();
        return [
          view.scale,
          view.offsetLeft,
          view.offsetTop,
          view.width,
          view.height,
          scrollX,
          scrollY,
          x,
          y,
          width,
          height,
        ];
      });
    const before = await geometry();
    // The target is down. This seed jams on the fourth miss.
    await page.touchscreen.tap(position.x, position.y);
    await expect(page.locator("#ammo .empty")).toHaveCount(3);
    await page.touchscreen.tap(position.x, position.y);
    await expect(page.locator("#reload")).not.toHaveClass(/loading/);
    await expect(page.locator("#ammo .empty")).toHaveCount(4);
    // Rapid taps must not move the viewport.
    for (let i = 0; i < 2; i++)
      await page.touchscreen.tap(position.x, position.y);
    await expect(page.locator("#ammo .empty")).toHaveCount(6);
    await expect(page.locator("#reload")).toHaveClass(/loading/);
    await expect(page.locator("#notice")).toHaveText("Jammed");
    await page.clock.fastForward(350);
    expect(await geometry()).toEqual(before);
    expect(
      await playfield.evaluate((canvas) =>
        [
          "touchstart",
          "touchmove",
          "touchend",
          "gesturestart",
          "dblclick",
        ].every(
          (type) =>
            !canvas.dispatchEvent(
              new Event(type, { cancelable: true, bubbles: true }),
            ),
        ),
      ),
    ).toBe(true);
    await page.screenshot({
      path: info.outputPath("rapid-taps.png"),
      scale: "css",
    });
  }
  await page.locator("#pause").click();
  await page.locator("#show-scores").click();
  await expect(page.locator('#score-filters [aria-pressed="true"]')).toHaveText(
    "Tilt",
  );
  if (!process.env.TEST_URL)
    await expect(page.locator("#score-list bdi")).toHaveText(["Città D’Aosta"]);
});

test("a headshot stops a charge and three contacts end a run", async ({
  page,
}, info) => {
  await freezeClock(page);
  test.setTimeout(240000);
  // The local preview seeds its own temporary leaderboard.
  await useOpeningBaker(page);
  await page.setViewportSize(landscape(page));
  await page.goto("./");
  test.skip(
    await page.getByText(/WebGL 2 is unavailable/).isVisible(),
    "WebGL unavailable",
  );
  await expect(page.locator("canvas")).toHaveAttribute(
    "data-engine",
    /three/i,
    {
      timeout: 30000,
    },
  );
  await chooseManual(page);
  const hearts = page.locator("#hearts svg:not(.empty)");
  const { width, height } = page.viewportSize()!;
  const fov = fieldOfView(width / height);
  const pixels = (height * 180) / (Math.PI * fov);
  await page.clock.fastForward(100);
  await expect(hearts).toHaveCount(3);
  await expect(page.locator("#health")).toHaveText("2 / 2");
  // Track the opening Baker's head through the start of her charge.
  await page.mouse.move(width / 2, height / 2);
  await page.mouse.down();
  await page.mouse.move(width / 2 + 0.15 * pixels, height / 2 - 0.09 * pixels);
  await page.clock.fastForward(100);
  await expect(page.locator("#reticle")).not.toHaveClass(/lock/);
  await page.mouse.move(width / 2 + 0.15 * pixels, height / 2 + 0.024 * pixels);
  await page.mouse.up();
  await page.clock.fastForward(200);
  await expect(page.locator("#reticle")).toHaveClass(/head/);
  await page.keyboard.press("Space");
  await expect(page.locator("#bonus")).toHaveText("Headshot ×2");
  const points = Number(await page.locator("#score").textContent());
  expect(points).toBeGreaterThan(100);
  expect(points % 2).toBe(0);
  await page.clock.fastForward(110);
  await page.screenshot({
    path: info.outputPath("headshot.png"),
    scale: "css",
  });
  await page.clock.fastForward(1090);
  // The seeded priest enters at 25.5 s. His crossing ends at 32.635 s.
  const canvas = page.locator("canvas");
  for (let i = 0; i < 4; i++) await page.clock.fastForward(6000);
  await page.clock.fastForward(4400);
  await expect(canvas).toHaveAttribute("data-place", "cemetery");
  await expect(canvas).not.toHaveAttribute("data-travel", /.+/);
  await page.clock.fastForward(100);
  await expect(canvas).not.toHaveAttribute("data-travel", /.+/);
  await expect(page.locator("#reticle")).toBeVisible();
  await page.clock.fastForward(2600);
  await expect(canvas).not.toHaveAttribute("data-travel", /.+/);
  await page.clock.fastForward(36);
  await expect(canvas).toHaveAttribute("data-travel", "front");
  await page.clock.fastForward(2100);
  await expect(page.locator("#reticle")).toBeHidden();
  await page.keyboard.press("Space");
  await expect(page.locator("#ammo .empty")).toHaveCount(1);
  await page.screenshot({ path: info.outputPath("walk.png"), scale: "css" });
  await page.locator("#pause").click();
  await page.clock.fastForward(30000);
  await page.locator("#resume").click();
  await expect(canvas).toHaveAttribute("data-travel", "front");
  await page.clock.fastForward(2300);
  await expect(canvas).toHaveAttribute("data-place", "front");
  await expect(canvas).not.toHaveAttribute("data-travel", /.+/);
  await page.clock.fastForward(3100);
  await expect(page.locator("#health")).toHaveText("8 / 8");
  await page.screenshot({ path: info.outputPath("charge.png"), scale: "css" });
  await rotate(page, true);
  await page.clock.fastForward(30000);
  await page.keyboard.press("Space");
  await rotate(page, false);
  await expect(hearts).toHaveCount(3);
  await expect(page.locator("#health")).toBeVisible();
  await expect(page.locator("#ammo .empty")).toHaveCount(1);
  await page.clock.fastForward(3300);
  await expect(hearts).toHaveCount(2);

  async function waitForContacts(count: number) {
    for (let remaining = count - 1; remaining >= 0; remaining--) {
      // The interval between attacks changes after each walk.
      for (let i = 0; i < 15 && (await hearts.count()) > remaining; i++)
        await page.clock.fastForward(6000);
      await expect(hearts).toHaveCount(remaining);
    }
  }
  await waitForContacts(2);
  await expect(page.getByRole("heading")).toHaveText("Game over");
  await expect(page.locator("#result")).toContainText(String(points));
  await expect(page.locator("#resume")).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeVisible();
  if (!process.env.TEST_URL) {
    const field = page.getByLabel("Player name");
    await expect(field).toHaveValue("");
    await expect(page.locator("#score-list li")).toHaveCount(5);
    await expect(page.locator("#score-list time")).toHaveCount(5);
    await expect(page.locator("#score-list time").first()).toHaveAttribute(
      "datetime",
      /^\d{4}-\d{2}-\d{2}T/,
    );
    await expect(page.locator("#scoreboard header")).not.toContainText(
      "30 days",
    );
    await expect(page.locator("#expiry")).toHaveText(
      "scores disappear after 30 days",
    );
    await page.screenshot({
      path: info.outputPath("ranking.png"),
      scale: "css",
    });
    const selected = page.locator('#score-filters [aria-pressed="true"]');
    await expect(selected).toHaveText("Drag");
    await page.locator('[data-mode="tilt"]').click();
    await expect(page.locator("#score-list bdi")).toHaveText(["Città D’Aosta"]);
    await expect(page.locator("#next")).toBeDisabled();
    await page.locator('[data-mode="mouse"]').click();
    await expect(page.locator("#score-list bdi")).toHaveText(["Iris"]);
    await page.locator('[data-mode="all"]').click();
    await expect(page.locator("#score-list bdi").first()).toHaveText(
      "Città D’Aosta",
    );
    await expect(page.locator("#score-list small")).toHaveText([
      "Tilt",
      "Mouse",
      "Drag",
      "Drag",
      "Drag",
    ]);
    await page.screenshot({
      path: info.outputPath("all-modes.png"),
      scale: "css",
    });
    await field.fill("Città D’Aosta");
    await page.locator("#save-score").click();
    await expect(page.locator("#entry-note")).toContainText("Score saved");
    await expect(page.locator("#score-list .mine bdi")).toHaveText(
      "Città D’Aosta",
    );
    await expect(page.locator("#score-list .mine b")).toHaveText(
      String(points),
    );
    await expect(page.locator("#save-score")).toBeHidden();
    await expect(page.locator("#entry-note")).toContainText("All #9");
    await expect(page.locator("#score-list .mine small")).toHaveText("Drag");
    // The existing Tilt entry with the same name keeps its own score.
    await page.locator('[data-mode="tilt"]').click();
    await expect(page.locator("#score-list bdi")).toHaveText(["Città D’Aosta"]);
    await expect(page.locator("#score-list b")).toHaveText(["9500"]);
    await expect(page.locator("#score-list .mine")).toHaveCount(0);
    await page.locator('[data-mode="mouse"]').click();
    await expect(page.locator("#score-list .mine")).toHaveCount(0);
    await expect(page.locator("#pages")).toHaveText("1 / 1");
    await page.locator('[data-mode="drag"]').click();
    await expect(page.locator("#entry-note")).toContainText("Drag #7");
    await expect(page.locator("#pages")).toHaveText("1 / 2");
    await page.locator("#next").click();
    await expect(page.locator("#score-list .mine span")).toHaveText("7");
    await page.locator("#previous").click();
    await expect(page.locator("#score-list .mine")).toHaveCount(0);
    await page.locator("#next").click();
    await expect(page.locator("#score-list .mine")).toHaveCount(1);
    await page.screenshot({ path: info.outputPath("saved.png"), scale: "css" });
  }
  await page.getByRole("button", { name: "Play again" }).click();
  await expect(hearts).toHaveCount(3);
  await expect(page.locator("#score")).toHaveText("000000");
  await expect(page.getByRole("dialog")).toBeHidden();
  if (!process.env.TEST_URL && info.project.name === "ios") {
    await page.locator("#pause").click();
    await page.locator("#show-scores").click();
    await expect(page.locator("#score-list li")).toHaveCount(5);
    await expect(page.locator("#player")).toBeHidden();
    await page.locator("#resume").click();
    await page.locator("canvas").tap({ position: { x: 50, y: 120 } });
    await waitForContacts(3);
    await expect(page.locator("#player")).toHaveValue("Città D’Aosta");
    await page.locator("#save-score").click();
    await expect(page.locator("#entry-note")).toHaveText(
      "Saved. Best " + points + " · Drag #7",
    );
    await expect(page.locator("#score-list .mine b")).toHaveText(
      String(points),
    );
    await page.screenshot({
      path: info.outputPath("lower-score.png"),
      scale: "css",
    });
    await expect(page.locator("#score-list li")).toHaveCount(2);
    await expect(page.locator("#score-list bdi")).toHaveText([
      "Ada",
      "Città D’Aosta",
    ]);
  }
});
