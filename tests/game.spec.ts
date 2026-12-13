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

test("motion starts on the first tap on iOS and on load where supported", async ({
  page,
  browserName,
}, info) => {
  const appleTouch = ["ios", "tablet"].includes(info.project.name);
  const gestureRequired = browserName === "webkit";
  await page.addInitScript(
    ({ appleTouch, gestureRequired }) => {
      let calls = 0;
      let inGesture = false;
      const activate = (event: Event) => {
        if (!event.isTrusted) return;
        inGesture = true;
        setTimeout(() => {
          inGesture = false;
        }, 0);
      };
      // Safari can silently deny a pre-gesture request. Model the native
      // permission boundary with a trusted click or touchend in the page.
      for (const name of ["touchend", "click"]) {
        window.addEventListener(name, activate, true);
      }
      Object.defineProperty(window, "DeviceMotionEvent", {
        configurable: true,
        value: {
          requestPermission: async () => {
            document.documentElement.dataset.motionRequested = String(++calls);
            if (appleTouch && !inGesture && !navigator.userActivation?.isActive)
              return "denied";
            if (gestureRequired && !appleTouch && calls === 1)
              throw new DOMException("Requires a gesture", "NotAllowedError");
            return "granted";
          },
        },
      });
    },
    { appleTouch, gestureRequired },
  );
  await page.goto("./");
  test.skip(
    await page.getByText(/WebGL 2 is unavailable/).isVisible(),
    "WebGL unavailable",
  );
  const html = page.locator("html");
  if (gestureRequired) {
    await expect(page.locator("#notice")).toHaveText(
      "Tap anywhere to enable tilt",
    );
    if (appleTouch)
      await expect(html).not.toHaveAttribute("data-motion-requested", /.+/);
    else await expect(html).toHaveAttribute("data-motion-requested", "1");
    const canvas = page.locator("canvas");
    if (info.project.use.hasTouch) await canvas.tap();
    else await canvas.click();
  }
  await expect(html).toHaveAttribute(
    "data-motion-requested",
    gestureRequired && !appleTouch ? "2" : "1",
  );
  await expect(page.locator("#tilt")).toHaveCount(0);
  await page.evaluate(() => {
    const sample = (x: number, y: number, z: number) =>
      window.dispatchEvent(
        Object.assign(new Event("devicemotion"), {
          accelerationIncludingGravity: { x, y, z },
        }),
      );
    // Sensor coordinates follow the device's natural orientation. In WebKit
    // a portrait viewport can be rotated relative to the virtual hardware.
    const angle =
      ((screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI) / 180;
    const right = Math.cos(angle);
    const up = Math.sin(angle);
    sample(9 * up, 9 * right, 0);
    sample(9 * up - 1.08 * right, 9 * right + 1.08 * up, 1.26);
  });
  await expect(page.locator("#reticle")).toHaveClass(/lock/);
});
