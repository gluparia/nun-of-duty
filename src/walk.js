import { CatmullRomCurve3, MathUtils, Vector3 } from "three";
import { route, timeUntilWalk, travelSeconds } from "./round.js";

// The wait belongs to the renderer. Never record it as game time. Stop even
// a long frame at the first replay millisecond that ends this encounter.
export function playableSeconds(s, seconds, ready) {
  if (s.travel) return ready(s.travel.destination) ? seconds : 0;
  if (ready((s.place + 1) % route.length)) return seconds;
  return Math.min(seconds, Math.ceil(timeUntilWalk(s) * 1000) / 1000);
}

// Local ground coordinates in each district. Doors share a level sill and
// the same forward axis as the lane on the other side, in that lane's frame.
export const court = { x: -3.54, z: -16.16, angle: 0.32 };
export const frontDepth = 13.72;
export const doors = [
  null,
  { x: 0, y: 0.8, z: -frontDepth + 0.85, angle: 0, width: 2.18, height: 2.58 },
  { x: 7.14, y: 0, z: -10.925, angle: -Math.PI / 2, width: 2.44, height: 3.36 },
  { x: -1.95, y: 0, z: -16.92, angle: 0, width: 3.26, height: 3.84 },
  { x: 0, y: 0, z: -15.98, angle: 0, width: 3.63, height: 3.45 },
];
const landing = 4.8;
const paths = [
  [
    [0, 0],
    [0, -4.5],
    [-0.84, -7.85],
    [-2.46, -12.88],
    [court.x, court.z],
  ],
  [
    [0, 0],
    [0.31, -5.8],
    [0, -10.44],
  ],
  [
    [0, 0],
    [-0.31, -6.3],
    [0.19, -9.17],
    [1.85, -10.7],
    [4.03, -10.925],
  ],
  [
    [0, 0],
    [0.14, -5.25],
    [-0.77, -8.72],
    [-2.72, -11.31],
    [-3.36, -13.88],
    [-2.97, -15.42],
    [-2.08, -16.41],
  ],
  [
    [0, 0],
    [-0.28, -5.8],
    [0.2, -10.36],
    [0, -13.34],
  ],
].map((points, i) => {
  const door = doors[i];
  if (door)
    points.push(
      [door.x, door.z],
      [
        door.x - Math.sin(door.angle) * landing,
        door.z - Math.cos(door.angle) * landing,
      ],
    );
  return new CatmullRomCurve3(points.map(([x, z]) => new Vector3(x, 0, z)));
});

const smooth = MathUtils.smoothstep;
export function walk(index, elapsed, yaw, pitch, reduced = false) {
  const path = paths[index];
  const u = smooth(elapsed, 0.32, travelSeconds);
  const point = path.getPointAt(u);
  // Look a little way round each bend. Feet stay on the path, even while
  // the player turns towards the side door in the middle of the nave.
  const bend = index === 2 || index === 3;
  const look = path
    .getPointAt(Math.min(1, u + (bend ? 0.145 : 0.105)))
    .sub(path.getPointAt(Math.max(0, u - (bend ? 0.063 : 0.018))));
  const motion = Math.sin(Math.PI * u);
  const stride = elapsed * 12.7;
  const amplitude = reduced ? 0 : motion;
  const ahead = Math.atan2(-look.x, -look.z);
  const end = doors[index]?.angle ?? court.angle;
  const aligned = MathUtils.lerp(ahead, end, smooth(u, 0.78, 0.96));
  const turn = MathUtils.lerp(yaw, aligned, smooth(elapsed, 0.25, 1.22));
  const tilt =
    0.048 + pitch * (1 - smooth(elapsed, 0.25, 1.15)) - 0.078 * motion;
  point.x += Math.cos(turn) * amplitude * 0.036 * Math.sin(stride);
  point.z -= Math.sin(turn) * amplitude * 0.036 * Math.sin(stride);
  point.y = 1.65 + amplitude * 0.032 * Math.sin(stride * 2);
  if (index === 1) point.y += 0.8 * smooth(-point.z, 11.35, 12.84);
  return { point, turn, tilt, roll: amplitude * 0.007 * Math.sin(stride), u };
}

export function throughDoor(index, view) {
  const gate = doors[index];
  const point = view.point.clone().sub(new Vector3(gate.x, gate.y, gate.z));
  point.applyAxisAngle(new Vector3(0, 1, 0), -gate.angle);
  const distance = point.z;
  point.z += landing;
  return { ...view, point, distance, turn: view.turn - gate.angle };
}
