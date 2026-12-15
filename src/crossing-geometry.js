import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Build closed cross-sections in metres. Each row describes height, width
// radius, depth radius, then left, right and scanline in the costume atlas.
// The near half carries the portrait. The far half wraps the edge fabric.
const tau = 2 * Math.PI;
const bell = (x) => Math.exp(-x * x);
export function volume(rows, detail, sides = 24) {
  const positions = [],
    uv = [],
    colors = [],
    indices = [];
  function ring(row) {
    const [height, width, depth, u0 = 0, u1 = 0, v = 0, cx = 0, cz = 0] = row;
    const offset = positions.length / 3;
    for (let i = 0; i < sides; i++) {
      const a = (tau * i) / sides,
        across = Math.sin(a),
        front = Math.cos(a);
      const x = width * across + cx;
      const p = new T.Vector3(x, height, depth * front + cz);
      detail?.(p, across, front, a);
      positions.push(p.x, p.y, p.z);
      const sample =
        front >= 0 ? across : Math.sign(across) * (1 + 0.12 * front);
      uv.push((u0 + u1 + sample * (u1 - u0)) / (2 * 1254), 1 - v / 1254);
      const tint = 1 + 0.35 * Math.min(0, front);
      colors.push(tint, tint, tint);
      if (offset) {
        const j = offset + i,
          k = offset + ((i + 1) % sides);
        indices.push(j - sides, k - sides, j, j, k - sides, k);
      }
    }
  }
  for (let i = 0; i < rows.length; i++) {
    if (i) {
      const a = rows[i - 1],
        b = rows[i],
        n = Math.ceil((b[0] - a[0]) / 0.035);
      for (let j = 1; j < n; j++)
        ring(
          Array.from({ length: 8 }, (_, k) =>
            T.MathUtils.lerp(a[k] || 0, b[k] || 0, j / n),
          ),
        );
    }
    ring(rows[i]);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function portrait(boy) {
  const rows = boy
    ? [
        [0, 0.014, 0.025, 955, 1027, 387, 0, 0.067],
        [0.012, 0.049, 0.054, 913, 1060, 373, 0, 0.046],
        [0.036, 0.076, 0.086, 882, 1094, 343, 0, 0.021],
        [0.068, 0.096, 0.104, 856, 1114, 306],
        [0.101, 0.107, 0.113, 842, 1126, 263],
        [0.123, 0.116, 0.117, 824, 1141, 238],
        [0.143, 0.126, 0.12, 805, 1153, 217],
        [0.165, 0.124, 0.116, 813, 1143, 186],
        [0.194, 0.113, 0.11, 831, 1128, 146],
        [0.222, 0.096, 0.089, 849, 1107, 112],
        [0.24, 0.067, 0.061, 889, 1070, 82],
        [0.253, 0.033, 0.031, 939, 1040, 69],
        [0.257, 0, 0, 980, 981, 65],
      ]
    : [
        [0, 0.026, 0.038, 340, 415, 355, 0, 0.051],
        [0.016, 0.063, 0.077, 302, 441, 335, 0, 0.034],
        [0.045, 0.089, 0.102, 281, 457, 308, 0, 0.017],
        [0.08, 0.102, 0.115, 270, 461, 273],
        [0.105, 0.121, 0.12, 247, 483, 246],
        [0.133, 0.145, 0.127, 218, 505, 216],
        [0.15, 0.154, 0.129, 208, 513, 191],
        [0.183, 0.156, 0.126, 204, 514, 160],
        [0.213, 0.14, 0.114, 221, 500, 125],
        [0.243, 0.109, 0.09, 249, 476, 99],
        [0.259, 0.08, 0.067, 293, 443, 82],
        [0.275, 0.044, 0.039, 328, 409, 67],
        [0.28, 0, 0, 366, 367, 62],
      ];
  return volume(
    rows,
    (p, t, f) => {
      if (f <= 0) return;
      const dx = p.x - (boy ? 0.004 : 0.012);
      const nose =
        bell(dx / 0.021) * bell((p.y - (boy ? 0.079 : 0.094)) / 0.033);
      const cheek =
        bell((Math.abs(dx) - 0.045) / 0.025) * bell((p.y - 0.087) / 0.034);
      const brow = bell((p.y - 0.148) / 0.016);
      p.z += f * f * (0.031 * nose + 0.012 * cheek + 0.009 * brow);
    },
    40,
  );
}

export function cassock() {
  // The purse, sleeve and forearm stand out from the chest and move with it.
  const chest = volume(
    [
      [-0.066, 0.232, 0.169, 101, 561, 906],
      [0.01, 0.237, 0.175, 103, 563, 821],
      [0.056, 0.24, 0.18, 101, 556, 780],
      [0.155, 0.249, 0.201, 96, 564, 677],
      [0.25, 0.245, 0.193, 101, 575, 574],
      [0.365, 0.238, 0.174, 110, 579, 466],
      [0.435, 0.24, 0.148, 114, 575, 393],
      [0.48, 0.202, 0.128, 160, 558, 358],
      [0.51, 0.125, 0.098, 245, 472, 355],
      [0.545, 0.087, 0.074, 273, 446, 342],
      [0.551, 0, 0, 351, 352, 340],
    ],
    (p, t, f) => {
      if (f > 0)
        p.z += bell((p.x + 0.102) / 0.094) * bell((p.y - 0.243) / 0.17) * 0.061;
    },
    36,
  );
  const arm = volume([
    [0.045, 0.018, 0.04, 63, 158, 783, -0.245, 0.065],
    [0.07, 0.073, 0.109, 41, 204, 754, -0.225, 0.061],
    [0.135, 0.089, 0.12, 14, 182, 684, -0.245, 0.07],
    [0.23, 0.071, 0.094, 28, 115, 603, -0.256, 0.04],
    [0.35, 0.064, 0.081, 64, 142, 466, -0.242],
    [0.424, 0.04, 0.055, 95, 143, 404, -0.222],
    [0.441, 0, 0, 122, 123, 397, -0.205],
  ]);
  const purse = volume([
    [0.055, 0.05, 0.042, 132, 316, 763, -0.146, 0.156],
    [0.119, 0.091, 0.074, 126, 318, 695, -0.143, 0.179],
    [0.177, 0.105, 0.083, 125, 332, 620, -0.132, 0.191],
    [0.228, 0.104, 0.079, 123, 328, 561, -0.131, 0.193],
    [0.306, 0.074, 0.069, 159, 314, 497, -0.115, 0.176],
    [0.354, 0.077, 0.066, 181, 322, 444, -0.104, 0.171],
    [0.382, 0.05, 0.039, 199, 296, 429, -0.104, 0.169],
    [0.398, 0.002, 0.001, 265, 266, 411, -0.095, 0.17],
  ]);
  const cuff = volume([
    [0.041, 0.03, 0.04, 85, 154, 792, -0.226, 0.143],
    [0.063, 0.074, 0.06, 45, 175, 764, -0.232, 0.169],
    [0.14, 0.086, 0.083, 13, 175, 696, -0.25, 0.19],
    [0.196, 0.08, 0.076, 21, 172, 638, -0.246, 0.196],
    [0.223, 0.045, 0.054, 62, 174, 605, -0.226, 0.204],
    [0.232, 0.01, 0.01, 134, 144, 600, -0.193, 0.2],
  ]);
  return mergeGeometries([chest, arm, purse, cuff]);
}

export function hem() {
  return volume(
    [
      [-0.766, 0.395, 0.24, 28, 603, 1219],
      [-0.748, 0.395, 0.24, 29, 604, 1210],
      [-0.55, 0.362, 0.221, 57, 589, 1112],
      [-0.3, 0.285, 0.192, 76, 578, 993],
      [-0.11, 0.252, 0.171, 94, 565, 901],
      [0.012, 0.23, 0.17, 110, 552, 852],
    ],
    (p, t, f, a) => {
      const fold =
        (1 + 0.1 * p.y) *
        (0.012 * Math.cos(14 * a - 1.2 * p.y) + 0.007 * Math.sin(8 * a));
      p.z += fold * f;
      p.x += fold * t;
      p.y += 0.03 * Math.sin(a * 4) * p.y;
    },
    56,
  );
}

export function shirt() {
  return volume(
    [
      [-0.038, 0.107, 0.077, 831, 1153, 963],
      [-0.015, 0.113, 0.085, 830, 1153, 934],
      [0.01, 0.108, 0.08, 841, 1142, 903],
      [0.078, 0.104, 0.078, 849, 1139, 814],
      [0.157, 0.099, 0.079, 848, 1127, 709],
      [0.24, 0.102, 0.082, 856, 1120, 593],
      [0.317, 0.113, 0.076, 859, 1118, 502],
      [0.354, 0.094, 0.058, 877, 1091, 463],
      [0.369, 0.064, 0.051, 920, 1052, 441],
      [0.408, 0.047, 0.049, 927, 1046, 398],
      [0.43, 0.045, 0.044, 939, 1038, 377],
    ],
    (p, t, f, a) => {
      p.z += 0.003 * Math.sin(a * 9 + p.y * 24) * f;
    },
  );
}

// A tuft of cotton, pulled out behind the shoulder and pinched between
// the fingers. The two ridges follow the direction of the tension.
export function fold() {
  const g = volume(
    [
      [0, 0.071, 0.048, 871, 1109, 610],
      [0.078, 0.055, 0.042, 873, 1101, 568],
      [0.146, 0.043, 0.031, 915, 1087, 543],
      [0.192, 0.022, 0.02, 930, 1073, 530],
      [0.213, 0.012, 0.009, 942, 1054, 503],
    ],
    (p, t, f, a) => {
      p.z += 0.009 * Math.sin(6 * a) * f;
    },
  );
  return g.rotateZ(Math.PI / 2);
}
