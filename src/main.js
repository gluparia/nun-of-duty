import { gameAudio } from "./audio.js";
import { setupFullscreen } from "./fullscreen.js";
import { setupScores, startSession } from "./scores.js";
import { setupMenuEscape, setupPlayControls, ui } from "./ui.js";
import { magazine } from "./magazine.js";
import { rosaryView } from "./rosary/view.js";
import { christmasNow } from "./christmas/calendar.js";
import { christmas } from "./christmas/index.js";
import { winterLabels } from "./christmas/labels.js";
import { createAimTracker } from "./aim.js";
import { setupPlayfield } from "./playfield.js";
import { setupMouse } from "./mouse.js";
import { desktopControls, setupControls } from "./motion.js";
import { report, cast, voices, initialSession } from "./start.js";
import { createRenderer } from "./renderer.ts";
import { createLoop } from "./loop.ts";
import { manageLifecycle } from "./lifecycle.ts";
import * as T from "three";
import { journey, releaseTree } from "./journey";
import { shadow } from "./yard";
import { createBlood } from "./blood.js";
import { createRadiance } from "./radiance.js";
import { createFalls } from "./fall.js";
import { pose, reloadSeconds } from "./round";
import { record, contactAction, refill } from "./replay.js";
import { createRescues } from "./rescue.js";
import { soft, rand } from "./model";
const $ = (id) => document.getElementById(id);
const canvas = document.querySelector("canvas");
// WebKit may update matchMedia one frame after it changes the viewport.
const portrait = () => innerWidth <= innerHeight;
const controls = new AbortController();
const listen = (el, type, listener) =>
  el.addEventListener(type, listener, { signal: controls.signal });
let game = record(initialSession),
  s = game.s,
  pitch = 0,
  yaw = 0,
  aimX = 0,
  aimY = 0,
  kick = 0,
  tilt = false,
  contact = null,
  timeout;
const tracker = createAimTracker();
const homeTip = $("home-tip");
const guide = $("guide");
const paused = () =>
  portrait() || homeTip.open || guide.open || s.paused || document.hidden;
const blocked = () => paused() || s.travel;
const players = new T.Group(),
  camera = new T.PerspectiveCamera(71, 1, 0.04, 125);
camera.position.set(0, 1.65, 0);
camera.rotation.order = "YXZ";
const shade = shadow(players);
const blood = createBlood(soft);
let winter;
const droplets = {
  sprinkle(...args) {
    if (!winter) blood.sprinkle(...args);
  },
};
const falls = createFalls(shadow, droplets);
const gold = createRadiance();
const rescues = createRescues(droplets);
players.add(blood.group, falls.group, gold.group, rescues.group);
const { actor } = cast;
cast.select(s.nun);
players.add(actor, ...cast.lights);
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
players.add(specks);
const ray = new T.Raycaster(),
  center = new T.Vector2();
const reticle = $("reticle");
const view = createRenderer(canvas, camera, () => {
  orient();
  draw(0);
});
const { renderer } = view;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let places, rosary;
function setTheme(active) {
  if (places && !!winter === active) return;
  places?.dispose();
  winter?.dispose();
  rosary?.dispose();
  winter = active ? christmas(renderer, players, reduced) : null;
  rosary = active ? null : rosaryView(renderer, reduced);
  winter?.dress(cast.current);
  specks.visible = !active;
  winterLabels(active);
  places = journey(renderer, camera, players, cast.rim, winter?.weather);
}
// Preview the controls on the guide. Sample again when the player starts.
setTheme(christmasNow());
function startPlaying() {
  if (s.running) return;
  setTheme(christmasNow());
  s.running = true;
}
function target() {
  if (s.travel || s.fall || !actor.visible) return null;
  ray.setFromCamera(center, camera);
  ray.far = 12;
  const contact = cast.intersect(ray);
  if (!contact) return null;
  ray.far = contact.distance;
  return ray.intersectObject(places.cover, false).length === 0 ? contact : null;
}
function hud() {
  $("score").textContent =
    s.score < 0
      ? "−" + String(-s.score).padStart(5, "0")
      : String(s.score).padStart(6, "0");
  const hearts = $("hearts");
  hearts.setAttribute("aria-label", ui.hearts(s.hearts));
  Array.from(hearts.children).forEach((el, i) =>
    el.classList.toggle("empty", i >= s.hearts),
  );
  updateMagazine(s);
}
function message(text, duration = 2400) {
  $("notice").textContent = text;
  clearTimeout(timeout);
  if (text && duration)
    timeout = setTimeout(() => ($("notice").textContent = ""), duration);
}
const { tone, toggle, play, stopVoice } = gameAudio(
  window,
  controls.signal,
  voices,
  (name) => winter?.sounds[name],
);
const updateMagazine = magazine($("reload"), $("ammo"), play);
const desktop = desktopControls(window);
const fullscreen = setupFullscreen(
  window,
  $("fullscreen"),
  controls.signal,
  message,
  desktop,
);
const mouse = desktop
  ? setupMouse(canvas, controls.signal, {
      aim: aimBy,
      fire: shoot,
      pause,
      notify: message,
      fullscreen,
    })
  : null;
function reload() {
  if (paused() || !game.act(refill)) return;
  hud();
}
function reward(points, headshot, damage) {
  const el = $("reward");
  for (const animation of el.getAnimations()) animation.cancel();
  el.classList.toggle("penalty", points < 0);
  $("bonus").textContent = s.nun.priest
    ? s.nun.rescued
      ? ui.rescued
      : ui.lost
    : s.nun.golden
      ? ui.goldKill
      : headshot
        ? ui.headshot
        : "";
  $("earned").textContent =
    points < 0 ? "−" + Math.abs(points) : points ? "+" + points : "";
  // Keep nonlethal feedback below the reticle, clear of the health counter.
  if (!points) $("bonus").textContent = ui.damage(damage);
  el.animate(
    [
      { opacity: 1, top: points ? "40%" : "65%" },
      { opacity: 1, top: points ? "36%" : "62%", offset: 0.5 },
      { opacity: 0, top: points ? "31%" : "58%" },
    ],
    points ? 830 : 610,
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
function showImpact(hit, finished) {
  if (s.nun.golden) {
    gold.start(finished ? actor.position : hit.point, finished);
  } else if (finished && s.nun.priest) {
    const fall = pose(s);
    if (winter) fall.burst = false;
    const rescued = rescues.start(cast.current, fall, hit);
    winter?.dress(rescued);
  } else if (finished) {
    const fallen = falls.start(
      cast.current,
      actor,
      hit,
      s.nun.zombie,
      !winter && s.fatalHeadshot,
    );
    winter?.dress(fallen, cast.current);
  }
}
function shoot() {
  if (blocked() || s.reload) return;
  startPlaying();
  const before = s.nun.remaining,
    golden = s.goldenAmmo,
    previousScore = s.score;
  if (!game.act(contactAction(contact))) return;
  const jammed = s.reload > reloadSeconds;
  winter?.throw(clock, jammed, golden, contact?.point);
  rosary?.shot(clock);
  if (jammed) message(ui.jammed, reloadSeconds * 1000);
  kick = winter ? 0 : 0.038;
  reticle.firstElementChild.animate([{ scale: 1.22 }, { scale: 1 }], 180);
  if (!winter || !jammed) play("shot");
  // Use exactly the result displayed by the most recently rendered frame.
  if (contact) {
    const points = s.score - previousScore;
    const impactDelay = winter?.impactDelay ?? 0.075;
    if (winter) winter.hit(clock, s.nun, contact, !!points, s.flinch);
    else showImpact(contact, !!points);
    if (s.nun.priest) {
      if (!winter && !contact.hostage)
        blood.spray(contact.point, false, s.fatalHeadshot);
      // Only a resolved encounter plays one of the two voice clips.
      const voice = !points ? null : contact.hostage ? "boy" : "priest";
      play(contact.headshot ? "critical" : "impact", impactDelay, voice);
    } else if (s.nun.golden) {
      play(points ? "radiance" : "clang", impactDelay);
      if (points) message(ui.goldReward, 1400);
      else if (!contact.headshot) message(ui.goldHint, 850);
    } else {
      if (!winter) blood.spray(contact.point, s.nun.zombie, s.fatalHeadshot);
      play(contact.headshot ? "critical" : "impact", impactDelay);
    }
    if (points || contact.headshot)
      reward(points, contact.headshot, before - s.nun.remaining);
    if (points) contact = null;
  }
  hud();
}
$("reload").onclick = reload;
const setControlsPaused = setupPlayControls(canvas, controls.signal, toggle);
const menu = $("menu");
const scores = setupScores(menu, controls.signal);
function pause() {
  if (s.paused) return;
  stopVoice();
  s.paused = true;
  setControlsPaused(true);
  mouse?.release();
  playfield.reset();
  menu.querySelector("h1").textContent = s.hearts ? ui.paused : ui.gameOver;
  $("result").textContent = ui.score + "  " + s.score;
  $("resume").hidden = !s.hearts;
  $("restart").textContent = s.hearts ? ui.restart : ui.again;
  scores.open(s.hearts === 0, game, mouse?.mode ?? (tilt ? "tilt" : "drag"));
  if (!portrait() && !menu.open) menu.showModal();
}
function resume() {
  if (!s.paused || !s.hearts || portrait() || document.hidden) return;
  if (mouse) mouse.resume(continuePlay);
  else continuePlay();
}
function continuePlay() {
  if (portrait() || document.hidden) {
    mouse?.release();
    return;
  }
  tracker.reset();
  s.paused = false;
  scores.close();
  menu.close();
  setControlsPaused(false);
}
setupMenuEscape(menu, controls.signal, { mouse, scores, resume });
$("pause").onclick = pause;
$("resume").onclick = resume;
$("restart").onclick = async () => {
  $("restart").disabled = true;
  const seasonal = christmasNow();
  const session = await startSession();
  $("restart").disabled = false;
  if (!s.paused || controls.signal.aborted || portrait()) return;
  falls.clear();
  rescues.clear();
  blood.clear();
  gold.clear();
  game = record(session);
  s = game.s;
  cast.select(s.nun);
  setTheme(seasonal);
  places.restart();
  winter?.dress(cast.current);
  winter?.reset();
  rosary?.reset();
  message("");
  for (const el of [$("damage"), $("reward"), $("hearts")])
    for (const animation of el.getAnimations({ subtree: true }))
      animation.cancel();
  pitch = yaw = aimX = aimY = kick = 0;
  hud();
  // A restarted game also waits for mouse capture, including after game over.
  pause();
  resume();
  draw(0);
};
listen(document, "visibilitychange", () => {
  if (!document.hidden) return;
  playfield.reset();
  if (s.paused) mouse?.release();
  else if (s.running) pause();
});
const playfield = setupPlayfield(canvas, controls.signal, {
  blocked: () => blocked() || mouse?.locked(),
  aim: (dx, dy, type) =>
    aimBy(dx, dy, type === "mouse" && mouse ? mouse.sensitivity() : 1),
  fire: shoot,
});
function aimBy(dx, dy, sensitivity) {
  if (blocked()) return;
  const k = (camera.fov * Math.PI * sensitivity) / 180 / canvas.clientHeight;
  const next = tracker.pointer(aimX, aimY, dx, dy, k);
  aimX = next.yaw;
  aimY = next.pitch;
  startPlaying();
}
listen(window, "keydown", (e) => {
  if (
    e.repeat ||
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    portrait() ||
    homeTip.open ||
    guide.open
  )
    return;
  if (e.key === "Escape" && !s.paused) {
    e.preventDefault();
    pause();
    return;
  }
  if (desktop && s.hearts && e.code === "KeyM") $("sound").click();
  if (s.paused) return;
  if (e.code === "Space") {
    if (e.target === $("fullscreen")) return;
    e.preventDefault();
    shoot();
  }
  if (e.code === "KeyR") reload();
  if (desktop && e.code === "KeyF") fullscreen?.();
});
function aimWithMotion(e) {
  if (blocked()) return;
  const result = tracker.sample(
    e,
    screen.orientation?.angle ?? window.orientation ?? 0,
    aimX,
    aimY,
  );
  if (!result) return;
  if (!tilt) {
    tilt = true;
    message(ui.aim);
  }
  aimX = result.yaw;
  aimY = result.pitch;
  if (result.moved) startPlaying();
}
let clock = 0;
function draw(dt) {
  if (dt && paused()) return;
  clock += dt;
  const hearts = s.hearts,
    loading = s.reload > 0;
  const previous = s.nun,
    place = s.place;
  game.tick(dt);
  if (s.travel && !canvas.dataset.travel) {
    playfield.reset();
    aimX = yaw;
    aimY = pitch;
  }
  if (place !== s.place) {
    falls.clear();
    rescues.clear();
    blood.clear();
    gold.clear();
    pitch = yaw = aimX = aimY = kick = 0;
    tracker.reset();
  }
  if (previous !== s.nun) {
    cast.select(s.nun);
    winter?.dress(cast.current);
  }
  if (hearts !== s.hearts || (loading && !s.reload)) {
    if (hearts !== s.hearts) loseHeart();
    if (loading && !s.reload) play("latch");
    hud();
  } else if (loading) updateMagazine(s);
  falls.update(dt);
  rescues.update(dt);
  blood.update(dt);
  gold.update(dt);
  winter?.impacts.advance(clock, s.nun, showImpact);
  const pos = pose(s);
  // A finished target is already excluded from aiming. Keep its exact
  // last pose and shadow until the visible snowball reaches that point.
  if (!winter?.impacts.waiting) {
    const flinch = winter ? winter.impacts.flinch(clock) : s.flinch;
    if (s.nun.priest) pos.flinch = flinch;
    cast.update(pos, clock, flinch, s.nun.zombie);
    shade.visible = pos.visible && !s.nun.priest;
    shade.position.set(pos.x, 0.049, pos.z);
  }
  specks.position.y = 0.36 * Math.sin(clock * 0.67);
  specks.position.x = 0.46 * Math.sin(clock * 0.35);
  const response = tilt && !playfield.dragging ? 10 : 26;
  const f = mouse?.locked() ? 1 : 1 - Math.exp(-dt * response);
  pitch += (aimY - pitch) * f;
  yaw += (aimX - yaw) * f;
  winter?.update(clock, dt, s.place);
  places.render(s, clock, yaw, pitch + kick);
  if (winter) winter.render(s, clock, camera);
  else rosary.render(s, clock, camera.aspect);
  kick *= Math.exp(-dt * 19);
  const projected = actor.position.clone();
  if (s.nun.priest && pos.visible) {
    cast.current.priestHead.localToWorld(
      projected.set(0, winter ? 0.57 : 0.35, 0),
    );
  } else projected.y += cast.top + (winter ? 0.34 : 0.11);
  projected.project(camera);
  const screenX = projected.x;
  const health = $("health");
  const active = !s.travel && actor.visible && !s.fall;
  health.hidden =
    !active ||
    !(s.nun.zombie || s.nun.golden || s.nun.priest) ||
    pos.y < -0.1 ||
    Math.abs(screenX) > 1;
  if (!health.hidden) {
    health.classList.toggle("golden", s.nun.golden);
    health.style.left = "clamp(36px, " + (screenX + 1) * 50 + "%, 100% - 36px)";
    const minTop = s.nun.priest ? "max(130px, 14vh + 64px)" : "88px";
    health.style.top = "max(" + minTop + ", " + (1 - projected.y) * 50 + "%)";
    const label = s.nun.remaining + " / " + s.nun.maxHits;
    if (health.textContent !== label) health.textContent = label;
  }
  $("direction").hidden = !active || Math.abs(screenX) < 1;
  $("direction").classList.toggle("left", screenX < 0);
  contact = target();
  reticle.classList.toggle("lock", !!contact && !contact.hostage);
  reticle.classList.toggle("protect", !!contact?.hostage);
  reticle.classList.toggle("head", !!contact?.headshot);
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
  places.dispose();
  rosary?.dispose();
  winter?.dispose();
  releaseTree(players, new Set([soft, ...cast.textures]));
  view.dispose();
}
const updateGuide = setupControls(
  window,
  guide,
  controls.signal,
  aimWithMotion,
  message,
  mouse,
);
function orient() {
  const orientation = portrait() ? "portrait" : "landscape";
  if (canvas.dataset.orientation !== orientation) {
    canvas.dataset.orientation = orientation;
    playfield.reset();
    tracker.reset();
    aimX = yaw;
    aimY = pitch;
    if (portrait()) {
      if (s.paused) mouse?.release();
      else if (mouse?.locked()) pause();
      stopVoice();
      menu.close();
    } else if (s.paused && !menu.open) menu.showModal();
  }
  updateGuide(!portrait() && !homeTip.open && !s.paused);
}
listen(homeTip, "close", orient);
listen(window, "resize", orient);
if (window.visualViewport) listen(window.visualViewport, "resize", orient);
orient();
const dispose = manageLifecycle(
  canvas,
  loop,
  view.resize,
  cleanup,
  (lost) => report(lost ? ui.recovery : ""),
  portrait,
);
import.meta.hot?.dispose(dispose);
