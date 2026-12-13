import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { habit, animateHabit } from "../src/habit.js";

test("a costume builds a full-depth character with normalized joint weights", () => {
  const sheet = {
    width: 120,
    height: 300,
    mask: new Uint8Array(120 * 300).fill(1),
    map: null,
  };
  const model = habit(sheet, ["sample", 0, 120, 0], [53, 30, 67, 30], "Baker");
  const { mesh, rig, sockets } = model;
  assert.equal(sockets.length, 2);
  const { position, skinWeight } = mesh.geometry.attributes;
  let front = -Infinity,
    back = Infinity;
  for (let i = 0; i < position.count; i++) {
    front = Math.max(front, position.getZ(i));
    back = Math.min(back, position.getZ(i));
    let sum = 0;
    for (let j = 0; j < 4; j++) {
      const w = skinWeight.getComponent(i, j);
      assert.ok(w >= -1e-6);
      sum += w;
    }
    assert.ok(Math.abs(sum - 1) < 1e-5);
  }
  assert.ok(front > 0.2 && back < -0.2);
  const pose = { stride: 1 };
  const crown = mesh.getVertexPosition(0, new Vector3());
  animateHabit(model, 1, pose, 0, true);
  mesh.updateMatrixWorld(true);
  assert.ok(mesh.getVertexPosition(0, new Vector3()).distanceTo(crown) > 0.01);
  assert.notEqual(rig.skirtLeft.rotation.x, rig.skirtRight.rotation.x);
  assert.ok(rig.veil.rotation.x > 0);
  const angle = rig.neck.rotation.x;
  animateHabit(model, 1, pose, 0.2, true);
  assert.ok(rig.neck.rotation.x < angle);
  mesh.geometry.dispose();
  mesh.skeleton.dispose();
  mesh.material.dispose();
});
