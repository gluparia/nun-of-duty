import assert from "node:assert/strict";
import test from "node:test";
import { finish, prepareInSlices, prepareForWalk } from "../src/preparation.js";

function timer() {
  const queue = new Set();
  let time = 0;
  return {
    performance: { now: () => time },
    setTimeout(fn) {
      queue.add(fn);
      return fn;
    },
    clearTimeout: (fn) => queue.delete(fn),
    advance(ms) {
      time += ms;
    },
    runNext() {
      for (const fn of queue) {
        queue.delete(fn);
        fn();
        return true;
      }
      return false;
    },
  };
}

function* work(clock, log, duration = 2) {
  try {
    for (let i = 0; i < 35; i++) {
      log.push(i);
      clock.advance(duration);
      yield;
    }
    return "ready";
  } finally {
    log.push("closed");
  }
}

test("preparation yields between batches and retains its completed result", () => {
  const clock = timer(),
    log = [];
  const task = prepareInSlices(work(clock, log), clock);
  assert.deepEqual(log, []);
  assert.ok(clock.runNext());
  assert.deepEqual(log, [0, 1]);
  while (clock.runNext()) assert.ok(log.length <= 36);
  assert.equal(task.finish(), "ready");
  assert.equal(log.length, 36);
  assert.equal(log.at(-1), "closed");
});

test("an early arrival resumes the exact sequence once, even with a coarse clock", () => {
  const clock = timer(),
    log = [],
    reference = [];
  const task = prepareInSlices(work(clock, log, 0), clock);
  clock.runNext();
  assert.ok(log.length > 0 && log.length < 35);
  assert.equal(task.finish(), finish(work(clock, reference)));
  assert.deepEqual(log, reference);
  assert.equal(clock.runNext(), false);
});

test("restart closes a partial job and removes its pending timer", () => {
  const clock = timer(),
    log = [];
  const task = prepareInSlices(work(clock, log), clock);
  clock.runNext();
  task.cancel();
  assert.equal(clock.runNext(), false);
  assert.deepEqual(log, [0, 1, "closed"]);
});

test("delayed timers can catch up without draining the whole job", () => {
  const clock = timer(),
    log = [];
  const task = prepareInSlices(work(clock, log), clock);
  clock.advance(2000);
  clock.runNext();
  assert.equal(log.length, 20);
  clock.runNext();
  assert.equal(log.length, 22);
  task.cancel();
  assert.equal(clock.runNext(), false);
});

function foregroundClock() {
  const clock = timer();
  clock.MessageChannel = class {
    deliver = () => this.port1.onmessage?.();
    port1 = { close: () => clock.clearTimeout(this.deliver) };
    port2 = {
      postMessage: () => clock.setTimeout(this.deliver),
      close() {},
    };
  };
  return clock;
}

test("the walk can start only after the last batch, with no extra timer", () => {
  const clock = foregroundClock();
  const log = [];
  const job = prepareForWalk(work(clock, log), clock);
  assert.deepEqual(log, []);
  assert.equal(job.done, false);
  assert.equal(clock.runNext(), true);
  assert.equal(job.done, false);
  assert.ok(log.length > 0 && log.length < 35);
  while (!job.done) assert.equal(clock.runNext(), true);
  assert.equal(job.value, "ready");
  assert.equal(clock.runNext(), false);
});

test("restart closes a waiting scene and cancels the next batch", () => {
  const clock = foregroundClock();
  const log = [];
  const job = prepareForWalk(work(clock, log), clock);
  clock.runNext();
  job.cancel();
  assert.equal(clock.runNext(), false);
  assert.equal(log.at(-1), "closed");
  assert.equal(job.done, false);
});
