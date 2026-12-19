import * as T from "three";
import { ornament, rosette } from "./silverwork.js";
import { gauntlet, pendant, anchor } from "./glove.js";
import { finishes } from "./finish.js";
import { rosaryPose } from "./motion.js";
import { accents } from "./effects.js";

const sky = [
  [0.63, 0.78, 1.22],
  [1.28, 0.98, 0.78],
  [0.88, 0.75, 1.07],
  [1.21, 1.23, 1.17],
  [1.12, 0.78, 1.01],
];

// A separate depth pass keeps the silhouette at a constant size, even
// when the world camera changes its FOV or passes through a doorway.
export function rosaryView(renderer, reduced) {
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(46, 1, 0.1, 24);
  const wrist = new T.Group();
  const { material, uniforms, dispose } = finishes();
  const band = new T.Mesh(rosette(), material);
  const charm = new T.Mesh(pendant(), material);
  const body = new T.Mesh(ornament(), material);
  const hand = new T.Mesh(gauntlet(), material);
  hand.position.set(0, 0.135, -0.042);
  hand.scale.x = 1.1;
  wrist.add(body, band, hand, charm);
  const effects = accents(wrist, uniforms.blessing);
  scene.add(wrist);
  let lastShot = -Infinity;

  function render(s, t, aspect) {
    const pose = rosaryPose(s, t, t - lastShot, reduced.matches);
    if (!pose.visible) return;
    // About 80% of the concept size, with a further cap on narrow tablets.
    const scale = Math.min(0.8, aspect * 0.61);
    const center = 0.5 + Math.min(0.201, 0.335 / aspect);
    const height = 1 - 0.277 * scale;
    wrist.scale.setScalar(scale);
    wrist.position.set(0, 0, -9.6 + pose.offset);
    wrist.rotation.set(pose.pitch, pose.yaw, pose.bank, "YXZ");
    band.rotation.z = pose.spin;
    charm.position.fromArray(anchor).multiply(hand.scale).add(hand.position);
    charm.rotation.set(0.17, -0.41, pose.pendant, "YXZ");
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = 1 - 2 * (center + pose.dx);
    camera.projectionMatrix.elements[9] = 2 * (height + pose.dy) - 1;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    uniforms.skylight.value.fromArray(sky[s.place]);
    uniforms.blessing.value = s.goldenAmmo
      ? reduced.matches
        ? 1
        : 1 + 0.1 * Math.sin(4 * t)
      : 0;
    effects.update(pose);
    for (const name of ["alarm", "flash", "sweep", "glint"])
      uniforms[name].value = pose[name];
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
    shot(t) {
      lastShot = t;
    },
    reset() {
      lastShot = -Infinity;
    },
    dispose() {
      for (const mesh of wrist.children) mesh.geometry.dispose();
      effects.dispose();
      dispose();
    },
  };
}
