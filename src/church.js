import * as T from "three";
import {
  group,
  box,
  tube,
  cross,
  beam,
  ball,
  glow,
  canvas,
  texture,
  rand,
  pick,
} from "./model";
import { chapel } from "./chapel";
import { frontDepth } from "./walk";
import { lamp } from "./yard";
import { arcade, bush, column, cypress, flame, pool } from "./scenery";

const ivory = "#c9b79b",
  sandstone = "#a69885",
  oak = "#58312a",
  brass = "#c28742",
  dark = "#2a1d2d";
export function* front(world) {
  const { g, scene, flames, banks } = world;
  chapel(g, 0, -frontDepth, 0);
  yield;
  for (const side of [-1, 1]) {
    // Low cloister wings frame the same rose window seen from the graves.
    const wall = group(g, side * 4, 0, -14, -0.25 * side);
    box(wall, sandstone, side * 7, 1.5, 0, 14, 3, 0.65);
    box(wall, ivory, side * 7, 2.95, 0, 14, 0.18, 1);
    box(wall, "#884131", side * 7, 3.35, 0, 14, 0.78, 2.8).rotation.x = 0.18;
    for (let i = 0; i < 5; i++) {
      const x = side * (1.42 + i * 2.72);
      column(wall, x - 1.3 * side, 0.58, 2, 0.21, sandstone, ivory);
      arcade(wall, x, 1.75, 0.53, 1.29, 0.23, 0.27, ivory, 0.83);
      box(wall, "#482d3c", x, 0.85, 0.34, 2.42, 1.7, 0.12);
      tube(wall, "#482d3c", x, 1.58, 0.34, 1.19, 1.19, 0.15, 20).rotation.x =
        1.57;
    }
    for (let i = 0; i < 17; i++)
      cypress(g, side * rand(4.2, 18), rand(-23, -14.8), rand(3.1, 8.4));
    for (let i = 0; i < 13; i++)
      cypress(g, side * rand(8.6, 12), -14 + i * 1.23, rand(4, 8));
    box(g, sandstone, side * 8, 0.72, -5, 0.5, 1.44, 17);
    box(g, ivory, side * 8, 1.47, -5, 0.77, 0.16, 17);
    for (const [x, z, h] of [
      [4.88, -11.6, 6.2],
      [6.9, -8.3, 5.5],
      [5.6, -3.5, 7.2],
    ])
      cypress(g, x * side, z, h);
    for (const [x, z, w] of [
      [3.85, -5.28, 2.55],
      [4.38, -8.13, 3.77],
      [5, -2.37, 3.95],
    ]) {
      box(g, sandstone, side * x, 0.34, z, w, 0.68, 0.8);
      for (let dx = -w / 2 + 0.28; dx < w / 2; dx += 0.54)
        box(g, "#887666", side * x + dx, 0.39, z + 0.4, 0.44, 0.29, 0.02);
      for (const y of [0.14, 0.65])
        box(g, ivory, side * x, y, z, w + 0.09, 0.13, 0.92);
      bush(
        g,
        side * x,
        0.67,
        z,
        w,
        0.33,
        0.7,
        ["#e44e37", "#c62349", "#fff3cf"],
        46,
      );
      pool(scene, side * x, z, w * 2.2, 3);
    }
    for (const [x, z] of [
      [2.52, -5.26],
      [2.1, -8.38],
      [4.12, -3.33],
    ]) {
      const pier = group(g, side * x, 0, z);
      box(pier, sandstone, 0, 0.48, 0, 0.58, 0.96, 0.58);
      for (const y of [0.12, 0.88, 1.01])
        box(pier, ivory, 0, y, 0, 0.71, 0.11, 0.71);
      tube(pier, ivory, 0, 1.23, 0, 0.12, 0.35, 0.37);
      tube(pier, brass, 0, 1.4, 0, 0.37, 0.37, 0.08, 12);
      cross(pier, dark, 0, 0.54, 0.295, 0.39);
      flame(world, side * x, 1.61, z, 1);
    }
    lamp(g, scene, flames, side * 3.93, -5.24, 2.84);
    lamp(g, scene, flames, side * 2.78, -10.87, 2.34);
    pool(scene, side * 3.93, -4.56, 1.45, 4.9, "#ffa859", 0.31);
    for (let i = 0; i < 4; i++) {
      const fog = glow(
        scene,
        side * rand(2, 10),
        rand(0.45, 1.2),
        rand(-12, -7),
        1,
        "#ffc59b",
        0.17,
      );
      fog.scale.set(11, 1.8, 1);
      banks.push(fog);
    }
  }
  glow(scene, 0, 6.25, -frontDepth + 0.6, 6, "#ff9626", 0.36);
  glow(scene, 8, 5, -13, 18, "#ff973c", 0.38);
}

function* glass() {
  const c = canvas(512);
  c.translate(256, 256);
  c.fillStyle = "#160e26";
  c.fillRect(-256, -256, 512, 512);
  c.lineWidth = 3;
  c.strokeStyle = "#201831";
  const lapis = ["#3997de", "#1e3eaf", "#9460e0", "#61d9fa"];
  const ruby = ["#f33a64", "#ff9161", "#bf164e", "#ffd565"];
  function petal(x, y, r, h, color) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, r, h, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  }
  for (let i = 0; i < 24; i++) {
    c.rotate(Math.PI / 12);
    for (let j = 0; j < 9; j++) {
      const y = 41 + j * 24;
      petal(0, y, y * 0.13, 14, pick(j % 3 ? lapis : ruby));
    }
  }
  for (let i = 0; i < 12; i++) {
    c.rotate(Math.PI / 6);
    petal(0, 132, 32, 87, "#ffde93");
    petal(0, 132, 26, 79, pick(lapis));
    petal(0, 160, 21, 32, pick(ruby));
    petal(0, 163, 9, 18, "#ffeda1");
    for (const side of [-1, 1]) petal(side * 9, 115, 9, 19, pick(lapis));
    petal(0, 84, 9, 18, "#ffd578");
  }
  petal(0, 0, 61, 61, "#ffbb68");
  petal(0, 0, 49, 49, "#a41b4f");
  petal(0, 0, 34, 34, "#ffe67d");
  petal(0, 0, 17, 17, "#fffddb");
  const data = c.getImageData(0, 0, 512, 512);
  for (let i = 0; i < data.data.length; i += 4) {
    if (i % 65536 === 0) yield;
    const f = rand(0.74, 1.26);
    for (let j = 0; j < 3; j++) data.data[i + j] *= f;
  }
  c.putImageData(data, 0, 0);
  return new T.MeshBasicMaterial({ map: texture(c), side: T.DoubleSide });
}

function shaft(scene, side, z) {
  // Feather both sides of each ray. Narrow, warm shafts run diagonally
  // from the clerestory down to the nave floor.
  const c = canvas(64, 128);
  for (let x = 0; x < 64; x++) {
    const a = Math.sin((x * Math.PI) / 64) ** 2;
    const paint = c.createLinearGradient(0, 0, 0, 128);
    paint.addColorStop(0, "rgba(255,247,201," + 0.4 * a + ")");
    paint.addColorStop(1, "rgba(255,205,122,0)");
    c.fillStyle = paint;
    c.fillRect(x, 0, 1, 128);
  }
  const geo = new T.PlaneGeometry(1, 1);
  const p = geo.attributes.position;
  p.setXYZ(0, side * 6.8, 8, z - 0.6);
  p.setXYZ(1, side * 7.4, 8, z + 0.6);
  p.setXYZ(2, -side * 4, 0, z - 0.9);
  p.setXYZ(3, -side * 2, 0, z + 2.7);
  const mesh = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      map: texture(c),
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  scene.add(mesh);
  return mesh;
}

export function* nave(world) {
  const { g, scene } = world;
  const glassMat = yield* glass();
  const columns = "#97826d",
    stone = "#705d58",
    vault = "#342b3a";
  const rays = [];
  box(g, stone, 0, 7, -21, 18, 14, 0.7);
  box(g, vault, 0, 12, -8, 18, 0.45, 30);
  const rose = new T.Mesh(new T.CircleGeometry(2.63, 64), glassMat);
  rose.position.set(0, 7.25, -20.15);
  scene.add(rose);
  for (const [r, z, c] of [
    [2.98, -20.48, ivory],
    [2.81, -20.35, dark],
    [2.71, -20.25, brass],
  ])
    tube(g, c, 0, 7.25, z, r, r, 0.16, 48).rotation.x = 1.571;
  glow(scene, 0, 7.25, -19.8, 11, "#d08bff", 0.47);
  for (const side of [-1, 1]) {
    // Continue each aisle past the camera. Leave the entry door clear.
    box(g, stone, side * 7.6, 6, -8.5, 0.4, 12, 28);
    box(g, stone, side * 5, 6, 5.3, 5.2, 12, 0.4);
    for (let i = -1; i < 6; i++) {
      yield;
      const z = -1.5 - i * 3.77;
      column(g, side * 3.84, z, 6.4, 0.44, columns, sandstone);
      column(g, side * 7.12, z, 7.8, 0.36, columns, sandstone);
      for (const dx of [-0.4, 0.4])
        column(g, side * (3.84 + dx), z, 6.27, 0.142, sandstone, ivory);
      if (i === 5) continue;
      const aisle = group(g, side * 3.84, 0, z - 1.885, Math.PI / 2);
      arcade(aisle, 0, 6.15, 0, 1.89, 0.31, 0.56, ivory, 1.8);
      const wall = group(g, side * 7.28, 0, z - 1.885, (-side * Math.PI) / 2);
      if (side === 1 && i === 2) {
        for (const s of [-1, 1])
          column(wall, s * 1.39, 0.22, 3.51, 0.16, columns, ivory);
        box(wall, ivory, 0, 3.5, 0.23, 3.23, 0.27, 0.33);
        arcade(wall, 0, 3.62, 0.18, 1.35, 0.24, 0.28, sandstone);
        cross(wall, brass, 0, 4.2, 0.22, 0.91);
        glow(scene, 6.8, 3.44, z - 1.885, 3.4, "#ffda86", 0.36);
        continue;
      }
      arcade(wall, 0, 6.4, 0.04, 1.22, 0.18, 0.28, sandstone, 1.5);
      const panel = new T.Mesh(new T.PlaneGeometry(2.38, 4.7), glassMat);
      panel.rotation.y = (-side * Math.PI) / 2;
      panel.position.set(7.25 * side, 4.84, z - 1.885);
      scene.add(panel);
      for (let j = -1; j <= 1; j++)
        box(wall, brass, j * 0.62, 4.89, 0.19, 0.045, 4.77, 0.05);
      for (const y of [2.5, 4.12, 5.67, 7.18])
        box(wall, dark, 0, y, 0.16, 2.5, 0.063, 0.13);
      if (side > 0 && i >= 0 && i < 4) rays.push(shaft(scene, side, z - 2.1));
      box(g, vault, side * 3.84, 10.6, z - 1.9, 0.41, 2.8, 3.86);
      if (side > 0) {
        arcade(g, 0, 6.27, z, 3.82, 0.34, 0.4, sandstone, 1.31);
        for (const a of [-1, 1])
          beam(g, brass, [a * 3.84, 6.25, z], [0, 11.2, z - 1.87], 0.082);
      }
    }
    for (let j = 0; j < 9; j++) {
      if (j === 5) continue;
      const z = -3.2 - j * 1.51,
        x = side * (j % 3 === 1 ? 2.94 : 2.91);
      for (let dx of [-0.82, 0.82]) {
        box(g, oak, x + dx, 0.43, z, 0.116, 0.85, 0.57);
        ball(g, brass, x + dx, 0.91, z + 0.14, 0.085);
      }
      box(g, "#683828", x, 0.43, z, 1.82, 0.11, 0.54);
      box(g, oak, x, 0.68, z + 0.22, 1.8, 0.56, 0.1).rotation.x = 0.13;
      for (const y of [0.51, 0.96])
        box(g, "#9b5933", x, y, z + 0.26, 1.88, 0.085, 0.128);
      for (let i = -1; i < 2; i++)
        cross(g, brass, x + i * 0.49, 0.71, z + 0.3, 0.27);
    }
    for (const z of [-4.18, -8.9, -13.38]) {
      yield;
      const x = side * 2.05;
      tube(g, brass, x, 0.63, z, 0.087, 0.04, 1.24);
      tube(g, brass, x, 1.22, z, 0.22, 0.3, 0.086);
      flame(world, x, 1.51, z);
      pool(scene, x, z + 0.56, 1.24, 4.3, "#ff741c", 0.47);
    }
    box(g, "#892031", side * 3.81, 5.66, -20, 1.14, 7, 0.09);
    cross(g, "#ffbd56", side * 3.81, 5.15, -19.91, 1.64);
    for (let i = 0; i < 4; i++) {
      const x = side * (1 + i * 0.46);
      flame(world, x, 1.65, -16.94, 1.3);
    }
    glow(scene, side * 2.05, 1.91, -16.7, 6, "#ff8525", 0.52);
  }
  for (let i = 0; i < 4; i++)
    box(g, sandstone, 0, 0.1 + i * 0.17, -17.24 - i * 0.32, 7.14, 0.18, 4.7);
  box(g, oak, 0, 1.01, -17.49, 5.4, 0.77, 1.08);
  box(g, ivory, 0, 1.42, -17.49, 5.7, 0.14, 1.18);
  box(g, "#9f1b31", 0, 1.05, -16.92, 1.46, 0.85, 0.1);
  cross(g, brass, 0, 1.02, -16.84, 0.62);
  cross(g, dark, 0, 3.35, -17.38, 4.12);
  cross(g, "!#ffc864", 0, 3.35, -17.16, 3.94);
  glow(scene, 0, 4.13, -16.94, 7, "#ffc557", 0.5);
  {
    const z = -8.84;
    beam(g, brass, [0, 11.5, z], [0, 7.26, z], 0.026);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      const x = 1.16 * Math.cos(a),
        b = z + 1.16 * Math.sin(a);
      beam(
        g,
        brass,
        [x, 5.83, b],
        [
          1.16 * Math.cos(a + Math.PI / 6),
          5.83,
          z + 1.16 * Math.sin(a + Math.PI / 6),
        ],
        0.059,
      );
      if (i % 3 === 0) beam(g, brass, [x, 5.83, b], [0, 7.26, z], 0.028);
      flame(world, x, 6.07, b, 0.87);
    }
  }
  return (t) =>
    rays.forEach(
      (m, i) => (m.material.opacity = 0.82 + 0.18 * Math.sin(0.66 * t + i)),
    );
}
