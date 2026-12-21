import * as T from "three";
import { reloadSeconds, travelSeconds } from "../round.js";
import { releaseTree } from "../journey.js";
import { glove, snowball } from "./glove.js";

const smooth = T.MathUtils.smoothstep;
const flight = 0.16;

export function handView(renderer, reduced) {
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-5, 5, 5, -5, 0.1, 32);
  camera.position.z = 12;
  const hand = glove();
  const { geometry, white, gold } = snowball();
  const held = new T.Mesh(geometry, white);
  hand.root.add(held);
  const key = new T.DirectionalLight(0xfff4e3, 2);
  key.position.set(-3, 5, 2);
  const rim = new T.DirectionalLight(0xb7e7ff, 2.2);
  rim.position.set(3, 3, -4);
  const shine = new T.PointLight(0xffaf25, 0, 4);
  hand.root.add(shine);
  shine.position.set(0, 0.3, 1.35);
  scene.add(
    hand.root,
    new T.HemisphereLight(0xeaf6ff, 0x89a7d7, 1.53),
    key,
    rim,
  );
  const throws = Array.from({ length: 6 }, () => {
    const mesh = new T.Mesh(geometry, white);
    scene.add(mesh);
    mesh.visible = false;
    return { mesh, start: new T.Vector3(), target: new T.Vector3() };
  });
  let last = -Infinity,
    slipped = false;
  function shot(t, drop, golden, point) {
    const ball = throws.find((item) => !item.mesh.visible) ?? throws[0];
    last = ball.time = t;
    slipped = ball.drop = drop;
    ball.start.copy(hand.root.position);
    ball.scale = hand.root.scale.x;
    ball.point = point;
    ball.mesh.material = golden ? gold : white;
    ball.mesh.visible = true;
  }
  function animateBall(ball, t, world) {
    const { mesh, drop, time, start, scale, point, target } = ball;
    const u = (t - time) / (drop ? 0.83 : flight);
    if (u >= 1) {
      mesh.visible = false;
      return;
    }
    if (drop) {
      const fall = Math.min(1, u / 0.58);
      const bounce = Math.max(0, (u - 0.58) / 0.42);
      mesh.position.set(
        start.x - 1.85 * scale * u,
        T.MathUtils.lerp(start.y, -4.57, fall * fall) +
          0.35 * Math.sin(bounce * Math.PI),
        1.35,
      );
      mesh.scale.setScalar(
        scale * (1 - 0.54 * fall) * (1 - smooth(bounce, 0.5, 1)),
      );
    } else {
      if (point) {
        target.copy(point).project(world);
        target.set(target.x * camera.right, target.y * 5, 0);
      } else target.set(0, 0, 0);
      mesh.position.lerpVectors(start, target, 1 - (1 - u) ** 2);
      mesh.position.y += 0.49 * Math.sin(Math.PI * u);
      mesh.position.z = 1.36;
      mesh.scale.setScalar(scale * (1 - u) ** 1.32 + 0.024);
    }
    mesh.rotation.x = -u * 4;
  }
  function render(s, t, world) {
    const { aspect } = world;
    camera.right = 5 * aspect;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    const age = t - last;
    const extend = slipped
      ? 0
      : smooth(age, 0, 0.106) * (1 - smooth(age, 0.108, 0.29));
    const tuck = smooth(age, 0.12, 0.26) * (1 - smooth(age, 0.26, 0.43));
    const pack = 1 - Math.min(1, s.reload / reloadSeconds);
    const loading = s.reload > 0;
    const scoop = loading
      ? smooth(pack, 0, 0.25) * (1 - smooth(pack, 0.63, 1))
      : 0;
    const motion = reduced.matches ? 0.18 : 1;
    const scale = Math.min(1, aspect * 0.74);
    const walk = (s.travel?.elapsed ?? 0) / travelSeconds;
    const lower = smooth(walk, 0, 0.12) * (1 - smooth(walk, 0.87, 1));
    const low = Math.max(tuck, scoop, 3.65 * lower);
    const x = Math.min(aspect * 2.28, 4.45);
    hand.root.position.set(
      x - motion * extend * 1.39,
      -5 +
        scale *
          (2.35 +
            motion * (0.039 * Math.sin(2 * t) + extend * 1.11 - 0.93 * low)),
      0,
    );
    hand.root.scale.setScalar(scale * (1 - motion * 0.16 * extend));
    hand.root.rotation.set(
      extend * 0.49 * motion,
      -0.12,
      motion * (0.32 * extend - 0.18 * scoop - 0.11 * tuck),
    );
    hand.open(slipped && loading ? 1 - pack : extend);
    held.visible = loading ? pack > 0.53 : age > 0.225;
    held.material = s.goldenAmmo ? gold : white;
    held.scale.setScalar(
      loading ? smooth(pack, 0.53, 0.95) : smooth(age, 0.225, 0.37),
    );
    shine.intensity = s.goldenAmmo ? 1.7 + motion * 0.28 * Math.sin(t * 4) : 0;
    for (const ball of throws)
      if (ball.mesh.visible) animateBall(ball, t, world);
    const clear = renderer.autoClear;
    renderer.autoClear = false;
    try {
      renderer.clearDepth();
      renderer.render(scene, camera);
    } finally {
      renderer.autoClear = clear;
    }
  }
  return {
    render,
    shot,
    reset() {
      last = -Infinity;
      slipped = false;
      for (const { mesh } of throws) mesh.visible = false;
    },
    dispose() {
      releaseTree(scene, new Set([white, gold]));
    },
  };
}

export const impactDelay = flight;
