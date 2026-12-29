import * as T from "three";
import {
  canvas,
  texture,
  rand,
  pick,
  group,
  box,
  ball,
  faces,
  beam,
  tube,
  glow,
  lights,
  V,
  soft,
} from "./model";
import { panorama, flock } from "./sky";

const skies = {
  front: ["#3e4677", "#cf8394", "#ffbd75", "#ffe396", 0.55, 0.23, "#86556b"],
  garden: ["#1476b3", "#63c1e9", "#ddf8fc", "#fffbcb", -0.57, 0.62, "#497e8a"],
  town: ["#191d53", "#754a94", "#ef7180", "#ffc477", -0.26, 0.22, "#413356"],
};

export function* landscape(scene, id) {
  const [zenith, middle, horizon, light, sx, sy, ridge] = skies[id];
  const c = canvas(2048, 1024);
  const sky = c.createLinearGradient(0, 40, 0, 515);
  sky.addColorStop(0, zenith);
  sky.addColorStop(0.55, middle);
  sky.addColorStop(0.89, horizon);
  sky.addColorStop(1, light);
  c.fillStyle = sky;
  c.fillRect(0, 0, 2048, 1024);
  const sunX = 1024 + sx * 512,
    sunY = 512 - sy * 512;
  const glare = c.createRadialGradient(sunX, sunY, 8, sunX, sunY, 310);
  glare.addColorStop(0, "#fffedb");
  glare.addColorStop(0.2, light + "9c");
  glare.addColorStop(1, light + "00");
  c.fillStyle = glare;
  c.fillRect(0, 0, 2048, 600);
  for (let i = 0; i < 100; i++) {
    if (i % 8 === 0) yield;
    const x = rand(0, 2048),
      y = rand(28, 476);
    for (let j = 0; j < 14; j++) {
      c.globalAlpha = rand(0.022, 0.1);
      c.fillStyle = j < 9 ? "#fffaf3" : horizon;
      c.beginPath();
      c.ellipse(
        x + rand(-72, 72),
        y + rand(-8, 8),
        rand(8, 66),
        rand(2, id === "garden" ? 22 : 8),
        -0.053,
        0,
        Math.PI * 2,
      );
      c.fill();
    }
  }
  c.globalAlpha = 1;
  c.fillStyle = "#fffde0";
  c.beginPath();
  c.arc(sunX, sunY, 35, 0, Math.PI * 2);
  c.fill();
  for (let layer = 0; layer < 4; layer++) {
    yield;
    c.beginPath();
    c.moveTo(0, 1024);
    let noise = 0;
    for (let x = 0; x <= 2048; x++) {
      noise = noise * 0.96 + rand(-2.1, 2.1);
      c.lineTo(
        x,
        424 +
          layer * 26 +
          noise +
          21 * Math.sin(x * 0.012 + layer * 6.8) +
          9 * Math.sin(x * 0.041 + layer),
      );
    }
    c.lineTo(2048, 1024);
    c.globalAlpha = 0.42 + 0.13 * layer;
    c.fillStyle = ridge;
    c.fill();
  }
  const dome = panorama(scene, c);
  const birds = flock(scene);
  return {
    dome,
    animate(t) {
      birds(t * 0.69);
      dome.rotation.y = Math.sin(t * 0.034) * 0.021;
    },
  };
}

// Fit one non-repeating floor to the playable corridor. Mortar, worn edges,
// pools of light and directional shadows are painted in world coordinates.
export function* paving(scene, id) {
  const nave = id === "nave",
    garden = id === "garden",
    town = id === "town";
  const c = canvas(1536);
  c.translate(768, 1248);
  c.scale(48, 48);
  c.fillStyle = town ? "#553d50" : nave ? "#322636" : "#81726b";
  c.fillRect(-16, -26, 32, 32);
  const w = nave ? 0.92 : town ? 0.53 : 1.04,
    h = nave ? w : town ? 0.3 : 0.64;
  const color = town ? [309, 11, 37] : garden ? [36, 36, 69] : [20, 18, 56];
  for (let i = 0; i < 32 / h; i++) {
    if (i % 4 === 0) yield;
    for (let j = -1; j < 32 / w; j++) {
      const x = -16 + w * (j + (nave ? 0 : (i % 2) / 2)),
        z = -26 + h * i;
      const [hue, sat, value] = color;
      const l = nave ? ((i + j) % 2 === 0 ? 57 : 33) : value;
      c.fillStyle = "hsl(" + hue + " " + sat + "% " + (l + rand(-5, 5)) + "%)";
      c.fillRect(x, z, w - 0.014, h - 0.016);
      c.fillStyle = "#fff4ca30";
      c.fillRect(x, z, w - 0.024, 0.032);
      c.fillStyle = "#19112136";
      c.fillRect(x, z + h - 0.053, w - 0.017, 0.038);
    }
  }
  yield;
  if (nave) {
    for (const [width, color] of [
      [3, "#4a1426"],
      [2.88, "#a96843"],
      [2.81, "#631426"],
      [2.51, "#bc7346"],
      [2.46, "#881d2a"],
    ]) {
      c.fillStyle = color;
      c.fillRect(-width / 2, -25, width, 32);
    }
    c.fillStyle = "#da994a";
    for (let x of [-1.33, 1.33])
      for (let z = -24; z < 2; z += 0.33) {
        c.save();
        c.translate(x, z);
        c.rotate(0.78);
        c.fillRect(-0.049, -0.049, 0.098, 0.098);
        c.restore();
      }
  }
  const wash = c.createLinearGradient(0, -17, 0, 0);
  wash.addColorStop(0, nave ? "#3f263b90" : "#ffe3ab22");
  wash.addColorStop(
    1,
    nave
      ? "#1010229a"
      : town
        ? "#151634a8"
        : garden
          ? "#143c5040"
          : "#38234b93",
  );
  c.fillStyle = wash;
  c.fillRect(-16, -26, 32, 32);
  c.save();
  c.transform(1, 0, -0.78, 1, 0, 0);
  for (let i = -18; i < 1; i += 3.6) {
    c.fillStyle = nave ? "#14112183" : town ? "#26193856" : "#25214245";
    c.fillRect(-32, i, 62, 0.39);
    if (nave)
      for (let j = 0; j < 6; j++) {
        c.fillStyle = ["#ffb7594a", "#7296ff58", "#e5629363"][j % 3];
        c.fillRect(-14 + j * 1.45, i + 0.49, 1.36, 0.95);
      }
  }
  c.restore();
  // Read back the canvas once. Process 16 rows at a time in seed order.
  yield;
  const image = c.getImageData(0, 0, 1536, 1536);
  const pixels = image.data;
  const strip = 1536 * 16 * 4;
  for (let row = 0; row < pixels.length; row += strip) {
    yield;
    for (let i = row; i < row + strip; i += 4) {
      const v = rand(-9, 9);
      pixels[i] += v;
      pixels[i + 1] += v;
      pixels[i + 2] += v;
    }
  }
  yield;
  c.putImageData(image, 0, 0);
  const map = texture(c);
  map.anisotropy = 4;
  const floor = new T.Mesh(
    new T.PlaneGeometry(32, 32),
    new T.MeshBasicMaterial({ map }),
  );
  floor.position.set(0, 0, -10);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
}

// A contact shadow or colored reflection on the stone floor.
export function pool(scene, x, z, w, d, color = "#140f1b", opacity = 0.88) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(w, d),
    new T.MeshBasicMaterial({
      map: soft,
      color,
      opacity,
      transparent: true,
      depthWrite: false,
      blending: color === "#140f1b" ? T.NormalBlending : T.AdditiveBlending,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.018, z);
  scene.add(mesh);
  return mesh;
}

export function column(g, x, z, height, r, stone, trim) {
  tube(g, stone, x, height / 2, z, r, r * 0.81, height, 12);
  for (const invert of [false, true]) {
    for (const [y, thickness, width] of [
      [0.13, 0.26, 1.52],
      [0.31, 0.12, 1.33],
      [0.43, 0.11, 1.13],
    ])
      tube(
        g,
        trim,
        x,
        invert ? height - y : y,
        z,
        r * width,
        r * width,
        thickness,
        8,
      );
  }
}

// Extruded masonry around an opening, with individual voussoirs.
export function arcade(g, x, y, z, r, thickness, depth, c, stretch = 1) {
  for (let i = 0; i < 19; i++) {
    const a = ((i + 0.5) * Math.PI) / 19;
    const p = group(g, x + Math.cos(a) * r, y + Math.sin(a) * r * stretch, z);
    p.rotation.z = Math.atan2(Math.sin(a), Math.cos(a) * stretch);
    box(
      p,
      i === 9 ? "#ccc1a8" : c,
      0,
      0,
      0,
      thickness * (i === 9 ? 1.4 : 1),
      (r + thickness / 2) *
        0.171 *
        Math.hypot(Math.sin(a), Math.cos(a) * stretch),
      depth,
    );
  }
}

export function cypress(g, x, z, h) {
  tube(g, "#46333a", x, h * 0.25, z, 0.16, 0.095, h * 0.5);
  for (let j = 0; j < 6; j++) {
    const width = h * (0.093 - j * 0.009);
    ball(
      g,
      pick(["#1a4941", "#244837", "#34543c"]),
      x + rand(-0.06, 0.06),
      h * (0.32 + j * 0.102),
      z,
      width,
      h * 0.2,
      width,
      7,
    );
  }
}

export function flame(world, x, y, z, size = 1) {
  const { g, scene, flames } = world;
  tube(
    g,
    "#efd392",
    x,
    y - 0.12 * size,
    z,
    0.05 * size,
    0.048 * size,
    0.24 * size,
  );
  ball(
    g,
    "!#ffffad",
    x,
    y + 0.05 * size,
    z,
    0.03 * size,
    0.071 * size,
    0.03 * size,
    6,
  );
  flames.push(glow(scene, x, y + 0.04, z + 0.04, size * 1.38, "#ff8923", 0.87));
  lights.push(V(x, y + 0.04, z));
}

export function bush(g, x, y, z, w, h, depth, blooms, n = 90) {
  box(g, "#354d2e", x, y + h * 0.41, z, w * 0.92, h * 0.82, depth * 0.91);
  const leaves = [],
    indices = [];
  for (let i = 0; i < n; i++) {
    const a = rand(-0.5, 0.5),
      b = rand(-0.5, 0.5);
    const px = x + a * w,
      pz = z + b * depth;
    const py = y + h * (1 - rand(0, 0.38) * (Math.abs(a) + Math.abs(b)));
    const color = pick(["#274522", "#365b25", "#648136", "#82943a"]);
    const radius = rand(0.11, 0.21);
    ball(g, color, px, py, pz, radius, radius * 0.85, radius, 5);
    for (let k = 0; k < 9; k++) {
      const phase = 2.4 * k + i,
        ux = Math.cos(phase),
        uz = Math.sin(phase);
      const cx = px + ux * radius,
        cy = py + Math.cos(k + i) * 0.11,
        cz = pz + uz * radius;
      const offset = leaves.length;
      leaves.push(
        [cx, cy, cz],
        [cx + ux * 0.09 - uz * 0.051, cy + 0.06, cz + uz * 0.09 + ux * 0.051],
        [cx + ux * 0.17, cy + 0.12, cz + uz * 0.17],
        [cx + ux * 0.07 + uz * 0.043, cy + 0.09, cz + uz * 0.07 - ux * 0.043],
      );
      indices.push(
        offset,
        offset + 1,
        offset + 2,
        offset,
        offset + 2,
        offset + 3,
      );
    }
    if (blooms && rand() < 0.51) {
      const flower = pick(blooms);
      beam(g, "#66832b", [px, py, pz], [px, py + 0.25, pz], 0.018);
      for (let j = 0; j < 5; j++) {
        const a = j * Math.PI * 0.4;
        const cx = px + 0.05 * Math.sin(a),
          cy = py + 0.22 + 0.045 * Math.cos(a);
        const petal = ball(
          g,
          flower,
          cx,
          cy,
          pz + 0.12,
          0.044,
          0.069,
          0.054,
          4,
        );
        petal.rotation.z = -a;
      }
      ball(g, "#ffd469", px, py + 0.22, pz + 0.14, 0.036, 0.033, 0.046, 5);
    }
  }
  faces(g, "#789337", leaves, indices);
}
