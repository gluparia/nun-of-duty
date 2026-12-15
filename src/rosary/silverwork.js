import * as T from "three";
import {
  sculpture,
  crucifix,
  tau,
  silver,
  iron,
  recess,
  bronze,
  gold,
  walnut,
  enamel,
} from "./geometry.js";

// Raised strands, chased leaves and a dark cut underneath the metal.
function scroll(m, x, y, z, sign, scale) {
  const path = [
    [0, -0.124],
    [0.086, -0.096],
    [0.147, 0.052],
    [0.247, 0.121],
    [0.346, 0.071],
    [0.353, -0.026],
    [0.278, -0.052],
    [0.258, 0.004],
    [0.303, 0.029],
  ].map(([u, v]) => [x, y + v * scale * sign, z + u * scale]);
  m.cord(recess, 0.016 * scale, path, 16, 4);
  m.cord(
    gold,
    0.0115 * scale,
    path.map(([a, b, c]) => [a - 0.012, b, c]),
    16,
    5,
  );
  m.oval(
    bronze,
    x - 0.006,
    y + 0.013 * sign * scale,
    z + 0.088 * scale,
    0.015,
    0.031 * scale,
    0.075 * scale,
    -1.08 * sign,
  );
  m.oval(
    gold,
    x - 0.005,
    y - 0.089 * sign * scale,
    z + 0.195 * scale,
    0.015,
    0.02 * scale,
    0.063 * scale,
    0.49 * sign,
  );
}

function tracery(m) {
  // The long panel is a continuous, solid casting.
  m.block(iron, 0, 0.145, -2.045, 0.475, 0.46, 2.81, 0.096);
  m.block(silver, 0, 0.334, -2.056, 0.31, 0.128, 2.82, 0.043);
  m.block(recess, 0, -0.105, -1.94, 0.282, 0.146, 2.55, 0.053);
  m.block(bronze, 0, -0.168, -1.96, 0.235, 0.044, 2.41, 0.018);
  m.block(iron, 0, 0.23, -3.413, 0.48, 0.47, 0.146, 0.036);
  m.block(gold, 0, 0.182, -3.323, 0.482, 0.475, 0.045, 0.02);
  m.block(iron, 0, 0.449, -3.247, 0.112, 0.138, 0.245, 0.032);
  m.block(gold, 0, 0.51, -3.188, 0.06, 0.04, 0.103, 0.015);
  m.block(recess, 0, 0.398, -2, 0.139, 0.015, 2.2, 0.006);
  for (const side of [-1, 1]) {
    m.block(gold, 0.155 * side, 0.374, -2.02, 0.033, 0.033, 2.61, 0.012);
    m.block(bronze, 0.225 * side, 0.027, -2.03, 0.036, 0.034, 2.58, 0.01);
  }
  for (let i = 0; i < 6; i++) {
    const z = -3.268 + i * 0.395;
    scroll(m, -0.238, 0.154, z, i % 2 === 0 ? 1 : -1, 1);
    m.oval(gold, -0.25, 0.153, z, 0.022);
  }
  m.block(iron, 0, 0.21, -0.717, 0.596, 0.62, 0.25, 0.082);
  m.block(bronze, 0, 0.207, -0.835, 0.575, 0.616, 0.048, 0.023);
  m.block(silver, 0, 0.463, -0.024, 0.431, 0.184, 1.43, 0.045);
  for (const side of [-1, 1]) {
    m.block(gold, side * 0.213, 0.495, -0.018, 0.029, 0.036, 1.392, 0.012);
    m.block(recess, side * 0.088, 0.554, 0.07, 0.054, 0.012, 0.89, 0.005);
  }
  m.block(iron, 0, -0.434, -0.042, 0.369, 0.18, 1.54, 0.05);
  m.block(gold, -0.183, -0.437, -0.023, 0.015, 0.032, 1.37, 0.007);
  m.cord(iron, 0.115, [
    [0, 0.15, -0.76],
    [0, -0.25, -0.81],
    [0, -0.43, -0.62],
    [0, -0.44, -0.25],
  ]);
  m.cord(
    bronze,
    0.043,
    [
      [0, -0.46, -0.32],
      [0, -0.93, -0.17],
      [0, -1.08, 0.22],
      [0, -0.94, 0.57],
      [0, -0.53, 0.72],
    ],
    20,
    8,
  );
}

function crest(m) {
  m.loft(iron, [
    [0.44, 0.01],
    [0.45, 0.404],
    [0.495, 0.461],
    [0.59, 0.472],
    [0.74, 0.42],
    [0.92, 0.374, 0.394, -0.02],
    [1.17, 0.309, 0.36, -0.15],
    [1.26, 0.26, 0.305, -0.255],
    [1.29, 0.01, 0.01, -0.27],
  ]);
  m.ring(gold, 0.528, 0.464, 0.024);
  m.ring(bronze, 0.61, 0.47, 0.012);
  m.ring(silver, 0.653, 0.449, 0.015);
  m.block(iron, 0, 0.398, 0.612, 0.391, 0.263, 0.389, 0.051);
  m.block(silver, 0, 0.423, 0.796, 0.153, 0.18, 0.408, 0.05, 0.12);
  m.block(iron, 0, 0.537, 1.009, 0.195, 0.33, 0.17, 0.04, 0.49);
  m.block(silver, 0, 0.681, 1.074, 0.18, 0.101, 0.17, 0.025);
  for (let i = 0; i < 5; i++)
    m.block(recess, 0, 0.73, 1.014 + i * 0.03, 0.15, 0.013, 0.01, 0.004);

  m.loft(walnut, [
    [0.485, 0.08, 0.12, -0.25],
    [0.71, 0.225, 0.27, -0.33],
    [0.98, 0.265, 0.395, -0.52],
    [1.255, 0.244, 0.471, -0.682],
    [1.392, 0.219, 0.38, -0.847],
    [1.496, 0.125, 0.184, -1.19],
    [1.504, 0.01, 0.01, -1.2],
  ]);
  m.cord(iron, 0.085, [
    [-0.1, -0.43, 0.395],
    [-0.291, -0.315, 0.714],
    [-0.287, -0.207, 0.976],
    [-0.125, -0.195, 1.237],
    [0.001, -0.17, 1.294],
    [0.204, -0.191, 1.158],
  ]);
  m.cord(gold, 0.018, [
    [-0.166, -0.462, 0.395],
    [-0.35, -0.339, 0.714],
    [-0.334, -0.255, 0.976],
    [-0.163, -0.223, 1.265],
    [0.001, -0.209, 1.36],
    [0.204, -0.214, 1.202],
  ]);
  m.oval(bronze, -0.379, -0.219, 0.72, 0.034, 0.079, 0.079);
  m.oval(gold, -0.404, -0.213, 0.72, 0.017, 0.043, 0.043);
  m.oval(iron, 0, -0.018, 1.065, 0.397, 0.371, 0.214, -0.774);
  for (const side of [-1, 1]) {
    m.cord(gold, 0.016, [
      [0.389 * side, 0.141, 0.73],
      [0.376 * side, 0.208, 0.838],
      [0.346 * side, 0.136, 1.041],
      [0.344 * side, -0.029, 1.22],
      [0.266 * side, -0.121, 1.309],
    ]);
    m.cord(bronze, 0.021, [
      [0.382 * side, -0.173, 0.876],
      [0.38 * side, -0.031, 0.937],
      [0.391 * side, 0.083, 0.88],
      [0.409 * side, 0.006, 0.805],
      [0.408 * side, -0.056, 0.832],
    ]);
    m.oval(gold, 0.385 * side, -0.026, 0.985, 0.031);
  }

  // Diamond of garnet enamel on a sloped silver escutcheon.
  const tilt = -0.774;
  for (const [r, d, finish] of [
    [0.391, 0, iron],
    [0.347, 0.028, gold],
    [0.311, 0.046, recess],
    [0.275, 0.052, enamel],
  ]) {
    const plaque = new T.CylinderGeometry(r, r * 0.96, 0.064, 4).rotateX(
      Math.PI / 2,
    );
    m.add(
      plaque,
      finish,
      0,
      0.124 - Math.sin(tilt) * d,
      1.222 + Math.cos(tilt) * d,
      tilt,
    );
  }
  crucifix(m, gold, 0, 0.195, 1.293, 0.219, tilt);
}

export function ornament() {
  const m = sculpture();
  tracery(m);
  crest(m);
  return m.finish();
}

// This decorative band turns with the six beats in the existing HUD.
export function rosette() {
  const m = sculpture();
  m.loft(
    iron,
    [
      [-0.611, 0.02],
      [-0.61, 0.39],
      [-0.551, 0.466],
      [-0.481, 0.49],
      [-0.32, 0.49],
      [-0.229, 0.49],
      [0.128, 0.49],
      [0.264, 0.49],
      [0.298, 0.49],
      [0.367, 0.477],
      [0.401, 0.45],
      [0.44, 0.423],
      [0.441, 0.01],
    ],
    72,
    (a, z) =>
      1 -
      Math.pow(Math.max(0, Math.cos(6 * a)), 2) *
        0.152 *
        T.MathUtils.smoothstep(z, -0.441, -0.219) *
        (1 - T.MathUtils.smoothstep(z, 0.095, 0.293)),
  );
  m.ring(silver, -0.487, 0.49, 0.013);
  m.ring(bronze, -0.413, 0.49, 0.016);
  m.ring(gold, 0.305, 0.482, 0.026);
  m.ring(recess, 0.373, 0.473, 0.015);
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) * tau) / 6;
    const at = (u, z, r = 0.491) => [
      Math.cos(a + u) * r,
      Math.sin(a + u) * r,
      z,
    ];
    const path = [
      at(0, -0.357),
      at(-0.074, -0.21),
      at(0.047, 0.046),
      at(0, 0.223),
    ];
    m.cord(bronze, 0.017, path, 10);
    m.cord(
      gold,
      0.011,
      [
        at(0.03, -0.32),
        at(0.12, -0.184),
        at(0.014, -0.03),
        at(-0.12, 0.073),
        at(0, 0.224),
      ],
      12,
    );
    m.oval(gold, ...at(0, 0.229), 0.026);
  }
  return m.finish();
}
