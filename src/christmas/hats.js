import * as T from "three";

// Cross sections follow the bent centre line of the felt, turning down
// at the tassel. Creases are deepest where the fabric meets the trim.
function felt() {
  const path = new T.CatmullRomCurve3([
    new T.Vector3(0, -0.04, 0),
    new T.Vector3(-0.03, 0.6, 0),
    new T.Vector3(0.29, 1.32, -0.04),
    new T.Vector3(0.9, 1.38, -0.01),
    new T.Vector3(1.3, 0.72, 0.12),
  ]);
  const points = [],
    indices = [];
  const steps = 28,
    sides = 36;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const c = path.getPoint(t),
      d = path.getTangent(t);
    const r = 0.045 + 0.96 * (1 - t) ** 1.45;
    for (let j = 0; j < sides; j++) {
      const a = (j * 2 * Math.PI) / sides;
      const fold =
        1 + 0.038 * Math.sin(8 * a + 3 * t) + 0.019 * Math.cos(11 * a - 4 * t);
      const v = Math.cos(a) * r * fold;
      points.push(c.x + v * d.y, c.y - v * d.x, c.z + Math.sin(a) * r * fold);
      if (i === steps) continue;
      const k = i * sides + j,
        n = i * sides + ((j + 1) % sides);
      indices.push(k, k + sides, n, n, k + sides, n + sides);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function fleece(geometry, amount) {
  const a = geometry.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const v = new T.Vector3().fromBufferAttribute(a, i);
    v.multiplyScalar(
      1 + amount * Math.sin(34 * v.x + 57 * v.y) * Math.cos(v.z * 29),
    );
    a.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function santaHats() {
  const red = new T.MeshStandardMaterial({ color: 0xd31221, roughness: 1 });
  const white = new T.MeshStandardMaterial({ color: 0xfffaf0, roughness: 1 });
  const cap = felt();
  const band = fleece(
    new T.TorusGeometry(0.93, 0.223, 12, 64).rotateX(Math.PI / 2),
    0.025,
  );
  const puff = fleece(new T.SphereGeometry(0.34, 22, 18), 0.075);
  const attached = new Map();

  function fit(head, x, y, width, height, depth, side = 1) {
    let hat = attached.get(head);
    if (!hat) {
      hat = new T.Group();
      const pom = new T.Mesh(puff, white);
      pom.position.set(1.31, 0.65, 0.11);
      hat.add(new T.Mesh(cap, red), new T.Mesh(band, white), pom);
      for (const mesh of hat.children) mesh.raycast = () => {};
      head.add(hat);
      attached.set(head, hat);
    }
    hat.position.set(x, y, 0.008);
    hat.scale.set(width * side, height, depth);
    hat.rotation.z = -0.065 * side;
  }

  function dress(model, source = model) {
    if (model.priestHead) {
      fit(model.priestHead, 0, 0.219, 0.151, 0.156, 0.135);
      fit(model.boyHead, 0, 0.191, 0.123, 0.128, 0.116, -1);
    } else {
      // The Golden Nun has a fixed sculpt. The other crowns come from
      // the corresponding silhouette, also on the two reusable fall rigs.
      const { x, y, width } = source.crown ?? { x: 0, y: 0.303, width: 0.143 };
      fit(
        model.rig.neck,
        x,
        y,
        T.MathUtils.clamp(width + 0.01, 0.134, 0.215),
        0.164,
        0.156,
      );
    }
  }
  return {
    dress,
    dispose() {
      for (const hat of attached.values()) hat.removeFromParent();
      attached.clear();
      for (const asset of [cap, band, puff, red, white]) asset.dispose();
    },
  };
}
