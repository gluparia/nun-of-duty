import * as T from "three";
import { reloadSeconds, travelSeconds } from "../round.js";
import { releaseTree } from "../journey.js";
import { glove, snowball } from "./glove.js";

const smooth = T.MathUtils.smoothstep;
const release = 0.073;
const flight = 0.16;
const push = (age) => smooth(age, 0.015, 0.128) * (1 - smooth(age, 0.128, 0.3));
const reachAtRelease = push(release);

export function handView(renderer, reduced) {
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-5, 5, 5, -5, 0.1, 32);
  camera.position.z = 12;
  const hand = glove();
  const { geometry, white, gold } = snowball();
  const held = new T.Mesh(geometry, white);
  hand.root.add(held);
  // Soft contact shadow under the palm, only while the hand has the ball.
  const shade = new T.Mesh(
    geometry.clone().scale(1.004, 1.004, 1.004),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { grip: { value: 1 } },
      vertexShader: `varying vec3 n;
        void main() { n=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 n;
        uniform float grip;
        void main(){
          float cuff = smoothstep(.28,.94,n.y+.3*n.x);
          float thumb = 1.-smoothstep(.01,.35,distance(n.xy,vec2(.51,.18)));
          gl_FragColor=vec4(.08,.1,.18,grip*(.52*cuff+.32*thumb));
          #include <colorspace_fragment>
        }`,
    }),
  );
  hand.root.add(shade);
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
  const previous = new T.Vector3();
  let previousRoll = 0,
    previousOpen = 0,
    opening = 0;
  function shot(t, drop, golden, point) {
    const ball = throws.find((item) => !item.mesh.visible) ?? throws[0];
    last = ball.time = t;
    slipped = ball.drop = drop;
    previous.copy(hand.root.position);
    previousRoll = hand.root.rotation.z;
    previousOpen = opening;
    ball.start.copy(previous);
    ball.scale = hand.root.scale.x;
    ball.point = point;
    ball.mesh.material = golden ? gold : white;
    ball.mesh.visible = true;
  }
  function animateBall(ball, t, world, scale, motion, x, idle) {
    const { mesh, drop, time, start, point, target } = ball;
    const age = t - time;
    if (!drop && age < release) {
      if (time === last) start.copy(hand.root.position);
      mesh.position.copy(start);
      mesh.scale.setScalar(hand.root.scale.x);
      mesh.rotation.copy(hand.root.rotation);
      return;
    }
    const u = drop ? age / 0.83 : (age - release) / (flight - release);
    if (u >= 1) {
      mesh.visible = false;
      return;
    }
    if (drop) {
      const fall = Math.min(1, u / 0.58);
      const bounce = Math.max(0, (u - 0.58) / 0.42);
      mesh.position.set(
        start.x - 1.3 * ball.scale * u,
        T.MathUtils.lerp(start.y, -4.57, fall * fall) +
          0.35 * Math.sin(bounce * Math.PI),
        -0.28 * fall,
      );
      mesh.scale.setScalar(
        ball.scale * (1 - 0.54 * fall) * (1 - smooth(bounce, 0.5, 1)),
      );
    } else {
      if (point) {
        target.copy(point).project(world);
        target.set(target.x * camera.right, target.y * 5, 0);
      } else target.set(0, 0, 0);
      // Sample the release pose analytically so a short or missed frame
      // cannot leave the projectile behind on the next render.
      start.set(
        x - motion * reachAtRelease * 1.42,
        idle + scale * motion * reachAtRelease * 0.99,
        0,
      );
      mesh.position.lerpVectors(start, target, 1 - (1 - u) ** 2);
      mesh.position.y += 0.32 * Math.sin(Math.PI * u);
      mesh.position.z = -2 * u;
      mesh.scale.setScalar(
        scale * (1 - motion * 0.135 * reachAtRelease) * (1 - u) ** 1.24 + 0.016,
      );
    }
    mesh.rotation.set(-u * 4, 0.32, 0);
  }
  function render(s, t, world) {
    const { aspect } = world;
    camera.right = 5 * aspect;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    const age = t - last;
    const loading = s.reload > 0;
    const pack = 1 - Math.min(1, s.reload / reloadSeconds);
    const motion = reduced.matches ? 0.18 : 1;
    const scale = Math.min(1, aspect * 0.74);
    const walk = (s.travel?.elapsed ?? 0) / travelSeconds;
    const lower = smooth(walk, 0, 0.12) * (1 - smooth(walk, 0.87, 1));
    const reach = slipped ? 0 : push(age);
    const snap = slipped
      ? 0
      : smooth(age, 0.068, 0.164) * (1 - smooth(age, 0.164, 0.306));
    const wind = slipped
      ? 0
      : smooth(age, 0, 0.028) * (1 - smooth(age, 0.028, 0.073));
    const tuck = slipped
      ? 0
      : smooth(age, 0.158, 0.287) * (1 - smooth(age, 0.287, 0.46));
    const scoop = loading
      ? smooth(pack, 0.06, 0.39) * (1 - smooth(pack, 0.66, 0.998))
      : 0;
    const low = Math.max(tuck, scoop, lower * 1.6);
    const x = Math.min(aspect * 2.25, 4.45);
    const idle = -5 + scale * (1.93 + motion * 0.032 * Math.sin(2 * t));
    const blend = smooth(age, 0, release);
    hand.root.position.set(
      x + motion * (0.16 * wind - 1.42 * reach + 0.41 * low),
      idle +
        scale *
          motion *
          (0.99 * reach + 0.13 * wind - 0.26 * snap - 2.32 * low),
      0,
    );
    hand.root.position.lerp(previous, 1 - blend);
    hand.root.scale.setScalar(scale * (1 - motion * 0.135 * reach));
    const roll = motion * (-0.1 * reach + 0.41 * snap - 0.17 * low);
    hand.root.rotation.set(
      0.14 - motion * 0.34 * snap,
      0.32 + 0.18 * reach * motion,
      T.MathUtils.lerp(previousRoll, roll, blend),
    );
    const unclench = slipped
      ? smooth(age, 0, 0.16) * (1 - smooth(age, 0.25, 0.69))
      : smooth(age, 0.038, 0.109) * (1 - smooth(age, 0.176, 0.297));
    const gather = loading
      ? smooth(pack, 0.08, 0.43) * (1 - smooth(pack, 0.54, 0.79))
      : 0;
    opening = T.MathUtils.lerp(previousOpen, Math.max(unclench, gather), blend);
    hand.pose(opening, reach);
    held.visible = loading ? pack > 0.62 : age > 0.288;
    held.material = s.goldenAmmo ? gold : white;
    const grip = loading ? smooth(pack, 0.62, 0.8) : smooth(age, 0.288, 0.364);
    held.scale.setScalar(grip);
    shade.visible = held.visible || (!slipped && age < release);
    shade.scale.setScalar(held.visible ? grip : 1);
    shade.material.uniforms.grip.value = 1 - opening;
    shine.intensity = s.goldenAmmo ? 1.7 + motion * 0.28 * Math.sin(t * 4) : 0;
    for (const ball of throws)
      if (ball.mesh.visible)
        animateBall(ball, t, world, scale, motion, x, idle);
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
