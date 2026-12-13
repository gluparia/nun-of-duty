import * as T from "three";
export const alphaCutoff = 0.54;

const smooth = T.MathUtils.smoothstep;
const bell = (x) => Math.exp(-x * x);
const sides = 40;

// A hierarchy in bind space. The head and shoulders turn with the chest,
// while the two sides of the skirt swing independently from the hips.
function skeleton(height) {
  const bones = [];
  function joint(name, parent, x, y, z = 0) {
    const bone = new T.Bone();
    bone.name = name;
    bone.position.set(x, y * height, z);
    if (parent) parent.add(bone);
    bones.push(bone);
    return bone;
  }
  const hips = joint("hips", null, 0, 0.46);
  const spine = joint("spine", hips, 0, 0.04);
  const neck = joint("neck", spine, 0, 0.32);
  const left = joint("left shoulder", spine, -0.176, 0.265);
  const right = joint("right shoulder", spine, 0.176, 0.265);
  const skirtLeft = joint("left skirt", hips, -0.09, 0);
  const skirtRight = joint("right skirt", hips, 0.09, 0);
  const veil = joint("veil", neck, 0, 0.057, -0.123);
  return { bones, hips, spine, neck, left, right, skirtLeft, skirtRight, veil };
}

// Trace the outer silhouette in the costume atlas. The breadth at each
// height sets the lateral radius of a complete ring, including its back.
function measure(sheet, frame, y) {
  const [, l, r, , lowerL = l, lowerR = r] = frame;
  const lower = y > sheet.height * 0.55;
  const row = Math.floor(y) * sheet.width;
  let a = lower ? lowerL : l,
    b = (lower ? lowerR : r) - 1;
  while (a < b && sheet.mask[row + a] < alphaCutoff * 255) a++;
  if (a === b) return null;
  while (b > a && sheet.mask[row + b] < alphaCutoff * 255) b--;
  return [(a + b) / 2, (b - a) / 2];
}

// A short torn edge stays attached to the collar below the collapsed head.
// Vary the outline and shade the recessed center below the raised rim.
function collarWound(zombie) {
  const geo = new T.SphereGeometry(1, 26, 12);
  const vertices = geo.attributes.position;
  const colors = [];
  const tint = new T.Color(zombie ? "#459a15" : "#9e0413");
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      y = vertices.getY(i),
      z = vertices.getZ(i);
    const a = Math.atan2(z, x);
    const ridge =
      Math.sin(5 * a) + 0.67 * Math.cos(9 * a) + 0.39 * Math.sin(13 * a);
    const rim = smooth(y, 0, 0.54) * (1 - smooth(y, 0.64, 1));
    const radius = 0.108 + 0.009 * ridge;
    vertices.setXYZ(
      i,
      radius * x,
      y * (y < 0 ? 0.115 : 0.058) + rim * (0.055 + 0.029 * ridge + 0.024 * x),
      radius * z + 0.01,
    );
    const light = 0.32 + rim * (0.89 + 0.23 * ridge);
    colors.push(tint.r * light, tint.g * light, tint.b * light);
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const wound = new T.Mesh(
    geo,
    new T.MeshPhongMaterial({
      vertexColors: true,
      specular: 0x603536,
      shininess: 19,
    }),
  );
  wound.visible = false;
  return wound;
}

// Build one indexed skinned mesh with a continuous outer habit, a trailing
// veil and shoes. Coordinates on the front preserve the original artwork.
export function habit(sheet, frame, eyes, look) {
  const [, left, right, top] = frame;
  const scale = 1.98 / sheet.height;
  const height = (sheet.height - top) * scale;
  const mid = (left + right) / 2;
  const rig = skeleton(height);
  rig.wound = collarWound(!!eyes);
  rig.wound.position.copy(rig.neck.position);
  rig.spine.add(rig.wound);
  const positions = [],
    uv = [],
    skin = [],
    weights = [],
    print = [],
    indices = [];
  const faceX = eyes ? ((eyes[0] + eyes[2]) / 2 - mid) * scale : 0;
  const eyeLine = eyes ? (eyes[1] + eyes[3]) / 2 : top + sheet.height * 0.1;
  const build = look === "Baker" || look === "Mother Superior" ? 1.19 : 1;
  // Each ring is wound from the crown down. Narrow end rings close at
  // the poles. The same topology works for all ten sets of proportions.
  function surface(rows, vertex) {
    const start = positions.length / 3;
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j < sides; j++) {
        const angle = (j * 2 * Math.PI) / sides;
        const { x, y, z, paint = 0, joints, blend } = vertex(i / rows, angle);
        positions.push(x, y, z);
        uv.push((mid + x / scale) / sheet.width, y / 1.98);
        print.push(paint);
        skin.push(...joints);
        weights.push(...blend);
        if (i === rows) continue;
        const k = start + i * sides + j,
          next = start + i * sides + ((j + 1) % sides);
        indices.push(k, k + sides, next, next, k + sides, next + sides);
      }
    }
    for (let j = 1; j < sides - 1; j++) {
      const bottom = start + rows * sides;
      indices.push(
        start,
        start + j + 1,
        start + j,
        bottom,
        bottom + j,
        bottom + j + 1,
      );
    }
  }

  const rows = 84;
  const profile = [];
  for (let i = 0; i <= rows; i++) {
    const y = top + ((sheet.height - top) * 0.983 * i) / rows;
    const span = measure(sheet, frame, y);
    profile.push(span ?? (i === 0 ? [mid, 1] : profile[i - 1]));
  }

  rig.wound.position.x = (profile[14][0] - mid) * scale;

  // Ease isolated jumps in the outline at cuffs and shoulders.
  for (let j = 1; j < rows; j++)
    for (let k = 0; k < 2; k++) {
      profile[j][k] =
        (profile[j - 1][k] + 2 * profile[j][k] + profile[j + 1][k]) / 4;
    }
  surface(rows, (t, a) => {
    const row = Math.round(t * rows);
    const [center, radius] = profile[row];
    const sin = Math.sin(a),
      cos = Math.cos(a);
    const shoulder = smooth(t, 0.15, 0.25);
    const waist = smooth(t, 0.38, 0.53);
    const hem = smooth(t, 0.47, 1);
    const fold = 0.014 * Math.sin(13 * a + t) + 0.006 * Math.sin(21 * a);
    const x = (center - mid + radius * sin) * scale;
    const y = height * (1 - t * 0.983);
    const radiusZ =
      T.MathUtils.lerp(0.148, 0.184 * build, shoulder) +
      0.068 * hem -
      0.025 * bell((t - 0.51) / 0.08);
    const headDome = Math.sqrt(1 - Math.max(0, 1 - t / 0.093) ** 2);
    let z = cos * (radiusZ + fold * (0.35 + hem)) * headDome;
    if (cos > 0) {
      // Nose bridge, cheeks and jaw project beyond the veil.
      const fx = x - faceX,
        fy = y - (sheet.height - eyeLine) * scale;
      z +=
        cos *
        (0.04 * bell(fx / 0.106) * bell(fy / 0.13) +
          0.029 * bell(fx / 0.021) * bell((fy + 0.042) / 0.047) +
          0.018 *
            bell((Math.abs(fx) - 0.064) / 0.034) *
            bell((fy + 0.047) / 0.043));
      // Rounded sleeves and folded arms sit forward of the chest.
      const reach = look === "Boxer" ? 0.19 : 0.122;
      z += reach * bell((t - 0.36) / 0.108) * Math.sqrt(cos);
      z +=
        0.058 *
        bell((Math.abs(sin) - 0.72) / 0.185) *
        bell((t - 0.315) / 0.129);
    }
    const head = 1 - smooth(t, 0.147, 0.211);
    const arm =
      smooth(Math.abs(x), 0.107, 0.286) * shoulder * (1 - waist) * (1 - head);
    const torso = (1 - head - arm) * (1 - waist);
    const sleeve = x < 0 ? 3 : 4;
    const split = smooth(x, -0.094, 0.094);
    const skirt = smooth(t, 0.53, 0.93);
    return {
      x,
      y,
      z,
      paint: smooth(cos, 0, 0.33),
      joints: t < 0.53 ? [0, 1, 2, sleeve] : [0, 5, 6, 0],
      blend:
        t < 0.53
          ? [1 - head - arm - torso, torso, head, arm]
          : [1 - skirt, skirt * (1 - split), skirt * split, 0],
    };
  });

  // UV height stays attached to the animated mesh. Only the head on the
  // primary surface counts, even if the trailing veil sweeps up behind it.
  const bodyVertices = positions.length / 3;
  function isHead(contact) {
    return (
      contact.face.a < bodyVertices && contact.uv.y * 1.98 >= height * 0.83
    );
  }

  // A second layer of pleated fabric hangs free behind the shoulders.
  surface(20, (t, a) => {
    const drop = smooth(t, 0, 1);
    const x = (0.084 + 0.204 * drop) * Math.sin(a);
    const z =
      -0.092 -
      0.142 * drop +
      Math.cos(a) * 0.05 +
      0.016 * Math.sin(11 * a) * drop;
    return {
      x,
      y: height * (0.957 - 0.412 * t) - 0.034 * drop * Math.cos(4 * a),
      z,
      joints: [2, 7, 0, 0],
      blend: [1 - drop, drop, 0, 0],
    };
  });
  for (const side of [-1, 1])
    surface(10, (t, a) => {
      const radius = Math.sin(t * Math.PI);
      return {
        x: side * 0.102 + Math.sin(a) * 0.068 * radius,
        y: 0.058 + 0.056 * Math.cos(t * Math.PI),
        z: 0.066 + Math.cos(a) * radius * 0.142,
        joints: [side < 0 ? 5 : 6, 0, 0, 0],
        blend: [1, 0, 0, 0],
      };
    });

  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setAttribute("printWeight", new T.Float32BufferAttribute(print, 1));
  geo.setAttribute("skinIndex", new T.Uint16BufferAttribute(skin, 4));
  geo.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const material = new T.MeshStandardMaterial({
    map: sheet.map,
    roughness: 0.87,
    alphaTest: alphaCutoff,
  });
  // Fade the projected fabric into solid midnight wool around the sides.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "attribute float printWeight; varying float ink;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n ink = printWeight;",
      );
    shader.fragmentShader =
      "varying float ink;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
      vec4 photo=texture2D(map, vMapUv);
      diffuseColor *= mix(vec4(0.009,0.01,0.022,1.),photo,ink);
    `,
      );
  };
  const mesh = new T.SkinnedMesh(geo, material);
  mesh.add(rig.hips);
  mesh.bind(new T.Skeleton(rig.bones));
  mesh.normalizeSkinWeights();
  // The bind-pose envelope includes head turns, cloth and the hit animation.
  mesh.boundingSphere = new T.Sphere(
    new T.Vector3(0, height / 2, 0),
    height * 0.72,
  );
  mesh.boundingBox = new T.Box3(
    new T.Vector3(-0.56, -0.1, -0.65),
    new T.Vector3(0.56, height + 0.07, 0.55),
  );
  const sockets = [];
  if (eyes)
    for (let i = 0; i < 4; i += 2) {
      sockets.push([
        (eyes[i] - mid) * scale,
        (sheet.height - eyes[i + 1]) * scale - 0.82 * height,
        0.195,
      ]);
    }
  // Match the shader's interpolation across all three vertices. A cutout
  // in a sleeve can reveal another piece of the costume behind it.
  function opacity({ face, barycoord, uv }) {
    const ink =
      print[face.a] * barycoord.x +
      print[face.b] * barycoord.y +
      print[face.c] * barycoord.z;
    if (!ink) return 1;
    const { width, height, mask } = sheet;
    const u = T.MathUtils.clamp(uv.x * width - 0.5, 0, width - 1);
    const v = T.MathUtils.clamp((1 - uv.y) * height - 0.5, 0, height - 1);
    const x = Math.floor(u),
      y = Math.floor(v);
    const row = (i) =>
      T.MathUtils.lerp(
        mask[i * width + x],
        mask[i * width + Math.min(width - 1, x + 1)],
        u - x,
      );
    const alpha =
      T.MathUtils.lerp(row(y), row(Math.min(height - 1, y + 1)), v - y) / 255;
    return T.MathUtils.lerp(1, alpha, ink);
  }
  return { mesh, rig, sockets, top: height, isHead, opacity };
}

export function animateHabit({ rig, mesh }, time, pose, flinch, zombie) {
  const { run = 0, gait = 0 } = pose;
  const swing = pose.stride * Math.sin(time * 11) + run * gait;
  const breath = Math.sin(time * (zombie ? 3.45 : 2.45));
  const twitch = zombie ? Math.sin(time * 4.5) * 0.065 : 0;
  rig.spine.rotation.set(
    0.024 * breath - flinch * 0.92 + run * 0.13,
    0.09 * Math.sin(time * 1.75) + swing * 0.16,
    0.016 * breath + twitch + swing * 0.035,
  );
  rig.spine.scale.y = 1 + 0.01 * breath;
  // Collapse the weighted head and veil into the collar as the body falls.
  // Hide attached eye glows and restore both when the costume is reused.
  rig.neck.scale.setScalar(pose.fatalHeadshot ? 0.001 : 1);
  rig.neck.visible = !pose.fatalHeadshot;
  rig.wound.visible = !!pose.fatalHeadshot;
  rig.neck.rotation.set(
    0.05 * Math.sin(time * 2.3) - flinch * 1.25 - run * 0.15,
    0.17 * Math.sin(time * 1.58 + 1.2),
    zombie ? 0.14 + twitch : 0.038 * breath,
  );
  rig.left.rotation.x = 0.06 * breath + swing * 0.2 - flinch - run * 0.19;
  rig.right.rotation.x = 0.05 * breath - swing * 0.2 - flinch - run * 0.19;
  rig.skirtLeft.rotation.x = 0.043 * breath + swing * 0.31;
  rig.skirtRight.rotation.x = -rig.skirtLeft.rotation.x;
  rig.skirtLeft.rotation.z = 0.036 * Math.sin(time * 2.2) + 0.018;
  rig.skirtRight.rotation.z = 0.03 * Math.sin(time * 2.2 - 0.4) - 0.018;
  rig.veil.rotation.set(
    0.12 + 0.08 * Math.sin(time * 3.7) + pose.stride * 0.24 + run * 0.42,
    0.09 * breath,
    0.082 * Math.sin(time * 2.6 + 0.36),
  );
  mesh.material.emissive.setRGB(flinch * 0.75, flinch * 0.12, flinch * 0.035);
  for (const eye of rig.neck.children)
    if (eye.isSprite) eye.material.opacity = 0.94 + 0.15 * breath;
}
