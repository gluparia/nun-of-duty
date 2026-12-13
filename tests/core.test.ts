import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolution } from '../src/renderer.ts'
import { config } from '../src/config.ts'


test('density, quality and total pixels constrain resolution', () => {
  assert.equal(resolution(390, 844, 3, 1), 2)
  assert.equal(resolution(390, 844, 3, 0.5), 1)
  assert.equal(resolution(1024, 768, 1, 1), 1)
  assert.ok(resolution(3840, 2160, 2, 1) ** 2 * 3840 * 2160 <= config.pixelBudget + 0.01)
})
