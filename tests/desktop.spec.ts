import { test, expect } from "@playwright/test";
import { fieldOfView } from "../src/renderer.ts";

test("PC aiming, shortcuts, pause, mouse release and drag fallback", async ({
  page,
  browserName,
}, info) => {
  const now = new Date("2026-01-01T12:00:00Z");
  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(+now + 1000));
  const width = 1152,
    height = 720;
  await page.setViewportSize({ width, height });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("./");
  test.skip(
    await page.getByText(/WebGL 2 is unavailable/).isVisible(),
    "WebGL unavailable",
  );
  const guide = page.locator("#guide"),
    menu = page.locator("#menu");
  const play = page.locator("#mouse-play");
  const slider = page.getByRole("slider", { name: "Mouse sensitivity" });
  const locked = () =>
    page.evaluate(
      () => document.pointerLockElement === document.querySelector("canvas"),
    );
  await expect(guide).toBeVisible({ timeout: 30000 });
  await expect(page.locator("#allow-motion")).toBeHidden();
  await expect(guide).toContainText("Move the mouse to aim");
  await expect(slider).toHaveValue("100");
  await page.screenshot({ path: info.outputPath("desktop.png"), scale: "css" });
  await slider.press("ArrowRight");
  await expect(slider).toHaveValue("105");
  await play.click();
  await expect(guide).toBeHidden();
  await expect
    .poll(
      async () =>
        (await locked()) || (await page.locator("#notice").isVisible()),
    )
    .toBeTruthy();
  const captured = await locked();
  const hint = page.locator("#pause-hint");
  const sound = page.locator("#sound");
  await expect(hint).toHaveText("ESC to pause");
  await expect(hint).toBeVisible({ visible: captured });
  await expect(sound).toBeVisible({ visible: !captured });
  await expect(page.locator("#pause")).toBeVisible({ visible: !captured });
  if (!captured) {
    // The headless WebKit port rejects lock even after a trusted click.
    expect(browserName).toBe("webkit");
    await expect(page.locator("#notice")).toContainText("Drag to aim");
  }
  const used = page.locator("#ammo .empty");
  await expect(used).toHaveCount(0);
  await page.clock.fastForward(100);
  if (captured) {
    // Use exact relative movement independent of the OS pointer acceleration.
    const pixels =
      (height * 180) / (Math.PI * fieldOfView(width / height) * 1.05);
    await page.evaluate((pixels) => {
      document.dispatchEvent(
        new MouseEvent("mousemove", {
          movementX: Math.round(0.15 * pixels),
          movementY: Math.round(0.024 * pixels),
        }),
      );
    }, pixels);
    await page.clock.fastForward(300);
    if (!process.env.TEST_URL)
      await expect(page.locator("#reticle")).toHaveClass(/head/);
  }
  await page.mouse.down();
  await page.mouse.up();
  await expect(used).toHaveCount(1);
  if (captured && !process.env.TEST_URL)
    await expect(page.locator("#bonus")).toHaveText("Headshot ×2");
  await page.keyboard.press("r");
  await page.clock.fastForward(500);
  await expect(page.locator("#reload")).toHaveClass(/loading/);
  await page.clock.fastForward(500);
  await expect(page.locator("#reload")).not.toHaveClass(/loading/);
  await expect(used).toHaveCount(0);
  await page.keyboard.press("m");
  await expect(page.locator("#sound")).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("m");
  await page.keyboard.press("Escape");
  await expect(menu).toBeVisible();
  await expect.poll(locked).toBeFalsy();
  await expect(hint).toBeHidden();
  const resume = page.locator("#resume");
  await expect(resume).toHaveText(captured ? "Click to resume" : "Resume");
  await expect(menu.locator("#sound")).toBeVisible();
  await sound.click();
  await expect(sound.locator("use")).toHaveAttribute("href", "#silent");
  await expect(menu).toBeVisible();
  await page.keyboard.press("m");
  await expect(sound).toHaveAttribute("aria-pressed", "true");
  await sound.click();
  await expect(slider).toHaveValue("105");
  await slider.press("ArrowLeft");
  await expect(slider).toHaveValue("100");
  await page.keyboard.press("Space");
  await expect(used).toHaveCount(0);
  await page.screenshot({
    path: info.outputPath("desktop-pause.png"),
    scale: "css",
  });
  await page.locator("#show-scores").click();
  const selected = page.locator('#score-filters [aria-pressed="true"]');
  await expect(selected).toHaveText(captured ? "Mouse" : "Drag");
  if (!process.env.TEST_URL && captured)
    await expect(page.locator("#score-list bdi")).toHaveText(["Iris"]);
  await page.locator('[data-mode="all"]').click();
  await expect(selected).toHaveText("All");
  await page.keyboard.press("Escape");
  await expect(menu).toBeVisible();
  await expect(page.locator("#scoreboard")).toBeHidden();
  await page.locator("#show-scores").click();
  await expect(selected).toHaveText(captured ? "Mouse" : "Drag");
  async function finishMouseResume() {
    // The paused test clock must advance one frame after the lock event.
    await expect
      .poll(async () => {
        await page.clock.fastForward(24);
        return (await locked()) && !(await menu.isVisible());
      })
      .toBeTruthy();
  }
  await resume.click();
  if (captured) await finishMouseResume();
  await expect(menu).toBeHidden();
  await expect(hint).toBeVisible({ visible: captured });
  await expect(sound).toHaveAttribute("aria-pressed", "false");
  if (captured) {
    await page.keyboard.press("Escape");
    await expect(menu).toBeVisible();
    await sound.click();
    await expect(sound).toHaveAttribute("aria-pressed", "true");
    await expect(resume).toHaveText("Click to resume");
    for (let i = 0; i < 2; i++) {
      await page.keyboard.press("Escape");
      await page.clock.fastForward(50);
      await expect(menu).toBeVisible();
      await expect.poll(locked).toBeFalsy();
    }
    await resume.click();
    await finishMouseResume();
    await expect(hint).toBeVisible();
    await expect(sound).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("m");
    await page.evaluate(() => document.exitPointerLock());
    await expect(menu).toBeVisible();
    await page.locator("#restart").click();
    await finishMouseResume();
    await expect(hint).toBeVisible();
    await expect(sound).toHaveAttribute("aria-pressed", "false");
  }
  await page.keyboard.press("Space");
  await expect(used).toHaveCount(1);
  if (await page.evaluate(() => document.fullscreenEnabled)) {
    await page.keyboard.press("f");
    await expect
      .poll(() => page.evaluate(() => !!document.fullscreenElement))
      .toBeTruthy();
    await page.keyboard.press("f");
    await expect
      .poll(() => page.evaluate(() => !!document.fullscreenElement))
      .toBeFalsy();
  }
  expect(errors).toEqual([]);
});
