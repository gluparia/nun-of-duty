import { report } from "./start.js";
import { createRenderer } from "./renderer.ts";
import { createLoop } from "./loop.ts";
import { manageLifecycle } from "./lifecycle.ts";
import * as T from "three";
import { sky } from "./sky";
import { yard, shadow } from "./yard";
import { nun } from "./nun";
import { round, step, pose } from "./round";
import { soft, rand, resetSeed } from "./model";
const $ = (id) => document.getElementById(id);
const canvas = document.querySelector("canvas");
const controls = new AbortController();
const listen = (el, type, listener) =>
  el.addEventListener(type, listener, { signal: controls.signal });
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(54, 1, 0.04, 125);
camera.position.set(0, 1.65, 0);
camera.rotation.order = "YXZ";
scene.background = new T.Color("#6086ac");
scene.fog = new T.FogExp2("#6186aa", 0.033);
sky(scene);
resetSeed();
const cover = yard(scene),
  actor = nun(),
  shade = shadow(scene);
scene.add(actor);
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
let s = round(),
  pitch = 0,
  yaw = 0,
  aimX = 0,
  aimY = 0,
  kick = 0,
  drag = null,
  tilt = false,
  base = null,
  timeout;
const ray = new T.Raycaster(),
  center = new T.Vector2();
const clamp = T.MathUtils.clamp;
const view = createRenderer(canvas, camera);
const { renderer } = view;
listen(window, "resize", () => {
  base = null;
});
function target() {
  if (s.fall || !actor.visible) return false;
  ray.setFromCamera(center, camera);
  ray.far = 12;
  const hit = ray.intersectObject(actor, false)[0];
  if (!hit) return false;
  ray.far = hit.distance;
  return ray.intersectObject(cover, false).length === 0;
}
function hud() {
  $("score").textContent = String(s.score).padStart(6, "0");
  const t = Math.ceil(s.time);
  $("time").textContent =
    t === 60 ? "01:00" : "00:" + String(t).padStart(2, "0");
  $("time").style.color = t <= 10 ? "#ff6155" : "";
  Array.from($("ammo").children).forEach((el, i) =>
    el.classList.toggle("empty", i >= s.ammo),
  );
  $("reload").classList.toggle("loading", s.reload > 0);
}
function message(text) {
  $("notice").textContent = text;
  clearTimeout(timeout);
  timeout = setTimeout(() => ($("notice").textContent = ""), 2400);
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
  if (s.paused || s.reload || s.ammo === 6) return;
  s.reload = 0.95;
  tone(260, 88, 0.16, 0.13, "square");
  hud();
}
function shoot() {
  if (s.paused || s.reload) return;
  s.running = true;
  s.ammo--;
  kick = 0.038;
  $("reticle").animate([{ scale: 1.22 }, { scale: 1 }], 180);
  tone(190, 29, 0.29, 0.48, "triangle");
  tone(780, 49, 0.14, 0.18, "sawtooth");
  if (target()) {
    s.score += 100;
    s.fall = 0.001;
    tone(1190, 1110, 0.71, 0.105);
    $("reward").animate(
      [
        { opacity: 1, top: "43%" },
        { opacity: 0, top: "33%" },
      ],
      650,
    );
  }
  if (!s.ammo) reload();
  hud();
}
$("fire").onclick = shoot;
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
  menu.querySelector("h1").textContent = s.time ? "Paused" : "Time’s up";
  $("result").textContent = "Score  " + s.score;
  $("resume").hidden = !s.time;
  $("restart").textContent = s.time ? "Restart" : "Play again";
  menu.showModal();
}
function resume() {
  if (!s.time) return;
  base = null;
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
  pitch = yaw = aimX = aimY = kick = 0;
  hud();
  resume();
};
listen(document, "visibilitychange", () => {
  if (document.hidden && s.running) pause();
});
canvas.onpointerdown = (e) => {
  if (s.paused) return;
  canvas.setPointerCapture(e.pointerId);
  drag = [e.clientX, e.clientY, e.pointerId];
};
canvas.onpointermove = (e) => {
  if (!drag || drag[2] !== e.pointerId) return;
  const dx = e.clientX - drag[0],
    dy = e.clientY - drag[1];
  const k = (camera.fov * Math.PI) / 180 / innerHeight;
  aimX = clamp(aimX - dx * k, -0.38, 0.38);
  aimY = clamp(aimY - dy * k, -0.31, 0.19);
  drag = [e.clientX, e.clientY, e.pointerId];
  base = null;
  if (dx || dy) s.running = true;
};
canvas.onlostpointercapture = () => (drag = null);
listen(window, "keydown", (e) => {
  if (e.repeat) return;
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
let check;
function toggleTilt(on) {
  tilt = on;
  base = null;
  clearTimeout(check);
  $("tilt").setAttribute("aria-pressed", String(on));
  $("tilt").title = on ? "Disable tilt aiming" : "Enable tilt aiming";
  $("tilt").setAttribute("aria-label", $("tilt").title);
  if (on)
    check = setTimeout(() => {
      toggleTilt(false);
      message("Motion unavailable · Drag to aim");
    }, 2000);
}
$("tilt").onclick = async () => {
  if (tilt) {
    toggleTilt(false);
    message("Drag to aim");
    return;
  }
  try {
    if (
      !window.DeviceMotionEvent ||
      (DeviceMotionEvent.requestPermission &&
        (await DeviceMotionEvent.requestPermission()) !== "granted")
    )
      throw Error();
    toggleTilt(true);
  } catch {
    message("Motion unavailable · Drag to aim");
  }
};
listen(window, "devicemotion", (e) => {
  if (!tilt || drag || s.paused || !e.accelerationIncludingGravity) return;
  const { x, y, z } = e.accelerationIncludingGravity;
  const len = Math.hypot(x, y, z);
  if (!len || [x, y, z].includes(null)) return;
  clearTimeout(check);
  const a =
    ((screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI) / 180;
  const up = y * Math.cos(a) + x * Math.sin(a);
  // Some platforms invert the gravity vector. Calibrate while the device is upright.
  const sign = base?.sign ?? (Math.sign(up) || 1);
  const roll = (sign * (x * Math.cos(a) - y * Math.sin(a))) / len;
  const elevation = Math.atan2(sign * z, sign * up);
  if (!base) {
    base = { sign, roll, elevation, aimX, aimY };
    if (!$("tilt").dataset.used) message("Tilt to aim");
    $("tilt").dataset.used = "true";
  }
  const delta = elevation - base.elevation;
  aimX = clamp(base.aimX + (roll - base.roll) * 1.35, -0.38, 0.38);
  aimY = clamp(
    base.aimY - Math.atan2(Math.sin(delta), Math.cos(delta)) * 0.85,
    -0.31,
    0.19,
  );
  if (Math.hypot(aimX - base.aimX, aimY - base.aimY) > 0.045) s.running = true;
});
let clock = 0;
function draw(dt) {
  if (s.paused) return;
  clock += dt;
  const old = Math.ceil(s.time),
    loading = s.reload > 0;
  step(s, dt);
  if (old !== Math.ceil(s.time) || (loading && !s.reload)) {
    if (loading && !s.reload) tone(470, 170, 0.12, 0.1, "square");
    hud();
  }
  const pos = pose(s);
  actor.position.set(pos.x, pos.y, pos.z);
  actor.rotation.set(
    pos.angle,
    Math.atan2(-pos.x, -pos.z),
    0.024 * Math.sin(clock * 1.8),
    "YXZ",
  );
  actor.visible = shade.visible = pos.visible;
  shade.position.set(pos.x, 0.049, pos.z);
  specks.position.y = 0.36 * Math.sin(clock * 0.67);
  specks.position.x = 0.46 * Math.sin(clock * 0.35);
  const f = 1 - Math.exp(-dt * (tilt ? 10 : 26));
  pitch += (aimY - pitch) * f;
  yaw += (aimX - yaw) * f;
  camera.rotation.set(0.048 + pitch + kick, yaw, 0);
  kick *= Math.exp(-dt * 19);
  renderer.render(scene, camera);
  const screenX = actor.position.clone().setY(1.4).project(camera).x;
  $("direction").hidden = !actor.visible || s.fall > 0 || Math.abs(screenX) < 1;
  $("direction").classList.toggle("left", screenX < 0);
  $("reticle").classList.toggle("lock", target());
  if (!s.time) pause();
}
const loop = createLoop(draw, view.adapt);
function cleanup() {
  controls.abort();
  clearTimeout(check);
  clearTimeout(timeout);
  for (const button of document.querySelectorAll("button"))
    button.onclick = null;
  canvas.onpointerdown =
    canvas.onpointermove =
    canvas.onlostpointercapture =
    menu.oncancel =
      null;
  audio?.close();
  const assets = new Set([cover.geometry]);
  scene.traverse((item) => {
    if (item.geometry) assets.add(item.geometry);
    if (item.material) assets.add(item.material);
    if (item.material?.map) assets.add(item.material.map);
  });
  for (const resource of assets) resource.dispose();
  view.dispose();
}
const dispose = manageLifecycle(canvas, loop, view.resize, cleanup, report);
import.meta.hot?.dispose(dispose);
