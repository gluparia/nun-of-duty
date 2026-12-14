import * as T from "three";
import { canvas, glow, soft, texture } from "./model.js";

// Keep the bright centre small, with tapered rays and a much softer pool
// of light at the feet. No full-screen flash or post-processing pass.
function sunburst() {
  const c = canvas(512);
  c.translate(256, 256);
  for (let i = 0; i < 48; i++) {
    const length = i % 12 === 0 ? 254 : 73 + 143 * ((i * 0.618) % 1);
    const width = i % 6 === 0 ? 9 : 2.5;
    const fade = c.createLinearGradient(0, 0, length, 0);
    fade.addColorStop(0, "#fff");
    fade.addColorStop(0.23, "#ffec94bf");
    fade.addColorStop(1, "#ffad2d00");
    c.fillStyle = fade;
    c.beginPath();
    c.moveTo(0, -width);
    c.lineTo(length, 0);
    c.lineTo(0, width);
    c.fill();
    c.rotate(Math.PI / 24);
  }
  return texture(c);
}

const additive = {
  transparent: true,
  blending: T.AdditiveBlending,
  depthWrite: false,
  fog: false,
};
export function createRadiance() {
  const group = new T.Group();
  const flare = glow(group, 0, 1, 0, 1, "#fff9bf");
  const beams = glow(group, 0, 1, 0, 1, "#ffda75");
  beams.material.map = sunburst();
  const light = glow(group, 0, 1, 0, 1, "#ff9e24");
  const ring = new T.Mesh(
    new T.RingGeometry(0.19, 0.202, 48),
    new T.MeshBasicMaterial({
      ...additive,
      color: 0xffca43,
      side: T.DoubleSide,
    }),
  );
  ring.position.y = 1.88;
  const pool = new T.Mesh(
    new T.PlaneGeometry(6, 5),
    new T.MeshBasicMaterial({ ...additive, map: soft, color: 0xffae30 }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.061;
  group.add(ring, pool);
  const count = 480;
  const geometry = new T.BufferGeometry();
  const positions = new T.Float32BufferAttribute(
    new Float32Array(count * 3),
    3,
  );
  const colors = new T.Float32BufferAttribute(new Float32Array(count * 3), 3);
  geometry.setAttribute("position", positions);
  geometry.setAttribute("color", colors);
  const flecks = new T.Points(
    geometry,
    new T.PointsMaterial({
      ...additive,
      vertexColors: true,
      map: soft,
      size: 0.083,
    }),
  );
  flecks.frustumCulled = false;
  group.add(flecks);
  // One particle pool is reused for both small ricochets and the final burst.
  const seeds = Array.from({ length: count }, (_, i) => {
    const angle = i * 2.399963;
    const speed = 0.7 + Math.random() ** 2 * 6.4;
    return {
      x: Math.cos(angle) * speed,
      y: Math.sin(angle) * speed,
      z: Math.random() * 3 - 1.5,
      h: Math.random() * 1.98,
      life: 0.43 + Math.random() * 0.65,
    };
  });
  let age = 0,
    death = false;
  const clear = () => {
    group.visible = false;
  };
  clear();
  function start(point, fatal) {
    death = fatal;
    age = 0;
    group.position.copy(point);
    group.visible = true;
    light.visible = ring.visible = pool.visible = fatal;
    geometry.setDrawRange(0, fatal ? count : 24);
    flare.position.y = beams.position.y = fatal ? 1 : 0;
    update(0);
  }
  function update(dt) {
    if (!group.visible) return;
    age += dt;
    const t = death ? age : age * 4.2;
    if (t >= 1.1) {
      clear();
      return;
    }
    const fading = Math.exp(-4.4 * t),
      radius = death ? 1 : 0.115;
    beams.scale.setScalar(radius * (1.8 + 3.3 * (1 - fading)));
    beams.material.opacity = Math.min(1, 2 * fading);
    flare.scale.set(radius * 2.3, radius * 2.9, 1);
    flare.material.opacity = 2.9 * fading;
    light.scale.set(4.3, 4.9, 1);
    light.material.opacity = 1.65 * fading;
    pool.material.opacity = 2.2 * fading;
    ring.scale.setScalar(1 + t * 1.35);
    ring.material.opacity = Math.max(0, 1 - t * 1.95);
    const spread = (1 - Math.exp(-3.3 * t)) * radius * 0.33;
    for (let i = 0; i < geometry.drawRange.count; i++) {
      const p = seeds[i];
      const y =
        (death ? p.h : 0) + p.y * spread + radius * (0.82 * t - 1.65 * t * t);
      const value =
        Math.max(0, 1 - t / p.life) * (1.28 + 0.6 * Math.sin(i + t * 32));
      positions.setXYZ(i, p.x * spread, death ? Math.abs(y) : y, p.z * spread);
      colors.setXYZ(i, value * 2, value * 0.94, value * 0.21);
    }
    positions.needsUpdate = colors.needsUpdate = true;
  }
  return { group, start, update, clear };
}
