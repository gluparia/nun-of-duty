import test from "node:test";
import assert from "node:assert/strict";
import { Matrix4, Vector3 } from "three";
import { reloadSeconds, travelSeconds, route } from "../src/round.js";
import { reloadFrame } from "../src/magazine.js";
import { rosaryPose } from "../src/rosary/motion.js";
import { rosaryView } from "../src/rosary/view.js";

const state = { running: true, travel: null, place: 0, reload: 0 };
const poseAt = (reload, reduced = false) =>
  rosaryPose({ ...state, reload }, 1, Infinity, reduced);

test("the jam precedes the reload and the decoration follows all six HUD beats", () => {
  const jam = poseAt(reloadSeconds * 1.5);
  assert.ok(jam.alarm > 0 && jam.smoke > 0);
  assert.equal(jam.spin, 0);
  assert.equal(jam.glint, 0);
  const start = poseAt(reloadSeconds);
  assert.equal(start.smoke, 0);
  assert.equal(start.alarm, 0);
  const beats = new Set();
  for (let ms = 950; ms > 0; ms -= 10) {
    const r = ms / 1000;
    const pose = poseAt(r),
      hud = reloadFrame(r);
    assert.equal(pose.smoke, 0);
    assert.equal(pose.spin, (hud.spin * Math.PI) / 3);
    beats.add(hud.fill);
  }
  assert.equal(beats.size, 7);
  assert.ok(poseAt(0.45).glint > 0);
  assert.deepEqual(poseAt(0), start);
});

test("Reduce Motion keeps the resting pose while retaining the colour cue", () => {
  const rest = poseAt(0, true);
  for (const reload of [0, 0.56, 1.47]) {
    const pose = rosaryPose({ ...state, reload }, 2, 0.024, true);
    for (const key of [
      "dx",
      "dy",
      "yaw",
      "pitch",
      "bank",
      "pendant",
      "spin",
      "flash",
      "smoke",
      "offset",
    ]) {
      assert.ok(pose[key] === rest[key], key);
    }
    assert.equal(pose.alarm > 0, reload > reloadSeconds);
  }
});

function projection(scene, camera) {
  scene.updateMatrixWorld();
  const min = new Vector3(Infinity, Infinity, Infinity);
  const max = new Vector3(-Infinity, -Infinity, -Infinity);
  const v = new Vector3();
  scene.traverseVisible((item) => {
    if (!item.isMesh || item.material.transparent) return;
    const matrix = new Matrix4().multiplyMatrices(
      camera.projectionMatrix,
      item.matrixWorld,
    );
    const p = item.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(matrix);
      min.min(v);
      max.max(v);
    }
  });
  return { left: (1 + min.x) / 2, top: (1 - max.y) / 2 };
}

test("the model stays below the crosshair on tablets, phones and desktop", () => {
  let bounds;
  const renderer = {
    autoClear: true,
    clearDepth() {},
    render(scene, camera) {
      assert.equal(this.autoClear, false);
      bounds = projection(scene, camera);
    },
  };
  const model = rosaryView(renderer, { matches: false });
  for (const aspect of [1.05, 4 / 3, 16 / 9, 844 / 390, 3]) {
    for (const reload of [0, 1.78, 1.31, 0.84, 0.55, 0.32, 0.08]) {
      model.render({ ...state, reload }, 0, aspect);
      assert.ok(
        bounds.top > 0.57 && bounds.top < 0.86,
        JSON.stringify({ aspect, reload, bounds }),
      );
      if (!reload) {
        assert.ok(bounds.left > 0.55);
        assert.ok(bounds.top > 0.67);
      }
      assert.equal(renderer.autoClear, true);
    }
  }
  model.dispose();
});

test("pausing, travel, restart and disposal leave the world renderer intact", () => {
  let last,
    passes = 0;
  const renderer = {
    autoClear: true,
    clearDepth() {
      passes++;
    },
    render(scene) {
      last = scene.children[0];
    },
  };
  const model = rosaryView(renderer, { matches: false });
  const draw = (time, props = {}) =>
    model.render({ ...state, ...props }, time, 16 / 9);
  model.shot(0.1);
  draw(0.13);
  const [body, band, hand, pendant, flash] = last.children;
  assert.ok(flash.visible);
  const orientations = () =>
    [last, band, pendant].map((m) => m.quaternion.toArray());
  draw(0.45, { reload: 1.55 });
  const saved = orientations();
  draw(0.45, { paused: true, reload: 1.55 });
  assert.deepEqual(orientations(), saved);
  draw(1, { travel: { elapsed: travelSeconds / 2 } });
  assert.equal(passes, 3);
  model.reset();
  draw(0.13);
  assert.ok(!flash.visible);
  const glow = body.material.uniforms.blessing;
  const halos = last.children.slice(-2);
  assert.equal(glow.value, 0);
  draw(1, { goldenAmmo: true });
  assert.ok(glow.value > 0);
  assert.ok(
    halos.every(
      (mesh) => mesh.visible && mesh.material.uniforms.blessing === glow,
    ),
  );
  draw(1, { reload: 0.95 });
  assert.equal(glow.value, 0);
  assert.ok(halos.every((mesh) => !mesh.visible));
  const lights = new Set();
  for (let place = 0; place < route.length; place++) {
    draw(2, { place });
    lights.add(hand.material.uniforms.skylight.value.toArray().join());
  }
  assert.equal(lights.size, route.length);
  assert.equal(body.material, band.material);
  assert.equal(hand.material, pendant.material);
  const owned = new Set(last.children.flatMap((m) => [m.geometry, m.material]));
  owned.add(body.material.uniforms.grain.value);
  for (const resource of owned)
    resource.addEventListener("dispose", () => owned.delete(resource));
  renderer.render = () => {
    throw Error("render failed");
  };
  assert.throws(() => draw(3), /render failed/);
  assert.equal(renderer.autoClear, true);
  model.dispose();
  assert.equal(owned.size, 0);
});
