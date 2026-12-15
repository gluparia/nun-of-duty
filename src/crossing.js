import * as T from "three";
import { collarWound } from "./wound.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  portrait,
  cassock,
  shirt,
  hem,
  fold,
  volume,
} from "./crossing-geometry.js";

const up = new T.Vector3(0, 1, 0);
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const tau = Math.PI * 2;
const ease = T.MathUtils.smoothstep;

function attach(parent, object, x = 0, y = 0, z = 0) {
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

function joint(parent, x, y, z) {
  return attach(parent, new T.Group(), x, y, z);
}

// The axis of a limb is local +Y, from the proximal joint to the distal one.
function connect(part, from, to) {
  const d = to.clone().sub(from);
  part.position.copy(from);
  part.scale.y = d.length();
  part.quaternion.setFromUnitVectors(up, d.normalize());
}

function ellipsoid(x, y, z, w, h, d, roll = 0) {
  return new T.SphereGeometry(1, 12, 8)
    .scale(w, h, d)
    .rotateZ(roll)
    .translate(x, y, z);
}

function openPalm() {
  const parts = [ellipsoid(0.006, 0.004, 0, 0.021, 0.028, 0.012)];
  for (let i = 0; i < 4; i++) {
    parts.push(
      ellipsoid(
        0.03 - 0.003 * Math.abs(i - 2),
        0.016 - i * 0.011,
        0,
        0.018 + 0.003 * Math.sin(i),
        0.005,
        0.006,
        0.47 - i * 0.235,
      ),
    );
  }
  parts.push(ellipsoid(-0.003, 0.024, 0, 0.008, 0.016, 0.008, 0.4));
  return mergeGeometries(parts);
}

function hand(grip) {
  const parts = [ellipsoid(-0.011, 0.003, 0, 0.051, 0.051, 0.038, -0.23)];
  for (let i = 0; i < 4; i++) {
    const x = -0.028 + i * 0.019,
      h = 0.027 - Math.abs(1 - i) * 0.003;
    parts.push(ellipsoid(x, -0.015, 0.029, 0.012, h, 0.018, -0.21));
    parts.push(ellipsoid(x + 0.005, -0.029, 0.012, 0.011, 0.012, 0.023));
  }
  parts.push(ellipsoid(0.026, 0.018, 0.03, 0.015, 0.033, 0.016, 0.88));
  const geometry = mergeGeometries(parts);
  if (!grip) geometry.scale(0.69, 0.71, 0.7);
  return geometry;
}

function sleeve(upper) {
  const rows = upper
    ? [
        [-0.12, 0, 0, 569, 570, 384],
        [-0.07, 0.062, 0.061, 534, 599, 399],
        [0.07, 0.081, 0.085, 516, 620, 427],
        [0.55, 0.074, 0.076, 545, 640, 563],
        [0.81, 0.081, 0.084, 564, 666, 646],
        [1.08, 0.077, 0.075, 578, 673, 701],
        [1.17, 0, 0, 630, 631, 711],
      ]
    : [
        [-0.15, 0, 0, 635, 636, 662],
        [-0.07, 0.066, 0.067, 586, 681, 691],
        [0.15, 0.077, 0.08, 590, 693, 753],
        [0.29, 0.082, 0.077, 590, 698, 799],
        [0.53, 0.073, 0.075, 591, 697, 838],
        [0.95, 0.068, 0.069, 604, 696, 936],
        [1, 0.067, 0.068, 609, 695, 951],
        [1.02, 0.04, 0.042, 616, 677, 963],
        [1.06, 0, 0, 639, 640, 968],
      ];
  return volume(
    rows,
    (p, t, f, a) => {
      const pleat =
        0.004 * Math.sin(8 * a + p.y * 5) + 0.003 * Math.cos(28 * p.y + a);
      p.x += t * pleat;
      p.z += f * pleat;
    },
    16,
  );
}

function limb(w, r) {
  return volume(
    [
      [-0.13, 0, 0],
      [-0.09, w * 0.77, w * 0.76],
      [0.12, w, w],
      [0.5, w * 0.92, w * 0.94],
      [0.92, r, r],
      [1, r, r],
      [1.1, 0, 0],
    ],
    null,
    12,
  );
}

function armSkin(upper) {
  const profile = upper
    ? [
        [-0.19, 0.003, 0.003, 803, 834, 506],
        [-0.095, 0.036, 0.036, 803, 837, 537],
        [0.13, 0.041, 0.042, 787, 846, 583],
        [0.42, 0.037, 0.036, 788, 840, 628],
        [0.78, 0.031, 0.031, 777, 830, 727],
        [1, 0.03, 0.03, 775, 824, 755],
        [1.13, 0.019, 0.019, 776, 823, 760],
        [1.16, 0, 0, 795, 801, 767],
      ]
    : [
        [-0.16, 0.004, 0.004, 795, 799, 762],
        [-0.09, 0.024, 0.025, 773, 820, 768],
        [0.07, 0.033, 0.031, 762, 816, 806],
        [0.33, 0.032, 0.03, 764, 813, 862],
        [0.91, 0.022, 0.023, 758, 793, 977],
        [1, 0.023, 0.023, 760, 798, 992],
        [1.1, 0, 0, 767, 779, 1009],
      ];
  return volume(profile, null, 14);
}
function leg(parent, small, paint, side) {
  const size = small ? 0.72 : 1;
  const thigh = small
    ? paint(
        parent,
        volume(
          [
            [-0.21, 0.042, 0.051, 846, 976, 1000],
            [0.02, 0.084, 0.091, 845, 979, 1052],
            [0.5, 0.08, 0.082, 836, 971, 1123],
            [0.77, 0.078, 0.075, 822, 967, 1187],
            [0.83, 0.079, 0.075, 817, 968, 1222],
            [0.86, 0.043, 0.043, 816, 971, 1223],
          ],
          null,
          16,
        ),
        "print",
      )
    : null;
  const knee = small ? paint(parent, limb(0.049, 0.041), "skin") : null;
  const shin = paint(
    parent,
    small
      ? volume(
          [
            [-0.08, 0.02, 0.018],
            [0, 0.042, 0.042],
            [0.23, 0.044, 0.043],
            [0.72, 0.032, 0.031],
            [1, 0.027, 0.028],
          ],
          null,
          12,
        )
      : limb(0.053, 0.048),
    small ? "skin" : "black",
  );
  const sock = small ? paint(parent, limb(0.033, 0.036), "white") : null;
  const shoe = joint(parent);
  const upper = mergeGeometries([
    ellipsoid(0.092, 0.06, 0, 0.136, 0.051, 0.073),
    ellipsoid(0.016, 0.081, 0, 0.096, 0.068, 0.072),
  ]);
  paint(shoe, upper, small ? "blue" : "leather");
  paint(
    shoe,
    ellipsoid(0.073, 0.025, 0, 0.161, 0.025, 0.078),
    small ? "white" : "black",
  );
  if (small) {
    paint(
      shoe,
      mergeGeometries([
        ellipsoid(0.174, 0.057, 0, 0.056, 0.04, 0.07),
        ...[0, 1, 2].map((i) =>
          ellipsoid(
            0.067 + i * 0.024,
            0.133 - i * 0.01,
            0,
            0.006,
            0.006,
            0.054,
          ),
        ),
      ]),
      "white",
    );
  }
  shoe.scale.setScalar(size);
  shoe.rotation.y = side * 0.09;
  const depth = side * (small ? 0.058 : 0.096);
  const length = small ? 0.251 : 0.458;
  return (height, cycle, span, down, fall) => {
    // Advance through the stance at world speed, then lift for the return.
    const phase = (cycle + (side === 1 ? 0.5 : 0)) % 1;
    const swing = Math.max(0, (phase - 0.44) / 0.56);
    const dx = span * (swing ? -0.22 + 0.44 * ease(swing, 0, 1) : 0.22 - phase);
    const lift = 0.138 * size * Math.sin(Math.PI * swing) ** 2;
    const slide = small ? ease(fall, 0.11, 0.87 + side * 0.08) : down;
    shoe.position.set(
      dx * (1 - slide) +
        slide * (small ? 0.434 + side * 0.038 : 0.38 + side * 0.085),
      lift * (1 - slide) + (small ? 0.04 : 0.048) * slide,
      depth + side * slide * 0.06,
    );
    shoe.rotation.z =
      -0.39 * Math.sin(tau * swing) * (1 - slide) + 0.32 * slide;
    shoe.rotation.x = side * 1.1 * slide;
    const ankle = V(dx, lift + 0.093 * size, depth);
    if (small && slide) {
      const offset = V(0, 0.093 * size, 0);
      offset.lerp(offset.clone().applyQuaternion(shoe.quaternion), slide);
      ankle.copy(shoe.position).add(offset);
    }
    const hip = V(0, height, depth);
    const delta = ankle.clone().sub(hip);
    const bend = Math.sqrt(
      Math.max(0.0001, length ** 2 - delta.lengthSq() / 4),
    );
    const pole = V(-delta.y, delta.x).normalize();
    if (small && slide) {
      // The knees bend forward first, then turn to the side as the feet roll.
      const sideBend = V(0, 0.22, side);
      sideBend.addScaledVector(delta, -sideBend.dot(delta) / delta.lengthSq());
      pole.lerp(sideBend.normalize(), ease(fall, 0.46, 1.03)).normalize();
    }
    const mid = hip.clone().lerp(ankle, 0.5).addScaledVector(pole, bend);
    if (thigh) connect(thigh, hip, mid);
    if (knee) connect(knee, hip.clone().lerp(mid, 0.7), mid);
    // Only the boots protrude beneath the priest's cassock.
    if (!small)
      ankle.lerp(V(0.38 + side * 0.085, 0.107, shoe.position.z), slide);
    connect(
      shin,
      small
        ? mid
        : ankle.clone().add(V(-0.16 * slide, 0.159 - 0.12 * slide, 0)),
      ankle,
    );
    if (sock) connect(sock, ankle.clone().lerp(mid, 0.26), ankle);
  };
}

function boyArm(parent, paint, side) {
  const upper = paint(parent, armSkin(true), "print");
  const jointSkin = paint(parent, ellipsoid(0, 0, 0, 0.03, 0.03, 0.03), "skin");
  const lower = paint(parent, armSkin(false), "print");
  const fist = paint(parent, side < 0 ? hand(false) : openPalm(), "skin");
  const origin = V(side * 0.099, 0.307, 0);
  return (step, alert, run, fall) => {
    const reach = step * side;
    const elbow =
      side < 0
        ? V(-0.072 + reach * 0.037, 0.157 + 0.026 * reach, 0.104)
        : V(0.21 + 0.032 * reach, 0.198 + 0.036 * reach, 0.023);
    const end =
      side < 0
        ? V(0.032 + reach * 0.026, 0.26 + 0.061 * alert, 0.169)
        : V(0.334 + 0.035 * reach, 0.238 + 0.088 * alert, 0.094);
    // On release the reaching arms tuck in and swing against the legs.
    elbow.lerp(V(0.12 * reach, 0.168, side * 0.095), run);
    end.lerp(V(0.138 + 0.123 * reach, 0.228 + 0.06 * reach, side * 0.069), run);
    const limp = ease(fall, 0.09 + side * 0.055, 0.92 + side * 0.14);
    if (limp) {
      elbow.lerp(V(side * 0.073, 0.17, side < 0 ? 0.116 : -0.095), limp);
      end.lerp(
        V(-0.05, side < 0 ? 0.032 : 0.085, side < 0 ? 0.15 : -0.146),
        limp,
      );
    }
    jointSkin.position.copy(elbow);
    connect(upper, origin, elbow);
    connect(lower, elbow, end);
    fist.position.copy(end);
    fist.rotation.z = T.MathUtils.lerp(
      (side < 0 ? 0.94 : 0.54) + reach * 0.25,
      -1.42,
      limp,
    );
  };
}

function collapseBoy(body, chest, skull, fall, down) {
  // Let the hips sink before the shoulder reaches the floor. The head
  // lags the torso and settles after the slight rebound of the shoulder.
  const tip = ease(fall, 0.24, 1.04);
  const fold = ease(fall, 0.035, 0.42) * (1 - tip);
  const settle = ease(fall, 1, 1.09) * (1 - ease(fall, 1.09, 1.23));
  const lerp = T.MathUtils.lerp;
  body.position.y = lerp(body.position.y, 0.114, down) - 0.064 * fold;
  chest.rotation.z =
    lerp(chest.rotation.z, 1.542, tip) - 0.21 * fold - 0.048 * settle;
  chest.rotation.x += 0.3 * fold;
  chest.rotation.y = lerp(chest.rotation.y, 0.14, down);
  skull.rotation.z =
    lerp(skull.rotation.z, 0.01, ease(fall, 0.69, 1.16)) -
    0.43 * fold -
    0.15 * settle;
  skull.rotation.y = lerp(skull.rotation.y, -0.32, tip);
}

function figure(root, paint, small, soft) {
  const base = joint(root);
  base.name = small ? "boy" : "priest";
  const body = joint(base);
  const chest = joint(body);
  chest.name = small ? "shirt" : "cassock";
  paint(chest, small ? shirt() : cassock(), "print");
  const skull = paint(chest, portrait(small), "print");
  skull.name = small ? "boyHead" : "priestHead";
  skull.position.set(0, small ? 0.392 : 0.486, small ? 0.008 : 0.044);
  skull.scale.setScalar(small ? 1.06 : 1.067);
  let neck;
  if (small) {
    paint(chest, ellipsoid(0, -0.021, 0, 0.117, 0.077, 0.092), "blue");
  } else {
    neck = paint(chest, ellipsoid(0, 0.533, 0, 0.069, 0.061, 0.068), "hand");
  }
  const feet = joint(base);
  const legs = [-1, 1].map((side) => leg(feet, small, paint, side));
  const arms = small ? [-1, 1].map((side) => boyArm(chest, paint, side)) : [];
  const shadow = attach(
    root,
    new T.Mesh(
      new T.PlaneGeometry(small ? 1.04 : 1.6, small ? 0.59 : 0.96),
      new T.MeshBasicMaterial({
        map: soft,
        color: 0x060416,
        transparent: true,
        depthWrite: false,
      }),
    ),
  );
  shadow.rotation.x = -Math.PI / 2;
  function walk(time, speed, fade, view, down = 0, run = 0, fall = 0) {
    const span = small ? 1.015 : 1.57;
    const cycle = (time * speed) / span + (small ? 0.13 : 0);
    const angle = tau * cycle,
      step = Math.sin(angle);
    const bob = -Math.cos(2 * angle) * 0.017;
    body.position.y = (small ? 0.528 : 0.752) + bob;
    // Their feet advance along the path. Their shoulders turn to keep the
    // priest crouched behind the boy as the viewing angle changes.
    feet.rotation.y = -view * (1 - down);
    chest.rotation.order = "ZXY";
    chest.rotation.y = (small ? 0.22 : 0.04) + 0.095 * step - view * run;
    chest.rotation.z = small
      ? -0.09 + 0.066 * Math.sin(time * 5.4) - 0.21 * run
      : 0.055 + 0.11 * Math.sin(time * 3.4) - 0.03 * step;
    chest.rotation.x = small ? 0.042 : 0.19;
    const glance = 0.5 + 0.5 * Math.sin(time * 4);
    skull.rotation.set(
      small ? -0.115 + 0.056 * step : -0.102 + 0.037 * Math.cos(2 * angle),
      -chest.rotation.y + (small ? -0.36 * glance + 0.89 * run : 0.09 * step),
      small ? 0.16 + 0.071 * Math.cos(time * 5) : -0.035 + 0.066 * step,
      "YXZ",
    );
    if (fall) collapseBoy(body, chest, skull, fall, down);
    for (const move of legs) move(body.position.y, cycle, span, down, fall);
    for (const move of arms) move(step, glance, run, fall);
    shadow.position.set(base.position.x, 0.014, base.position.z);
    if (small) shadow.scale.set(1 + 0.69 * down, 1 + 0.33 * down, 1);
    shadow.material.opacity = 0.94 * (1 - fade);
    return step;
  }
  return { base, body, chest, skull, neck, shadow, walk };
}

// The reaching arm solves from the shoulder to the fabric, not to an
// independently animated hand. Both ends follow their own moving torso.
function linkedArm(root, priest, boy, paint, boyPaint) {
  const cotton = boyPaint(boy.chest, fold(), "print");
  cotton.position.set(0.079, 0.31, -0.05);
  cotton.rotation.order = "YXZ";
  cotton.rotation.y = -2.48;
  const upper = paint(root, sleeve(true), "print");
  const lower = paint(root, sleeve(false), "print");
  const grip = paint(root, hand(true), "hand");
  grip.scale.setScalar(1.14);
  const ring = paint(grip, new T.TorusGeometry(0.013, 0.0035, 6, 12), "gold");
  ring.rotation.x = Math.PI / 2;
  ring.position.set(-0.009, -0.012, 0.031);
  const shoulder = joint(priest.chest, 0.192, 0.418, 0);
  const pinch = joint(cotton, -0.19, 0, 0);
  const point = (node) => root.worldToLocal(node.getWorldPosition(V()));
  return (step, release, down, flee) => {
    cotton.scale.x = 1 + 0.065 * step - 0.94 * release;
    cotton.rotation.z = 0.08 + 0.085 * step;
    cotton.visible = release < 0.77;
    const from = point(shoulder);
    const grasp = point(pinch);
    const slack = from.clone().add(V(0.18 + 0.13 * release, -0.36, 0.23));
    if (flee)
      slack.lerp(
        from.clone().add(V(0.18 + 0.31 * step, -0.27 + 0.08 * step, 0.22)),
        flee,
      );
    slack.lerp(from.clone().add(V(0.47, 0, 0.31)), down);
    slack.y = Math.max(0.055, slack.y - down * 0.49);
    const to = grasp.lerp(slack, release);
    const axis = to.clone().sub(from);
    const bend = Math.sqrt(Math.max(0.003, 0.316 ** 2 - axis.lengthSq() / 4));
    axis.normalize();
    const outside = V(0.86, -0.07, -0.26);
    outside.addScaledVector(axis, -outside.dot(axis)).normalize();
    const elbow = from.clone().lerp(to, 0.5).addScaledVector(outside, bend);
    elbow.y = Math.max(0.079, elbow.y);
    connect(upper, from, elbow);
    connect(lower, elbow, to.clone().lerp(elbow, 0.112));
    grip.position.copy(to);
    grip.rotation.set(0.1 + 1.1 * down, 0.25, -0.26 + 0.09 * step);
  };
}

export function crossing(sheet, soft) {
  const mesh = new T.Group();
  const parts = [];
  const palette = {
    print: { map: sheet.map, vertexColors: true, alphaTest: 0.54 },
    hand: { color: 0xc47d5d },
    skin: { color: 0xcb8762 },
    gold: { color: 0xffcc56 },
    black: { color: 0x181418 },
    blue: { color: 0x28354f },
    leather: { color: 0x322629 },
    white: { color: 0xe3d6c4 },
  };
  const materials = new Map();
  function paint(parent, geometry, key) {
    if (!materials.has(key))
      materials.set(key, new T.MeshLambertMaterial(palette[key]));
    const part = attach(parent, new T.Mesh(geometry, materials.get(key)));
    parts.push(part);
    return part;
  }
  // Every visible surface, including the pulled fabric, belongs to one
  // character. The gripping hand and ring still belong to the priest.
  const childParts = new Set();
  function boyPaint(...args) {
    const part = paint(...args);
    childParts.add(part);
    return part;
  }
  const pair = joint(mesh);
  const priest = figure(pair, paint, false, soft);
  const boy = figure(pair, boyPaint, true, soft);
  const garment = paint(priest.body, hem(), "print");
  const skirt = garment.geometry.attributes.position;
  const rest = skirt.array.slice();
  garment.geometry.boundingSphere = new T.Sphere(V(0, -0.25, 0), 1.1);
  const hold = linkedArm(pair, priest, boy, paint, boyPaint);
  let wound;

  function animate(pos) {
    mesh.scale.x = pos.direction;
    const fall = pos.fall;
    const priestFall = pos.rescued ? fall : 0;
    const boyFall = pos.rescued ? 0 : fall;
    const release = ease(fall, 0, 0.14);
    const fade = ease(fall, 1.91, 2.14);
    const t = pos.age;
    const view = Math.atan2(-pos.x * pos.direction, -pos.z);
    pair.rotation.y = view;
    const down = ease(priestFall, 0.13, 0.66);
    const run = ease(priestFall, 0.06, 0.29);
    const flee = ease(boyFall, 0.05, 0.32);
    // Accelerate into the sprint without changing the foot phase on release.
    const flight = Math.max(0, fall - 0.05);
    const escape = 4.6 * (flight - 0.11 * (1 - Math.exp(-flight / 0.11)));
    const priestRun = pos.rescued ? 0 : escape;
    const boyRun = pos.rescued ? escape : 0;
    const shift = Math.sin(t * 3.4);
    // Separate paths in depth keep the silhouettes aligned along the entire
    // crossing. He leans out and pulls back without changing which mesh is hit.
    priest.base.position.set(
      -0.024 - 0.044 * shift + priestRun * Math.cos(view),
      0,
      -0.335 + priestRun * Math.sin(view),
    );
    boy.base.position.set(
      0.012 +
        0.024 * Math.sin(t * 5.4) +
        boyRun * Math.cos(view) +
        0.1 * ease(boyFall, 0, 0.36),
      0,
      0.29 + boyRun * Math.sin(view),
    );
    const step = priest.walk(
      t + priestRun / pos.speed,
      pos.speed,
      fade,
      view,
      down,
      flee,
    );
    boy.walk(
      t + boyRun / pos.speed,
      pos.speed,
      fade,
      view,
      ease(boyFall, 0.065, 0.83),
      run,
      boyFall,
    );
    priest.chest.rotation.z -= 0.28 * flee;
    priest.skull.rotation.y += (0.44 - view * 0.3) * flee;
    const flinch = (pos.flinch || 0) / 0.22;
    priest.chest.rotation.x -= flinch * 0.17;
    priest.skull.rotation.x -= flinch * 0.19;
    const burst = pos.rescued && pos.burst;
    priest.skull.visible = priest.neck.visible = !burst;
    if (burst && !wound) {
      wound = attach(priest.chest, collarWound(false), 0, 0.551, 0.01);
      wound.scale.setScalar(0.95);
    }
    if (wound) {
      wound.visible = !!burst;
      wound.material.opacity = 1 - fade;
    }
    // The pelvis drops first. The torso tips over the bent knees, with
    // a short shoulder rebound and a later, independent head movement.
    const buckle =
      ease(priestFall, 0.045, 0.34) * (1 - ease(priestFall, 0.34, 0.69));
    const impact =
      ease(priestFall, 0.56, 0.69) * (1 - ease(priestFall, 0.69, 0.78));
    const rebound =
      ease(priestFall, 0.69, 0.77) * (1 - ease(priestFall, 0.77, 0.91));
    const tip = ease(priestFall, 0.12, 0.72);
    const lerp = T.MathUtils.lerp;
    const hip = priest.body.position;
    hip.y = lerp(hip.y, 0.224, down) - 0.125 * buckle + 0.027 * rebound;
    hip.x = -0.41 * down + 0.074 * buckle;
    hip.z = -0.12 * down;
    priest.chest.rotation.z =
      lerp(priest.chest.rotation.z, 1.56, tip) +
      0.078 * impact -
      0.07 * rebound;
    priest.chest.rotation.x =
      lerp(priest.chest.rotation.x, -0.26, tip) -
      0.32 * (pos.rescued ? release : 0) * (1 - tip) +
      0.44 * buckle;
    priest.chest.rotation.y += 0.24 * down;
    priest.skull.rotation.z +=
      -0.38 * buckle + 0.23 * ease(priestFall, 0.47, 0.84) - 0.12 * rebound;
    priest.skull.rotation.y -= 0.42 * down;
    priest.shadow.position.x += hip.x;
    priest.shadow.position.z += hip.z;
    priest.shadow.scale.set(1 + 0.63 * down, 1 + 0.3 * down, 1);
    hold(step, release, down, flee);
    garment.rotation.y = priest.chest.rotation.y * 0.65 * (1 - down);
    // Wrap the hem over the folding knees and let the fabric spread on the
    // paving. The waist follows the pelvis while the shoes slide out.
    for (let i = 0; i < skirt.count; i++) {
      const x = rest[i * 3],
        y = rest[i * 3 + 1],
        depth = rest[i * 3 + 2];
      const u = Math.max(0, -y / 0.766);
      const knee = Math.sin(Math.PI * u);
      const walkX =
        x + u * u * ((0.51 + 0.33 * flee) * step * depth - 0.048 - 0.07 * flee);
      const walkY =
        y * 0.78 + u * u * (0.037 * step * depth + 0.024 * Math.abs(step));
      const curl = down * 1.49 + knee * buckle * 0.45;
      const roundX = Math.cos(curl) * x;
      const roundY = -Math.sin(curl) * x;
      skirt.setX(
        i,
        lerp(walkX - x, u * 0.72, down) + roundX + 0.17 * buckle * knee,
      );
      const height = lerp(walkY, -0.09 * u + 0.072 * knee, down) + roundY;
      skirt.setY(i, Math.max(0.004 - hip.y, height));
      skirt.setZ(i, depth + down * (0.14 * u - 0.18 * knee));
    }
    skirt.needsUpdate = true;
    for (const m of materials.values()) {
      if (m.transparent !== fade > 0) {
        m.transparent = fade > 0;
        m.needsUpdate = true;
      }
      if (m.map) m.alphaTest = 0.54 * (1 - fade);
      m.opacity = 1 - fade;
    }
  }
  const bound = new T.Sphere(V(), 1.55);
  function intersect(ray) {
    mesh.localToWorld(bound.center.set(0, 0.91, 0));
    if (!ray.ray.intersectsSphere(bound)) return null;
    for (const hit of ray.intersectObjects(parts, false)) {
      if (!hit.object.visible) continue;
      if (hit.object.material.map) {
        const col = Math.min(
          sheet.width - 1,
          Math.floor(hit.uv.x * sheet.width),
        );
        const row = Math.min(
          sheet.height - 1,
          Math.floor((1 - hit.uv.y) * sheet.height),
        );
        if (sheet.mask[row * sheet.width + col] < 0.54 * 255) continue;
      }
      return {
        point: hit.point,
        distance: hit.distance,
        headshot: hit.object === priest.skull,
        hostage: childParts.has(hit.object),
        part: parts.indexOf(hit.object),
        face: hit.face,
        weights: hit.barycoord,
      };
    }
    return null;
  }
  return {
    mesh,
    animate,
    intersect,
    copy: () => crossing(sheet, soft),
    // Use the same triangle on the independent fall rig. This also follows
    // the folding garment after its vertices leave their walking positions.
    impactPoint({ part, face, weights }) {
      const object = parts[part];
      const vertex = V();
      const p = V();
      for (const [index, weight] of [
        [face.a, weights.x],
        [face.b, weights.y],
        [face.c, weights.z],
      ])
        p.addScaledVector(object.getVertexPosition(index, vertex), weight);
      return object.localToWorld(p);
    },
    woundPoint: () => wound.localToWorld(V(0, 0.07, 0)),
    priestHead: priest.skull,
    boyHead: boy.skull,
    top: 1.8,
    sockets: [],
  };
}
