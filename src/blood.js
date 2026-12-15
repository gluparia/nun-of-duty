import * as T from "three";

const capacity = 1024;
const ground = 0.04;
const up = new T.Vector3(0, 1, 0);
const red = new T.Color("#c10417");
const green = new T.Color("#55d525");

// The droplets and the mist each take one draw call, including overlapping
// hits. Both live in the scene so they follow the impact point as we pan.
export function createBlood(soft) {
  const group = new T.Group();
  const drops = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4),
    new T.MeshPhongMaterial({
      specular: 0x503137,
      shininess: 38,
      fog: false,
    }),
    capacity,
  );
  drops.instanceMatrix.setUsage(T.DynamicDrawUsage);
  drops.frustumCulled = false;
  const haze = new T.BufferGeometry();
  const cloudPositions = new T.BufferAttribute(
    new Float32Array(capacity * 3),
    3,
  );
  const cloudColors = new T.BufferAttribute(new Float32Array(capacity * 4), 4);
  haze.setAttribute("position", cloudPositions.setUsage(T.DynamicDrawUsage));
  haze.setAttribute("color", cloudColors.setUsage(T.DynamicDrawUsage));
  const mist = new T.Points(
    haze,
    new T.PointsMaterial({
      map: soft,
      transparent: true,
      vertexColors: true,
      depthWrite: false,
      fog: false,
    }),
  );
  mist.frustumCulled = false;
  group.add(drops, mist);

  const pool = Array.from({ length: capacity }, () => ({
    origin: new T.Vector3(),
    velocity: new T.Vector3(),
    color: new T.Color(),
    age: 0,
    life: 0,
  }));
  const transform = new T.Object3D();
  const tangent = new T.Vector3();
  let cursor = 0;
  // A separate random stream keeps effects independent of gameplay rolls.
  let seed = 27183;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function droplet() {
    const drop = pool[cursor];
    cursor = (cursor + 1) % capacity;
    return drop;
  }

  // Intermittent, short arcs from the impact point. Retain the age
  // of each pulse when more than one is emitted in the same rendered frame.
  function sprinkle(point, zombie, strength, age) {
    const color = zombie ? green : red;
    const a = random() * Math.PI * 2;
    const count = 4 + Math.floor(6 * strength);
    for (let i = 0; i < count; i++) {
      const drop = droplet();
      drop.cloud = false;
      drop.origin.copy(point);
      drop.origin.y = Math.max(ground, point.y);
      const arc = a + 1.2 * (random() - 0.5);
      const speed = (0.57 + random() * 1.14) * (0.52 + 0.48 * strength);
      drop.velocity.set(
        Math.cos(arc) * speed,
        1.1 + random() * 2.14 * (0.45 + strength * 0.55),
        Math.sin(arc) * speed,
      );
      drop.radius = 0.008 + random() * 0.008;
      drop.color.copy(color).multiplyScalar(0.68 + 0.84 * random());
      drop.drag = 1.4;
      drop.age = age;
      drop.life = 0.31 + random() * 0.28;
    }
    group.visible = true;
  }

  function spray(point, zombie, burst) {
    const color = zombie ? green : red;
    // Keep a point-blank hit from covering the entire view.
    const scale = T.MathUtils.clamp(-point.z / 3.5, 0.32, 1);
    mist.material.size = (burst ? 1.18 : 0.91) * scale;
    const direction = random() < 0.5 ? -1 : 1;
    const tilt = 0.15 + random() * 0.7;
    const jets = burst ? 34 : 9;
    const count = burst ? 22 : 13;
    for (let i = 0; i < jets; i++) {
      // A dense oblique plume, a shorter counter-spray, and a few outliers.
      const main = i < jets * 0.54;
      const heading = main ? tilt : Math.PI - tilt;
      const angle =
        i >= jets * 0.8
          ? random() * 2 * Math.PI
          : heading + (random() + random() - 1) * 1.34;
      const speed =
        (burst ? 13.6 : 4.8) * (main ? 1 : 0.73) * (0.52 + random() * 0.8);
      const depth = (random() - 0.29) * speed * 0.69;
      for (let j = 0; j < count; j++) {
        const drop = droplet();
        const cloud = j % 5 === 0;
        const a = angle + (random() - 0.5) * (j < 5 ? 0.14 : 1.1);
        const v = speed * (0.17 + random()) * (cloud ? 0.77 : 1);
        drop.origin.copy(point);
        drop.origin.z += 0.025 * scale;
        drop.velocity
          .set(
            direction * Math.cos(a) * v,
            Math.sin(a) * v + (burst ? 1.36 : 0.58),
            depth + random() * 0.82,
          )
          .multiplyScalar(scale);
        const size = random() ** 2;
        drop.radius = (0.004 + size * 0.011) * scale;
        drop.drag = cloud ? 8 : 5.8 - size * 3.4;
        drop.cloud = cloud;
        drop.color.copy(color).multiplyScalar(0.28 + 0.95 * random());
        drop.age = 0;
        drop.life = cloud
          ? 0.22 + random() * 0.17
          : (burst ? 0.44 : 0.24) + size * 0.19 + random() * 0.23;
      }
    }
    group.visible = true;
  }

  function update(dt) {
    if (!group.visible) return;
    let count = 0,
      clouds = 0;
    for (const drop of pool) {
      if (drop.age >= drop.life) continue;
      drop.age += dt;
      const t = drop.age;
      if (t >= drop.life) continue;
      // Integrate linear drag and gravity analytically. Fine drops lose
      // momentum sooner and the heavier beads arc out of the mist.
      const drag = Math.exp(-drop.drag * t);
      const distance = (1 - drag) / drop.drag;
      const gravity = drop.cloud ? 1.6 : 9.81;
      const p = transform.position
        .copy(drop.origin)
        .addScaledVector(drop.velocity, distance);
      p.y -= (gravity * (t - distance)) / drop.drag;
      if (p.y < ground) {
        drop.life = 0;
        continue;
      }
      const fade = 1 - T.MathUtils.smoothstep(t / drop.life, 0.28, 1);
      if (drop.cloud) {
        const { r, g, b } = drop.color;
        cloudPositions.setXYZ(clouds, p.x, p.y, p.z);
        cloudColors.setXYZW(clouds++, r, g, b, 0.34 * fade * drag ** 0.4);
        continue;
      }
      tangent.copy(drop.velocity).multiplyScalar(drag);
      tangent.y -= gravity * distance;
      const radius = drop.radius * fade;
      const trail = Math.min(radius * 2.8, tangent.length() * 0.008 * drag);
      transform.scale.set(radius, radius + trail, radius);
      transform.quaternion.setFromUnitVectors(up, tangent.normalize());
      transform.updateMatrix();
      drops.setMatrixAt(count, transform.matrix);
      drops.setColorAt(count++, drop.color);
    }
    drops.count = count;
    if (count) {
      drops.instanceMatrix.needsUpdate = true;
      drops.instanceColor.needsUpdate = true;
    }
    haze.setDrawRange(0, clouds);
    if (clouds) {
      cloudPositions.needsUpdate = true;
      cloudColors.needsUpdate = true;
    }
    group.visible = count + clouds > 0;
  }

  function clear() {
    group.visible = false;
    drops.count = 0;
    haze.setDrawRange(0, 0);
    for (const drop of pool) drop.life = 0;
  }
  clear();
  return { group, spray, sprinkle, update, clear };
}
