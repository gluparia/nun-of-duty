import { rulesVersion } from "../src/round.js";
import { simulation, batchSize, boundary } from "../src/replay.js";

// A signed continuation carries a verified simulation state for long games.
// The browser cannot choose the seed, the run ID or a new starting score.
const encoder = new TextEncoder();
const maxAge = 30 * 24 * 60 * 60 * 1000;
export function sessions(
  secret,
  {
    clock = Date.now,
    seed = () => crypto.getRandomValues(new Uint32Array(1))[0] || 1,
  } = {},
) {
  if (!secret) throw Error("Missing score signing key");
  const key = crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );

  async function sign(state) {
    const payload = btoa(JSON.stringify(state));
    const mac = await crypto.subtle.sign(
      "HMAC",
      await key,
      encoder.encode(payload),
    );
    return payload + "." + btoa(String.fromCharCode(...new Uint8Array(mac)));
  }
  async function start() {
    const value = seed();
    const token = await sign({
      v: rulesVersion,
      run: crypto.randomUUID(),
      started: clock(),
      seed: value,
      elapsed: 0,
    });
    return { token, seed: value };
  }
  async function validate({ token, events, more }) {
    if (
      typeof token !== "string" ||
      token.length > 2048 ||
      typeof events !== "string" ||
      !events.length ||
      events.length > batchSize * 4 ||
      events.length % 4 ||
      !/^[A-Za-z0-9+/]+$/.test(events)
    )
      return null;
    const parts = token.split(".");
    if (parts.length !== 2 || !/^[A-Za-z0-9+/]{43}=$/.test(parts[1]))
      return null;
    const signature = Uint8Array.from(atob(parts[1]), (c) => c.charCodeAt(0));
    if (
      !(await crypto.subtle.verify(
        "HMAC",
        await key,
        signature,
        encoder.encode(parts[0]),
      ))
    )
      return null;
    const state = JSON.parse(atob(parts[0]));
    const age = clock() - state.started;
    if (
      !Number.isInteger(state.v) ||
      state.v < 1 ||
      state.v > rulesVersion ||
      age < 0 ||
      age > maxAge
    )
      return null;
    const sim = simulation(state.seed, state.game, state.v);
    sim.s.running = true;
    const bytes = atob(events);
    for (let i = 0; i < bytes.length; i += 3) {
      if (!sim.s.hearts) return null;
      const action = bytes.charCodeAt(i);
      const delta = bytes.charCodeAt(i + 1) * 256 + bytes.charCodeAt(i + 2);
      state.elapsed += delta;
      if (state.elapsed > age + 250) return null;
      const changed = sim.advance(delta);
      if (action === boundary) {
        if (!changed && delta < 30000) return null;
      } else if (changed || !sim.action(action)) return null;
    }
    if (more === true) {
      if (!sim.s.hearts || events.length !== batchSize * 4) return null;
      return { token: await sign({ ...state, seed: sim.seed, game: sim.s }) };
    }
    if (sim.s.hearts !== 0) return null;
    return {
      legacy: state.v === 1,
      run: state.run,
      score: sim.s.score,
      validUntil: state.started + maxAge,
    };
  }
  return { start, validate };
}
