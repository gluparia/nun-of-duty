import * as T from "three";

// Tiny pairs of slanted stitches make up each row of stockinette.
// Use the same yarn scale for the palm, the curled fingers and the cuff.
function knit(pattern, cols, rows) {
  const canvas = document.createElement("canvas");
  canvas.width = cols * 8;
  canvas.height = rows * 8;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#541324";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.lineCap = "round";
  const star = [
    "100010001",
    "010111010",
    "001010100",
    "010111010",
    "111111111",
    "010111010",
    "001010100",
    "010111010",
    "100010001",
  ];
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const motif = star[y - 6]?.[(x % 12) - 1] === "1";
      const cream =
        pattern &&
        (motif || [2, 4, 16, 18].includes(y) || (x % 12 === 11 && y === 10));
      const l = (cream ? 84 : 33) + Math.sin(13 * x + 4 * y) * 3;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(x * 8 + 4 + side * 3, 8 * y + 0.6);
        ctx.lineTo(x * 8 + 4 + side * 0.8, 8 * y + 6.8);
        ctx.strokeStyle = cream ? "#917872" : "#6a0a20";
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.strokeStyle =
          "hsl(" +
          (cream ? 37 : 353) +
          ", " +
          (cream ? 46 : 78) +
          "%, " +
          (l + 3 * side) +
          "%)";
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.anisotropy = 4;
  return new T.MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: 0.009,
    roughness: 0.93,
  });
}

// Both poses use matching rings. Keep the same seam down each finger
// as the knuckles straighten and the fingertips leave the snowball.
function fingerShape(path, radius) {
  const line = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)));
  const g = new T.TubeGeometry(line, 24, radius, 14, false);
  const p = g.attributes.position;
  const side = new T.Vector3(),
    up = new T.Vector3();
  for (let i = 0; i <= 24; i++) {
    const u = Math.min(i / 20, 1);
    const center = line.getPoint(u);
    const tangent = line.getTangent(u);
    side.set(-tangent.y, tangent.x, 0).normalize();
    up.crossVectors(tangent, side);
    const tip = (Math.max(0, i - 20) * Math.PI) / 8;
    const r = radius * (1 - 0.13 * u + 0.034 * Math.cos(5 * Math.PI * u));
    center.addScaledVector(tangent, r * Math.sin(tip));
    for (let j = 0; j <= 14; j++) {
      const a = (2 * Math.PI * j) / 14;
      const point = center
        .clone()
        .addScaledVector(side, -r * Math.cos(tip) * Math.cos(a))
        .addScaledVector(up, r * Math.cos(tip) * Math.sin(a));
      p.setXYZ(i * 15 + j, point.x, point.y, point.z);
    }
  }
  g.computeVertexNormals();
  return g;
}

export function glove() {
  const root = new T.Group();
  const yarn = knit(false, 36, 20);
  const palm = knit(false, 66, 29);
  const cuff = knit(true, 84, 24);
  const wool = new T.MeshStandardMaterial({ color: 0xfff6dc, roughness: 1 });
  function add(parent, geometry, material, x, y, z) {
    const m = new T.Mesh(geometry, material);
    parent.add(m);
    m.position.set(x, y, z);
    return m;
  }
  const wrist = new T.Group();
  wrist.position.set(1.11, 0.44, 0.064);
  root.add(wrist);
  add(wrist, new T.CylinderGeometry(0.63, 1.17, 12, 40), palm, 0, -6, 0);
  add(wrist, new T.CylinderGeometry(0.75, 0.81, 0.82, 48), cuff, 0, -0.7, 0);
  for (const y of [-0.29, -1.11]) {
    const edge = add(
      wrist,
      new T.TorusGeometry(y > -0.4 ? 0.684 : 0.758, 0.099, 12, 64),
      wool,
      0,
      y,
      0,
    );
    edge.rotation.x = Math.PI / 2;
    const p = edge.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getY(i), p.getX(i));
      p.setZ(i, p.getZ(i) * (1 + 0.11 * Math.cos(a * 54)));
    }
    edge.geometry.computeVertexNormals();
  }
  // The back of the right hand arches over the ball. Its heel joins the
  // cuff, while the thumb opposes the four fingers on the near side.
  const palmMesh = add(
    root,
    new T.SphereGeometry(1, 40, 24),
    palm,
    0.48,
    0.732,
    0.04,
  );
  palmMesh.scale.set(0.963, 0.398, 0.74);
  palmMesh.rotation.z = -0.31;
  const heel = add(
    root,
    new T.SphereGeometry(1, 28, 18),
    palm,
    1.02,
    0.49,
    0.1,
  );
  heel.scale.set(0.63, 0.515, 0.647);
  heel.rotation.z = -0.48;
  const digits = [];
  function finger(closed, open, radius) {
    const shape = fingerShape(closed, radius);
    const extended = fingerShape(open, radius);
    for (const key of ["position", "normal"])
      shape.morphAttributes[key] = [extended.attributes[key]];
    const mesh = add(root, shape, yarn, 0, 0, 0);
    digits.push(mesh);
  }
  // Pinky, ring, middle and index. Shorter outside fingers curl around
  // a smaller section of the sphere and spread a little on release.
  for (const [z, reach, tip, radius] of [
    [-0.47, 0.68, 0.31, 0.139],
    [-0.17, 0.89, 0.05, 0.163],
    [0.15, 0.955, -0.02, 0.17],
    [0.47, 0.731, 0.113, 0.167],
  ]) {
    const y = Math.sqrt(0.95 * 0.95 - z * z);
    const base = [0.26, y - 0.005, z * 0.85];
    const knuckle = [-0.19, y, z];
    finger(
      [
        base,
        knuckle,
        [-0.73 * reach, y * 0.78, z + 0.028],
        [-reach, 0.39 + tip * 0.45, z + 0.078],
        [-reach + 0.037, tip, z + 0.097],
      ],
      [
        base,
        knuckle,
        [-0.69, y - 0.012, z * 1.12],
        [-0.96 * reach - 0.19, y - 0.086, z * 1.25],
        [-1.34 * reach - 0.24, y - 0.235, z * 1.36],
      ],
      radius,
    );
  }
  const saddle = [0.897, 0.544, 0.301];
  finger(
    [
      saddle,
      [0.85, 0.462, 0.548],
      [0.715, 0.263, 0.704],
      [0.528, 0.157, 0.81],
      [0.337, 0.031, 0.886],
    ],
    [
      saddle,
      [0.921, 0.535, 0.578],
      [0.827, 0.455, 0.849],
      [0.729, 0.368, 1.013],
      [0.601, 0.231, 1.17],
    ],
    0.24,
  );
  return {
    root,
    pose(open, reach) {
      // The forearm stays directed toward the elbow as the wrist flexes.
      wrist.rotation.z = 0.806 - root.rotation.z + 0.042 * reach;
      digits.forEach((mesh, i) => {
        const delay = i === 4 ? 0 : 0.045 * (i + 1);
        mesh.morphTargetInfluences[0] = T.MathUtils.smoothstep(
          open,
          delay,
          0.8 + delay,
        );
      });
    },
  };
}

export function snowball() {
  const geometry = new T.SphereGeometry(0.83, 64, 40);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const r =
      1 +
      0.019 * Math.sin(x * 9 + y * 3) * Math.cos(z * 8) +
      0.011 * Math.cos(y * 20 + z * 4) * Math.sin(x * 14) +
      0.006 * Math.sin(72 * x + 51 * y + 94 * z);
    p.setXYZ(i, x * r, y * r, z * r);
  }
  geometry.computeVertexNormals();
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const pixels = ctx.createImageData(512, 256);
  let seed = 973;
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const v = 255 - 62 * (seed / 2147483647) ** 3;
    pixels.data.set([v, v, v, 255], i);
  }
  ctx.putImageData(pixels, 0, 0);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const white = new T.MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: 0.03,
    roughness: 0.86,
  });
  const gold = white.clone();
  gold.color.set("#ffcd32");
  gold.emissive.set("#ec8308");
  gold.emissiveIntensity = 0.44;
  return { geometry, white, gold };
}
