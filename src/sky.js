import * as T from "three";
import { canvas, texture, rand } from "./model";
export function sky(scene) {
  const w = 3072,
    h = 1536,
    s = 768,
    c = canvas(w, h);
  for (let i = 0; i < 7; i++) {
    const n = 16 * 2 ** i,
      b = canvas(n, n);
    const noise = b.createImageData(n, n);
    for (let j = 0; j < noise.data.length; j += 4) {
      const gray = rand(0, 255);
      noise.data[j] = noise.data[j + 1] = noise.data[j + 2] = gray;
      noise.data[j + 3] = 255;
    }
    b.putImageData(noise, 0, 0);
    c.globalAlpha = 1 / (i + 1) ** 1.23;
    c.drawImage(b.canvas, 0, 0, w, h);
  }
  const data = c.getImageData(0, 0, w, h),
    a = data.data;
  const mx = w / 2 + 0.228 * s,
    my = h / 2 - 0.365 * s,
    r = 0.112 * s;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (x + y * w) * 4,
        d = Math.hypot(x - mx, y - my) / r;
      const haze =
        Math.max(0, Math.min(1, 1 - (h / 2 - y) / (s * 0.535))) ** 1.8;
      const cloud = Math.max(-0.5, Math.min(1, (a[i] - 124) / 42));
      const light =
        Math.exp(-d * 0.78) * 160 + Math.exp(-Math.abs(d - 1) * 6) * 43;
      const k = cloud * (16 + light * 0.27);
      if (d < 1) {
        const v = cloud * 39 + rand(-4, 4) - d ** 3 * 14;
        a[i] = 240 + v;
        a[i + 1] = 250 + v;
        a[i + 2] = 244 + v;
      } else {
        a[i] = 11 + 136 * haze + light * 0.84 + k;
        a[i + 1] = 16 + 118 * haze + light * 1.32 + k * 1.35;
        a[i + 2] = 46 + 159 * haze + light * 1.68 + k * 1.65;
      }
    }
  c.globalAlpha = 1;
  c.putImageData(data, 0, 0);
  // Lunar seas and crater rims, clipped to the disc.
  c.save();
  c.beginPath();
  c.arc(mx, my, r, 0, 2 * Math.PI);
  c.clip();
  for (let i = 0; i < 125; i++) {
    const x = mx + rand(-r, r),
      y = my + rand(-r, r),
      radius = rand(1, 15) * (i < 12 ? 1.9 : 0.64);
    c.fillStyle = "rgba(69,110,157,0.082)";
    c.beginPath();
    c.arc(x, y, radius, 0, 2 * Math.PI);
    c.fill();
    c.strokeStyle = "rgba(255,255,244,0.38)";
    c.beginPath();
    c.arc(x, y, radius, 0.5, 2.92);
    c.stroke();
  }
  c.restore();
  for (let i = 0; i < 3700; i++) {
    const x = rand(0, w),
      y = rand(0, h / 2);
    c.fillStyle = "rgba(245,250,255," + rand(0.18, 0.92) + ")";
    c.beginPath();
    c.arc(x, y, rand(0.28, 1.25), 0, 7);
    c.fill();
  }
  // Layers of serrated ridgelines recede behind the three-dimensional pines.
  for (const [index, color] of ["#405584", "#354c76", "#263c62"].entries()) {
    c.beginPath();
    c.moveTo(0, h);
    let roughness = 0;
    for (let x = 0; x <= w; x += 2) {
      roughness = roughness * 0.93 + rand(-4, 4);
      const peak =
        Math.abs(Math.sin(x * 0.008 + index * 4)) * 72 +
        23 * Math.sin(x * 0.021 + index * 2);
      c.lineTo(x, h / 2 - 116 + index * 46 - peak + roughness);
    }
    c.lineTo(w, h);
    const ridge = c.createLinearGradient(0, h / 2 - 197 + index * 46, 0, h / 2);
    ridge.addColorStop(0, color);
    ridge.addColorStop(1, "#7d99bf");
    c.globalAlpha = 0.78;
    c.fillStyle = ridge;
    c.fill();
  }
  const dome = panorama(scene, c);
  return { dome, animate: flock(scene) };
}

// A full turn covers the corners of wide screens even at maximum yaw.
// Reflect the outer sky so the sun and moon keep their size and position.
export function panorama(scene, c) {
  const dome = new T.PlaneGeometry(2 * Math.PI, 2, 144, 48);
  const points = dome.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const lon = points.getX(i),
      v = points.getY(i);
    dome.attributes.uv.setX(i, 0.5 + lon / 4);
    const lat = v + 0.5 * v ** 7;
    points.setXYZ(
      i,
      78 * Math.sin(lon) * Math.cos(lat),
      78 * Math.sin(lat),
      -78 * Math.cos(lon) * Math.cos(lat),
    );
  }
  const map = texture(c);
  map.wrapS = T.MirroredRepeatWrapping;
  const mesh = new T.Mesh(dome, new T.MeshBasicMaterial({ map, fog: false }));
  mesh.position.y = 1.65;
  scene.add(mesh);
  return mesh;
}

// A single animated silhouette batch. The outer wing folds on the upstroke.
export function flock(scene) {
  const count = 11;
  const geometry = new T.BufferGeometry();
  const points = new T.BufferAttribute(new Float32Array(count * 16 * 3), 3);
  const indices = [];
  for (let i = 0; i < count * 2; i++) {
    const k = i * 8;
    for (let j = 1; j < 7; j++) indices.push(k, k + j, k + j + 1);
  }
  geometry.setIndex(indices);
  geometry.setAttribute("position", points);
  const flock = new T.Mesh(
    geometry,
    new T.MeshBasicMaterial({
      color: "#090f21",
      side: T.DoubleSide,
      fog: false,
    }),
  );
  flock.frustumCulled = false;
  scene.add(flock);
  return (time) => {
    let n = 0;
    for (let i = 0; i < count; i++) {
      const phase = time * (0.34 + i * 0.009) + i * 2.4;
      const x = 12 + (9 + i * 0.62) * Math.sin(phase);
      const y =
        21 + 3.7 * Math.cos(phase * 2 + i) + 1.25 * Math.sin(phase * 3.2);
      const z = -51 + 5 * Math.cos(phase);
      const size = 0.53 + 0.21 * Math.sin(i * 4.2);
      const flap = Math.sin(time * (12 + i * 0.51) + i);
      for (const side of [-1, 1]) {
        const vertex = (u, v) =>
          points.setXYZ(
            n++,
            x + side * size * u,
            y + size * (v + side * u * 0.24 * Math.cos(phase)),
            z,
          );
        vertex(0, 0.08);
        vertex(0.11, 0.29);
        vertex(0.18, 0.08);
        vertex(0.65, 0.28 + flap * 0.41);
        vertex(1.16, 0.19 + flap * 0.79);
        vertex(0.67, -0.13 + flap * 0.45);
        vertex(0.31, -0.16 + flap * 0.19);
        vertex(0, -0.41);
      }
    }
    points.needsUpdate = true;
  };
}
