import { santaHats } from "./hats.js";
import { powder } from "./powder.js";
import { weather } from "./weather.js";
import { handView } from "./throw.js";
import { impactDelay } from "./pitch.js";
import { snowImpacts } from "./impacts.js";
import { snowSounds } from "./audio.js";

export function christmas(renderer, players, reduced) {
  const hats = santaHats();
  const hand = handView(renderer, reduced);
  const air = weather(reduced);
  const snow = powder();
  const impacts = snowImpacts();
  players.add(snow.cloud);
  return {
    weather: air,
    impactDelay,
    impacts,
    sounds: snowSounds(),
    dress: hats.dress,
    render: hand.render,
    throw(t, drop, golden, point) {
      hand.shot(t, drop, golden, point);
    },
    hit(t, target, contact, finished, flinch) {
      snow.emit(contact.point, t + impactDelay, finished);
      impacts.add(t, target, contact, finished, flinch);
    },
    update(t, dt, place) {
      const height = renderer.domElement.height;
      snow.update(t, height);
      air.update(dt, height, place !== 2);
    },
    reset() {
      air.reset();
      hand.reset();
      snow.reset();
      impacts.reset();
    },
    dispose() {
      hats.dispose();
      hand.dispose();
      snow.dispose();
    },
  };
}
