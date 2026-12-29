import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import { createViewport, fieldOfView, resolution } from '../src/renderer.ts'
import { createLoop } from '../src/loop.ts'
import { config } from '../src/config.ts'


test('density, quality and total pixels constrain resolution', () => {
  assert.equal(resolution(390, 844, 3, 1), 2)
  assert.equal(resolution(390, 844, 3, 0.5), 1)
  assert.equal(resolution(1024, 768, 1, 1), 1)
  assert.ok(resolution(3840, 2160, 2, 1) ** 2 * 3840 * 2160 <= config.pixelBudget + 0.01)
})

test('landscape framing retains the path while reducing edge distortion on wide phones', () => {
  assert.equal(fieldOfView(4 / 3), 71)
  assert.ok(fieldOfView(19.5 / 9) < fieldOfView(16 / 9))
  assert.equal(fieldOfView(3), 56)
})

test('the drawing buffer changes only for a new size or context recovery', () => {
  const camera = new PerspectiveCamera()
  const sizes: number[][] = []
  const resize = createViewport(camera, (w, h, r) => sizes.push([w, h, r]))
  for (const quality of [1, 1, 0.875, 0.75, 0.625, 0.5, 0.75, 0.875, 1]) {
    resize(800, 400, resolution(800, 400, 1, quality))
  }
  assert.deepEqual(sizes, [[800, 400, 1], [800, 400, 0.875], [800, 400, 1]])
  resize(800, 400, 1.001)
  assert.equal(sizes.length, 3)
  resize(800, 400, 1.002)
  resize(400, 800, 1.002)
  assert.equal(camera.aspect, 0.5)
  assert.equal(camera.fov, fieldOfView(0.5))
  resize(400, 800, 1.002, true)
  assert.equal(sizes.length, 6)
})

test('preparation resets the FPS sample without stopping animation time', () => {
  let next: FrameRequestCallback
  const saved = Object.getOwnPropertyDescriptors(globalThis)
  const reports: number[] = []
  const deltas: number[] = []
  let preparing = false
  const loop = createLoop(dt => {
    deltas.push(dt)
    if (deltas.length === 2) preparing = true
  }, fps => reports.push(fps), () => !preparing)
  try {
    globalThis.requestAnimationFrame = callback => { next = callback; return 1 }
    globalThis.cancelAnimationFrame = () => {}
    loop.start()
    next!(0)
    next!(750)
    next!(4750)
    preparing = false
    next!(7750)
    next!(8000)
    assert.deepEqual(reports, [])
    assert.deepEqual(deltas, [0, 0.75, 4, 3, 0.25])
    for (const t of [8250, 8500, 8750]) next!(t)
    assert.deepEqual(reports, [4])
    loop.stop()
    loop.start()
    next!(20000)
    assert.equal(deltas.at(-1), 0)
    assert.deepEqual(reports, [4])
  } finally {
    loop.stop()
    for (const name of ['requestAnimationFrame', 'cancelAnimationFrame'] as const) {
      if (saved[name]) Object.defineProperty(globalThis, name, saved[name])
      else Reflect.deleteProperty(globalThis, name)
    }
  }
})
