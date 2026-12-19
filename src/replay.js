// Shared by the game and the score service. Only simulation rolls use this
// stream. Drawing, audio and particles cannot change the next appearance.
import {
  round,
  step,
  canHit,
  hit,
  hitHostage,
  reloadSeconds,
  rulesVersion,
} from "./round.js";

export const boundary = 0,
  miss = 1,
  body = 2,
  head = 3,
  refill = 4,
  hostage = 5;

export function contactAction(contact) {
  if (!contact) return miss;
  if (contact.hostage) return hostage;
  return contact.headshot ? head : body;
}
export const batchSize = 512;
const jamChance = 0.2;

export function simulation(
  seed,
  state,
  version = state?.version ?? rulesVersion,
) {
  function random() {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  }
  const s = state ?? round(random, version);
  // Older continuation states lack a version. Use the signed ticket.
  if (state) s.version = version;
  function advance(ms) {
    const { nun, hearts, travel } = s;
    step(s, ms / 1000, random);
    return s.nun !== nun || s.hearts !== hearts || s.travel !== travel;
  }
  function action(type) {
    if (!s.hearts || s.paused || s.travel || s.reload) return false;
    if (type === refill) {
      if (s.goldenAmmo || s.ammo === 6) return false;
      s.reload = reloadSeconds;
      return true;
    }
    if (type === hostage) {
      if (!hitHostage(s)) return false;
    } else if (type !== miss) {
      if (type !== body && type !== head) return false;
      // A blocked body hit is still a valid contact and consumes one shot.
      if (!canHit(s)) return false;
      const points = hit(s, type === head, random);
      // Replace the cylinder after resolving the shot. Even the last round
      // can earn a fresh six without starting an ordinary reload.
      if (points && s.nun.golden && version >= 10) {
        s.ammo = 6;
        s.goldenAmmo = true;
        s.misses = 0;
        return true;
      }
    }
    if (!--s.ammo) s.reload = reloadSeconds;
    // Each miss after the first gets a new roll until the next reload.
    if (type === miss && !s.goldenAmmo && version >= 3) {
      s.misses++;
      if (s.misses > 1 && random() < jamChance) s.reload = 2 * reloadSeconds;
    }
    if (!s.ammo) s.goldenAmmo = false;
    return true;
  }
  return {
    s,
    advance,
    action,
    get seed() {
      return seed >>> 0;
    },
  };
}

// Store milliseconds since the previous event and a one-byte event type.
// Capture the frame that changes the target, location or number of hearts.
// The validator can skip all intervening render frames.
export function record(session) {
  const game = simulation(
    session?.seed ?? (crypto.getRandomValues(new Uint32Array(1))[0] || 1),
  );
  const events = [];
  let elapsed = 0,
    fraction = 0;
  function write(type) {
    events.push(type, elapsed >>> 8, elapsed & 255);
    elapsed = 0;
  }
  function tick(seconds) {
    if (!game.s.running || game.s.paused) return;
    const time = fraction + seconds * 1000;
    const ms = Math.round(time);
    fraction = time - ms;
    if (!ms) return;
    // A suspended tab normally stops the clock. Bound exceptionally long
    // frames so they cannot generate an unbounded catch-up loop.
    const delta = Math.min(30000, ms);
    elapsed += delta;
    if (game.advance(delta) || elapsed >= 30000) write(boundary);
  }
  function act(type) {
    if (!game.action(type)) return false;
    write(type);
    return true;
  }
  return { s: game.s, session, events, tick, act };
}
