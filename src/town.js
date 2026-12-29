import {
  group,
  box,
  tube,
  beam,
  ball,
  pick,
  rand,
  glow,
  faces,
  lights,
  V,
  cross,
} from "./model";
import { pool, bush, arcade, column } from "./scenery";
import { lamp } from "./yard";

const trim = "#f4cb95",
  wood = "#462629",
  tile = "#913b2d",
  iron = "#25192c";
function house(g, width, floors) {
  const h = 3.03 * floors;
  const stucco = pick([
    "#ac543b",
    "#e69b5f",
    "#dbab84",
    "#d38451",
    "#956858",
    "#b8a888",
  ]);
  const shutter = pick(["#25444a", "#41283a", "#335450"]);
  box(g, stucco, 0, h / 2, -2.12, width, h, 4.24);
  for (let j = 0; j <= floors; j++)
    box(g, trim, 0, 0.1 + j * 3.03, 0, width + 0.02, 0.144, 0.27);
  for (let i = 0; i < 12; i++)
    box(g, trim, -width / 2 + 0.15, 0.19 + i * 0.43, 0, 0.36, 0.39, 0.19);
  for (let i = 0; i < 2; i++) {
    const s = i === 0 ? 1 : -1;
    box(
      g,
      tile,
      0,
      h + 0.51,
      -2.12 + 1.22 * s,
      width + 0.18,
      0.18,
      2.8,
    ).rotation.x = s * 0.41;
  }
  for (let x = -width / 2; x <= width / 2; x += 0.25)
    beam(g, "#b65434", [x, h + 0.04, 0.35], [x, h + 1.03, -2.2], 0.072);
  box(g, stucco, 0.92, h + 1.19, -1.1, 0.57, 1.71, 0.52);
  box(g, trim, 0.92, h + 2.05, -1.1, 0.71, 0.18, 0.71);
  for (let j = 0; j < floors; j++) {
    const y = j * 3.03 + 1.55;
    for (let s of [-1, 1]) {
      const x = s * width * 0.23;
      box(g, trim, x, y, 0.04, 1.3, 1.97, 0.12);
      box(g, wood, x, y, 0.12, 1.1, 1.81, 0.09);
      box(
        g,
        rand() < 0.67 ? "!#ffbd66" : "#30293a",
        x,
        y,
        0.18,
        0.92,
        1.69,
        0.04,
      );
      box(g, wood, x, y, 0.21, 0.07, 1.83, 0.07);
      for (let v of [-0.41, 0.18])
        box(g, wood, x, y + v, 0.21, 0.98, 0.065, 0.07);
      box(g, trim, x, y - 0.91, 0.21, 1.34, 0.12, 0.36);
      if (j === 0) continue;
      for (let side of [-1, 1]) {
        box(g, shutter, x + 0.82 * side, y, 0.12, 0.42, 1.83, 0.12);
        for (let k = 0; k < 7; k++)
          box(
            g,
            iron,
            x + side * 0.82,
            y - 0.73 + k * 0.24,
            0.19,
            0.35,
            0.04,
            0.05,
          );
      }
    }
    if (j === 1) {
      box(g, trim, 0, y - 1, 0.47, width * 0.82, 0.21, 1.05);
      for (let x = -width * 0.4; x < width * 0.41; x += 0.19)
        box(g, iron, x, y - 0.54, 0.96, 0.036, 0.87, 0.04);
      box(g, iron, 0, y - 0.1, 0.96, width * 0.84, 0.06, 0.065);
    }
  }
  const stripe = pick(["#992e3d", "#277069", "#c35835"]);
  for (let i = 0; i < 13; i++) {
    const x = ((i - 6) * width) / 13;
    const c = i % 2 ? trim : stripe;
    box(g, c, x, 2.87, 0.71, width / 13, 0.08, 1.42).rotation.x = 0.32;
    box(g, c, x, 2.56, 1.37, width / 13, 0.26, 0.05);
  }
}

function clockTower(g) {
  const tower = group(g, -3.5, 0, -23.62);
  box(tower, "#c58a5c", 0, 6, 0, 3.27, 12, 3.27);
  for (let y of [6.1, 9.38, 11.87, 12.22])
    box(tower, trim, 0, y, 0, 3.64, 0.26, 3.64);
  for (let i of [-1, 0, 1]) {
    box(tower, iron, i * 0.93, 10.56, 1.66, 0.61, 1.48, 0.09);
    tube(
      tower,
      iron,
      i * 0.93,
      11.26,
      1.66,
      0.305,
      0.305,
      0.09,
      12,
    ).rotation.x = 1.57;
  }
  tube(tower, "#593336", 0, 7.77, 1.66, 1.29, 1.29, 0.18, 40).rotation.x = 1.57;
  tube(tower, "!#ffd679", 0, 7.77, 1.77, 1.14, 1.14, 0.13, 40).rotation.x =
    1.57;
  for (let i = 0; i < 12; i++) {
    const marks = group(tower, 0, 7.77, 1.85);
    marks.rotation.z = (i * Math.PI) / 6;
    box(marks, iron, 0, 0.92, 0, 0.088, 0.21, 0.08);
  }
  beam(tower, iron, [0, 7.77, 1.9], [0, 8.6, 1.9], 0.046);
  beam(tower, iron, [0, 7.77, 1.9], [-0.32, 7.27, 1.9], 0.069);
  tube(tower, "#28535c", 0, 14, 0, 2.53, 0.18, 3.53, 4).rotation.y =
    Math.PI / 4;
  cross(tower, trim, 0, 16.16, 0, 1.54);
}

export function* town({ scene, g, flames }) {
  clockTower(g);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      yield;
      const houseGroup = group(
        g,
        side * (6.32 + i * 0.42),
        0,
        0.39 - i * 5.41,
        -side * 1.48,
      );
      house(houseGroup, 5.47, 2 + (i % 2));
    }
    for (let i = 0; i < 2; i++)
      house(
        group(g, side * (5.54 + i * 5.53), 0, -20.6 + 0.43 * i, -side * 0.07),
        5.52,
        2 + i,
      );
    column(g, side * 2.58, -16, 3.55, 0.58, "#d2865e", trim);
    box(g, "#c68766", side * 4.95, 1.65, -16.3, 4.78, 3.3, 0.84);
    box(g, trim, side * 4.95, 3.29, -16.3, 4.78, 0.21, 0.98);
    for (let j = 0; j < 7; j++) {
      for (let k = 0; k < 4; k++)
        box(
          g,
          pick(["#a56b54", "#bd7757", "#ad6961"]),
          side * (3.48 + k * 0.94 + (j % 2) * 0.44),
          0.28 + j * 0.43,
          -15.85,
          0.91,
          0.41,
          0.08,
        );
    }
    for (const [x, z] of [
      [3.75, -5.46],
      [4.32, -8.45],
      [5.04, -2.7],
    ]) {
      box(g, wood, side * x, 0.37, z, 2.14, 0.74, 1.05);
      for (let i = 0; i < 4; i++)
        box(
          g,
          "#b5663d",
          side * x,
          0.13 + i * 0.19,
          z + 0.54,
          2.16,
          0.155,
          0.08,
        );
      for (const a of [-1, 1])
        box(g, iron, side * x + a * 0.85, 0.42, z + 0.61, 0.112, 0.87, 0.1);
      bush(
        g,
        side * x,
        0.69,
        z,
        2,
        0.45,
        0.82,
        ["#e94237", "#ffb743", "#d24263"],
        41,
      );
      pool(scene, x * side, z, 5.2, 4);
    }
    for (const [x, z] of [
      [2.24, -5.43],
      [2.16, -8.36],
      [3.33, -2.87],
    ]) {
      tube(g, "#a1593e", side * x, 0.46, z, 0.39, 0.51, 0.88, 14);
      for (const y of [0.16, 0.65, 0.85])
        tube(
          g,
          iron,
          side * x,
          y,
          z,
          0.429 + y * 0.14,
          0.429 + y * 0.14,
          0.079,
          14,
        );
      tube(g, "#c27a48", side * x, 0.89, z, 0.48, 0.48, 0.07, 14);
      for (let k = -2; k <= 2; k++) {
        const dz = k * 0.15;
        box(
          g,
          wood,
          side * x,
          0.926,
          z + dz,
          2 * Math.sqrt(0.22 - dz * dz),
          0.01,
          0.013,
        );
      }
      pool(scene, side * x, z, 2.92, 2.4);
    }
    for (const [x, z] of [
      [3.1, -5.81],
      [4.75, -11.31],
      [5.63, -2.39],
    ]) {
      lamp(g, scene, flames, side * x, z, 3.32);
      pool(scene, side * x, z + 0.85, 1.65, 6.24, "#ff852b", 0.68);
      pool(scene, side * x, z + 0.29, 4.91, 3.7, "#ff842b", 0.42);
    }
  }
  arcade(g, 0, 3.39, -16.12, 2.55, 0.67, 0.9, trim);
  box(g, trim, 0, 3.61, -15.97, 4.87, 0.35, 0.88);
  cross(g, trim, 0, 6.84, -16.1, 1.82);
  // The trees and stone crosses beyond the gate foreshadow the cemetery.
  box(g, "#353145", 0, -0.14, -31, 17, 0.22, 11);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 14; i++) {
      yield;
      const x = side * rand(1.75, 5.9),
        z = rand(-35, -23);
      const h = rand(2.4, 6.22);
      for (let j = 0; j < 4; j++)
        tube(
          g,
          "#242746",
          x,
          h * (0.19 + j * 0.211),
          z,
          h * (0.18 - 0.03 * j),
          0,
          h * 0.53,
          6,
        );
    }
    for (let i = 0; i < 4; i++)
      cross(g, "#3e3845", side * rand(1.21, 2.59), 0.95, -19 - 1.4 * i, 2);
    lamp(g, scene, flames, side * 2.24, -22.64, 2.84);
  }
  // Lines of bulbs across the street dip under their own weight.
  for (let row = 0; row < 4; row++) {
    yield;
    const z = -5.82 - row * 4.11;
    const point = (x) => [
      x,
      4.26 + row * 1.64 + 0.045 * x * x,
      z + x * (row % 2 ? 0.21 : -0.12),
    ];
    for (let x = -7; x < 7; x += 0.7) {
      const [a, y, b] = point(x);
      beam(g, iron, point(x), point(x + 0.7), 0.022);
      tube(g, iron, x, y - 0.094, b, 0.022, 0.022, 0.2);
      ball(g, "!#ffea94", a, y - 0.24, b, 0.081, 0.108, 0.081, 6);
      if (row < 2)
        flames.push(glow(scene, x, y - 0.23, b, 0.94, "#ff982e", 0.73));
      if (Math.abs(x) > 5) lights.push(V(x, y - 0.2, b));
      if (row === 2 || row === 3)
        faces(
          g,
          pick(["#ac2139", "#ffd24e", "#347b78"]),
          [point(x), point(x + 0.65), [a + 0.33, y - 0.73, b]],
          [0, 1, 2],
        );
    }
  }
  // Continue the street behind the player at the widest viewing angles.
  for (const side of [-1, 1])
    house(group(g, side * 5.9, 0, 5.8, -side * 1.48), 5.47, 3);
}
