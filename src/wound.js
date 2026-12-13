import * as T from "three";

// Across the neck the grain runs lengthwise, then curls into the cut surface.
// Wrap the fibres at the UV seam. Keep fine detail in mipmaps for long shots.
function fibres() {
  const size = 128;
  const bytes = new Uint8Array(size * size * 4);
  let seed = 73;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      seed = (seed * 16807) % 2147483647;
      const noise = seed / 2147483647;
      const u = x * ((Math.PI * 2) / size);
      const a =
        u +
        0.041 * Math.sin(4 * u + 0.12 * y) +
        0.014 * Math.cos(0.29 * y - 9 * u);
      const strand =
        Math.sin(23 * a + 0.045 * y) + 0.51 * Math.cos(47 * a - 0.23 * y);
      const marbling = Math.sin(6 * a - 0.15 * y) * Math.cos(0.037 * y + 3 * a);
      const grain = T.MathUtils.clamp(
        178 + 42 * strand + 41 * marbling + 67 * (noise - 0.5),
        42,
        255,
      );
      const i = (y * size + x) * 4;
      bytes[i] = bytes[i + 1] = bytes[i + 2] = grain;
      bytes[i + 3] = 255;
    }
  const map = new T.DataTexture(bytes, size, size);
  map.wrapS = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

// A continuous muscle cuff and an off-centre section of exposed bone. Both
// use the same texture, with different tissue colours painted into the mesh.
export function collarWound(zombie) {
  const positions = [],
    uvs = [],
    colors = [],
    indices = [];
  const palette = (
    zombie
      ? ["#102207", "#28580c", "#68ae24", "#a5c753", "#eff0c2", "#aa9258"]
      : ["#27020a", "#720817", "#c42b33", "#f48874", "#ffedcc", "#b09778"]
  ).map((c) => new T.Color(c));
  const sides = 56;
  function rings(profile, bone) {
    for (let j = 0; j < profile.length; j++) {
      const [radius, height, shade] = profile[j];
      for (let i = 0; i <= sides; i++) {
        const u = i / sides,
          a = 2 * Math.PI * u;
        const x = Math.sin(a),
          z = Math.cos(a);
        const seam =
          Math.sin(3 * a - 0.4) * 0.52 +
          0.32 * Math.cos(7 * a) +
          0.17 * Math.sin(13 * a);
        const relief =
          0.65 * Math.sin(a + 0.4) +
          0.35 * Math.cos(4 * a) +
          0.19 * Math.sin(9 * a + 0.8);
        const r =
          radius * (1 + 0.12 * seam + 0.052 * Math.cos(a * 17 + height * 28));
        const h = height + (bone ? 0.012 : 0.029) * relief - r * z * 0.23;
        const k = positions.length / 3;
        positions.push(
          r * x + (bone ? -0.024 + h * 0.14 : 0),
          h,
          r * z * 0.88 + 0.01,
        );
        uvs.push(u, j / (profile.length - 1));
        const tint = palette[shade].clone();
        if (!bone) {
          const veins =
            Math.max(0, Math.sin(a * 8 + 3 * seam + height * 23)) ** 8;
          tint
            .lerp(palette[3], veins * 0.48)
            .multiplyScalar(0.89 + 0.31 * seam);
        } else
          tint.lerp(
            palette[1],
            T.MathUtils.smoothstep(Math.sin(5 * a - 0.3) + seam, 0.54, 1.3) *
              0.84,
          );
        colors.push(tint.r, tint.g, tint.b);
        if (i && j)
          indices.push(
            k - sides - 2,
            k - sides - 1,
            k,
            k - sides - 2,
            k,
            k - 1,
          );
      }
    }
  }
  rings(
    [
      [0.113, -0.09, 0],
      [0.112, -0.027, 1],
      [0.101, 0.009, 2],
      [0.104, 0.027, 1],
      [0.093, 0.046, 2],
      [0.077, 0.052, 3],
      [0.063, 0.034, 2],
      [0.04, 0.022, 0],
      [0, 0.018, 0],
    ],
    false,
  );
  rings(
    [
      [0.044, 0.008, 1],
      [0.04, 0.045, 2],
      [0.039, 0.068, 5],
      [0.046, 0.091, 4],
      [0.036, 0.103, 4],
      [0.02, 0.096, 5],
      [0.016, 0.08, 1],
      [0, 0.067, 0],
    ],
    true,
  );
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const map = fibres();
  return new T.Mesh(
    geometry,
    new T.MeshPhongMaterial({
      map,
      bumpMap: map,
      bumpScale: 0.0016,
      vertexColors: true,
      specular: 0x6a5651,
      shininess: 28,
      transparent: true,
    }),
  );
}
