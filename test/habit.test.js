import test from "node:test";
import assert from "node:assert/strict";
import { Raycaster, Vector3 } from "three";
import { goldenNun } from "../src/golden.js";
import { habit, animateHabit } from "../src/habit.js";

test("a costume builds a full-depth character with normalized joint weights", () => {
  const sheet = {
    width: 120,
    height: 300,
    mask: new Uint8Array(120 * 300).fill(255),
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
  // Aim at the moving bones after the flinch, rather than a fixed screen strip.
  mesh.updateMatrixWorld(true);
  const origin = new Vector3(0, 1.65, 5);
  for (const [bone, expected] of [
    [rig.neck, true],
    [rig.spine, false],
  ]) {
    const center = bone.localToWorld(new Vector3(0, 0.14, 0));
    const ray = new Raycaster(origin, center.sub(origin).normalize());
    const [contact] = ray.intersectObject(mesh, false);
    assert.ok(contact);
    assert.equal(model.isHead(contact), expected);
    assert.equal(model.opacity(contact), 1);
    sheet.mask.fill(0);
    assert.ok(model.opacity(contact) < 0.54);
    sheet.mask.fill(255);
  }
  mesh.geometry.dispose();
  mesh.skeleton.dispose();
  mesh.material.dispose();
});

test("the translucent Golden Nun keeps face and body contacts on the moving surface", () => {
  const model = goldenNun(null);
  const { mesh, rig } = model;
  assert.ok(mesh.isSkinnedMesh && mesh.material.transparent);
  assert.ok(mesh.material.roughness > 0.8);
  const alpha = mesh.geometry.attributes.color;
  assert.equal(alpha.itemSize, 4);
  let min = 1,
    max = 0;
  for (let i = 0; i < alpha.count; i++) {
    min = Math.min(min, alpha.getW(i));
    max = Math.max(max, alpha.getW(i));
  }
  assert.ok(min > 0 && min < max && max < 1);
  for (const t of [0, 1, 2, 3]) {
    animateHabit(model, t, { stride: 0 }, 0.12, false);
    mesh.updateMatrixWorld(true);
    const from = new Vector3(0, 1.65, 5);
    for (const [bone, expected] of [
      [rig.neck, true],
      [rig.spine, false],
    ]) {
      const to = bone.localToWorld(
        new Vector3(0, expected ? 0.22 : 0.12, 0.05),
      );
      const [contact] = new Raycaster(
        from,
        to.sub(from).normalize(),
      ).intersectObject(mesh, false);
      assert.ok(contact);
      assert.equal(model.isHead(contact), expected);
    }
  }
  mesh.traverse((o) => {
    o.material?.dispose();
    o.geometry?.dispose();
  });
  mesh.skeleton.dispose();
});
