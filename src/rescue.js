import { Group } from "three";

const fadeStart = 1.91;
const lifetime = 2.14;

// Keep the escape and fall separate from the active target and the replay.
// The 1.12 s spawn gap limits overlapping rescues to two.
export function createRescues(blood) {
  const group = new Group();
  const slots = [];
  function start(source, pose, contact) {
    let slot = slots.find((s) => !s.cast.mesh.visible);
    if (!slot && slots.length < 2) {
      slot = { cast: source.copy() };
      slots.push(slot);
      group.add(slot.cast.mesh);
    }
    slot ??= slots[0];
    const { cast } = slot;
    slot.pose = { ...pose, fall: 0 };
    // The priest already has an initial spray. On a direct hit on the boy,
    // start with small drops at the contact and follow the moving triangle.
    slot.nextDrop = pose.rescued ? 0.91 : 0.08;
    if (!pose.rescued) blood.sprinkle(contact.point, false, 0.72, 0);
    slot.contact = contact;
    cast.mesh.position.set(pose.x, pose.y, pose.z);
    cast.mesh.visible = true;
    cast.animate(slot.pose);
    return cast;
  }
  function update(dt) {
    for (const slot of slots) {
      const { cast, pose } = slot;
      if (!cast.mesh.visible || !dt) continue;
      const previous = pose.fall;
      pose.fall += dt;
      if (pose.fall >= lifetime) {
        cast.mesh.visible = false;
        continue;
      }
      cast.animate(pose);
      while (slot.nextDrop <= pose.fall && slot.nextDrop < fadeStart) {
        if (pose.fall - slot.nextDrop < 0.25) {
          const point = pose.burst
            ? cast.woundPoint()
            : cast.impactPoint(slot.contact);
          const remaining = fadeStart - slot.nextDrop;
          blood.sprinkle(
            point,
            false,
            pose.rescued ? remaining : (0.72 * remaining) / fadeStart,
            previous - slot.nextDrop,
          );
        }
        slot.nextDrop += pose.rescued ? 0.057 : 0.08;
      }
    }
  }
  return {
    group,
    start,
    update,
    clear() {
      for (const { cast } of slots) cast.mesh.visible = false;
    },
  };
}
