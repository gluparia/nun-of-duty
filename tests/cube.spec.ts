import { test, expect, type Page } from '@playwright/test'

async function sample(page: Page, path?: string) {
  const png = await page.screenshot({ path, scale: 'css' })
  return page.evaluate(async data => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + data
    await image.decode()
    const surface = document.createElement('canvas')
    surface.width = surface.height = 64
    const ctx = surface.getContext('2d')!
    ctx.drawImage(image, 0, 0, 64, 64)
    const pixels = ctx.getImageData(0, 0, 64, 64).data
    const mask = []
    for (let i = 0; i < pixels.length; i += 4) {
      mask.push(pixels[i + 2] - pixels[i] > 45)
    }
    return mask
  }, png.toString('base64'))
}

test('lit cube moves and stays centered after rotation of viewport', async ({ page }, info) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  await page.goto('./')
  await expect(page.locator('#fps')).toHaveText(/^[1-9]\d* FPS$/)
  const { width, height } = page.viewportSize()!
  for (const size of [{ width, height }, { width: height, height: width }]) {
    await page.setViewportSize(size)
    const canvas = page.locator('canvas')
    await expect.poll(() => canvas.evaluate((el: HTMLCanvasElement) =>
      Math.abs(el.width / el.height - innerWidth / innerHeight))).toBeLessThan(0.02)
    expect(await canvas.boundingBox()).toEqual({ x: 0, y: 0, ...size })
    const first = await sample(page, info.outputPath(size.width + '.png'))
    expect(first[32 * 64 + 32]).toBe(true)
    expect(first.filter(Boolean).length).toBeGreaterThan(100)
    expect(first.filter(Boolean).length).toBeLessThan(2000)
    await expect.poll(async () => {
      const next = await sample(page)
      return next.filter((value, i) => value !== first[i]).length
    }).toBeGreaterThan(15)
  }
  expect(errors).toEqual([])
})

test('explains missing WebGL', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', { value: () => null })
  })
  await page.goto('./')
  await expect(page.getByRole('alert')).toContainText('WebGL 2 is unavailable')
})

test('recovers from context loss', async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('#fps')).toHaveText(/^\d+ FPS$/)
  const extension = await page.evaluateHandle(() =>
    document.querySelector('canvas')!.getContext('webgl2')!.getExtension('WEBGL_lose_context'))
  test.skip(!await extension.evaluate(ext => !!ext), 'No WEBGL_lose_context extension')
  await extension.evaluate(ext => ext!.loseContext())
  await expect(page.getByRole('alert')).toContainText('Graphics paused')
  await extension.evaluate(ext => ext!.restoreContext())
  await expect(page.getByRole('alert')).toBeHidden()
  await expect.poll(async () => (await sample(page))[32 * 64 + 32]).toBe(true)
})

test('suspends and resumes on visibility changes', async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('#fps')).toHaveText(/^\d+ FPS$/)
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true })
    document.dispatchEvent(new Event('visibilitychange'))
    document.querySelector('#fps')!.textContent = 'paused'
  })
  // Wait longer than the reporting interval while simulating a hidden tab.
  await page.waitForTimeout(1300)
  await expect(page.locator('#fps')).toHaveText('paused')
  await page.evaluate(() => {
    Reflect.deleteProperty(document, 'hidden')
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(page.locator('#fps')).toHaveText(/^\d+ FPS$/)
})
