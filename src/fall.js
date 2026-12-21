import * as T from "three";
import { skeleton, alphaCutoff } from "./habit.js";
import { collarWound } from "./wound.js";

const smooth = T.MathUtils.smoothstep;
const rest = 0.9;
const dry = rest + 1;
const lifetime = dry + 0.23;
const up = new T.Vector3(0, 1, 0);

function pulse(t, start, peak, end) {
  return smooth(t, start, peak) * (1 - smooth(t, peak, end));
}

// A body shares the live costume's geometry and atlas, never its bones or
// material. It has no eye lights, idle breathing, or place in the aim ray.
function makeBody(group, source, shadow) {
  const rig = skeleton(source.top);
  const material = source.mesh.material.clone();
  // Flatten the soft sleeves and hem where they meet the paving. The
  // skinned anchor points and the underlying live model stay unchanged.
  material.onBeforeCompile = (shader) => {
    source.mesh.material.onBeforeCompile(shader);
    shader.vertexShader = shader.vertexShader.replace(
      "#include <skinning_vertex>",
      `#include <skinning_vertex>
       vec3 upLocal = vec3(modelMatrix[0].y, modelMatrix[1].y, modelMatrix[2].y);
       float groundY = dot(transformed, upLocal) + modelMatrix[3].y;
       transformed += upLocal * max(0.0, 0.032 - groundY);`,
    );
  };
  material.emissive.set(0);
  material.transparent = true;
  const mesh = new T.SkinnedMesh(source.mesh.geometry, material);
  mesh.add(rig.hips);
  mesh.bind(
    new T.Skeleton(rig.bones, source.mesh.skeleton.boneInverses),
    source.mesh.bindMatrix,
  );
  mesh.frustumCulled = false;
  group.add(mesh);
  const shade = shadow(group);
  shade.renderOrder = -2;
  const wounds = new Map();
  const initial = rig.bones.map(() => new T.Quaternion());
  const axis = new T.Vector3(),
    start = new T.Vector3(),
    facing = new T.Quaternion();
  const point = new T.Vector3(),
    temp = new T.Vector3(),
    feet = new T.Vector3();
  const turn = new T.Quaternion(),
    bend = new T.Quaternion();
  let age = lifetime,
    nextDrop,
    side,
    sideways,
    zombie,
    wound,
    hit,
    supports;

  function begin(model, actor, contact, undead, headshot, roll) {
    age = 0;
    nextDrop = rest;
    zombie = undead;
    hit = contact;
    supports = model.supports;
    mesh.visible = shade.visible = true;
    mesh.geometry = model.mesh.geometry;
    mesh.skeleton.boneInverses = model.mesh.skeleton.boneInverses;
    material.map = model.mesh.material.map;
    material.opacity = 1;
    material.alphaTest = alphaCutoff;
    shade.material.opacity = 0.96;
    for (let i = 0; i < rig.bones.length; i++) {
      const src = model.rig.bones[i];
      rig.bones[i].position.copy(src.position);
      initial[i].copy(src.quaternion);
    }
    rig.neck.scale.setScalar(headshot ? 0.001 : 1);
    if (headshot) {
      if (!wounds.has(zombie)) {
        const detail = collarWound(zombie);
        rig.spine.add(detail);
        wounds.set(zombie, detail);
      }
      wound = wounds.get(zombie);
      wound.position.copy(rig.neck.position);
      wound.position.x = model.collarX;
      wound.material.opacity = 1;
      wound.visible = true;
    }
    start.copy(actor.position);
    facing.copy(actor.quaternion);
    // Bias side falls into the open path instead of the scenery.
    side = Math.abs(start.x) > 0.74 ? -Math.sign(start.x) : roll < 0.5 ? 1 : -1;
    sideways = (roll * 2) % 1 < 0.55;
    const clearance = smooth(-start.z, 1.55, 4.45);
    const angle = side * (sideways ? 0.53 + 0.64 * clearance : 0.26);
    axis.set(-Math.cos(angle), 0, -Math.sin(angle));
    turn.setFromAxisAngle(up, actor.rotation.y);
    pose(0);
  }

  function rotate(joint, x, y, z, weight) {
    joint.rotation.set(x, y, z);
    joint.quaternion.slerp(initial[rig.bones.indexOf(joint)], 1 - weight);
  }

  function pose(t) {
    // The knees fold before the pelvis hits. The torso follows, with one
    // short rebound at the shoulders and a later flop of the head and cloth.
    const release = smooth(t, 0, 0.25);
    const kick = pulse(t, 0, 0.105, 0.32);
    const buckle = pulse(t, 0.06, 0.42, 0.76);
    const impact = pulse(t, 0.55, 0.685, 0.77);
    const recoil = pulse(t, 0.685, 0.77, 0.9);
    const p = Math.min(1, t / 0.685);
    const down = smooth(t, 0.27, 0.74);
    const angle =
      1.54 * (0.22 * p + 0.78 * p * p) + 0.055 * impact - 0.041 * recoil;
    mesh.quaternion
      .copy(facing)
      .slerp(turn, smooth(t, 0, 0.61))
      .multiply(bend.setFromAxisAngle(axis, angle));
    const curl = sideways ? 0.64 : 0.38;
    for (const dir of [-1, 1]) {
      const lead = dir === side;
      const thigh = dir < 0 ? rig.skirtLeft : rig.skirtRight;
      const knee = dir < 0 ? rig.kneeLeft : rig.kneeRight;
      const flex = 0.64 * buckle + (lead ? 0.56 : 1) * curl * down;
      rotate(
        thigh,
        -flex,
        0.07 * dir * down,
        dir * (0.06 - 0.145 * down),
        release,
      );
      rotate(knee, flex * (lead ? 1.86 : 1.64), 0, dir * 0.05 * down, release);
      rotate(
        dir < 0 ? rig.left : rig.right,
        -0.32 * kick + (lead ? 0.28 : -0.18) * down,
        dir * 0.17 * down,
        dir * ((lead ? 0.13 : 0.31) * down + 0.39 * buckle - 0.12 * recoil),
        release,
      );
    }
    rotate(
      rig.spine,
      -0.19 * kick + 0.34 * buckle + curl * 0.18 * down,
      -side * (0.19 * buckle + 0.22 * down),
      -side * (0.095 * down + 0.08 * kick),
      smooth(t, 0, 0.08),
    );
    rig.spine.quaternion.premultiply(
      bend.setFromAxisAngle(
        axis,
        -0.37 * pulse(t, 0.16, 0.52, 0.75) + 0.05 * impact - 0.051 * recoil,
      ),
    );
    rotate(
      rig.neck,
      -0.36 * kick + 0.39 * buckle + 0.18 * down - 0.21 * impact,
      -side * (0.54 * down + 0.19 * recoil),
      -side * (0.18 * down - 0.18 * impact),
      smooth(t, 0.025, 0.18),
    );
    rotate(
      rig.veil,
      0.42 * buckle - 0.16 * down,
      side * 0.24 * down,
      0.17 * side * recoil,
      release,
    );

    // Anchor the shoes during the buckle, then let them slide as the hips
    // come down. The lowest skinned sample supports the body on uneven folds.
    mesh.position
      .copy(start)
      .add(rig.hips.position)
      .sub(temp.copy(rig.hips.position).applyQuaternion(mesh.quaternion));
    mesh.updateMatrixWorld(true);
    feet.set(0, 0, 0);
    for (const knee of [rig.kneeLeft, rig.kneeRight])
      feet.add(temp.set(0, knee.position.y, 0).applyMatrix4(knee.matrixWorld));
    feet.multiplyScalar(0.5);
    let floor = Infinity;
    for (const i of supports)
      floor = Math.min(
        floor,
        mesh.getVertexPosition(i, temp).applyMatrix4(mesh.matrixWorld).y,
      );
    const anchor = smooth(t, 0, 0.28) * (0.98 - 0.14 * down);
    mesh.position.x += (start.x - feet.x) * anchor;
    mesh.position.z += (start.z - feet.z) * anchor;
    const grounded = 0.026 - floor;
    const hipHeight = rig.hips.matrixWorld.elements[13] + grounded;
    // Cloth touching the floor cannot hold the pelvis up. Let the pelvis
    // settle as the knees give way and the weight transfers to the shoulder.
    const cushion = 0.224 + 0.04 * recoil - 0.026 * impact;
    mesh.position.y +=
      grounded * smooth(t, 0, 0.175) -
      Math.max(0, hipHeight - cushion) * smooth(t, 0.325, 0.685);
    mesh.updateMatrixWorld(true);
    point.setFromMatrixPosition(rig.hips.matrixWorld);
    shade.position.set(point.x, 0.049, point.z);
    const direction = temp.copy(up).applyQuaternion(mesh.quaternion);
    shade.rotation.order = "YXZ";
    shade.rotation.y = Math.atan2(direction.x, direction.z);
    shade.scale.set(1 - 0.19 * down, 1 + 1.65 * down, 1);
  }

  function emissionPoint() {
    if (wound) return point.set(0, 0.075, 0.02).applyMatrix4(wound.matrixWorld);
    const { face, weights } = hit;
    point.set(0, 0, 0);
    point.addScaledVector(mesh.getVertexPosition(face.a, temp), weights.x);
    point.addScaledVector(mesh.getVertexPosition(face.b, temp), weights.y);
    point.addScaledVector(mesh.getVertexPosition(face.c, temp), weights.z);
    return point.applyMatrix4(mesh.matrixWorld);
  }

  function clear() {
    mesh.visible = shade.visible = false;
    if (wound) wound.visible = false;
    wound = hit = null;
    age = lifetime;
  }

  function update(dt, blood) {
    if (!mesh.visible || !dt) return;
    const previous = age;
    age += dt;
    if (age >= lifetime) return clear();
    if (previous < rest) pose(Math.min(rest, age));
    // Schedule pulses within the frame. The particle simulation advances
    // them by dt immediately after this, just like the original spray.
    while (nextDrop <= age && nextDrop < dry) {
      // Skip pulses that would already have expired on a slow frame.
      if (age - nextDrop < 0.25)
        blood.sprinkle(
          emissionPoint(),
          zombie,
          1 - (nextDrop - rest),
          previous - nextDrop,
        );
      nextDrop += 0.057;
    }
    const opacity = 1 - smooth(age, dry, lifetime);
    material.opacity = opacity;
    material.alphaTest = alphaCutoff * opacity;
    if (wound) wound.material.opacity = opacity;
    shade.material.opacity = 0.96 * opacity;
  }
  return { begin, clear, update, mesh, rig };
}

// The spawn gap is 1.12 s. Two reusable bodies cover overlapping deaths.
export function createFalls(
  shadow,
  blood,
  seed = 1 + (Date.now() % 2147483646),
) {
  const group = new T.Group();
  const slots = [];
  function start(model, actor, contact, zombie, headshot) {
    let slot = slots.find((b) => !b.mesh.visible);
    if (!slot && slots.length < 2) {
      slot = makeBody(group, model, shadow);
      slots.push(slot);
    }
    slot ??= slots[0];
    slot.clear();
    seed = (seed * 16807) % 2147483647;
    slot.begin(model, actor, contact, zombie, headshot, seed / 2147483647);
    return slot;
  }
  return {
    group,
    start,
    update(dt) {
      for (const slot of slots) slot.update(dt, blood);
    },
    clear() {
      for (const slot of slots) slot.clear();
    },
  };
}
