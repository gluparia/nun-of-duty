import { test } from "node:test";
import assert from "node:assert/strict";
import { record, body, head, refill, miss, batchSize } from "../src/replay.js";
import { sessions } from "../server/validation.js";
import { playableSeconds } from "../src/walk.js";
import { pose, killPoints } from "../src/round.js";

function fixture(seed) {
  let now = 1000;
  const service = sessions(crypto.randomUUID(), {
    clock: () => now,
    seed: () => seed,
  });
  async function replay(game) {
    now += 7200000;
    let token = game.session.token;
    for (let i = 0; i < game.events.length; i += 3 * batchSize) {
      const block = game.events.slice(i, i + 3 * batchSize);
      const more = i + block.length < game.events.length;
      const part = { token, events: btoa(String.fromCharCode(...block)), more };
      const result = await service.validate(part);
      if (!more) return result;
      assert.ok(result?.token);
      token = result.token;
    }
  }
  return { service, replay };
}

test("a second miss can jam for 1.9 seconds even with a hit between misses", () => {
  const game = record({ seed: 1 });
  const { s } = game;
  s.running = true;
  assert.ok(game.act(miss));
  assert.ok(game.act(body));
  assert.equal(s.reload, 0);
  assert.ok(game.act(miss));
  assert.equal(s.ammo, 3);
  assert.equal(s.misses, 2);
  assert.equal(s.reload, 1.9);
  s.paused = true;
  game.tick(5);
  s.paused = false;
  game.tick(1.899);
  for (const action of [body, head, miss, refill])
    assert.equal(game.act(action), false);
  assert.equal(game.events.length, 9);
  game.tick(0.001);
  assert.equal(s.ammo, 6);
  assert.equal(s.misses, 0);
  assert.ok(game.act(miss));
  assert.equal(s.reload, 0);
});

test("hits cannot jam or reset the count, and a third miss rolls again", () => {
  const game = record({ seed: 6 });
  game.s.running = true;
  for (const type of [miss, miss, body]) {
    assert.ok(game.act(type));
    assert.equal(game.s.reload, 0);
  }
  assert.equal(game.s.misses, 2);
  assert.ok(game.act(miss));
  assert.equal(game.s.misses, 3);
  assert.equal(game.s.reload, 1.9);
});

test("the second miss jams below the 20% threshold", () => {
  // These seeds give first jam rolls of 0.199919 and 0.200030 respectively.
  for (const [seed, expected] of [
    [18323, 1.9],
    [2867, 0],
  ]) {
    const game = record({ seed });
    assert.ok(game.act(miss));
    assert.equal(game.s.reload, 0);
    assert.ok(game.act(miss));
    assert.equal(game.s.reload, expected);
  }
});

test("manual and empty reloads without a jam take 0.95 seconds and reset misses", () => {
  for (const manual of [true, false]) {
    for (const first of [miss, body]) {
      const game = record({ seed: 3 }); // Eight hit points on the first target.
      game.s.running = true;
      assert.ok(game.act(first));
      if (manual) assert.ok(game.act(refill));
      else for (let i = 0; i < 5; i++) assert.ok(game.act(body));
      assert.equal(game.s.reload, 0.95);
      game.tick(0.95);
      assert.equal(game.s.misses, 0);
      assert.ok(game.act(miss));
      assert.equal(game.s.reload, 0);
      assert.equal(game.s.ammo, 5);
    }
  }
});

test("a miss can jam even when it empties the load", () => {
  for (const [seed, expected] of [
    [1, 1.9],
    [3, 0.95],
  ]) {
    const game = record({ seed });
    for (const action of [miss, body, body, body, body, miss])
      assert.ok(game.act(action));
    assert.equal(game.s.ammo, 0);
    assert.equal(game.s.reload, expected);
  }
});

test("the server rejects a shot one millisecond early after a jam", async () => {
  const { service, replay } = fixture(1);
  const game = record(await service.start());
  game.s.running = true;
  assert.ok(game.act(miss));
  assert.ok(game.act(miss));
  assert.equal(game.act(miss), false);
  game.tick(1.9);
  assert.ok(game.act(head));
  for (let i = 0; i < 5000 && game.s.hearts; i++) game.tick(0.1);
  assert.equal((await replay(game))?.score, game.s.score);
  game.events[8]--; // Third event, low byte of the elapsed milliseconds.
  assert.equal(await replay(game), null);
});

test("the server reproduces scores across frame rates, pauses and locations", async () => {
  for (let seed = 1; seed <= 40; seed++) {
    const { service, replay } = fixture(seed * 912871);
    const game = record(await service.start());
    const s = game.s;
    s.running = true;
    for (let i = 0; i < 50000 && s.hearts; i++) {
      game.tick([1 / 30, 1 / 60, 1 / 90, 0.021, 0.015, 0.043][(seed + i) % 6]);
      if (i % 100 === 0) {
        s.paused = true;
        game.tick(30);
        s.paused = false;
      }
      if (i < 3600 && i % 7 === 0)
        game.act([body, head, head, miss, refill, body][i % 6]);
    }
    assert.equal(s.hearts, 0);
    assert.ok(s.score > 0);
    assert.equal((await replay(game))?.score, s.score, "seed " + seed);
  }
});

test("long games require signed continuations and a final loss", async () => {
  const { service, replay } = fixture(117718);
  const game = record(await service.start());
  game.s.running = true;
  for (let i = 0; i < 13000; i++) {
    game.tick(0.05);
    game.act(head);
  }
  assert.ok(game.events.length > batchSize * 6);
  for (let i = 0; i < 5000 && game.s.hearts; i++) game.tick(0.1);
  assert.equal((await replay(game))?.score, game.s.score);
  const first = {
    token: game.session.token,
    events: btoa(String.fromCharCode(...game.events.slice(0, 3 * batchSize))),
  };
  assert.equal(await service.validate(first), null);
  const { token } = await service.validate({ ...first, more: true });
  assert.equal(
    await service.validate({ ...first, token: "a" + token, more: true }),
    null,
  );
});

test("invalid events, a second kill on the same target and action during reload fail", async () => {
  const { service, replay } = fixture(117718);
  const game = record(await service.start());
  game.s.running = true;
  game.act(head);
  assert.equal(game.act(body), false);
  for (let i = 0; i < 5000 && game.s.hearts; i++) game.tick(0.1);
  assert.ok(await replay(game));
  const original = game.events.slice();
  for (const type of [body, head, 255, 0]) {
    game.events.splice(0, game.events.length, ...original);
    game.events.splice(3, 0, type, 0, 0);
    assert.equal(await replay(game), null);
  }
  game.events.splice(0, game.events.length, ...original);
  game.events.splice(3, 0, refill, 0, 0, miss, 0, 1);
  assert.equal(await replay(game), null);
  const token = game.session.token;
  for (const events of ["", "!!!=", "X", "AAAA".repeat(batchSize + 1)])
    assert.equal(await service.validate({ token, events }), null);
});

test("the server reproduces gold contacts and 8× points, and rejects a changed hit", async () => {
  const { service, replay } = fixture(3);
  const game = record(await service.start());
  const { s } = game;
  s.running = true;
  let index = -1,
    won = false;
  for (let i = 0; i < 6000 && s.hearts; i++) {
    game.tick(0.12);
    if (won || s.reload || !pose(s).visible) continue;
    if (s.nun.golden && index < 0) {
      index = game.events.length;
      assert.ok(game.act(body));
      assert.equal(s.nun.remaining, s.nun.maxHits);
      assert.equal(s.misses, 0);
      continue;
    }
    // Finish late enough to require the longer version 4 deadline.
    if (s.nun.golden && s.nun.remaining === 1) {
      const until = s.nun.entry + s.nun.maxHits - 0.1;
      game.tick(until - s.age);
    }
    const score = s.score;
    assert.ok(game.act(head));
    if (s.nun.golden && s.fall) {
      assert.equal(s.score - score, 8 * killPoints(s.age, false));
      assert.ok(s.goldenAmmo);
      for (let n = 0; n < 6; n++) assert.ok(game.act(miss));
      assert.equal(s.reload, 0.95);
      won = true;
    }
  }
  assert.ok(won && index >= 0);
  assert.equal(s.hearts, 0);
  assert.equal((await replay(game))?.score, s.score);
  game.events[index] = head;
  assert.equal(await replay(game), null);
});

test("waiting for a location consumes no recorded time and preserves score validation", async () => {
  const { service, replay } = fixture(15438133);
  const game = record(await service.start());
  game.s.running = true;
  let waits = 0,
    ready = false;
  function frame(dt) {
    game.tick(playableSeconds(game.s, dt, (index) => index < 2 || ready));
  }
  for (let i = 0; i < 4000 && game.s.hearts; i++) {
    frame(0.137);
    const { s } = game;
    if (!s.travel) ready = false;
    if (s.travel?.destination >= 2 && !ready) {
      const snapshot = structuredClone(s);
      const events = [...game.events];
      for (let j = 0; j < 10; j++) frame(1.5);
      assert.deepEqual(s, snapshot);
      assert.deepEqual(game.events, events);
      assert.equal(game.act(miss), false);
      ready = true;
      waits++;
    }
    if (!s.score && s.age > 0.4 && !s.nun.zombie) game.act(head);
  }
  assert.ok(waits >= 1);
  assert.equal(game.s.hearts, 0);
  assert.ok(game.s.score > 0);
  assert.equal((await replay(game)).score, game.s.score);
});
