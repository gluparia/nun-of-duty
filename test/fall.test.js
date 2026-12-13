import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { habit, animateHabit } from "../src/habit.js";
import { createFalls } from "../src/fall.js";
import { round, step, hit } from "../src/round.js";

function fixture(seed = 12568) {
  const model = habit(
    {
      width: 90,
      height: 300,
      mask: new Uint8Array(90 * 300).fill(255),
      map: null,
    },
    ["sample", 0, 90, 0],
    [37, 32, 53, 32],
    "Baker",
  );
  const actor = new T.Group();
  actor.position.set(0, 0, -6.23);
  actor.add(model.mesh);
  animateHabit(model, 0.5, { stride: 0.4 }, 0, true);
  actor.updateMatrixWorld(true);
  const ray = new T.Raycaster(
    new T.Vector3(0, 1.3, 0),
    new T.Vector3(0, 0, -1),
  );
  const [touch] = ray.intersectObject(model.mesh, false);
  const contact = { face: touch.face, weights: touch.barycoord };
  const pulses = [];
  const blood = {
    sprinkle(point, zombie, strength) {
      pulses.push({ point: point.clone(), zombie, strength });
    },
  };
  const shadow = (group) => {
    const plane = new T.Mesh(
      new T.PlaneGeometry(2, 1),
      new T.MeshBasicMaterial(),
    );
    group.add(plane);
    return plane;
  };
  const falls = createFalls(shadow, blood, seed);
  const bodies = () =>
    falls.group.children.filter((obj) => obj.isSkinnedMesh && obj.visible);
  return {
    model,
    actor,
    falls,
    bodies,
    pulses,
    start: (fatal, zombie) => falls.start(model, actor, contact, zombie, fatal),
  };
}

test("the body keeps the hit pose, buckles at the knees and settles on the side or back", () => {
  for (const [seed, sideways] of [
    [12568, true],
    [51000, false],
  ]) {
    const { model, actor, falls, bodies, start } = fixture(seed);
    start(false, false);
    const [mesh] = bodies();
    const bone = (n) => mesh.skeleton.getBoneByName(n);
    assert.notEqual(mesh.skeleton, model.mesh.skeleton);
    assert.notEqual(mesh.material, model.mesh.material);
    assert.equal(mesh.geometry, model.mesh.geometry);
    const hip = () => bone("hips").getWorldPosition(new T.Vector3());
    const startY = hip().y;
    assert.ok(
      bone("spine").quaternion.angleTo(model.rig.spine.quaternion) < 1e-6,
    );
    falls.update(0.42);
    assert.ok(hip().y < startY - 0.11);
    assert.ok(Math.abs(bone("left knee").rotation.x) > 0.8);
    assert.ok(Math.abs(bone("spine").rotation.x) > 0.07);
    const frozen = mesh.matrixWorld.clone();
    falls.update(0);
    assert.deepEqual(mesh.matrixWorld, frozen);
    falls.update(0.48);
    const settled = hip();
    assert.ok(settled.y > 0.13 && settled.y < 0.3);
    const travel = bone("neck").getWorldPosition(new T.Vector3()).sub(settled);
    assert.equal(Math.abs(travel.x) > Math.abs(travel.z), sideways);
    assert.ok(Math.abs(travel.y) < 0.16);
    actor.position.x = 10;
    animateHabit(model, 2, { stride: 0 }, 0, false);
    falls.update(0.66);
    assert.deepEqual(hip(), settled);
    assert.equal(bodies().length, 1);
    assert.equal(model.rig.kneeLeft.rotation.x, 0);
  }
});

test("a textured collar stays with the body and emits for one second, independently of the next spawn", () => {
  const { model, falls, start, bodies, pulses } = fixture();
  const s = { ...round(() => 0.5), running: true };
  const first = s.nun;
  assert.ok(hit(s, true) > 0);
  start(true, false);
  const [mesh] = bodies();
  const neck = mesh.skeleton.getBoneByName("neck");
  const wound = neck.parent.children.find((o) => o.isMesh);
  assert.ok(wound.visible && wound.material.map.isDataTexture);
  assert.equal(wound.material.map, wound.material.bumpMap);
  assert.ok(new Set(wound.material.map.image.data).size > 100);
  assert.ok(neck.scale.x < 0.01);
  assert.equal(model.rig.neck.scale.x, 1);
  const advance = (dt) => {
    step(s, dt, () => 0.5);
    falls.update(dt);
  };
  for (let i = 0; i < 89; i++) advance(0.01);
  assert.equal(pulses.length, 0);
  for (let i = 0; i < 22; i++) advance(0.01);
  assert.equal(s.nun, first);
  advance(0.02);
  assert.notEqual(s.nun, first);
  assert.equal(first.look, s.nun.look);
  assert.equal(bodies().length, 1);
  for (let i = 0; i < 77; i++) advance(0.01);
  assert.equal(pulses.length, 18);
  assert.ok(
    pulses.every(
      ({ zombie, point }) =>
        !zombie &&
        point.distanceTo(wound.getWorldPosition(new T.Vector3())) < 0.09,
    ),
  );
  assert.ok(pulses[0].strength > pulses.at(-1).strength);
  advance(0.14);
  assert.equal(pulses.length, 18);
  assert.ok(mesh.material.opacity > 0 && mesh.material.opacity < 1);
  advance(0.15);
  assert.equal(bodies().length, 0);
  assert.equal(wound.visible, false);
  start(false, false);
  assert.equal(bodies()[0], mesh);
  assert.equal(neck.scale.x, 1);
  assert.equal(wound.visible, false);
  assert.equal(mesh.material.opacity, 1);
});

test("body hits use the skinned contact and a second kill cannot overwrite the first body", () => {
  const { falls, start, bodies, pulses } = fixture();
  start(false, true);
  falls.update(0.91);
  assert.ok(pulses[0].zombie);
  assert.ok(pulses[0].point.y > 0 && pulses[0].point.y < 0.8);
  const [first] = bodies();
  falls.update(0.45);
  start(true, false);
  assert.equal(bodies().length, 2);
  assert.notEqual(bodies()[1].skeleton, first.skeleton);
  falls.update(0.85);
  assert.equal(first.visible, false);
  assert.equal(bodies().length, 1);
  falls.clear();
  assert.equal(bodies().length, 0);
  start(true, true);
  falls.update(3);
  assert.equal(bodies().length, 0);
});
