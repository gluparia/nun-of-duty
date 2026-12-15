import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { round, step, hit, pose, travelSeconds } from "../src/round.js";
import {
  record,
  body,
  head,
  miss,
  hostage,
  contactAction,
  simulation,
} from "../src/replay.js";
import { sessions } from "../server/validation.js";
import { crossing } from "../src/crossing.js";
import { createRescues } from "../src/rescue.js";
import { labels } from "../src/ui.js";

function arrival(stage, roll, version, health = 0.1) {
  const s = round(() => 0.5, version);
  s.running = true;
  s.stage = stage - 1;
  s.travel = { destination: stage % 5, elapsed: 0 };
  s.nun.untilZombie = 1;
  const rolls = [0.3, roll, health];
  step(s, travelSeconds, () => rolls.shift());
  return s;
}

test("the priest gets 2% per direction from the first roll, independently of the 5% gold band", () => {
  for (const stage of [0, 1, 5, 50]) {
    let left = 0,
      right = 0,
      gold = 0;
    for (let i = 0; i < 1000; i++) {
      const roll = (i + 0.5) / 1000;
      const { nun } = stage ? arrival(stage, roll) : round(() => roll);
      if (nun.golden) gold++;
      if (!nun.priest) continue;
      assert.equal(nun.zombie, false);
      assert.equal(nun.golden, false);
      assert.equal(nun.remaining, nun.maxHits);
      assert.ok(nun.maxHits >= 2 && nun.maxHits <= 18);
      if (nun.direction > 0) right++;
      else left++;
    }
    assert.deepEqual([left, right, gold], [20, 20, stage >= 5 ? 50 : 0]);
  }
  const s = arrival(7, 0.96);
  assert.equal(s.nun.untilZombie, 1);
  step(s, 13.2 / pose(s).speed + 0.881, () => 0.5);
  assert.equal(s.nun.zombie, true);
});

test("earlier signed runs keep their original crossing speeds and deadlines", () => {
  for (const [version, speed] of [
    [7, 2.15],
    [8, 1.85],
  ]) {
    for (const roll of [0.96, 0.99]) {
      const start = round(() => roll, version);
      for (const s of [start, arrival(2, roll, version)]) {
        s.running = true;
        const p = pose(s);
        assert.equal(p.speed, speed);
        const duration = (6.6 + s.nun.approach) / speed;
        step(s, duration - 0.001);
        assert.equal(pose(s).visible, true);
        assert.ok(
          Math.abs(pose(s).x - p.direction * (6.6 - speed * 0.001)) < 1e-8,
        );
        step(s, 0.002);
        assert.equal(pose(s).visible, false);
        assert.equal(s.hearts, 3);
        assert.equal(s.score, 0);
      }
    }
  }
});

test("crossings get shorter at the same rate as zombie charges, including on the next loop", () => {
  const initialCharge = arrival(0, 0.2).nun.charge;
  assert.ok(initialCharge > 0);
  for (const roll of [0.96, 0.99]) {
    let previousSpeed = 0;
    for (const stage of [0, 1, 2, 3, 4, 5, 10, 50, 250]) {
      const s = arrival(stage, roll);
      const { speed, direction } = pose(s);
      const pace = arrival(stage, 0.2).nun.charge / initialCharge;
      assert.ok(speed > previousSpeed && speed <= 1.85 / 0.72);
      assert.ok(Math.abs(speed * pace - 1.85) < 1e-8);
      previousSpeed = speed;
      const duration = (13.2 / 1.85) * pace;
      step(s, duration - 0.001);
      assert.equal(pose(s).visible, true);
      assert.ok(Math.abs(pose(s).x * direction - (6.6 - speed * 0.001)) < 1e-8);
      step(s, 0.002);
      assert.equal(pose(s).visible, false);
    }
    assert.equal(pose(round(() => roll)).speed, 1.85);
  }
});

test("the walk spans both sides, freezes on pause and finishes past the scene cutoff without a penalty", () => {
  for (const [roll, direction] of [
    [0.96, 1],
    [0.98, -1],
  ]) {
    const s = arrival(4, roll);
    s.sceneElapsed = 29.7;
    const p = pose(s);
    assert.ok(p.x * direction < -6);
    step(s, 0.5);
    assert.equal(s.travel, null);
    s.paused = true;
    const frozen = pose(s);
    step(s, 100);
    assert.deepEqual(pose(s), frozen);
    assert.equal(hit(s, true), 0);
    s.paused = false;
    step(s, 13.2 / p.speed - s.age - 0.005);
    assert.ok(pose(s).x * direction > 6);
    assert.equal(pose(s).z, p.z);
    assert.equal(s.travel, null);
    step(s, 0.01);
    assert.equal(s.travel.destination, 0);
    assert.equal(s.hearts, 3);
    assert.equal(s.score, 0);
  }
});

test("the priest and zombies have the same nine health rolls and stage caps", () => {
  for (let stage = 0; stage <= 10; stage++) {
    for (let i = 0; i < 9; i++) {
      const health = (i + 0.5) / 9;
      const spawn = (roll) => {
        if (stage) return arrival(stage, roll, 7, health).nun;
        const stream = [roll, 0, health];
        return round(() => stream.shift()).nun;
      };
      const zombie = spawn(0.2);
      const priest = spawn(0.97);
      assert.ok(zombie.zombie && priest.priest && !priest.zombie);
      assert.equal(priest.remaining, 2 + i + Math.min(stage, 8));
      assert.equal(priest.maxHits, zombie.maxHits);
    }
  }
});

test("priest body hits do one damage and head hits use the 60/30/10 split", () => {
  for (const draw of [0, 0.599999, 0.6, 0.89999, 0.9, 0.99999]) {
    const s = round(() => 0.99);
    const initial = s.nun.remaining;
    assert.equal(
      hit(s, false, () => assert.fail("body roll")),
      0,
    );
    assert.equal(s.nun.remaining, initial - 1);
    assert.equal(
      hit(s, true, () => draw),
      0,
    );
    assert.equal(
      s.nun.remaining,
      initial - 1 - (draw < 0.6 ? 2 : draw < 0.9 ? 3 : 4),
    );
    assert.equal(s.score, 0);
    assert.equal(s.fall, 0);
    assert.equal(s.fatalHeadshot, false);
    assert.ok(s.flinch > 0);
  }
});

test("either finishing hit saves the boy, only a direct boy hit costs points", () => {
  for (const type of [head, body, hostage]) {
    const game = simulation(15360);
    const { s } = game;
    s.running = true;
    assert.equal(s.nun.remaining, 3);
    assert.equal(game.action(miss), true);
    game.advance(2000);
    s.sceneElapsed = 30;
    for (let i = 0; i < 2; i++) {
      assert.ok(game.action(body));
      assert.equal(s.nun.remaining, 2 - i);
      assert.equal(s.score, 0);
      assert.equal(s.travel, null);
    }
    assert.ok(game.action(type));
    assert.equal(s.score, type === hostage ? -200 : 200);
    assert.equal(s.hearts, 3);
    assert.equal(s.ammo, 2);
    assert.equal(s.misses, 1);
    assert.equal(s.nun.remaining, type === hostage ? 1 : 0);
    assert.equal(pose(s).rescued, type !== hostage);
    assert.equal(pose(s).burst, type === head);
    for (const later of [head, body, hostage])
      assert.equal(game.action(later), false);
    assert.equal(s.travel.destination, 1);
  }
  const other = simulation(1);
  assert.equal(other.action(hostage), false);
  assert.equal(other.s.ammo, 6);
  for (const lang of [labels.en, labels.it]) {
    assert.match(lang.rescued, /×4/);
    assert.match(lang.lost, /×4/);
  }
});

function pair() {
  return crossing(
    { map: new T.Texture(), mask: new Uint8Array([255]), height: 1, width: 1 },
    null,
  );
}
function aim(actor, node, x, y, z) {
  const origin = new T.Vector3(0, 1.65, 0);
  const direction = node
    .localToWorld(new T.Vector3(x, y, z))
    .sub(origin)
    .normalize();
  return actor.intersect(new T.Raycaster(origin, direction));
}

test("the closest visible character owns the hit across the path in both directions", () => {
  const actor = pair();
  for (const seed of [15360, 15872]) {
    const { s } = simulation(seed);
    s.nun.approach = 6.6;
    for (let i = 0; i <= 20; i++) {
      s.age = (2.6 + i * 0.4) / pose(s).speed;
      s.flinch = i % 2 ? 0.19 : 0;
      const p = pose(s);
      actor.mesh.position.set(p.x, p.y, p.z);
      actor.animate(p);
      actor.mesh.updateMatrixWorld(true);
      const ph = actor.priestHead,
        bh = actor.boyHead;
      assert.equal(contactAction(aim(actor, ph, 0, 0.126, 0.08)), head);
      assert.equal(
        contactAction(aim(actor, ph.parent, -0.224, 0.33, 0.04)),
        body,
      );
      assert.equal(
        contactAction(aim(actor, ph.parent, -0.235, 0.14, 0.1)),
        body,
      );
      assert.equal(contactAction(aim(actor, bh, 0, 0.118, 0.07)), hostage);
      assert.equal(
        contactAction(aim(actor, bh.parent, 0, 0.22, 0.025)),
        hostage,
      );
      assert.equal(contactAction(aim(actor, bh.parent, 0, 0, 0)), hostage);
      assert.equal(contactAction(aim(actor, ph, 0, 0.48, 0.1)), miss);
      const front = bh.getWorldPosition(new T.Vector3());
      const behind = ph.getWorldPosition(new T.Vector3());
      assert.ok(front.length() < behind.length());
      assert.ok(
        Math.abs(
          Math.atan2(front.x, -front.z) - Math.atan2(behind.x, -behind.z),
        ) < 0.072,
      );
    }
  }
});

test("on rescue the priest falls and the child runs independently of the next target", () => {
  const actor = pair();
  const samples = [];
  const scene = createRescues({
    sprinkle(point, undead) {
      assert.ok(!undead);
      samples.push(point);
    },
  });
  for (const burst of [false, true]) {
    const game = simulation(burst ? 15872 : 15360);
    const s = game.s;
    s.age = 1;
    s.running = true;
    const p = pose(s);
    actor.mesh.position.set(p.x, p.y, p.z);
    actor.animate(p);
    actor.mesh.updateMatrixWorld(true);
    const contact = burst
      ? aim(actor, actor.priestHead, 0, 0.126, 0.08)
      : aim(actor, actor.priestHead.parent, -0.224, 0.33, 0.04);
    s.nun.remaining = 1;
    assert.ok(game.action(contactAction(contact)));
    scene.start(actor, pose(s), contact);
    const copy = scene.group.children[0];
    const child = copy.getObjectByName("boy");
    const chest = copy.getObjectByName("cassock");
    assert.equal(copy.getObjectByName("priestHead").visible, !burst);
    assert.equal(actor.priestHead.visible, true);
    const previous = s.nun;
    const start = child.position.x;
    scene.update(0.43);
    const hips = chest.parent;
    assert.ok(hips.position.y < 0.55 && hips.position.y > 0.18);
    assert.ok(child.position.x > start + 1);
    scene.update(0.36);
    assert.ok(chest.rotation.z > 1.4);
    assert.ok(hips.position.y < 0.27);
    samples.length = 0;
    for (let i = 0; i < 10; i++) scene.update(0.05);
    game.advance(1290);
    assert.notEqual(s.nun, previous);
    assert.ok(copy.visible);
    assert.ok(samples.length > 0);
    assert.ok(samples.every((p) => Number.isFinite(p.y) && p.y < 0.65));
    scene.update(1);
    assert.equal(copy.visible, false);
  }
  assert.equal(scene.group.children.length, 1);
  scene.clear();
});

test("a direct boy hit follows the falling surface while the priest runs away", () => {
  const actor = pair();
  const drops = [];
  const scene = createRescues({
    sprinkle(point, zombie, strength) {
      assert.equal(zombie, false);
      drops.push({ point: point.clone(), strength });
    },
  });
  const world = (node) => node.getWorldPosition(new T.Vector3());
  for (const seed of [15360, 15872]) {
    const game = simulation(seed);
    const { s } = game;
    s.running = true;
    s.age = 1;
    const p = pose(s);
    actor.mesh.position.set(p.x, p.y, p.z);
    actor.animate(p);
    actor.mesh.updateMatrixWorld(true);
    const contact =
      seed === 15360
        ? aim(actor, actor.boyHead.parent, 0, 0.22, 0.025)
        : aim(actor, actor.boyHead, 0, 0.118, 0.07);
    assert.equal(contactAction(contact), hostage);
    assert.ok(game.action(hostage));
    const previous = s.nun;
    const result = pose(s);
    assert.equal(result.visible, false);
    drops.length = 0;
    scene.start(actor, result, contact);
    const copy = scene.group.children[0];
    const child = copy.getObjectByName("boyHead");
    const priest = copy.getObjectByName("priest");
    const start = world(priest);
    assert.equal(drops.length, 1);
    assert.deepEqual(drops[0].point, contact.point);
    assert.ok(world(child).distanceTo(world(actor.boyHead)) < 1e-6);
    for (let i = 1; i <= 16; i++) {
      scene.update(0.08);
      // The same triangle on the original rig at the same time must
      // produce the exact emitter location, even as the torso rotates.
      actor.animate({ ...result, fall: i * 0.08 });
      assert.ok(
        drops.at(-1).point.distanceTo(actor.impactPoint(contact)) < 1e-6,
      );
      assert.ok(drops[i].strength < drops[i - 1].strength);
      if (i === 6) {
        const middle = world(child);
        assert.ok(middle.y > 0.5 && middle.y < 0.86);
        assert.ok((world(priest).x - start.x) * p.direction > 1.2);
        const count = drops.length;
        scene.update(0);
        assert.deepEqual(world(child), middle);
        assert.equal(drops.length, count);
      }
    }
    game.advance(1280);
    assert.notEqual(s.nun, previous);
    assert.ok(copy.visible);
    assert.ok(world(child).y > 0.1 && world(child).y < 0.24);
    assert.ok(child.parent.rotation.z > 1.45);
    assert.ok((world(priest).x - start.x) * p.direction > 4.8);
    assert.ok(drops.at(-1).point.y < 0.35);
    scene.update(0.9);
    assert.equal(copy.visible, false);
  }
  assert.equal(scene.group.children.length, 1);
});

test("replay signs both outcomes and v5 keeps its original appearance and score", async () => {
  const secret = crypto.randomUUID();
  let now = 0;
  const service = sessions(secret, { clock: () => now, seed: () => 15360 });
  for (const type of [head, body, hostage]) {
    const game = record(await service.start());
    game.s.running = true;
    game.tick(1);
    assert.ok(game.act(body));
    assert.ok(game.act(body));
    assert.ok(game.act(type));
    for (let i = 0; i < 10000 && game.s.hearts; i++) game.tick(0.1);
    now += 3600000;
    const payload = {
      token: game.session.token,
      events: btoa(String.fromCharCode(...game.events)),
    };
    assert.equal(
      (await service.validate(payload)).score,
      type === hostage ? -268 : 268,
    );
  }
  for (const type of [head, body]) {
    const legacy = simulation(15360, undefined, 6);
    assert.equal(legacy.s.nun.maxHits, 1);
    assert.equal(legacy.action(hostage), false);
    assert.ok(legacy.action(type));
    assert.equal(legacy.s.score, type === body ? -400 : 400);
  }
  const old = simulation(15872, undefined, 5);
  assert.equal(old.s.nun.look, "Gardener");
  assert.ok(!old.s.nun.priest);
  assert.ok(old.action(head));
  assert.equal(old.s.score, 200);
});
