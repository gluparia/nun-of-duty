import { impactDelay } from "./pitch.js";

// Only visual reactions wait for the projectile. Use the same render clock
// for the flight, powder and reaction, including after a pause or a slow frame.
export function snowImpacts() {
  const pending = [];
  let subject,
    flinchEnd = 0,
    waiting = false;

  function reset() {
    pending.length = 0;
    subject = undefined;
    flinchEnd = 0;
    waiting = false;
  }

  return {
    add(t, target, contact, finished, flinch) {
      if (target !== subject) reset();
      subject = target;
      pending.push({ at: t + impactDelay, contact, finished, flinch });
      if (finished) waiting = true;
    },
    advance(t, target, react) {
      // A long frame can skip the rest of the encounter.
      if (target !== subject) {
        if (subject) reset();
        return;
      }
      while (pending.length && t >= pending[0].at) {
        const { at, contact, finished, flinch } = pending.shift();
        flinchEnd = at + flinch;
        if (finished) waiting = false;
        react(contact, finished);
      }
    },
    get waiting() {
      return waiting;
    },
    flinch(t) {
      return Math.max(0, flinchEnd - t);
    },
    reset,
  };
}
