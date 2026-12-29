import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";

test("staged geometry preserves the full lantern sum, indices and bounds", async () => {
  // Only the shared glow brush needs a canvas. Supply the grain map directly.
  const context = {
    createRadialGradient: () => ({ addColorStop() {} }),
    fillRect() {},
  };
  globalThis.document = {
    createElement: () => ({ getContext: () => context }),
  };
  const { V, group, box, lights, bakeSteps } = await import("../src/model.js");
  delete globalThis.document;
  const root = group();
  lights.push(V(0, 0.52, -2.2), V(0, 1.7, 0.9), V(1, 2.3, -0.7), V(0, 9, 42));
  // Span the 16-bit index boundary with nested, transformed parts.
  for (let i = 0; i < 2800; i++) {
    box(group(root, 0, 0, (i % 12) - 6, 0.3), "#ffffff", 0, 1, 0, 1, 2, 1);
  }
  const steps = bakeSteps(root, undefined, undefined, 0.32, {});
  let next = steps.next();
  assert.equal(next.done, false);
  while (!next.done) next = steps.next();
  const { geometry, material } = next.value;
  const { position, firelight } = geometry.attributes;
  assert.equal(position.count, 2800 * 24);
  const lastBox = Array.from(geometry.index.array.slice(-36));
  assert.equal(Math.max(...lastBox), position.count - 1);
  assert.equal(Math.min(...lastBox), position.count - 24);
  assert.ok(geometry.index.array instanceof Uint32Array);
  const expected = geometry.boundingSphere.clone();
  geometry.computeBoundingSphere();
  assert.ok(expected.equals(geometry.boundingSphere));

  const p = new Vector3();
  for (let i = 0; i < 12 * 24; i++) {
    p.fromBufferAttribute(position, i);
    let sum = 0;
    for (const source of lights) {
      const d = p.distanceToSquared(source);
      if (d < 10)
        sum +=
          Math.max(0, 1 / (0.36 + d) - 0.096) * (source.y < 1 ? 0.76 : 2.5);
    }
    // The reference starts from the stored float32 positions.
    assert.ok(Math.abs(firelight.getX(i) - sum * 0.32 * 2.56) < 1e-6);
  }
  geometry.dispose();
  material.dispose();
});
