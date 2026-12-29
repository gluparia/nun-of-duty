import { atmosphere } from "./atmosphere";
import * as T from "three";
import { finish } from "./preparation.js";
import {
  group,
  box,
  beam,
  ball,
  tube,
  faces,
  cross,
  bake,
  rand,
  pick,
  V,
  lights,
  soft,
  glow,
} from "./model";
import { vault } from "./chapel";
const iron = "#14192a",
  stone = "#687584",
  edge = "#87949b";
function tree(g, x, z, k) {
  const t = group(g, x, 0, z, rand(-0.4, 0.4));
  t.scale.set(k * (z > -8 ? 0.35 : 0.75), k, k * 0.49);
  function limb(p, angle, len, r, depth) {
    const end = [
      p[0] + Math.sin(angle) * len,
      p[1] + Math.cos(angle) * len,
      p[2] + rand(-0.52, 0.52) * len,
    ];
    const color = pick(["#252131", "#1c1b2a", "#252536"]);
    beam(t, color, p, end, r, depth ? r * 0.7 : 0, depth > 4 ? 9 : 5);
    if (!depth) return;
    limb(
      end,
      angle + rand(-0.44, 0.44),
      len * rand(0.67, 0.92),
      r * 0.72,
      depth - 1,
    );
    if (depth >= 4 || rand() < 0.77)
      limb(
        end,
        angle + (rand() > 0.5 ? -1 : 1) * rand(0.53, 1.18),
        len * rand(0.48, 0.91),
        r * 0.51,
        depth - 1,
      );
  }
  limb([0, -0.2, 0], rand(-0.12, 0.12), 2.36, 0.59, 7);
  for (let a of [-1, 1])
    limb([0, 2.53, 0], a * rand(0.58, 0.98), 1.32, 0.243, 6);
  for (let i = 0; i < 9; i++)
    beam(
      t,
      "#241f2a",
      [0, 0.85, 0],
      [Math.sin(i * 2) * 1.04, 0, Math.cos(i * 2)],
      0.25,
      0.055,
    );
}
function grave(g, x, z, s, style) {
  const t = group(g, x, 0, z, rand(-0.48, 0.48));
  t.scale.setScalar(s);
  t.rotation.z = rand(-0.085, 0.085);
  const c = pick([stone, "#545d6b", "#727986", "#414c60"]);
  box(t, c, 0, 0.085, 0, 1.16, 0.2, 0.58);
  box(t, edge, 0, 0.22, 0, 1.02, 0.09, 0.47);
  if (style === 0) {
    box(t, c, 0, 0.43, 0, 0.55, 0.38, 0.36);
    box(t, c, 0, 0.66, 0, 0.67, 0.12, 0.44);
    cross(t, c, 0, 1.21, 0, 1.22, 0.68);
    cross(t, edge, 0, 1.21, 0.063, 1.14, 0.68);
  } else {
    box(t, c, 0, 0.75, 0, 0.86, 1, 0.27);
    if (style === 1)
      tube(t, c, 0, 1.2, 0, 0.43, 0.43, 0.27, 20).rotation.x = 1.571;
    else {
      box(t, edge, 0, 1.27, 0, 1, 0.12, 0.39);
      box(t, c, 0, 1.4, 0, 0.73, 0.16, 0.26);
      cross(t, c, 0, 1.69, 0, 0.54);
    }
    cross(t, "#2b3443", 0, 1.035, 0.139, 0.455);
    for (let j = 0; j < 3; j++)
      box(
        t,
        "#3d4858",
        0,
        0.61 - j * 0.075,
        0.14,
        j === 0 ? 0.48 : 0.32,
        0.025,
        0.01,
      );
    for (let a of [-1, 1])
      box(t, edge, 0.368 * a, 0.756, 0.14, 0.04, 0.927, 0.044);
  }
}
function fence(g, x, z, len, angle = 0) {
  const t = group(g, x, 0, z, angle);
  for (let i = 0; i <= len; i += 3) {
    box(t, stone, i, 0.91, 0, 0.56, 1.82, 0.58);
    for (let y of [0.21, 1.56, 1.8]) box(t, edge, i, y, 0, 0.7, 0.13, 0.71);
    tube(t, stone, i, 1.98, 0, 0.41, 0.08, 0.32, 4).rotation.y = 0.785;
  }
  for (let y of [0.34, 1.14]) box(t, iron, len / 2, y, 0, len, 0.064, 0.076);
  for (let i = 0.25; i < len; i += 0.25) {
    let y = 1.48 + 0.124 * Math.cos(i * 2.094);
    box(t, iron, i, y / 2, 0, 0.048, y, 0.048);
    tube(t, iron, i, y, 0, 0.085, 0, 0.25, 4);
  }
}
export function lamp(g, scene, flames, x, z, h) {
  const t = group(g, x, 0, z);
  tube(t, iron, 0, h / 2, 0, 0.066, 0.047, h);
  for (let y of [h - 0.44, h - 0.33, 0.19])
    tube(t, iron, 0, y, 0, 0.134, 0.115, 0.12);
  tube(t, iron, 0, h - 0.33, 0, 0.14, 0.33, 0.18, 4);
  tube(t, "!#ffcb62", 0, h, 0, 0.265, 0.36, 0.54, 4).rotation.y = 0.785;
  for (let i of [-1, 1])
    for (let j of [-1, 1])
      beam(
        t,
        iron,
        [0.19 * i, h - 0.27, 0.19 * j],
        [0.26 * i, h + 0.27, 0.26 * j],
        0.026,
      );
  tube(t, iron, 0, h + 0.39, 0, 0.48, 0.08, 0.28, 4).rotation.y = 0.785;
  ball(t, iron, 0, h + 0.57, 0, 0.084, 0.15, 0.084);
  lights.push(V(x, h, z));
  flames.push(glow(scene, x, h, z + 0.32, 3.65, "#ff7522", 0.85));
  glow(scene, x, h, z + 0.35, 1, "#ffb232");
}
function bouquet(g, x, z) {
  for (let i = 0; i < 7; i++) {
    const a = x + rand(-0.28, 0.28),
      b = z + rand(-0.19, 0.19),
      y = rand(0.22, 0.56);
    beam(g, "#3e7054", [x, 0, z], [a, y, b], 0.013);
    for (const side of [-1, 1])
      ball(
        g,
        "#56824a",
        a + side * 0.076,
        y - 0.112,
        b,
        0.041,
        0.132,
        0.045,
        6,
      ).rotation.z = -side * 0.92;
    for (let j = 0; j < 5; j++) {
      const a1 = j * Math.PI * 0.4;
      ball(
        g,
        j % 2 ? "#a32143" : "#731631",
        a + 0.038 * Math.sin(a1),
        y + 0.038 * Math.cos(a1),
        b,
        0.038,
        0.041,
        0.047,
        6,
      );
    }
    ball(g, "#efa353", a, y, b + 0.045, 0.017);
  }
}
const path = (z) =>
  -(Math.max(0, -z - 5) ** 1.13) * 0.38 + 0.26 * Math.sin(z * 0.8);

function ground(g) {
  box(g, "#354557", 0, -0.11, -12, 80, 0.2, 68);
  for (let z = -1; z > -13.3; z -= 0.48) {
    for (let j = -2; j <= 2; j++) {
      const x = path(z) + j * 0.71 + rand(-0.114, 0.114);
      const slab = tube(
        g,
        pick(["#72798c", "#545c71", "#636c81", "#4a546a"]),
        x,
        0.007 + 0.003 * Math.sin(z * 15 + j),
        z + rand(-0.09, 0.09),
        0.41,
        0.375,
        0.056,
        rand(5, 9) | 0,
      );
      slab.scale.z *= rand(0.59, 0.84);
      slab.rotation.y = rand(-0.36, 0.36);
    }
  }
  grass(g, -13.2, -0.3, 6300);
}

function grass(g, start, end, count) {
  const pts = [],
    idx = [];
  for (let i = 0; i < count; i++) {
    const z = rand(start, end),
      x = rand(-11, 11);
    if (Math.abs(x - path(z)) < rand(1.23, 1.94)) continue;
    if (rand() < 0.14)
      ball(g, pick(["#414957", "#202b39"]), x, 0, z, 0.123, 0.079, 0.106, 5);
    let h = rand(0.05, 0.36);
    for (let j = 0; j < 6; j++) {
      const a = x + rand(-0.15, 0.15),
        b = z + rand(-0.14, 0.14),
        k = pts.length;
      pts.push(
        [a - 0.026, -0.04, b],
        [a + 0.027, -0.04, b],
        [a + rand(-0.118, 0.118), h * rand(0.52, 1.15), b + rand(-0.08, 0.08)],
      );
      idx.push(k, k + 1, k + 2);
    }
  }
  faces(g, "#366069", pts, idx).sways = true;
}

// Continue the foreground and the distant tree line around the camera.
// Keep the additional geometry outside the playable corridor.
function sides(g, scene, flames) {
  fence(g, -8.6, -12.6, 18, -Math.PI / 2);
  vault(g, -11.9, -6.6, 1.14);
  vault(g, 10.6, -5.1, 0.92);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 64; i++) {
      const x = side * rand(15, 31),
        z = rand(-25, 6),
        h = rand(4, 12);
      const tree = group(g, x, 0, z);
      for (let j = 0; j < 4; j++) {
        const r = h * (0.19 - 0.03 * j);
        tube(
          tree,
          pick(["#15223c", "#1d2b48", "#243451"]),
          0,
          h * (0.23 + 0.2 * j),
          0,
          r,
          0,
          h * 0.52,
          6,
        );
      }
    }
    for (let i = 0; i < 12; i++) {
      const x = side * rand(4.6, 7.3),
        z = rand(-5.8, 0.6);
      grave(g, x, z, rand(0.58, 1.04), i % 3);
    }
    tree(g, side * 7.9, -1.77, 1.05);
    lamp(g, scene, flames, side * 6.14, -3.27, 2.74);
    bouquet(g, side * 4.18, -2.68);
    grave(g, side * 4.43, -2.87, 0.87, side > 0 ? 0 : 1);
  }
}
export function yard(scene) {
  const g = group();
  const flames = [],
    banks = [];
  for (let i = 0; i < 125; i++) {
    const x = rand(-41, 41),
      z = rand(-48, -35),
      h = rand(3, 8.6);
    for (let j = 0; j < 6; j++)
      tube(
        g,
        "#19253d",
        x,
        h * (0.17 + j * 0.144),
        z,
        h * (0.16 - j * 0.021),
        0,
        h * (0.31 - j * 0.013),
        7,
      );
  }
  for (let [x, z, s] of [
    [-5.58, -7, 1.18],
    [5.75, -7.4, 1.21],
    [4.7, -16, 0.59],
    [-15, -11, 1.26],
    [11, -17, 1.55],
    [-14, -10, 0.75],
    [7, -14, 0.84],
  ])
    tree(g, x, z, s);
  fence(g, -16.2, -12.8, 9);
  fence(g, -1.7, -13, 18);
  fence(g, 7.8, -12, 15, -1.57);
  for (let i = 0; i < 56; i++) {
    let x = rand(-11, 12),
      z = rand(-12.5, -7.4);
    if (x > 1.38 || x < -0.46 * (-z - 5) - 2.6)
      grave(g, x, z, rand(0.53, 1.02), i % 3);
  }
  for (let [x, z, s, type] of [
    [2.77, -5.6, 1.2, 1],
    [-2.52, -5.2, 1.14, 0],
    [-3.8, -6.7, 0.82, 1],
    [-2.75, -8.2, 1, 2],
    [4.32, -6.1, 0.92, 0],
    [1.81, -9.4, 1.11, 0],
    [-2.64, -3.3, 0.72, 1],
    [2.81, -3.6, 0.68, 0],
  ])
    grave(g, x, z, s, type);
  for (let [x, z, h] of [
    [-4.77, -8.18, 2.82],
    [4.73, -8.6, 3.12],
    [-1.49, -12.67, 2.47],
    [-6.9, -13, 2.57],
  ])
    lamp(g, scene, flames, x, z, h);
  for (let [x, z] of [
    [-2.18, -4.77],
    [2.37, -5.04],
    [1.34, -8.9],
    [-3.1, -7.5],
    [-2.15, -3.1],
  ]) {
    for (let i = 0; i < 4; i++) {
      let a = x + rand(-0.26, 0.26),
        b = z + rand(-0.18, 0.18),
        h = rand(0.1, 0.32);
      tube(g, "#ebcc96", a, h / 2, b, 0.046, 0.043, h);
      ball(g, "!#ffe782", a, h + 0.05, b, 0.027, 0.079, 0.03);
      flames.push(glow(scene, a, h + 0.06, b, 0.62, "#ff6112", 0.85));
    }
    lights.push(V(x, 0.11, z));
  }
  ground(g);
  sides(g, scene, flames);
  // Irregular boughs break up the distant conifers.
  for (let i = 0; i < 92; i++) {
    const x = rand(-44, 44),
      z = rand(-45, -34),
      h = rand(2, 8.2);
    for (let j = 0; j < 5; j++) {
      const bough = tube(
        g,
        "#1a2845",
        x + rand(-0.18, 0.18),
        h * (0.28 + j * 0.15),
        z,
        h * (0.205 - j * 0.029),
        0,
        h * 0.4,
        6,
      );
      bough.rotation.z = rand(-0.18, 0.18);
    }
  }
  for (const [x, z] of [
    [-3.06, -4.8],
    [2.97, -4.88],
    [-1.89, -5.48],
    [2.28, -3.85],
    [-2.03, -3.65],
    [3.87, -5.31],
  ])
    bouquet(g, x, z);
  for (const [x, z] of [
    [-6.21, -5.81],
    [5.42, -5.19],
    [-4.2, -7.6],
    [3.71, -6.8],
    [-1.82, -8.91],
  ]) {
    for (let i = 0; i < 6; i++) {
      const a = rand(0, Math.PI * 2);
      const stem = group(g, x, 0, z, a);
      for (let j = 0; j < 6; j++) {
        const leaf = ball(
          stem,
          j % 2 ? "#3a635a" : "#2c5051",
          0,
          0.09 + j * 0.047,
          0.08 * j,
          0.125 - j * 0.011,
          0.035,
          0.167,
          6,
        );
        leaf.rotation.x = -0.73 + 0.12 * j;
      }
    }
  }
  // Add the rear strip last to preserve the seeded layout in front.
  grass(g, -0.3, 3.4, 1150);
  for (const side of [-1, 1]) {
    grave(g, side * 5.1, 1.1, 0.86, 0);
    grave(g, side * 6.8, 2.7, 0.94, 2);
  }
  const mesh = bake(g);
  scene.add(mesh);
  for (let i = 0; i < 16; i++) {
    const mist = glow(
      scene,
      rand(-12, 12),
      rand(0.23, 1.37),
      rand(-16, -8),
      1,
      "#86b5ef",
      0.21,
    );
    banks.push(mist);
    mist.scale.set(rand(5, 14), rand(1.2, 3.2), 1);
  }
  return {
    cover: finish(corridor(mesh)),
    animate: atmosphere(mesh.material, flames, banks),
  };
}

// Only geometry in the playable corridor can occlude the target.
export function* corridor(mesh) {
  const geometry = new T.BufferGeometry();
  const positions = mesh.geometry.getAttribute("position"),
    index = mesh.geometry.index.array;
  const subset = [];
  for (let i = 0; i < index.length; i += 3) {
    if (i % 12288 === 0) yield;
    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      minZ = Infinity,
      maxZ = -Infinity;
    for (let j = i; j < i + 3; j++) {
      const x = positions.getX(index[j]),
        y = positions.getY(index[j]),
        z = positions.getZ(index[j]);
      minX = Math.min(x, minX);
      maxX = Math.max(x, maxX);
      minY = Math.min(y, minY);
      minZ = Math.min(z, minZ);
      maxZ = Math.max(z, maxZ);
    }
    // Include the near graves and lamp posts along the full crossing.
    const halfWidth = maxZ > -5 ? 7.5 : 4;
    if (
      minX < halfWidth &&
      maxX > -halfWidth &&
      minY < 3 &&
      maxZ > -11 &&
      minZ < 0
    )
      subset.push(index[i], index[i + 1], index[i + 2]);
  }
  geometry.setAttribute("position", positions);
  geometry.boundingSphere = mesh.geometry.boundingSphere.clone();
  geometry.setIndex(subset);
  return new T.Mesh(geometry, mesh.material);
}
export function shadow(scene) {
  const m = new T.Mesh(
    new T.PlaneGeometry(2, 1.45),
    new T.MeshBasicMaterial({
      map: soft,
      transparent: true,
      opacity: 0.96,
      color: "#00000a",
      depthWrite: false,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  scene.add(m);
  return m;
}
