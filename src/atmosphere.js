// The yard uses one draw call. Its two baked lighting channels can change
// independently without evaluating every lantern on every fragment.
export function atmosphere(material, flames, mist) {
  const seconds = { value: 0 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.seconds = seconds;
    shader.vertexShader =
      `
      uniform float seconds;
      attribute vec4 firelight;
    ` +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      float phase = position.x * 0.52 + position.z * 0.27;
      float cloud = sin(seconds * 0.62 + phase * 0.41);
      float flame = 1. + 0.19*sin(seconds*7.4 + phase) + 0.1*sin(seconds*17.2 + phase*3.);
      vColor.rgb = vColor.rgb * (1. + cloud * 0.135) + firelight.rgb * flame;
      if (firelight.w > 0.) {
        transformed.x += firelight.w * (0.14*sin(seconds*2.2 + phase*4.) + 0.08*cloud);
      }
    `,
      );
  };

  const lights = flames.map((sprite) => ({
    sprite,
    opacity: sprite.material.opacity,
    phase: sprite.position.x * 0.52 + sprite.position.z * 0.27,
  }));
  const banks = mist.map((sprite) => ({ sprite, x: sprite.position.x }));
  return (t) => {
    seconds.value = t;
    for (const { sprite, opacity, phase } of lights) {
      const flicker =
        0.19 * Math.sin(t * 7.4 + phase) + 0.1 * Math.sin(t * 17.2 + phase * 3);
      sprite.material.opacity = opacity * (1 + flicker);
    }
    banks.forEach(({ sprite, x }, i) => {
      sprite.position.x = x + 2.6 * Math.sin(t * 0.23 + i * 4.1);
      sprite.material.opacity = 0.19 + 0.092 * Math.sin(t * 0.48 + i * 1.7);
    });
  };
}
