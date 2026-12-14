import { test } from "node:test";
import assert from "node:assert/strict";
import { record, body, head, refill, miss, batchSize } from "../src/replay.js";
import { sessions } from "../server/validation.js";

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
