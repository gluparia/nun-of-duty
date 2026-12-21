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
  wrist.rotation.z = 0.54;
  wrist.position.set(0.45, -1.04, 0.08);
  root.add(wrist);
  add(wrist, new T.CylinderGeometry(0.67, 1.04, 7, 40), palm, 0, -3.5, 0);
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
  const hand = add(
    root,
    new T.SphereGeometry(1, 36, 28),
    palm,
    0.12,
    -0.71,
    0.015,
  );
  hand.scale.set(1.03, 0.45, 0.77);
  hand.rotation.z = -0.18;
  const digits = [];
  function finger(path, radius) {
    const line = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)));
    const joint = new T.Group();
    root.add(joint);
    add(joint, new T.TubeGeometry(line, 15, radius, 18, false), yarn, 0, 0, 0);
    const tip = add(
      joint,
      new T.SphereGeometry(radius, 20, 14),
      yarn,
      ...path.at(-1),
    );
    tip.scale.y = 1.06;
    digits.push(joint);
  }
  // Far fingertips wrap around the left edge, with a nearer opposing thumb.
  for (let i = 0; i < 4; i++) {
    const z = -0.47 + i * 0.302,
      x = -0.88 + 0.048 * i,
      end = 0.115 - 0.16 * i;
    finger(
      [
        [0.24, -0.86, z * 0.8],
        [x * 0.69, -0.7, z],
        [x, -0.4, z],
        [x - 0.035, end, z + 0.12],
      ],
      0.162 - 0.008 * i,
    );
  }
  finger(
    [
      [0.57, -0.79, 0.29],
      [0.8, -0.54, 0.42],
      [0.79, -0.25, 0.52],
      [0.6, 0.02, 0.59],
    ],
    0.224,
  );
  return {
    root,
    open(t) {
      digits.forEach((joint, i) => {
        joint.rotation.z = t * (i === 4 ? -0.64 : 0.41);
        joint.position.x = t * (i === 4 ? 0.18 : -0.17);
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
