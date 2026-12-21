import { court, walk, throughDoor } from "./walk";
import { doorway, renderBeyond } from "./doors";
import * as T from "three";
import { atmosphere } from "./atmosphere";
import { bake, group, resetSeed, soft } from "./model";
import { sky } from "./sky";
import { yard, corridor } from "./yard";
import { front, nave } from "./church";
import { garden } from "./garden";
import { town } from "./town";
import { landscape, paving } from "./scenery";
import { route, sceneSeconds } from "./round";

// Fog, illumination on the masonry, sunlight direction and character rim light.
const settings = {
  cemetery: { fog: "#587cab", density: 0.029, rim: "#87bdff" },
  front: {
    build: front,
    fog: "#ffbd98",
    density: 0.024,
    tint: [1.68, 1.03, 0.86],
    light: [0.85, 0.45, 0.24],
    rim: "#ffad65",
  },
  nave: {
    build: nave,
    fog: "#8e6f86",
    density: 0.021,
    tint: [0.89, 0.76, 0.92],
    light: [0.89, 0.56, 0.06],
    rim: "#c4adff",
  },
  garden: {
    build: garden,
    fog: "#d3ece1",
    density: 0.018,
    tint: [1.2, 1.23, 1.04],
    light: [-0.53, 0.92, 0.21],
    rim: "#fff4bd",
  },
  town: {
    build: town,
    fog: "#ba7690",
    density: 0.024,
    tint: [0.87, 0.66, 0.88],
    light: [-0.67, 0.63, -0.32],
    rim: "#fc997d",
  },
};

export function releaseTree(root, assets = new Set()) {
  root.traverse((item) => {
    if (item.geometry) assets.add(item.geometry);
    if (item.skeleton) assets.add(item.skeleton);
    if (item.isInstancedMesh) assets.add(item);
    if (item.material) assets.add(item.material);
    const map = item.material?.map;
    if (map && map !== soft) assets.add(map);
  });
  for (const asset of assets) asset.dispose();
}

function release(world) {
  world.cover.geometry.dispose();
  releaseTree(world.scene);
}

const smooth = T.MathUtils.smoothstep;

function surfaces(scene) {
  const result = new Set();
  scene.traverse((item) => {
    if (item.material && !item.material.stencilWrite) result.add(item.material);
  });
  return result;
}

function buildLocation(index, scene) {
  resetSeed();
  const { id } = route[index];
  const { build, tint, light, rim } = settings[id];
  const world = { scene, g: group(), flames: [], banks: [] };
  paving(scene, id);
  const effects = build(world);
  const mesh = bake(world.g, tint, light, id === "front" ? 0.13 : 0.32);
  scene.add(mesh);
  const air = atmosphere(mesh.material, world.flames, world.banks);
  const open = doorway(scene, index, mesh.material.map);
  return {
    index,
    rim,
    cover: corridor(mesh),
    open,
    mesh,
    animate(t) {
      air(t);
      effects?.(t);
    },
  };
}

// The graves and church are in one continuous exterior. Only the sky and
// lighting change at dawn. Rebase the whole exterior on arrival so aim,
// cover and the cast still use local coordinates at the new stop.
function grounds(weather) {
  const scene = new T.Scene();
  const frame = group(scene);
  resetSeed();
  const night = sky(frame);
  resetSeed();
  const burial = yard(frame);
  const square = group(frame, court.x, 0, court.z, court.angle);
  const plaza = buildLocation(1, square);
  const dawn = landscape(square, "front");
  dawn.dome.visible = false;
  const day = { value: 0 };
  night.dome.material.onBeforeCompile = (shader) => {
    shader.uniforms.day = day;
    shader.uniforms.sunrise = { value: dawn.dome.material.map };
    shader.fragmentShader =
      "uniform float day; uniform sampler2D sunrise;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        vec2 morning = vMapUv + vec2(0.08,0.);
        diffuseColor.rgb = mix(diffuseColor.rgb,texture2D(sunrise,morning).rgb,day);`,
      );
  };
  const nightFog = new T.Color(settings.cemetery.fog);
  const morningFog = new T.Color(settings.front.fog);
  scene.background = nightFog;
  scene.fog = new T.FogExp2(nightFog, 0.029);
  const dim = new T.Color(0.89, 1.43, 2.45);
  const lit = plaza.mesh.material.color.clone();
  weather?.decorate(scene, "cemetery");
  const materials = surfaces(scene);
  const stops = [
    { index: 0, rim: settings.cemetery.rim, cover: burial.cover },
    plaza,
  ];
  return stops.map((stop) => ({
    ...stop,
    scene,
    materials,
    animate(t, u = 0) {
      const atFront = stop.index === 1;
      const light = atFront ? 1 : smooth(u, 0.09, 0.98);
      frame.rotation.y = atFront ? -court.angle : 0;
      frame.position.set(0, 0, 0);
      if (atFront)
        frame.position
          .set(-court.x, 0, -court.z)
          .applyQuaternion(frame.quaternion);
      day.value = light;
      weather?.dawn(light);
      scene.fog.color.lerpColors(nightFog, morningFog, light);
      scene.fog.density = 0.023 + 0.003 * (1 - light);
      plaza.mesh.material.color.lerpColors(dim, lit, light);
      night.animate(t);
      burial.animate(t);
      plaza.animate(t);
      dawn.animate(t);
    },
  }));
}

function district(index, weather) {
  const scene = new T.Scene();
  const { id } = route[index];
  const { fog, density } = settings[id];
  scene.background = new T.Color(fog);
  scene.fog = new T.FogExp2(fog, density);
  const location = buildLocation(index, scene);
  const clouds = id === "nave" ? null : landscape(scene, id);
  if (id !== "nave") weather?.decorate(scene, id);
  const color = location.mesh.material.color.clone();
  const evening = new T.Color(1.42, 0.77, 1.09);
  return {
    ...location,
    scene,
    materials: surfaces(scene),
    animate(t, u = 0) {
      if (id === "garden")
        location.mesh.material.color.lerpColors(
          color,
          evening,
          smooth(u, 0.18, 0.82),
        );
      clouds?.animate(t);
      location.animate(t);
    },
  };
}

function look(camera, view) {
  camera.position.copy(view.point);
  camera.rotation.set(view.tilt, view.turn, view.roll);
}

export function journey(renderer, camera, players, rimLight, weather) {
  const exterior = grounds(weather);
  let current = exterior[0],
    prepared,
    idle;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function enter(next) {
    current.open?.(0);
    next.scene.add(players);
    rimLight.color.set(next.rim);
    if (current.index > 1 && current !== next) release(current);
    current = next;
    renderer.domElement.dataset.place = route[current.index].id;
  }
  enter(current);
  function prepare(index) {
    if (prepared?.index === index) return;
    if (prepared?.index > 1) release(prepared);
    prepared = exterior[index] ?? district(index, weather);
  }
  function cancel() {
    if (idle === undefined) return;
    if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
    else clearTimeout(idle);
    idle = undefined;
  }
  function preload(s) {
    if (idle !== undefined || prepared || s.sceneElapsed < sceneSeconds - 6)
      return;
    const destination = (s.place + 1) % route.length;
    if (exterior[destination]) return;
    const work = () => {
      idle = undefined;
      prepare(destination);
      for (const surface of prepared.materials)
        if (surface.map) renderer.initTexture(surface.map);
    };
    idle = window.requestIdleCallback
      ? window.requestIdleCallback(work, { timeout: 600 })
      : setTimeout(work, 60);
  }
  function render(s, t, yaw, pitch) {
    if (!s.travel) {
      if (current.index !== s.place) {
        prepare(s.place);
        enter(prepared);
        prepared = undefined;
      }
      if (renderer.domElement.dataset.travel)
        delete renderer.domElement.dataset.travel;
      preload(s);
      current.animate(t);
      camera.position.set(0, 1.65, 0);
      camera.rotation.set(0.048 + pitch, yaw, 0);
      renderer.render(current.scene, camera);
      return;
    }
    const { destination, elapsed } = s.travel;
    if (!renderer.domElement.dataset.travel) {
      cancel();
      prepare(destination);
      renderer.domElement.dataset.travel = route[destination].id;
    }
    const view = walk(s.place, elapsed, yaw, pitch, reduced.matches);
    current.animate(t, view.u);
    look(camera, view);
    if (s.place === 0) {
      renderer.render(current.scene, camera);
      return;
    }
    const next = throughDoor(s.place, view);
    const opening = 1 - smooth(next.distance, 2.05, 5.88);
    current.open(opening);
    // At this distance the entire frustum clears the door frame, including
    // the corners on ultra-wide phones. Continue on the exact same path.
    const crossed = next.distance < 0.12;
    if (!crossed) renderer.render(current.scene, camera);
    if (opening > 0) {
      prepared.animate(t);
      look(camera, next);
      if (crossed) renderer.render(prepared.scene, camera);
      else renderBeyond(renderer, camera, prepared);
    }
  }
  return {
    render,
    get cover() {
      return current.cover;
    },
    restart() {
      cancel();
      if (prepared?.index > 1) release(prepared);
      prepared = undefined;
      enter(exterior[0]);
    },
    dispose() {
      cancel();
      players.removeFromParent();
      for (const world of [current, prepared])
        if (world?.index > 1) release(world);
      exterior[1].cover.geometry.dispose();
      release(exterior[0]);
    },
  };
}
