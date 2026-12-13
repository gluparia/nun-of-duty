import * as T from "three";
import { canvas, texture, rand } from "./model";
export function sky(scene) {
  const w = 3072,
    h = 1536,
    s = 768,
    c = canvas(w, h);
  const layer = canvas(w, h);
  for (let i = 0; i < 7; i++) {
    const n = 16 * 2 ** i,
      b = canvas(n, n);
    for (let j = 0; j < n * n; j++) {
      b.fillStyle = "hsl(0 0% " + rand(0, 100) + "%)";
      b.fillRect(j % n, Math.floor(j / n), 1, 1);
    }
    layer.globalAlpha = 1 / (i + 1) ** 1.23;
    layer.drawImage(b.canvas, 0, 0, w, h);
  }
  const data = layer.getImageData(0, 0, w, h),
    a = data.data;
  const mx = w / 2 + 0.228 * s,
    my = h / 2 - 0.327 * s,
    r = 0.101 * s;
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
        const v = cloud * 25 + rand(-4, 4);
        a[i] = 240 + v;
        a[i + 1] = 250 + v;
        a[i + 2] = 244 + v;
      } else {
        a[i] = 9 + 76 * haze + light * 0.84 + k;
        a[i + 1] = 15 + 117 * haze + light * 1.32 + k * 1.35;
        a[i + 2] = 41 + 130 * haze + light * 1.68 + k * 1.65;
      }
    }
  c.putImageData(data, 0, 0);
  for (let i = 0; i < 2400; i++) {
    const x = rand(0, w),
      y = rand(0, h / 2);
    c.fillStyle = "rgba(245,250,255," + rand(0.18, 0.92) + ")";
    c.beginPath();
    c.arc(x, y, rand(0.28, 1.25), 0, 7);
    c.fill();
  }
  for (let i = 0; i < 12; i++) {
    c.save();
    c.translate(mx + rand(-170, 120), my + rand(-43, 84));
    c.rotate(rand(-0.55, 0.55));
    let f = rand(0.25, 0.89);
    c.scale(f, f);
    c.fillStyle = "#101a30";
    c.fill(
      new Path2D(
        "M0 6 Q-3 0 -9 2 Q-9 -3 -17 -8 Q-7 -9 -2 -3 L-2 -6 L0 -4 L2 -6 L2 -3 Q9 -10 17 -8 Q10 -4 9 2 Q4 0 0 6",
      ),
    );
    c.restore();
  }
  // Wrap the sky around the view so wide screens never see a backdrop edge.
  const dome = new T.PlaneGeometry(4, 2, 96, 48);
  const points = dome.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const lon = points.getX(i),
      v = points.getY(i);
    const lat = v + 0.5 * v ** 7;
    points.setXYZ(
      i,
      78 * Math.sin(lon) * Math.cos(lat),
      78 * Math.sin(lat),
      -78 * Math.cos(lon) * Math.cos(lat),
    );
  }
  const mesh = new T.Mesh(
    dome,
    new T.MeshBasicMaterial({ map: texture(c), fog: false }),
  );
  mesh.position.y = 1.65;
  scene.add(mesh);
}
