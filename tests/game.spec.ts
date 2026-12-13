import { test, expect } from "@playwright/test";

test("Nun of duty fills both orientations, fires, pauses and restores WebGL", async ({
  page,
}, info) => {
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
  await expect(canvas).toHaveAttribute("data-engine", /three/i);
  const { width, height } = page.viewportSize()!;
  for (const size of [
    { width, height },
    { width: height, height: width },
  ]) {
    await page.setViewportSize(size);
    await expect
      .poll(() =>
        canvas.evaluate((el: HTMLCanvasElement) =>
          Math.abs(el.width / el.height - innerWidth / innerHeight),
        ),
      )
      .toBeLessThan(0.02);
    await page.screenshot({
      path: info.outputPath(size.width + ".png"),
      scale: "css",
    });
  }
  await page.locator("#fire").click();
  await expect(page.locator("#ammo .empty")).toHaveCount(1);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      value: true,
      configurable: true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.getByRole("dialog")).toContainText("Nun of duty");
  await page.evaluate(() => {
    Reflect.deleteProperty(document, "hidden");
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.locator("#restart").click();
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
