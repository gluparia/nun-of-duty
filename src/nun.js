import { group, ball, tube, faces, beam, cross, bake, glow } from "./model";
const black = "#101121",
  fold = "#232339",
  white = "#faf5eb",
  skin = "#d3b9ad",
  gold = "!#e2ab4e";
// Each row sets height, radii, front offset, pleat depth and front dip.
function drape(g, c, rows) {
  const p = [],
    ix = [],
    n = 64;
  for (let [j, [y, w, d, z = 0, f = 0, dip = 0]] of rows.entries()) {
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n,
        b = Math.cos(a),
        v = 1 + f * (Math.sin(12 * a) + 0.34 * Math.sin(17 * a));
      p.push([w * Math.sin(a) * v, y - dip * b * b, d * b * v + z]);
      if (j) {
        const k = j * n + i,
          l = j * n + ((i + 1) % n);
        ix.push(k - n, l - n, k, k, l - n, l);
      }
    }
  }
  faces(g, c, p, ix);
}
function oval(g, c, y, z, w, h, r) {
  const pt = (a) => [
    w * Math.sin(a),
    y + h * Math.cos(a),
    z - 0.043 * Math.cos(a),
  ];
  for (let i = 0; i < 32; i++)
    beam(g, c, pt((i * Math.PI) / 16), pt(((i + 1) * Math.PI) / 16), r, r);
}
export function nun() {
  const g = group();
  drape(g, fold, [
    [0.02, 0.46, 0.34, 0, 0.124, -0.044],
    [0.23, 0.413, 0.32, 0, 0.11],
    [0.82, 0.31, 0.23, 0, 0.071],
    [1.21, 0.242, 0.174, 0, 0.064],
    [1.56, 0.33, 0.209, 0, 0.04],
    [1.7, 0.16, 0.14],
  ]);
  drape(g, black, [
    [0.093, 0.215, 0.08, 0.285, 0.1],
    [0.87, 0.15, 0.061, 0.189, 0.04],
    [1.34, 0.124, 0.05, 0.166],
  ]);
  tube(g, black, 0, 1.17, 0, 0.271, 0.266, 0.083, 24).scale.z = 0.196;
  drape(g, black, [
    [1.21, 0.517, 0.267, -0.149, 0.084],
    [1.63, 0.43, 0.24, -0.095, 0.056],
    [2.04, 0.327, 0.226, -0.025, 0.033],
    [2.229, 0.268, 0.206],
    [2.333, 0.149, 0.153],
    [2.36, 0.018, 0.02],
  ]);
  drape(g, white, [
    [1.59, 0.396, 0.258, 0.039, 0.03, 0.157],
    [1.682, 0.359, 0.24, 0.037, 0.02, 0.057],
    [1.83, 0.226, 0.202, 0.031],
    [1.93, 0.18, 0.18],
  ]);
  ball(g, black, 0, 2.009, 0.051, 0.326, 0.366, 0.236, 24);
  ball(g, white, 0, 1.986, 0.123, 0.269, 0.33, 0.214, 24);
  ball(g, skin, 0, 1.98, 0.207, 0.193, 0.241, 0.154, 24);
  oval(g, white, 1.988, 0.288, 0.196, 0.244, 0.031);
  ball(g, white, 0, 2.183, 0.265, 0.228, 0.092, 0.08, 24);
  ball(g, black, 0, 2.278, 0.175, 0.233, 0.087, 0.108, 24);
  for (let s of [-1, 1]) {
    const arm = group(g, 0.349 * s, 1.554, 0);
    arm.rotation.z = s * 0.21;
    tube(arm, fold, 0, -0.37, 0, 0.181, 0.116, 0.714, 12);
    ball(arm, fold, 0, -0.036, 0, 0.132, 0.15, 0.159);
    beam(
      g,
      black,
      [0.455 * s, 0.928, 0.038],
      [0.128 * s, 1.245, 0.348],
      0.205,
      0.126,
      14,
    );
    beam(
      g,
      white,
      [0.147 * s, 1.229, 0.327],
      [0.111 * s, 1.268, 0.371],
      0.103,
      0.09,
      14,
    );
    ball(g, skin, 0.086 * s, 1.29, 0.376, 0.067, 0.118, 0.063, 14).rotation.z =
      -s * 0.38;
    for (let j = 0; j < 4; j++)
      ball(
        g,
        skin,
        (0.026 + j * 0.018) * s,
        1.391 - j * 0.014,
        0.412,
        0.015,
        0.071,
        0.021,
      ).rotation.z = -s * 0.32;
    ball(
      g,
      "#241828",
      s * 0.083,
      2.001,
      0.346,
      0.066,
      0.037,
      0.015,
      16,
    ).rotation.z = 0.24 * s;
    ball(
      g,
      "!#ff3024",
      s * 0.081,
      2,
      0.359,
      0.038,
      0.013,
      0.012,
      14,
    ).rotation.z = 0.21 * s;
    ball(g, "!#ffeeac", s * 0.08, 2, 0.372, 0.009, 0.011, 0.006);
    beam(
      g,
      "#372435",
      [s * 0.021, 2.033, 0.365],
      [s * 0.132, 2.069, 0.333],
      0.012,
      0.006,
    );
    beam(
      g,
      "#792935",
      [0, 1.873, 0.347],
      [0.057 * s, 1.864, 0.329],
      0.012,
      0.003,
    );
    beam(g, gold, [0.17 * s, 1.709, 0.196], [0, 1.525, 0.321], 0.007);
  }
  ball(g, skin, 0, 1.938, 0.36, 0.028, 0.047, 0.023);
  cross(g, gold, 0, 1.479, 0.334, 0.146);
  const model = bake(g, true);
  for (let s of [-1, 1])
    glow(model, s * 0.081, 2, 0.39, 0.184, "#ff180e", 0.94);
  return model;
}
