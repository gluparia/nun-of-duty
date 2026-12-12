import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createScene } from '../src/scene.ts'
import { resolution } from '../src/renderer.ts'
import { config } from '../src/config.ts'

test('equal active time produces equal rotation at different frame rates', () => {
  for (const rate of [15, 30, 60, 120, 144]) {
    const scene = createScene()
    const initial = scene.cube.rotation.y
    for (let i = 0; i < rate * 5; i++) scene.update(1 / rate)
    assert.ok(Math.abs(scene.cube.rotation.y - initial - config.radiansPerSecond * 5) < 1e-10)
    scene.dispose()
  }
})

test('density, quality and total pixels constrain resolution', () => {
  assert.equal(resolution(390, 844, 3, 1), 2)
  assert.equal(resolution(390, 844, 3, 0.5), 1)
  assert.equal(resolution(1024, 768, 1, 1), 1)
  assert.ok(resolution(3840, 2160, 2, 1) ** 2 * 3840 * 2160 <= config.pixelBudget + 0.01)
})
