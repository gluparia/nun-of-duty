import { test, expect, type Page } from "@playwright/test";
import { fieldOfView } from "../src/renderer.ts";

test.use({ timezoneId: "America/Los_Angeles" });

async function setup(page: Page, iso: string, seed: number) {
  const now = new Date(iso);
  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(+now + 1000));
  const { width, height } = page.viewportSize()!;
  await page.setViewportSize({
    width: Math.max(width, height),
    height: Math.min(width, height),
  });
  await page.route("**/api/scores/session", (route) =>
    route.fulfill({ json: { seed, token: "local-test" } }),
  );
  await page.goto("./");
  test.skip(
    await page.getByText(/WebGL 2 is unavailable/).isVisible(),
    "WebGL unavailable",
  );
  if (await page.locator("#home-tip").isVisible())
    await page.locator("#dismiss-display").click();
  await expect(page.locator("#guide")).toBeVisible({ timeout: 30000 });
}

test("Zurich game start selects snow, keeps hits and points, and survives midnight", async ({
  page,
}, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && /shader|webgl/i.test(m.text()))
      errors.push(m.text());
  });
  await setup(page, "2026-12-24T22:59:55Z", 117718);
  const html = page.locator("html");
  await expect(html).not.toHaveAttribute("data-christmas");
  await page.clock.fastForward(5000);
  await page.locator("#manual").click();
  await page.clock.fastForward(100);
  const { width, height } = page.viewportSize()!;
  const pixels = (height * 180) / (Math.PI * fieldOfView(width / height));
  await page.mouse.move(width / 2, height / 2);
  await page.mouse.down();
  await page.mouse.move(width / 2 + 0.15 * pixels, height / 2 - 0.09 * pixels);
  await expect(html).toHaveAttribute("data-christmas", "");
  await expect(page.locator("#reload")).toHaveAccessibleName("Pack snowballs");
  await page.clock.fastForward(100);
  await page.mouse.move(width / 2 + 0.15 * pixels, height / 2 + 0.024 * pixels);
  await page.mouse.up();
  await page.clock.fastForward(200);
  await expect(page.locator("#reticle")).toHaveClass(/head/);
  await page.screenshot({ path: info.outputPath("winter.png"), scale: "css" });
  await page.keyboard.press("Space");
  await expect(page.locator("#bonus")).toHaveText("Headshot ×2");
  expect(Number(await page.locator("#score").textContent())).toBeGreaterThan(
    100,
  );
  // Inspect the same lethal hit in flight, at contact and after contact.
  // The score is already final on the input frame above.
  await page.clock.fastForward(96);
  if (info.project.name === "chromium")
    await page.screenshot({
      path: info.outputPath("incoming.png"),
      scale: "css",
    });
  await page.clock.fastForward(35);
  if (info.project.name === "chromium")
    await page.screenshot({
      path: info.outputPath("arrival.png"),
      scale: "css",
    });
  await page.clock.fastForward(109);
  await page.screenshot({
    path: info.outputPath("snowburst.png"),
    scale: "css",
  });
  await page.clock.fastForward(370);
  if (info.project.name === "chromium")
    await page.screenshot({
      path: info.outputPath("falling.png"),
      scale: "css",
    });
  await page.clock.fastForward(590);
  for (let i = 0; i < 4; i++) await page.clock.fastForward(6000);
  await page.clock.fastForward(3500);
  await page.screenshot({
    path: info.outputPath("crossing.png"),
    scale: "css",
  });
  await page.clock.fastForward(9000);
  await expect(page.locator("canvas")).toHaveAttribute("data-place", "front");
  await page.screenshot({ path: info.outputPath("morning.png"), scale: "css" });
  await page.locator("#pause").click();
  await page.clock.setSystemTime(new Date("2026-12-26T23:00Z"));
  await page.locator("#resume").click();
  await page.clock.fastForward(50);
  await expect(html).toHaveAttribute("data-christmas", "");
  await page.locator("#pause").click();
  await page.locator("#restart").click();
  await expect(html).not.toHaveAttribute("data-christmas");
  await expect(page.locator("#reload")).toHaveAccessibleName("Reload");
  await page.clock.fastForward(100);
  expect(errors).toEqual([]);
});

test("Christmas jam drops a snowball and refills all six on the same clock", async ({
  page,
}, info) => {
  await setup(page, "2026-12-26T12:00Z", 1);
  await expect(page.locator("html")).toHaveAttribute("data-christmas", "");
  await page.locator("#manual").click();
  await page.clock.fastForward(100);
  await page.keyboard.press("Space");
  // Capture the whole swing on desktop. Rapid taps on touch screens
  // must still trigger a drop while the first snowball is in flight.
  const frames: [number, string][] = info.project.use.hasTouch
    ? [[70, "swing"]]
    : [
        [34, "lift"],
        [19, "swing"],
        [12, "hidden"],
        [9, "launch"],
        [22, "flight"],
        [147, "follow-through"],
        [112, "gather"],
        [117, "ready"],
      ];
  for (const [time, step] of frames) {
    await page.clock.fastForward(time);
    await page.screenshot({
      path: info.outputPath(step + ".png"),
      scale: "css",
    });
  }
  await page.keyboard.press("Space");
  await expect(page.locator("#notice")).toHaveText("Snowball dropped!");
  await page.clock.fastForward(430);
  await page.screenshot({ path: info.outputPath("dropped.png"), scale: "css" });
  await page.clock.fastForward(560);
  await expect(page.locator("#reload")).toHaveClass(/loading/);
  await page.clock.fastForward(920);
  await expect(page.locator("#reload")).not.toHaveClass(/loading/);
  await expect(page.locator("#ammo .empty")).toHaveCount(0);
});

test("Italian instructions and a complete winter route", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "chromium",
    "Only one route capture is needed",
  );
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "languages", { value: ["it-CH"] }),
  );
  await setup(page, "2026-12-25T16:00Z", 41);
  await expect(page.locator("[data-copy=mouseFire]")).toContainText(
    "palla di neve",
  );
  await page.locator("#manual").click();
  await page.clock.fastForward(100);
  await page.keyboard.press("Space");
  let elapsed = 0;
  for (const [time, id] of [
    [2, "cemetery"],
    [42, "front"],
    [80, "nave"],
    [115, "garden"],
    [150, "town"],
  ] as const) {
    while (elapsed < time) {
      const step = Math.min(10, time - elapsed);
      await page.clock.fastForward(step * 1000);
      elapsed += step;
    }
    await expect(page.locator("canvas")).toHaveAttribute("data-place", id);
    await page.screenshot({ path: info.outputPath(id + ".png"), scale: "css" });
  }
});
