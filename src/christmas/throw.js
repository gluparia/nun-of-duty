import * as T from "three";
import { reloadSeconds, travelSeconds } from "../round.js";
import { releaseTree } from "../journey.js";
import { glove, snowball } from "./glove.js";

import { release, impactDelay, pitch, overheadFlight } from "./pitch.js";

const smooth = T.MathUtils.smoothstep;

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
    return {
      mesh,
      time: -Infinity,
      start: new T.Vector3(),
      target: new T.Vector3(),
    };
  });
  let last = -Infinity,
    slipped = false,
    skipWindup = false,
    gripMaterial = white;
  const previous = new T.Vector3();
  let previousRoll = 0,
    previousOpen = 0,
    opening = 0;
  function shot(t, drop, golden, point) {
    // A rapid second throw must not bring the arm back into view early.
    const ball =
      throws.find((item) => t - item.time >= impactDelay) ?? throws[0];
    skipWindup =
      !hand.root.visible || (t - last < 0.4 && (!drop || t - last > 0.08));
    last = ball.time = t;
    slipped = ball.drop = drop;
    previous.copy(hand.root.position);
    previousRoll = hand.root.rotation.z;
    previousOpen = opening;
    ball.start.copy(previous);
    ball.scale = hand.root.scale.x;
    ball.point = point;
    gripMaterial = ball.mesh.material = golden ? gold : white;
    if (drop && skipWindup) {
      ball.start.set(Math.min(camera.right * 0.5, 4.55), 0.35, 0);
    }
  }
  function animateBall(ball, t, world, scale) {
    const { mesh, drop, time, start, point, target } = ball;
    const age = t - time;
    mesh.visible = drop ? age < 0.83 : age >= release && age < impactDelay;
    if (!mesh.visible) return;
    const u = drop ? age / 0.83 : (age - release) / (impactDelay - release);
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
      mesh.scale.setScalar(
        overheadFlight(mesh.position, target, camera.right, scale, age),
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
    const { lift, pull, hidden, recovery } = pitch(age);
    const winding = !slipped && age < release && !skipWindup;
    const returning = !slipped && age >= release;
    const scoop = loading
      ? smooth(pack, 0.06, 0.39) * (1 - smooth(pack, 0.66, 0.998))
      : 0;
    const low = Math.max(scoop, lower * 1.6);
    const x = Math.min(aspect * 2.25, 4.45);
    const idle = -5 + scale * (1.93 + motion * 0.032 * Math.sin(2 * t));

    const delayed = !slipped && (hidden || (skipWindup && age < release));
    hand.root.visible = !delayed && !(slipped && skipWindup && pack < 0.62);
    let size = scale,
      roll = -0.17 * low * motion,
      yaw = 0.32,
      angle = 0.14;
    let open = loading
      ? smooth(pack, 0.08, 0.43) * (1 - smooth(pack, 0.54, 0.79))
      : 0;
    hand.root.position.set(
      x + motion * 0.41 * low,
      idle - scale * motion * 2.32 * low,
      0,
    );
    if (winding) {
      // Cock the wrist before withdrawing the arm. The ball stays in
      // the closed fingers until both have passed the edge of the view.
      const turn = lift * motion;
      const edge = camera.right + 1.95;
      hand.root.position.set(
        T.MathUtils.lerp(
          previous.x - 0.29 * turn,
          edge,
          reduced.matches ? 0 : pull,
        ),
        previous.y + scale * motion * (1.22 * lift + 1.06 * pull),
        0,
      );
      size *= 1 + 0.14 * turn;
      roll = previousRoll * (1 - lift) - 1.53 * turn;
      yaw += 0.43 * turn;
      angle -= 0.21 * turn;
      open = previousOpen * (1 - lift) + 0.18 * turn;
    } else if (slipped) {
      const relax = smooth(age, 0, 0.24);
      if (!skipWindup) {
        hand.root.position.lerp(previous, 1 - relax);
        roll = T.MathUtils.lerp(previousRoll, roll, relax);
      }
      open = Math.max(
        open,
        smooth(age, 0, 0.16) * (1 - smooth(age, 0.25, 0.69)),
      );
    } else if (returning) {
      const dip = (1 - recovery) * motion;
      hand.root.position.x += 0.69 * dip;
      // If the last ball triggers a refill, blend into the packing
      // motion below the frame instead of raising the empty hand twice.
      hand.root.position.y -=
        scale * Math.max(0, 3.45 * dip - 2.32 * low * motion);
      roll -= 0.31 * dip;
    }
    hand.root.scale.setScalar(size);
    hand.root.rotation.set(angle, yaw, roll);
    opening = open;
    hand.pose(opening, winding ? lift : 0);
    held.visible = winding || !loading || pack > 0.62;
    held.rotation.z = winding ? -roll : 0;
    held.material = winding ? gripMaterial : s.goldenAmmo ? gold : white;
    const grip = loading && !winding ? smooth(pack, 0.62, 0.8) : 1;
    held.scale.setScalar(grip);
    shade.visible = held.visible;
    shade.scale.setScalar(grip);
    shade.material.uniforms.grip.value = 1 - opening;
    shine.intensity = s.goldenAmmo ? 1.7 + motion * 0.28 * Math.sin(t * 4) : 0;
    for (const ball of throws) animateBall(ball, t, world, scale);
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
      skipWindup = false;
      for (const ball of throws) {
        ball.time = -Infinity;
        ball.mesh.visible = false;
      }
    },
    dispose() {
      releaseTree(scene, new Set([white, gold]));
    },
  };
}
