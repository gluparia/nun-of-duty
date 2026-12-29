import * as T from "three";
import { looks, roster } from "./roster.js";
import { glow, soft } from "./model.js";
import { habit, animateHabit, alphaCutoff } from "./habit.js";
import { crossing } from "./crossing.js";
import { goldenNun } from "./golden.js";

const urls = import.meta.glob("./cast/*.webp", {
  eager: true,
  import: "default",
});

// Read opacity once, never on the input path. A hit must land on the same
// silhouette that passes the material's alpha test.
async function loadSheet(url) {
  const map = await new T.TextureLoader().loadAsync(url);
  map.colorSpace = T.SRGBColorSpace;
  const { width, height } = map.image;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(map.image, 0, 0);
  const pixels = ctx.getImageData(0, 0, width, height).data;
  const mask = new Uint8Array(width * height);
  for (let i = 0; i < mask.length; i++) mask[i] = pixels[4 * i + 3];
  canvas.width = canvas.height = 0;
  return { map, width, height, mask };
}

export async function loadCast() {
  const sheets = new Map();
  await Promise.all(
    Object.entries(urls).map(async ([path, url]) => {
      if (path === "./cast/golden.webp") {
        const map = await new T.TextureLoader().loadAsync(url);
        map.colorSpace = T.SRGBColorSpace;
        sheets.set(path, { map });
        return;
      }
      sheets.set(path, await loadSheet(url));
    }),
  );
  const actor = new T.Group();
  const fill = new T.HemisphereLight("#d4e5ff", "#dfc1a2", 2.5);
  const keyLight = new T.DirectionalLight("#ffdfbb", 1.72);
  keyLight.position.set(-4, 6, 5);
  const rim = new T.DirectionalLight("#87bdff", 3.8);
  rim.position.set(4, 5, -4);
  const candle = new T.PointLight("#ffac54", 2.5, 5);
  candle.position.set(2.37, 0.62, -5.04);
  const models = new Map();
  let active;

  const reserve = new T.Group();
  function model({ look, zombie, golden, priest }) {
    const key = look + (zombie ? ":zombie" : "");
    if (!models.has(key)) {
      let entry;
      if (priest) {
        entry = crossing(sheets.get("./cast/crossing.webp"), soft);
      } else if (golden) {
        entry = goldenNun(sheets.get("./cast/golden.webp").map);
      } else {
        const { normal, zombie: undead, eyes } = roster[look];
        const frame = zombie ? undead : normal;
        const sheet = sheets.get("./cast/" + frame[0] + ".webp");
        entry = habit(sheet, frame, zombie ? eyes : null, look);
      }
      for (const socket of entry.sockets)
        glow(entry.rig.neck, ...socket, 0.146, "#ff1708", 1);
      reserve.add(entry.mesh);
      models.set(key, entry);
    }
    return models.get(key);
  }

  function select(nun) {
    // Keep all inactive skeletons outside the per-frame matrix traversal.
    if (active) reserve.add(active.mesh);
    active = model(nun);
    actor.add(active.mesh);
  }

  function* warm(renderer) {
    for (const { map } of sheets.values()) {
      renderer.initTexture(map);
      yield;
    }
    for (const zombie of [false, true]) {
      for (const look of looks) {
        model({ look, zombie });
        yield;
      }
    }
    model({ look: "Priest", priest: true });
    yield;
    model({ look: "Golden", golden: true });
  }

  function intersect(ray) {
    if (active.intersect) return active.intersect(ray);
    for (const contact of ray.intersectObject(active.mesh, false)) {
      if (active.opacity(contact) >= alphaCutoff)
        return {
          point: contact.point,
          face: contact.face,
          weights: contact.barycoord,
          distance: contact.distance,
          headshot: active.isHead(contact),
        };
    }
    return null;
  }

  function update(pos, clock, flinch, zombie) {
    actor.position.set(pos.x, pos.y, pos.z);
    keyLight.intensity = 1.72 + 0.21 * Math.sin(clock * 0.62);
    candle.intensity =
      2.5 + 0.47 * Math.sin(clock * 7.4) + 0.26 * Math.sin(clock * 17.2);
    if (active.animate) {
      actor.rotation.set(0, 0, 0);
      actor.visible = pos.visible;
      if (actor.visible) active.animate(pos);
      return;
    }
    const sway = Math.sin(clock * (zombie ? 3.3 : 1.7));
    actor.rotation.set(
      -flinch * 0.39,
      Math.atan2(-pos.x, -pos.z) -
        Math.sign(pos.x) * pos.stride * 0.43 +
        pos.turn * 0.2,
      sway * (zombie ? 0.042 : 0.016) - pos.turn * 0.12,
      "YXZ",
    );
    actor.visible = pos.visible;
    animateHabit(active, clock, pos, flinch, zombie);
    if (active.golden) {
      const { rig, mesh } = active;
      // A soft step into each turn, with the trailing hem close to the ground.
      const step = pos.turn * Math.sin(clock * 8);
      rig.skirtLeft.rotation.x += step * 0.2;
      rig.skirtRight.rotation.x -= step * 0.2;
      rig.left.rotation.x -= step * 0.22;
      rig.right.rotation.x += step * 0.22;
      rig.veil.rotation.x *= 0.35;
      rig.veil.rotation.z *= 0.46;
      mesh.material.emissive.setRGB(flinch * 1.3, flinch * 0.7, flinch * 0.12);
    }
  }
  return {
    lights: [keyLight, rim, fill, candle],
    rim,
    actor,
    reserve,
    warm,
    select,
    update,
    intersect,
    get current() {
      return active;
    },
    get top() {
      return active.top;
    },
    textures: Array.from(sheets.values(), (sheet) => sheet.map),
  };
}
