import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const tau = Math.PI * 2;
export const vector = (x, y, z) => new T.Vector3(x, y, z);

// Batch by moving part, not by finish. The fourth component selects the
// surface in the shared shader. Colours are specified in display space.
export const iron = [0.39, 0.385, 0.415, 1],
  silver = [0.64, 0.64, 0.68, 1],
  recess = [0.135, 0.115, 0.15, 1],
  gold = [0.94, 0.64, 0.29, 1],
  bronze = [0.61, 0.345, 0.13, 1],
  leather = [0.19, 0.151, 0.154, 2],
  stitch = [0.48, 0.32, 0.21, 2],
  walnut = [0.55, 0.238, 0.115, 3],
  garnet = [0.5, 0.037, 0.081, 4],
  enamel = [0.8, 0.029, 0.078, 5];

export function sculpture() {
  const points = [],
    normals = [],
    finishes = [],
    indices = [];
  function add(shape, finish, x = 0, y = 0, z = 0, tilt = 0) {
    if (tilt) shape.rotateX(tilt);
    const base = points.length / 3;
    const { position, normal } = shape.attributes;
    for (let i = 0; i < position.count; i++) {
      points.push(
        position.getX(i) + x,
        position.getY(i) + y,
        position.getZ(i) + z,
      );
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      finishes.push(...finish);
    }
    if (shape.index) for (const i of shape.index.array) indices.push(i + base);
    else for (let i = 0; i < position.count; i++) indices.push(i + base);
    shape.dispose();
  }
  function block(finish, x, y, z, w, h, d, bevel = 0.025, tilt = 0) {
    add(new RoundedBoxGeometry(w, h, d, 1, bevel), finish, x, y, z, tilt);
  }
  function oval(finish, x, y, z, w, h = w, d = w, tilt = 0) {
    add(new T.SphereGeometry(1, 12, 8).scale(w, h, d), finish, x, y, z, tilt);
  }
  function cord(finish, radius, path, steps = path.length * 2, sides = 5) {
    const curve = new T.CatmullRomCurve3(path.map((p) => vector(...p)));
    curve.arcLengthDivisions = steps * 3;
    add(new T.TubeGeometry(curve, steps, radius, sides, false), finish);
  }
  function ring(finish, z, radius, width, y = 0) {
    add(new T.TorusGeometry(radius, width, 6, 32), finish, 0, y, z);
  }
  // Each section describes a contour along the local Z axis. Adjacent
  // contours share normals, including the seam under the wrist.
  function loft(finish, sections, sides = 24, shape) {
    const vertices = [],
      faces = [];
    sections.forEach(([z, w, h = w, y = 0, x = 0], row) => {
      for (let i = 0; i < sides; i++) {
        const a = (i * tau) / sides;
        const r = shape ? shape(a, z) : 1;
        vertices.push(x + w * r * Math.cos(a), y + h * r * Math.sin(a), z);
        if (!row) continue;
        const u = (row - 1) * sides + i;
        const v = (row - 1) * sides + ((i + 1) % sides);
        faces.push(u, v, u + sides, v, v + sides, u + sides);
      }
    });
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    geo.setIndex(faces);
    geo.computeVertexNormals();
    add(geo, finish);
  }
  function finish() {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geo.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
    geo.setAttribute("surface", new T.Float32BufferAttribute(finishes, 4));
    geo.setIndex(indices);
    return geo;
  }
  return { add, block, oval, cord, ring, loft, finish };
}

// Heraldic cross with flared ends. Local front faces +Z.
export function crucifix(model, finish, x, y, z, size, tilt = 0) {
  const outline = new T.Shape();
  const half = [
    [0, 0.85],
    [0.22, 0.85],
    [0.12, 0.63],
    [0.105, 0.38],
    [0.46, 0.41],
    [0.62, 0.5],
    [0.62, 0.08],
    [0.45, 0.17],
    [0.11, 0.195],
    [0.14, -0.69],
    [0.22, -0.85],
    [0, -0.85],
  ];
  const path = [
    ...half,
    ...half
      .slice(1, -1)
      .reverse()
      .map(([a, b]) => [-a, b]),
  ];
  path.forEach(([a, b], i) =>
    outline[i ? "lineTo" : "moveTo"](a * size, b * size),
  );
  outline.closePath();
  const geo = new T.ExtrudeGeometry(outline, {
    depth: size * 0.135,
    bevelSegments: 1,
    bevelSize: size * 0.03,
    bevelThickness: size * 0.04,
  });
  model.add(geo, finish, x, y, z, tilt);
}
