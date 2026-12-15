import test from "node:test";
import assert from "node:assert/strict";
import { Color, Matrix4, Vector3 } from "three";
import { createBlood } from "../src/blood.js";

test("hits spray from the impact, with more droplets on fatal headshots", () => {
  const blood = createBlood(null);
  const [drops, mist] = blood.group.children;
  assert.equal(blood.group.visible, false);
  const point = new Vector3(-1.2, 1.5, -6);
  blood.spray(point, false, false);
  blood.update(0);
  const normalCount = drops.count;
  assert.ok(normalCount > 0 && mist.geometry.drawRange.count > 0);
  const matrix = new Matrix4();
  const color = new Color();
  for (let i = 0; i < normalCount; i++) {
    drops.getColorAt(i, color);
    assert.ok(color.r > color.g);
    drops.getMatrixAt(i, matrix);
    assert.ok(
      new Vector3().setFromMatrixPosition(matrix).distanceTo(point) < 0.03,
    );
    assert.ok(new Vector3().setFromMatrixScale(matrix).x < 0.016);
  }
  blood.clear();
  assert.equal(blood.group.visible, false);
  blood.spray(point, true, true);
  blood.update(0.1);
  assert.ok(drops.count > normalCount * 3);
  for (let i = 0; i < drops.count; i++) {
    drops.getColorAt(i, color);
    assert.ok(color.g > color.r);
  }
  drops.getMatrixAt(0, matrix);
  assert.ok(
    new Vector3().setFromMatrixPosition(matrix).distanceTo(point) > 0.035,
  );
  blood.update(0);
  const paused = new Matrix4();
  drops.getMatrixAt(0, paused);
  assert.deepEqual(paused, matrix);
  blood.update(1);
  assert.equal(blood.group.visible, false);
  assert.equal(drops.count, 0);
  assert.equal(mist.geometry.drawRange.count, 0);
});

test("droplets start on the surface even for an impact close to the ground", () => {
  const fx = createBlood(null);
  const point = new Vector3(0.28, 0.06, -3.7);
  fx.sprinkle(point, false, 0.72, 0);
  fx.update(0);
  const drops = fx.group.children[0];
  const matrix = new Matrix4();
  assert.ok(drops.count > 0);
  for (let i = 0; i < drops.count; i++) {
    drops.getMatrixAt(i, matrix);
    const origin = new Vector3().setFromMatrixPosition(matrix);
    assert.ok(origin.distanceTo(point) < 1e-6);
  }
});

test("rapid hits reuse a bounded pool and clearing removes the old spray", () => {
  const blood = createBlood(null);
  const [drops] = blood.group.children;
  const point = new Vector3(0, 1.8, -1.2);
  for (let i = 0; i < 20; i++) {
    blood.spray(point, true, false);
    blood.update(0.02);
    assert.ok(drops.count <= drops.instanceMatrix.count);
  }
  blood.clear();
  blood.update(0.1);
  assert.equal(drops.count, 0);
});

test("a fatal burst spreads farther and the last small pulses start at the resting body", () => {
  const point = new Vector3(0, 1.68, -6);
  function envelope(fatal) {
    const fx = createBlood(null);
    fx.spray(point, false, fatal);
    fx.update(0.12);
    const drops = fx.group.children[0],
      m = new Matrix4(),
      p = new Vector3();
    let radius = 0;
    for (let i = 0; i < drops.count; i++) {
      drops.getMatrixAt(i, m);
      radius = Math.max(radius, p.setFromMatrixPosition(m).distanceTo(point));
    }
    return [drops.count, radius];
  }
  const [count, radius] = envelope(true);
  const [, ordinary] = envelope(false);
  assert.ok(count > 500);
  assert.ok(radius > ordinary * 1.8);
  const fx = createBlood(null);
  point.set(1, 0.25, -4);
  fx.sprinkle(point, true, 1, 0);
  fx.update(0.08);
  const drops = fx.group.children[0],
    m = new Matrix4(),
    c = new Color();
  assert.ok(drops.count > 0 && drops.count < 12);
  drops.getMatrixAt(0, m);
  drops.getColorAt(0, c);
  assert.ok(c.g > c.r);
  const p = new Vector3().setFromMatrixPosition(m);
  assert.ok(p.y > 0.25 && p.distanceTo(point) < 0.3);
  fx.update(0.6);
  assert.equal(fx.group.visible, false);
});
