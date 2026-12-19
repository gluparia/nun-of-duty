import { reloadSeconds } from "./round.js";
import { ui } from "./ui.js";

// Use the round clock for both the moving drum and the sound cues. A pause
// freezes the sequence, and a slow frame never queues a backlog of clicks.
export function reloadFrame(remaining) {
  const t = 1 - remaining / reloadSeconds;
  const beat = (t - 0.23) * 10;
  const fill = Math.max(0, Math.min(6, Math.floor(beat) + 1));
  const swing = Math.min(1, t / 0.15, (1 - t) / 0.16);
  const turn = Math.max(0, Math.min(6, beat));
  const fraction = turn % 1;
  const spin = Math.floor(turn) + fraction * fraction * (3 - 2 * fraction);
  return { fill, lift: swing * swing * (3 - 2 * swing), spin };
}

export function magazine(button, ammo, play) {
  const drum = button.querySelector("#cylinder");
  const rounds = Array.from(button.querySelectorAll("#rounds circle"));
  const bullets = Array.from(ammo.children);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let previous = null;
  let wasJammed = false;

  return (state) => {
    // Hold the existing count until the jam clears. The final 0.95 seconds
    // use the same animation and sound cues as a normal reload.
    const jammed = state.reload > reloadSeconds + 1e-9;
    const loading = state.reload > 0 && !jammed;
    const frame = loading ? reloadFrame(state.reload) : null;
    const count = loading ? frame.fill : state.ammo;
    if (jammed && !wasJammed) play("jam", 0.1);
    if (loading && !previous) play("release");
    if (loading && previous && count > previous.fill) play("brass");
    button.classList.toggle("loading", state.reload > 0);
    // The reload button becomes the remaining shot count until gold runs out.
    if (state.goldenAmmo || button.disabled) {
      button.disabled = state.goldenAmmo;
      button.classList.toggle("golden", state.goldenAmmo);
      button.dataset.count = state.goldenAmmo ? String(count) : "";
      const label = state.goldenAmmo ? ui.goldenRounds(count) : ui.reload;
      button.setAttribute("aria-label", label);
      button.title = state.goldenAmmo ? label : label + " (R)";
    }
    if (loading && !reduced.matches) {
      const { lift, spin } = frame;
      const angle = spin * -60;
      drum.style.transform = `translateY(${-3 * lift}px) scale(${1 + 0.13 * lift},${1 - 0.09 * lift}) rotate(${angle}deg)`;
    } else {
      drum.style.transform = "";
    }
    for (let i = 0; i < rounds.length; i++) {
      rounds[i].classList.toggle("empty", i >= count);
      bullets[i].classList.toggle("empty", i >= count);
    }
    previous = frame;
    wasJammed = jammed;
  };
}
