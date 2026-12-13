import * as T from "three";
import { roster } from "./roster.js";
import { glow } from "./model.js";
import { habit, animateHabit, alphaCutoff } from "./habit.js";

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
  for (let i = 0; i < mask.length; i++)
    mask[i] = pixels[4 * i + 3] >= alphaCutoff * 255;
  canvas.width = canvas.height = 0;
  return { map, width, height, mask };
}

export async function loadCast() {
  const sheets = new Map();
  await Promise.all(
    Object.entries(urls).map(async ([path, url]) => {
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

  function select({ look, zombie }) {
    const key = look + (zombie ? ":zombie" : "");
    if (active) active.mesh.visible = false;
    if (!models.has(key)) {
      const { normal, zombie: undead, eyes } = roster[look];
      const frame = zombie ? undead : normal;
      const sheet = sheets.get("./cast/" + frame[0] + ".webp");
      const entry = habit(sheet, frame, zombie ? eyes : null, look);
      for (const socket of entry.sockets)
        glow(entry.rig.neck, ...socket, 0.146, "#ff1708", 1);
      actor.add(entry.mesh);
      models.set(key, entry);
    }
    active = models.get(key);
    active.mesh.visible = true;
  }

  function intersect(ray) {
    const { mesh, sheet } = active;
    const contact = ray.intersectObject(mesh, false)[0];
    if (!contact) return null;
    const { printWeight } = mesh.geometry.attributes;
    if (printWeight.getX(contact.face.a) >= 0.5) {
      const x = Math.floor(contact.uv.x * sheet.width);
      const y = Math.floor((1 - contact.uv.y) * sheet.height);
      if (!sheet.mask[y * sheet.width + x]) return null;
    }
    return { distance: contact.distance, headshot: active.isHead(contact) };
  }

  function update(pos, clock, flinch, zombie) {
    actor.position.set(pos.x, pos.y, pos.z);
    const sway = Math.sin(clock * (zombie ? 3.3 : 1.7));
    actor.rotation.set(
      pos.angle - flinch * 0.39,
      Math.atan2(-pos.x, -pos.z) - Math.sign(pos.x) * pos.stride * 0.43,
      sway * (zombie ? 0.042 : 0.016),
      "YXZ",
    );
    actor.visible = pos.visible;
    keyLight.intensity = 1.72 + 0.21 * Math.sin(clock * 0.62);
    candle.intensity =
      2.5 + 0.47 * Math.sin(clock * 7.4) + 0.26 * Math.sin(clock * 17.2);
    animateHabit(active, clock, pos, flinch, zombie);
  }
  return {
    lights: [keyLight, rim, fill, candle],
    actor,
    select,
    update,
    intersect,
    get top() {
      return active.top;
    },
    textures: Array.from(sheets.values(), (sheet) => sheet.map),
  };
}
