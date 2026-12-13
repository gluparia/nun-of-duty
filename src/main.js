import { createAimTracker } from "./aim.js";
import { startMotion } from "./motion.js";
import { report, cast } from "./start.js";
import { createRenderer } from "./renderer.ts";
import { createLoop } from "./loop.ts";
import { manageLifecycle } from "./lifecycle.ts";
import * as T from "three";
import { sky } from "./sky";
import { yard, shadow } from "./yard";
import { round, step, pose, hit } from "./round";
import { soft, rand, resetSeed } from "./model";
const $ = (id) => document.getElementById(id);
const canvas = document.querySelector("canvas");
// WebKit may update matchMedia one frame after it changes the viewport.
const portrait = () => innerWidth <= innerHeight;
const controls = new AbortController();
const listen = (el, type, listener) =>
  el.addEventListener(type, listener, { signal: controls.signal });
let s = round(),
  pitch = 0,
  yaw = 0,
  aimX = 0,
  aimY = 0,
  kick = 0,
  drag = null,
  tilt = false,
  contact = null,
  timeout;
const tracker = createAimTracker();
const blocked = () => portrait() || s.paused || document.hidden;
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(71, 1, 0.04, 125);
camera.position.set(0, 1.65, 0);
camera.rotation.order = "YXZ";
scene.background = new T.Color("#6086ac");
scene.fog = new T.FogExp2("#587cab", 0.029);
const animateSky = sky(scene);
resetSeed();
const { cover, animate: animateYard } = yard(scene),
  shade = shadow(scene);
const { actor } = cast;
cast.select(s.nun);
scene.add(actor, ...cast.lights);
const sparks = new T.BufferGeometry(),
  dust = [];
for (let i = 0; i < 240; i++)
  dust.push(rand(-9, 9), rand(-1, 6), rand(-15, -2));
sparks.setAttribute("position", new T.Float32BufferAttribute(dust, 3));
const specks = new T.Points(
  sparks,
  new T.PointsMaterial({
    color: "#ffd184",
    size: 0.068,
    map: soft,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  }),
);
scene.add(specks);
const ray = new T.Raycaster(),
  center = new T.Vector2();
const clamp = T.MathUtils.clamp;
const view = createRenderer(canvas, camera, () => {
  orient();
  draw(0);
});
const { renderer } = view;
function target() {
  if (s.fall || !actor.visible) return null;
  ray.setFromCamera(center, camera);
  ray.far = 12;
  const contact = cast.intersect(ray);
  if (!contact) return null;
  ray.far = contact.distance;
  return ray.intersectObject(cover, false).length === 0 ? contact : null;
}
function hud() {
  $("score").textContent = String(s.score).padStart(6, "0");
  const hearts = $("hearts");
  hearts.setAttribute("aria-label", s.hearts + " of 3 hearts");
  Array.from(hearts.children).forEach((el, i) =>
    el.classList.toggle("empty", i >= s.hearts),
  );
  Array.from($("ammo").children).forEach((el, i) =>
    el.classList.toggle("empty", i >= s.ammo),
  );
  $("reload").classList.toggle("loading", s.reload > 0);
}
function message(text, duration = 2400) {
  $("notice").textContent = text;
  clearTimeout(timeout);
  if (text && duration)
    timeout = setTimeout(() => ($("notice").textContent = ""), duration);
}
let audio,
  muted = false;
function tone(freq, to, length, gain, type = "sine") {
  if (muted || !window.AudioContext) return;
  audio ??= new AudioContext();
  if (audio.state === "suspended") audio.resume();
  const o = audio.createOscillator(),
    v = audio.createGain(),
    t = audio.currentTime;
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(to, t + length);
  v.gain.setValueAtTime(gain, t);
  v.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(v).connect(audio.destination);
  o.start();
  o.stop(t + length);
}
function reload() {
  if (blocked() || s.reload || s.ammo === 6) return;
  s.reload = 0.95;
  tone(260, 88, 0.16, 0.13, "square");
  hud();
}
function reward(points, headshot) {
  const el = $("reward");
  for (const animation of el.getAnimations()) animation.cancel();
  $("bonus").textContent = headshot ? "Headshot ×2" : "";
  $("earned").textContent = points ? "+" + points : "";
  el.animate(
    [
      { opacity: 1, top: "40%" },
      { opacity: 1, top: "36%", offset: 0.5 },
      { opacity: 0, top: "31%" },
    ],
    points ? 830 : 430,
  );
}
function loseHeart() {
  tone(135, 32, 0.48, 0.48, "triangle");
  $("damage").animate([{ opacity: 0.9 }, { opacity: 0 }], 630);
  $("hearts").children[s.hearts].animate(
    [{ transform: "scale(1.5)", fill: "#ff3345" }, { transform: "scale(1)" }],
    440,
  );
}
function shoot() {
  if (blocked() || s.reload) return;
  s.running = true;
  s.ammo--;
  kick = 0.038;
  $("reticle").firstElementChild.animate([{ scale: 1.22 }, { scale: 1 }], 180);
  tone(190, 29, 0.29, 0.48, "triangle");
  tone(780, 49, 0.14, 0.18, "sawtooth");
  // Use exactly the result displayed by the most recently rendered frame.
  if (contact) {
    const points = hit(s, contact.headshot);
    if (points || contact.headshot) reward(points, contact.headshot);
    if (points) {
      tone(1190, 1110, 0.71, 0.105);
    } else {
      tone(360, 180, 0.18, 0.15);
    }
    if (contact.headshot) tone(1680, 2040, 0.25, 0.095);
    if (points) contact = null;
  }
  if (!s.ammo) reload();
  hud();
}
$("reload").onclick = reload;
$("sound").onclick = () => {
  muted = !muted;
  $("sound").setAttribute("aria-pressed", String(!muted));
  $("sound").firstElementChild.firstElementChild.setAttribute(
    "href",
    muted ? "#silent" : "#audio",
  );
  tone(530, 730, 0.2, 0.09);
};
const menu = document.querySelector("dialog");
function pause() {
  if (s.paused) return;
  s.paused = true;
  drag = null;
  menu.querySelector("h1").textContent = s.hearts ? "Paused" : "Game over";
  $("result").textContent = "Score  " + s.score;
  $("resume").hidden = !s.hearts;
  $("restart").textContent = s.hearts ? "Restart" : "Play again";
  if (!portrait()) menu.showModal();
}
function resume() {
  if (!s.hearts || portrait()) return;
  tracker.reset();
  s.paused = false;

  menu.close();
}
menu.oncancel = (e) => {
  e.preventDefault();
  resume();
};
$("pause").onclick = pause;
$("resume").onclick = resume;
$("restart").onclick = () => {
  s = round();
  cast.select(s.nun);
  for (const el of [$("damage"), $("reward"), $("hearts")])
    for (const animation of el.getAnimations({ subtree: true }))
      animation.cancel();
  pitch = yaw = aimX = aimY = kick = 0;
  hud();
  resume();
  draw(0);
};
listen(document, "visibilitychange", () => {
  if (document.hidden && s.running) pause();
});
// A small amount of finger motion is normal during a tap. Once a drag
// starts, lifting the pointer must never fire, even back at the origin.
listen(canvas, "pointerdown", (e) => {
  if (blocked() || drag || e.button !== 0) return;
  canvas.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
});
listen(canvas, "pointermove", (e) => {
  if (blocked() || drag?.id !== e.pointerId) return;
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < 7) return;
  drag.moved = true;
  drag.x = e.clientX;
  drag.y = e.clientY;
  const k = (camera.fov * Math.PI) / 180 / canvas.clientHeight;
  aimX = clamp(aimX - dx * k, -0.38, 0.38);
  aimY = clamp(aimY - dy * k, -0.31, 0.19);
  tracker.reset();
  s.running = true;
});
function endDrag(e) {
  if (drag?.id !== e.pointerId) return;
  const tap =
    !drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7;
  drag = null;
  if (tap && e.type === "pointerup") shoot();
}
for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
  listen(canvas, event, endDrag);
listen(window, "keydown", (e) => {
  if (e.repeat || portrait()) return;
  if (e.key === "Escape" && !s.paused) {
    e.preventDefault();
    pause();
    return;
  }
  if (s.paused) return;
  if (e.code === "Space") {
    e.preventDefault();
    shoot();
  }
  if (e.code === "KeyR") reload();
});
function aimWithMotion(e) {
  if (drag || blocked()) return;
  const result = tracker.sample(
    e,
    screen.orientation?.angle ?? window.orientation ?? 0,
    aimX,
    aimY,
  );
  if (!result) return;
  if (!tilt) {
    tilt = true;
    message("Move your phone to aim");
  }
  aimX = result.yaw;
  aimY = result.pitch;
  if (result.moved) s.running = true;
}
let clock = 0;
function draw(dt) {
  if (dt && blocked()) return;
  clock += dt;
  animateSky(clock);
  animateYard(clock);
  const hearts = s.hearts,
    loading = s.reload > 0;
  const previous = s.nun;
  step(s, dt);
  if (previous !== s.nun) cast.select(s.nun);
  if (hearts !== s.hearts || (loading && !s.reload)) {
    if (hearts !== s.hearts) loseHeart();
    if (loading && !s.reload) tone(470, 170, 0.12, 0.1, "square");
    hud();
  }
  const pos = pose(s);
  cast.update(pos, clock, s.flinch, s.nun.zombie);
  shade.visible = pos.visible;
  shade.position.set(pos.x, 0.049, pos.z);
  specks.position.y = 0.36 * Math.sin(clock * 0.67);
  specks.position.x = 0.46 * Math.sin(clock * 0.35);
  const f = 1 - Math.exp(-dt * (tilt && !drag ? 10 : 26));
  pitch += (aimY - pitch) * f;
  yaw += (aimX - yaw) * f;
  camera.rotation.set(0.048 + pitch + kick, yaw, 0);
  kick *= Math.exp(-dt * 19);
  renderer.render(scene, camera);
  const projected = actor.position.clone();
  projected.y += cast.top + 0.11;
  projected.project(camera);
  const screenX = projected.x;
  const health = $("health");
  health.hidden =
    !s.nun.zombie ||
    !actor.visible ||
    s.fall > 0 ||
    pos.y < -0.1 ||
    Math.abs(screenX) > 1;
  if (!health.hidden) {
    health.style.left = "clamp(36px, " + (screenX + 1) * 50 + "%, 100% - 36px)";
    health.style.top = "max(88px, " + (1 - projected.y) * 50 + "%)";
    const label = s.nun.remaining + " / " + s.nun.maxHits;
    if (health.textContent !== label) health.textContent = label;
  }
  $("direction").hidden = !actor.visible || s.fall > 0 || Math.abs(screenX) < 1;
  $("direction").classList.toggle("left", screenX < 0);
  contact = target();
  $("reticle").classList.toggle("lock", !!contact);
  $("reticle").classList.toggle("head", !!contact?.headshot);
  if (!s.hearts) pause();
}
const loop = createLoop(draw, (fps) => {
  if (!s.paused) view.adapt(fps);
});
function cleanup() {
  controls.abort();
  clearTimeout(timeout);
  for (const button of document.querySelectorAll("button"))
    button.onclick = null;
  menu.oncancel = null;
  audio?.close();
  const assets = new Set([cover.geometry, ...cast.textures]);
  scene.traverse((item) => {
    if (item.geometry) assets.add(item.geometry);
    if (item.skeleton) assets.add(item.skeleton);
    if (item.material) assets.add(item.material);
    if (item.material?.map) assets.add(item.material.map);
  });
  for (const resource of assets) resource.dispose();
  view.dispose();
}
let initialized = false;
function orient() {
  const orientation = portrait() ? "portrait" : "landscape";
  if (canvas.dataset.orientation === orientation) return;
  canvas.dataset.orientation = orientation;
  drag = null;
  tracker.reset();
  aimX = yaw;
  aimY = pitch;
  if (portrait()) {
    menu.close();
    return;
  }
  if (s.paused && !menu.open) menu.showModal();
  if (!initialized) {
    initialized = true;
    message(
      navigator.maxTouchPoints || "ontouchstart" in window
        ? "Drag to aim · Tap anywhere to fire"
        : "Drag to aim · Click to fire",
      4300,
    );
    startMotion(window, controls.signal, aimWithMotion, message);
  }
}
listen(window, "resize", orient);
orient();
const dispose = manageLifecycle(
  canvas,
  loop,
  view.resize,
  cleanup,
  report,
  portrait,
);
import.meta.hot?.dispose(dispose);
