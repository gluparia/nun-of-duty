import * as T from "three";
import { bake, box, ball, group, tube } from "./model";
import { doors } from "./walk";

// Hinged leaves and the physical opening that they uncover. The opening
// writes a stencil only where neither the doors nor the scenery obscure it.
export function doorway(scene, index, grainMap) {
  const { x, y, z, angle, width, height } = doors[index];
  const root = group(scene, x, y, z, angle);
  const oak = index === 3 ? "#536443" : index === 4 ? "#42303b" : "#59362b";
  const widthOfLeaf = width / 2;
  const leaves = [];
  for (const side of [-1, 1]) {
    const model = group();
    const center = (-side * widthOfLeaf) / 2;
    box(model, oak, center, height / 2, 0, widthOfLeaf + 0.012, height, 0.094);
    for (let i = 0; i < 7; i++) {
      const px = (-side * (i + 0.5) * widthOfLeaf) / 7;
      box(
        model,
        i % 2 === 0 ? oak : "#3a2423",
        px,
        height / 2,
        0.061,
        widthOfLeaf / 7 - 0.008,
        height - 0.016,
        0.029,
      );
    }
    for (const level of [0.16, 0.81]) {
      box(
        model,
        "#231e2a",
        center,
        height * level,
        0.084,
        widthOfLeaf,
        0.117,
        0.042,
      );
      for (let i = 0; i < 5; i++)
        ball(
          model,
          "#bc8850",
          -side * widthOfLeaf * (0.09 + 0.2 * i),
          height * level,
          0.118,
          0.024,
        );
    }
    const key = -side * (widthOfLeaf - 0.196);
    tube(model, "#98632e", key, 1.18, 0.1, 0.123, 0.123, 0.078, 12).rotation.x =
      Math.PI / 2;
    ball(model, "#ffe091", key, 1.18, 0.189, 0.086);
    const leaf = bake(model, [1.5, 1.06, 0.87], [-0.2, 0.6, 0.84], 0, grainMap);
    leaf.position.set(side * widthOfLeaf, 0, 0.1);
    root.add(leaf);
    leaves.push(leaf);
  }
  const mask = new T.Mesh(
    new T.PlaneGeometry(width, height),
    new T.MeshBasicMaterial({
      colorWrite: false,
      depthWrite: false,
      stencilWrite: true,
      stencilRef: 1,
      stencilZPass: T.ReplaceStencilOp,
      transparent: true,
    }),
  );
  mask.position.y = height * 0.5;
  mask.renderOrder = 100;
  root.add(mask);
  function open(fraction) {
    mask.visible = fraction > 0;
    leaves[0].rotation.y = -1.66 * fraction;
    leaves[1].rotation.y = 1.66 * fraction;
  }
  open(0);
  return open;
}

// Draw the next street from the same eye position and perspective, only
// inside the clear part of the doorway. Both views go straight to the screen.
export function renderBeyond(renderer, camera, world) {
  const { scene, materials } = world;
  const background = scene.background;
  renderer.autoClear = false;
  renderer.clearDepth();
  scene.background = null;
  for (const material of materials) {
    material.stencilWrite = true;
    material.stencilFunc = T.EqualStencilFunc;
    material.stencilRef = 1;
  }
  try {
    renderer.render(scene, camera);
  } finally {
    for (const material of materials) material.stencilWrite = false;
    renderer.autoClear = true;
    scene.background = background;
  }
}
