import * as T from "three";
export const V = (...a) => new T.Vector3(...a);
let seed = 778;
export function resetSeed() {
  seed = 778;
  lights.length = 0;
}
export function rand(a = 0, b = 1) {
  seed = (seed * 16807) % 2147483647;
  return a + ((b - a) * seed) / 2147483647;
}
export const pick = (a) => a[Math.floor(rand(0, a.length))];
const cube = new T.BoxGeometry(),
  balls = {},
  tubes = {};
export function group(parent, x = 0, y = 0, z = 0, angle = 0) {
  const g = new T.Group();
  if (parent) parent.add(g);
  g.position.set(x, y, z);
  g.rotation.y = angle;
  return g;
}
function part(g, geo, c, x, y, z, w, h, d) {
  let o = new T.Object3D();
  o.geo = geo;
  o.col = c;
  o.position.set(x, y, z);
  o.scale.set(w, h, d);
  g.add(o);
  return o;
}
export const box = (g, c, x, y, z, w, h, d) =>
  part(g, cube, c, x, y, z, w, h, d);
export function ball(g, c, x, y, z, w, h = w, d = w, n = 8) {
  const geo = (balls[n] ??= new T.SphereGeometry(
    1,
    n,
    Math.max(5, Math.ceil(n * 0.7)),
  ));
  return part(g, geo, c, x, y, z, w, h, d);
}
export function tube(g, c, x, y, z, r, t, h, n = 8) {
  const k = [n, Math.round((t / r) * 30)].join();
  const geo = (tubes[k] ??= new T.CylinderGeometry(
    Math.round((t / r) * 30) / 30,
    1,
    1,
    n,
  ));
  return part(g, geo, c, x, y, z, r, h, r);
}
export function beam(g, c, a, b, r, t = r, n = 7) {
  const dir = V(...b).sub(V(...a)),
    mid = V(...a).addScaledVector(dir, 0.5);
  const o = tube(g, c, ...mid.toArray(), r, t, dir.length(), n);
  o.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize());
  return o;
}
export function faces(g, c, pts, idx) {
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pts.flat(), 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return part(g, geo, c, 0, 0, 0, 1, 1, 1);
}
export function cross(g, c, x, y, z, h, w = 0.62) {
  box(g, c, x, y, z, h * 0.125, h, h * 0.105);
  box(g, c, x, y + h * 0.175, z, h * w, h * 0.125, h * 0.107);
}
export const lights = [];
// Bake moonlight, ground occlusion and lantern falloff into a single batch.
export function bake(
  g,
  tint = [0.61, 0.85, 1.24],
  sunlight = [0.48, 0.88, -0.53],
  flameStrength = 1,
  grainMap,
) {
  g.updateMatrixWorld(true);
  const positions = [],
    colors = [],
    firelight = [],
    uv = [],
    indices = [],
    p = V(),
    n = V(),
    nm = new T.Matrix3(),
    base = new T.Color();
  const sun = V(...sunlight).normalize();
  const sources = flameStrength ? lights : [];
  g.traverse((o) => {
    if (!o.geo) return;
    const { position, normal } = o.geo.attributes,
      offset = positions.length / 3;
    nm.getNormalMatrix(o.matrixWorld);
    const lit = o.col[0] !== "!";
    base.set(lit ? o.col : o.col.slice(1));
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld);
      positions.push(p.x, p.y, p.z);
      uv.push((p.x + 0.57 * p.z) / 3, (p.y + 0.72 * p.z) / 3);
      if (!lit) {
        colors.push(base.r, base.g, base.b);
        firelight.push(base.r * 0.32, base.g * 0.32, base.b * 0.32, 0);
        continue;
      }
      n.fromBufferAttribute(normal, i).applyNormalMatrix(nm);
      const key = Math.max(0, n.dot(sun)),
        fill = Math.max(0, n.z * 0.8 - n.x * 0.45 + n.y * 0.25);
      const ao = 0.52 + 0.48 * Math.min(1, Math.max(0, p.y) * 1.8);
      const f = ao * (0.31 + key * 0.9 + fill * 0.33 + n.y * 0.12);
      let glow = 0;
      for (const light of sources) {
        const d = p.distanceToSquared(light);
        if (d < 10)
          glow +=
            Math.max(0, 1 / (0.36 + d) - 0.096) * (light.y < 1 ? 0.76 : 2.5);
      }
      glow *= flameStrength;
      firelight.push(
        base.r * glow * 2.56,
        base.g * glow * 0.81,
        base.b * glow * 0.135,
        o.sways ? Math.max(0, p.y) : 0,
      );
      colors.push(
        base.r * f * tint[0],
        base.g * f * tint[1],
        base.b * f * tint[2],
      );
    }
    for (const i of o.geo.index.array) indices.push(i + offset);
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  geo.setAttribute("firelight", new T.Float32BufferAttribute(firelight, 4));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  material.map = grainMap ?? makeGrain();
  material.color.setScalar(2.39);
  return new T.Mesh(geo, material);
}
function makeGrain() {
  const grain = canvas(512);
  grain.fillStyle = "#eeeeee";
  grain.fillRect(0, 0, 512, 512);
  for (let n = 16; n <= 512; n *= 2) {
    const b = canvas(n),
      data = b.createImageData(n, n);
    for (let i = 0; i < n * n * 4; i += 4) {
      const value = rand(0, 255);
      data.data.set([value, value, value, 255], i);
    }
    b.putImageData(data, 0, 0);
    grain.globalAlpha = n === 512 ? 0.19 : 0.13;
    grain.drawImage(b.canvas, 0, 0, 512, 512);
  }
  const map = texture(grain);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}
export function canvas(w, h = w) {
  const a = document.createElement("canvas");
  a.width = w;
  a.height = h;
  return a.getContext("2d");
}
export function texture(ctx) {
  const t = new T.CanvasTexture(ctx.canvas);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
const brush = canvas(128),
  grad = brush.createRadialGradient(64, 64, 0, 64, 64, 64);
for (const [k, a] of [
  [0, 1],
  [0.11, 0.7],
  [0.3, 0.35],
  [0.6, 0.11],
  [1, 0],
])
  grad.addColorStop(k, "rgba(255,255,255," + a + ")");
brush.fillStyle = grad;
brush.fillRect(0, 0, 128, 128);
export const soft = texture(brush);
export function glow(g, x, y, z, size, color = "#ff8b32", opacity = 0.7) {
  const o = new T.Sprite(
    new T.SpriteMaterial({
      map: soft,
      blending: T.AdditiveBlending,
      color,
      opacity,
      depthWrite: false,
      fog: false,
    }),
  );
  g.add(o);
  o.position.set(x, y, z);
  o.scale.setScalar(size);
  return o;
}
