import * as T from "three";
import { skeleton } from "./habit.js";

// Bind-space coordinates in the approved 1024 x 1536 costume texture.
// All sections have a back and depth. The skirt, sleeves, face, legs and veil
// overlap in projection but move independently and have their own normals.
const unit = 1.98 / 1405;
const height = 1.98;
const smooth = T.MathUtils.smoothstep;

function gilding(map) {
  const material = new T.MeshStandardMaterial({
    map,
    metalness: 0.37,
    roughness: 0.89,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  });
  // Soften highlights baked into the portrait as well as those from the scene.
  // Keep shadow detail in the face and folds, including under moonlight.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "attribute float enamel; varying float detail;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n detail=enamel;",
      );
    shader.fragmentShader =
      "varying float detail;\n" +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          `
        vec3 relief=texture2D(map,vMapUv).rgb;
        vec3 alloy=vec3(0.48,0.255,0.052);
        float mask=smoothstep(0.0,0.045,relief.r-relief.b);
        float value=dot(relief,vec3(0.45,0.45,0.1));
        float tone=smoothstep(0.0,0.93,value/(0.32+value));
        vec3 matte=mix(vec3(0.075,0.032,0.01),vec3(1.01,0.59,0.125),tone);
        diffuseColor.rgb=mix(alloy,matte,detail*mask);
      `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
        outgoingLight+=diffuseColor.rgb*0.44;
        #include <opaque_fragment>
      `,
        );
  };
  return material;
}

// A pierced sunburst behind the head. The open rays are decorative, so a
// shot through a gap never hits a hidden rectangle around the character.
function aureole(neck) {
  const halo = new T.Group();
  halo.position.set(0, (1475 - 143) * unit - height * 0.82, -0.155);
  neck.add(halo);
  const gold = new T.MeshStandardMaterial({
    color: 0xffce63,
    metalness: 0.35,
    roughness: 0.84,
    emissive: 0x643910,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  halo.add(new T.Mesh(new T.TorusGeometry(0.188, 0.0036, 6, 64), gold));
  const rays = new T.InstancedMesh(new T.BoxGeometry(), gold, 32);
  const ray = new T.Object3D();
  for (let i = 0; i < 32; i++) {
    const angle = (i * Math.PI) / 16,
      major = i % 4 === 0;
    ray.rotation.z = angle;
    ray.position.set(-0.141 * Math.sin(angle), 0.141 * Math.cos(angle), 0);
    ray.scale.set(major ? 0.015 : 0.003, major ? 0.144 : 0.097, 0.006);
    ray.updateMatrix();
    rays.setMatrixAt(i, ray.matrix);
  }
  halo.add(rays);
}

export function goldenNun(map) {
  const rig = skeleton(height);
  const positions = [],
    uv = [],
    paint = [],
    colors = [],
    joints = [],
    weights = [],
    indices = [];
  const sides = 28;
  const joint = (index) => () => [index, index, 0];
  const bell = (value) => Math.exp(-value * value);
  // Each station gives row, left and right contours, depth centre and radius.
  // Insert intermediate rings so a bend never stretches a long triangle.
  function part(stations, bind, relief = () => 0, opacity = 0.74) {
    let row = 0;
    const first = positions.length / 3;
    function ring([y, left, right, center, radius]) {
      const start = positions.length / 3;
      for (let i = 0; i < sides; i++) {
        const angle = (i * 2 * Math.PI) / sides;
        const front = Math.cos(angle);
        const x = (left + right + (right - left) * Math.sin(angle)) / 2;
        const z = center + front * radius + relief(x, y, front, angle);
        positions.push((x - 507) * unit, (1475 - y) * unit, z * unit);
        uv.push(x / 1024, 1 - y / 1536);
        paint.push(smooth(front, 0, 0.48));
        colors.push(1, 1, 1, opacity);
        const [a, b, t] = bind(y, x);
        joints.push(a, b, 0, 0);
        weights.push(1 - t, t, 0, 0);
        if (row) {
          const k = start + i,
            n = start + ((i + 1) % sides);
          indices.push(k - sides, k, n - sides, n - sides, k, n);
        }
      }
      row++;
    }
    ring(stations[0]);
    for (let i = 1; i < stations.length; i++) {
      const a = stations[i - 1],
        b = stations[i];
      const steps = Math.ceil((b[0] - a[0]) / 21);
      for (let j = 1; j <= steps; j++)
        ring(a.map((value, k) => T.MathUtils.lerp(value, b[k], j / steps)));
    }
    const last = first + (row - 1) * sides;
    for (let i = 1; i < sides - 1; i++)
      indices.push(
        first,
        first + i,
        first + i + 1,
        last,
        last + i + 1,
        last + i,
      );
  }

  // Coif, brow and jaw. Only these triangles register as headshots.
  part(
    [
      [70, 503, 511, 12, 7],
      [78, 476, 540, 13, 44],
      [96, 451, 563, 15, 68],
      [132, 441, 573, 18, 78],
      [173, 449, 565, 26, 78],
      [201, 457, 557, 36, 72],
      [229, 476, 540, 47, 55],
      [248, 494, 524, 66, 27],
      [252, 504, 514, 71, 9],
    ],
    joint(2),
    (x, y, c) =>
      Math.max(c, 0) *
      (21 * bell((x - 507) / 13) * bell((y - 197) / 25) +
        8 * bell((Math.abs(x - 507) - 31) / 18) * bell((y - 193) / 12)),
    0.86,
  );
  const headEnd = positions.length / 3;

  // Fitted bodice with a sculpted neckline and a tapered waist.
  part(
    [
      [216, 473, 539, 9, 45],
      [267, 466, 547, 7, 62],
      [283, 398, 574, 6, 83],
      [310, 379, 616, 0, 105],
      [355, 398, 629, 6, 105],
      [398, 404, 633, 12, 105],
      [429, 410, 611, 6, 108],
      [481, 444, 587, 1, 91],
      [513, 442, 582, 1, 93],
      [556, 409, 607, 0, 110],
      [593, 386, 634, 0, 124],
      [617, 398, 630, -5, 120],
    ],
    (y) =>
      y < 290 ? [2, 1, smooth(y, 236, 288)] : [1, 0, smooth(y, 440, 608)],
    (x, y, c) =>
      Math.max(c, 0) *
      bell((y - 385) / 62) *
      (55 * bell((x - 452) / 54) + 53 * bell((x - 582) / 53)),
  );

  part(
    [
      [280, 391, 405, 1, 16],
      [298, 364, 418, 6, 44],
      [340, 343, 399, 13, 43],
      [425, 318, 376, 15, 39],
      [493, 295, 354, 61, 35],
      [515, 299, 351, 86, 34],
      [550, 334, 373, 138, 34],
      [587, 338, 390, 165, 28],
      [622, 338, 399, 171, 29],
      [650, 355, 389, 178, 18],
      [677, 380, 384, 178, 3],
    ],
    (y) => [1, 3, smooth(y, 280, 351)],
  );
  part(
    [
      [305, 602, 621, 0, 20],
      [329, 594, 644, 6, 41],
      [390, 601, 650, 3, 43],
      [469, 598, 658, 3, 37],
      [526, 619, 670, 17, 38],
      [609, 656, 715, 52, 34],
      [691, 732, 766, 85, 26],
      [726, 756, 796, 97, 23],
      [750, 773, 813, 105, 18],
      [780, 784, 816, 112, 17],
      [804, 778, 807, 110, 14],
      [818, 774, 780, 105, 4],
    ],
    (y) => [1, 4, smooth(y, 305, 362)],
  );

  // Pleated train and veil, anchored at the nape and trailing at the hem.
  part(
    [
      [75, 484, 530, -32, 28],
      [105, 447, 566, -42, 38],
      [210, 398, 605, -59, 43],
      [317, 336, 643, -81, 43],
      [466, 249, 688, -95, 50],
      [514, 226, 696, -96, 47],
      [654, 240, 706, -102, 52],
      [830, 155, 722, -119, 51],
      [950, 183, 766, -130, 52],
      [1040, 125, 735, -146, 57],
      [1212, 73, 830, -170, 61],
      [1320, 70, 938, -184, 66],
      [1361, 39, 990, -204, 76],
      [1392, 50, 907, -218, 79],
      [1410, 97, 795, -232, 71],
    ],
    (y, x) =>
      y < 305
        ? [2, 1, smooth(y, 165, 305)]
        : [
            1,
            7,
            smooth(y, 305, 890) *
              (0.5 + 0.5 * smooth(Math.abs(x - 505), 85, 335)),
          ],
    (x, y, c, a) => Math.sin(15 * a + y / 205) * smooth(y, 150, 920) * 21,
    0.5,
  );
  // The long gold skirt opens over one independently posed leg.
  part(
    [
      [545, 421, 601, 7, 95],
      [588, 397, 625, 11, 115],
      [621, 404, 640, 12, 134],
      [688, 474, 648, 23, 109],
      [765, 507, 645, 16, 101],
      [868, 525, 610, 9, 95],
      [960, 532, 624, 2, 86],
      [1054, 551, 667, -11, 109],
      [1150, 533, 683, -21, 114],
      [1275, 555, 792, -42, 133],
      [1380, 579, 927, -58, 141],
      [1413, 584, 757, -66, 127],
    ],
    (y) => [0, 6, smooth(y, 600, 920)],
    (x, y, c, a) => 12 * Math.sin(8 * a - y / 94) * smooth(y, 609, 955),
  );

  const leg = (hip, knee) => (y) =>
    y < 840 ? [0, hip, smooth(y, 600, 773)] : [hip, knee, smooth(y, 844, 976)];
  part(
    [
      [618, 407, 420, 42, 28],
      [655, 388, 445, 57, 45],
      [737, 378, 501, 72, 76],
      [813, 397, 514, 78, 74],
      [883, 426, 524, 76, 56],
      [940, 440, 520, 72, 43],
      [1020, 430, 519, 58, 53],
      [1080, 430, 526, 61, 56],
      [1190, 462, 525, 81, 36],
      [1268, 495, 541, 100, 28],
      [1306, 499, 553, 104, 36],
      [1399, 514, 575, 160, 47],
      [1439, 522, 581, 188, 42],
      [1472, 565, 578, 217, 14],
    ],
    leg(5, 8),
  );
  part(
    [
      [652, 495, 593, -36, 55],
      [898, 469, 565, -36, 62],
      [1110, 454, 526, -25, 50],
      [1242, 444, 481, -9, 29],
      [1302, 426, 477, -5, 31],
      [1373, 423, 472, 22, 48],
      [1414, 446, 458, 96, 14],
    ],
    leg(6, 9),
  );
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("enamel", new T.Float32BufferAttribute(paint, 1));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 4));
  geometry.setAttribute("skinIndex", new T.Uint16BufferAttribute(joints, 4));
  geometry.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new T.SkinnedMesh(geometry, gilding(map));
  mesh.add(rig.hips);
  mesh.bind(new T.Skeleton(rig.bones));
  mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 1.6);
  // Draw the nearest surface once. Otherwise the layers of the costume
  // would show through one another and obscure the scenery behind her.
  const depth = new T.SkinnedMesh(
    geometry,
    new T.MeshBasicMaterial({ colorWrite: false }),
  );
  depth.bind(mesh.skeleton, mesh.bindMatrix);
  depth.boundingSphere = mesh.boundingSphere;
  mesh.add(depth);
  // Give the face and halo a readable silhouette on short phone screens.
  rig.neck.scale.set(1.13, 1.065, 1.04);
  aureole(rig.neck);
  return {
    mesh,
    rig,
    golden: true,
    top: 2.14,
    sockets: [],
    opacity: () => 1,
    isHead: (contact) => contact.face.a < headEnd,
  };
}
