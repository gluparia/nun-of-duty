import {
  group,
  box,
  ball,
  tube,
  beam,
  faces,
  cross,
  rand,
  pick,
} from "./model";
const wall = "#526077",
  trim = "#8590a0",
  slate = "#21293d",
  dark = "#121828",
  fire = "!#ffac42";
function arch(parent, x, y, z, w, h, door = false) {
  const g = group(parent, x, y, z);
  g.scale.set(w, h, w);
  for (const [s, c, d] of [
    [1.26, trim, 0],
    [1.14, slate, 0.04],
    [1, door ? "#492d2c" : fire, 0.08],
  ]) {
    box(g, c, 0, 0.34, d, s, 0.68, 0.1);
    faces(
      g,
      c,
      [
        [-s / 2, 0.68, d + 0.05],
        [s / 2, 0.68, d + 0.05],
        [0, 0.68 + s * 0.32, d + 0.05],
      ],
      [0, 1, 2],
    );
  }
  if (door) {
    for (let j = -5; j <= 5; j++)
      box(g, slate, j * 0.09, 0.39, 0.15, 0.01, 0.76, 0.01);
    for (let y of [0.18, 0.59]) box(g, dark, 0, y, 0.165, 1, 0.04, 0.02);
    for (let a of [-1, 1])
      ball(g, "#ffc061", a * 0.08, 0.39, 0.18, 0.038, 0.022, 0.03);
  } else {
    box(g, slate, 0, 0.47, 0.16, 0.072, 0.96, 0.04);
    for (let y of [0.21, 0.42, 0.64]) box(g, slate, 0, y, 0.16, 1, 0.023, 0.04);
  }
}
function pinnacle(g, x, y, z, r, h) {
  box(g, wall, x, y + h * 0.28, z, r, h * 0.56, r);
  box(g, trim, x, y + h * 0.55, z, r * 1.16, r * 0.2, r * 1.16);
  tube(g, slate, x, y + h * 0.78, z, r * 0.83, 0, h * 0.47, 4).rotation.y =
    0.785;
}

// Small family vaults face inward from beyond the side railings.
export function vault(root, x, z, scale) {
  const g = group(root, x, 0, z, Math.atan2(-x, -z));
  g.scale.setScalar(scale);
  box(g, wall, 0, 1.52, -1.1, 3.85, 3.04, 2.2);
  for (const y of [0.19, 0.4, 2.78, 3.06])
    box(g, trim, 0, y, -1.1, 4.12, 0.16, 2.53);
  faces(
    g,
    wall,
    [
      [-2, 3, 0.02],
      [2, 3, 0.02],
      [0, 4.35, 0.02],
    ],
    [0, 1, 2],
  );
  for (const side of [-1, 1]) {
    box(g, slate, side * 1.03, 3.72, -1.1, 2.65, 0.18, 2.84).rotation.z =
      -side * 0.59;
    box(g, trim, side * 1.03, 3.72, 0.34, 2.65, 0.13, 0.12).rotation.z =
      -side * 0.59;
    box(g, wall, side * 1.78, 1.6, 0.15, 0.38, 3.1, 0.48);
    pinnacle(g, side * 1.78, 3.1, 0.15, 0.32, 1.23);
    arch(g, side * 1.04, 1.1, 0.03, 0.36, 1.42);
  }
  arch(g, 0, 0.38, 0.1, 1.02, 2.35, true);
  tube(g, trim, 0, 3.39, 0.1, 0.3, 0.3, 0.1, 16).rotation.x = Math.PI / 2;
  tube(g, fire, 0, 3.39, 0.18, 0.22, 0.22, 0.1, 16).rotation.x = Math.PI / 2;
  cross(g, slate, 0, 3.34, 0.25, 0.6, 0.44);
  cross(g, trim, 0, 4.77, -0.24, 1.13);
}
export function chapel(root, x = -7.25, z = -19.6, turn = 0.32) {
  const g = group(root, x, 0, z, turn);
  box(g, wall, 0, 2.85, -5, 8, 5.7, 10);
  for (let z of [0, -10])
    faces(
      g,
      wall,
      [
        [-4, 5.69, z],
        [4, 5.69, z],
        [0, 9, z],
      ],
      [0, 1, 2],
    );
  for (let i = 0; i < 25; i++) {
    let y = 0.2 + i * 0.348,
      b = Math.min(4, (4 * (8.9 - y)) / 3.3);
    for (let x = -b + 0.5; x < b - 0.43; x += 0.93)
      if (rand() < 0.56)
        box(
          g,
          pick(["#46536a", "#56677c", "#627086"]),
          x + rand(-0.08, 0.08),
          y,
          0.009,
          0.89,
          0.32,
          0.04,
        );
  }
  for (let side of [-1, 1]) {
    const roof = box(g, slate, side * 2.09, 7.32, -5, 5.6, 0.24, 10.94);
    roof.rotation.z = -side * 0.7;
    for (let z = -10.4; z < 0.6; z += 0.64)
      box(
        g,
        z > 0.03 ? trim : "#394359",
        side * 2.09,
        7.39,
        z,
        5.7,
        0.18,
        0.13,
      ).rotation.z = roof.rotation.z;
    for (let x of [2.9, 3.84]) {
      box(g, wall, side * x, 3.16, 0.25, 0.44, 6.32, 0.76);
      for (let y of [0.45, 2.8, 5.8])
        box(g, trim, side * x, y, 0.26, 0.63, 0.22, 0.94);
      pinnacle(g, side * x, 6.18, 0.24, 0.48, 1.69);
    }
    arch(g, side * 2.14, 1.74, 0.12, 0.63, 2.96);
  }
  for (let z = -1; z > -10; z -= 2.4) {
    const side = group(g, 4, 0, z, Math.PI / 2);
    arch(side, 0, 1.37, 0, 1.12, 3.74);
    box(side, wall, 1.1, 2.9, 0.17, 0.4, 5.8, 0.54);
  }
  box(g, trim, 0, 0.44, 0, 8.5, 0.36, 1.2);
  for (let i = 0; i < 5; i++)
    box(
      g,
      wall,
      0,
      0.08 + i * 0.16,
      1.98 - i * 0.38,
      4.4 - i * 0.24,
      0.16,
      0.45,
    );
  arch(g, 0, 0.78, 0.22, 2.36, 3.58, true);
  for (let a of [-1, 1]) {
    for (let i = 0; i < 3; i++)
      tube(
        g,
        i === 1 ? wall : trim,
        a * (1.24 + i * 0.155),
        1.93,
        0.53,
        0.095,
        0.095,
        2.41,
      );
    box(g, trim, a * 0.89, 3.95, 0.45, 2.45, 0.24, 0.44).rotation.z = -a * 0.74;
  }
  const rose = group(g, 0, 6.25, 0.17);
  for (let [r, z, c] of [
    [1.34, 0, trim],
    [1.23, 0.06, slate],
    [1.07, 0.12, fire],
    [0.39, 0.21, slate],
    [0.28, 0.26, "!#ffdc74"],
  ])
    tube(rose, c, 0, 0, z, r, r, 0.12, 32).rotation.x = 1.571;
  for (let i = 0; i < 12; i++) {
    const s = group(rose);
    s.rotation.z = (i * Math.PI) / 6;
    box(s, slate, 0, 0.7, 0.2, 0.075, 0.83, 0.05);
    beam(s, slate, [0, 0.69, 0.21], [0.51, 0.9, 0.21], 0.034);
    beam(s, slate, [0, 0.69, 0.21], [-0.51, 0.9, 0.21], 0.034);
  }
  cross(g, trim, 0, 9.58, 0, 1.41);
  const tower = group(g, -3.2, 0, -4);
  box(tower, wall, 0, 5, -0.1, 3, 10, 3);
  for (let y of [7.6, 9.83, 10.18])
    box(tower, trim, 0, y, -0.1, 3.41, 0.21, 3.41);
  for (let x of [-1.33, 1.33])
    for (let z of [-1.43, 1.23]) pinnacle(tower, x, 10.28, z, 0.46, 1.87);
  for (let i = 0; i < 4; i++) {
    let face = group(tower, 0, 0, -0.1, (i * Math.PI) / 2);
    for (let x of [-0.5, 0.5]) arch(face, x, 7.95, 1.51, 0.68, 1.52);
  }
  tube(tower, slate, 0, 12.26, -0.1, 2.09, 0.04, 4.26, 4).rotation.y = 0.785;
  cross(tower, trim, 0, 14.74, -0.1, 1.32);
}
