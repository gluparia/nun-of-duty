import * as T from "three";
import { group, box, ball, beam, tube, rand, pick, glow, V } from "./model";
import { bush, column, cypress, pool, arcade } from "./scenery";

const stone = "#d8c39e",
  trim = "#eee1bc",
  wood = "#653925";
const roses = ["#da2957", "#f95463", "#ffae87", "#ffedd1"];
function orangeTree(g, x, z, h) {
  const tree = group(g, x, 0, z);
  tube(tree, wood, 0, h * 0.26, 0, h * 0.053, h * 0.029, h * 0.52);
  for (let i = 0; i < 11; i++) {
    const angle = i * 2.4;
    const radius = rand(0.15, 0.32) * h;
    const y = rand(0.55, 0.87) * h;
    const a = Math.cos(angle) * radius,
      b = Math.sin(angle) * radius;
    beam(tree, wood, [0, h * 0.32, 0], [a, y, b], h * 0.038, h * 0.011);
    const end = group(tree, a, y, b);
    for (let j = 0; j < 9; j++) {
      const t = rand(-0.14, 0.14) * h,
        u = rand(-0.09, 0.11) * h,
        v = rand(-0.14, 0.14) * h;
      const r = h * rand(0.068, 0.121);
      ball(
        end,
        pick(["#285221", "#30682c", "#557b27", "#80a034", "#537d26"]),
        t,
        u,
        v,
        r * 1.38,
        r,
        r * 1.26,
        6,
      );
      if (rand() < 0.5)
        ball(end, "#ff8a19", t, u - r * 0.68, v + r * 0.91, 0.098);
    }
  }
}
function fountain({ scene, g }) {
  const z = -13.98;
  for (const [r, y, h, c] of [
    [2.62, 0.12, 0.24, stone],
    [2.44, 0.39, 0.36, stone],
    [2.55, 0.58, 0.18, trim],
    [2.25, 0.68, 0.04, "!#4baac1"],
  ])
    tube(g, c, 0, y, z, r, r, h, 36);
  for (const y of [1.99, 3.32]) {
    const r = y > 3 ? 0.72 : 1.27;
    tube(g, stone, 0, y - 0.71, z, 0.28, 0.17, 1.41, 14);
    for (const dh of [-0.21, -0.95, -1.15])
      ball(g, trim, 0, y + dh, z, 0.31, 0.22, 0.31);
    tube(g, stone, 0, y, z, r * 0.29, r, 0.51, 24);
    tube(g, trim, 0, y + 0.24, z, r * 1.04, r * 1.04, 0.12, 24);
  }
  tube(g, trim, 0, 3.77, z, 0.14, 0.09, 0.6);
  ball(g, stone, 0, 4.12, z, 0.22);
  pool(scene, 0, z + 0.76, 10, 4.5);
  const geometry = new T.BufferGeometry(),
    points = new T.Float32BufferAttribute(new Float32Array(3 * 960), 3);
  geometry.setAttribute("position", points);
  const spray = new T.Points(
    geometry,
    new T.PointsMaterial({
      color: "#cdf6ff",
      size: 0.051,
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  spray.frustumCulled = false;
  scene.add(spray);
  glow(scene, 0, 0.87, z + 1.6, 3.6, "#91fff8", 0.45);
  return (t) => {
    let n = 0;
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 6,
        low = i < 12;
      for (let j = 0; j < 40; j++) {
        const p = (j / 40 + t * 1.17 + 0.42 * i) % 1;
        const r =
          (low ? 1.26 : 0.72) +
          (low ? 0.87 : 0.42) * p +
          0.022 * Math.sin(i + j);
        const y = (low ? 2.29 : 3.61) + p * (0.54 - (low ? 2.14 : 1.86) * p);
        points.setXYZ(n++, r * Math.sin(a), y, z + r * Math.cos(a));
      }
    }
    points.needsUpdate = true;
  };
}

export function* garden(world) {
  const { scene, g } = world;
  box(g, "#66813c", 0, -0.14, -12, 72, 0.26, 60);
  for (let i = 0; i < 42; i++)
    cypress(g, rand(-23, 23), rand(-23, -17.1), rand(3, 8.4));
  const path = group(g, 0, 0, -17);
  box(path, stone, -1.95, 3.94, 0, 3.84, 0.24, 0.42);
  for (const x of [-3.66, -0.24])
    box(path, stone, x, 1.94, 0, 0.21, 3.88, 0.32);
  for (let i = -4; i <= 4; i++) {
    column(path, i * 3.9, 0, 3.82, 0.3, stone, trim);
    if (i !== 4) arcade(path, i * 3.9 + 1.95, 3.76, 0, 1.95, 0.31, 0.52, trim);
  }
  for (const side of [-1, 1]) {
    // The path widens as it bends around the fountain to the gate.
    box(g, "#719143", side * 8.34, 0.013, -2.05, 11.24, 0.022, 16.1);
    box(g, "#719143", side * 9.3, 0.013, -13.55, 9.32, 0.022, 6.92);
    const wall = -1.95 + side * 9.54;
    box(path, stone, wall, 0.81, -0.1, 15.54, 1.62, 0.22);
    box(path, trim, wall, 1.65, -0.1, 15.54, 0.15, 0.36);
    for (const [x, z, h] of [
      [7.9, -3, 5.72],
      [6.18, -8.3, 5.4],
      [9.2, -11.7, 6.71],
      [4.85, -15.12, 5.9],
    ]) {
      yield;
      orangeTree(g, side * x, z, h);
    }
    for (let j = 0; j < 7; j++)
      cypress(g, side * rand(10, 14), rand(-13, 1), rand(4, 7.2));
    for (let j = 0; j < 4; j++) {
      yield;
      const z = -3.45 - j * 3.36;
      column(g, side * 4.5, z, 3.84, 0.27, stone, trim);
      box(g, wood, side * 5.6, 3.86, z, 3.48, 0.24, 0.24);
      if (j === 3) continue;
      box(g, wood, side * 4.5, 4.04, z - 1.68, 0.29, 0.25, 3.57);
      for (let i = 0; i < 59; i++) {
        const x = side * 4.5 + rand(-0.49, 0.49),
          b = z - rand(0, 3.36);
        ball(
          g,
          pick(["#427227", "#538946", "#93ac3c"]),
          x,
          rand(4.07, 4.34),
          b,
          0.36,
          0.23,
          0.36,
          5,
        );
        if (i % 2 === 0) {
          const length = rand(0.14, 0.58);
          const bloom = ball(
            g,
            pick(["#ac6ac4", "#9251b0", "#cf96e6", "#f3caff"]),
            x,
            4.04 - length * 0.71,
            b,
            0.115,
            length,
            0.14,
            6,
          );
          bloom.rotation.z = rand(-0.35, 0.35);
        }
      }
    }
    for (const [x, z, width] of [
      [3.99, -5.38, 3.22],
      [4.29, -8.05, 4.08],
      [5.8, -12, 2.42],
      [4.14, -2.45, 3.48],
    ]) {
      const b = x * side;
      box(g, stone, b, 0.17, z, width, 0.34, 1.3);
      box(g, trim, b, 0.34, z, width + 0.16, 0.14, 1.45);
      yield;
      bush(g, b, 0.41, z, width, 0.52, 1.13, roses, 84);
      pool(scene, b, z + 0.54, width * 1.93, 2.57);
    }
    for (const z of [-5.43, -8.26]) {
      const x = side * (z < -8 ? 2.04 : 2.32);
      column(g, x, z, 0.95, 0.256, stone, trim);
      tube(g, stone, x, 1.12, z, 0.22, 0.43, 0.43, 14);
      yield;
      bush(g, x, 1.29, z, 0.57, 0.18, 0.47, roses, 18);
    }
    yield;
    bush(g, side * 8.5, 0, -6, 1.2, 1.3, 14, null, 116);
  }
  // Wrap the garden border around the two sides of the entry path.
  for (const side of [-1, 1]) {
    yield;
    bush(g, side * 8.5, 0, 4.4, 1.2, 1.3, 7, null, 50);
    for (let i = 0; i < 10; i++)
      cypress(g, side * rand(9.7, 13), i * 1.22, rand(4.2, 7.6));
  }
  const spray = fountain(world);
  const count = 126;
  const petals = new T.InstancedMesh(
    new T.SphereGeometry(1, 5, 3),
    new T.MeshBasicMaterial({ color: "#ffb6c7" }),
    count,
  );
  scene.add(petals);
  const transform = new T.Object3D();
  transform.scale.copy(V(0.038, 0.014, 0.063));
  petals.frustumCulled = false;
  return (t) => {
    spray(t);
    for (let i = 0; i < count; i++) {
      const k = (i * 0.618 + t * 0.12) % 1;
      transform.position.set(
        Math.sin(42 * i) * 6.5 + Math.sin(t * 1.7 + i) + k * 1.62,
        5 * (1 - k),
        -1.9 - 12 * ((i * 0.751) % 1),
      );
      transform.rotation.set(i + t * 2, t * 1.67 - i, i);
      transform.updateMatrix();
      petals.setMatrixAt(i, transform.matrix);
    }
    petals.instanceMatrix.needsUpdate = true;
  };
}
