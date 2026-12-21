import * as T from "three";

// One shared, fixed-size particle system. Fine spray and soft clumps
// start together at the original contact, even if the player turns away.
export function powder() {
  const count = 320;
  const geometry = new T.BufferGeometry();
  const positions = new T.BufferAttribute(new Float32Array(count * 3), 3);
  const velocities = new T.BufferAttribute(new Float32Array(count * 3), 3);
  const life = new T.BufferAttribute(new Float32Array(count * 3), 3);
  geometry.setAttribute("position", positions);
  geometry.setAttribute("velocity", velocities);
  geometry.setAttribute("life", life);
  const uniforms = { seconds: { value: 0 }, pixels: { value: 720 } };
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: `
      uniform float seconds,pixels;
      attribute vec3 velocity,life;
      varying float opacity;
      void main(){
        float age=seconds-life.x;
        if(age<0. || age>=life.y){
          gl_Position=vec4(2.,2.,2.,1.);
          gl_PointSize=1.;
          opacity=0.;
          return;
        }
        float u=age/life.y;
        vec3 p=position+velocity*age*(1.-.41*u);
        p.y-=3.7*age*age;
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(pixels*life.z*(.55+u)/max(1.,-eye.z),1.3,100.);
        opacity=(1.-smoothstep(.14,1.,u))*(life.z>.16?.39:1.);
      }
    `,
    fragmentShader: `
      varying float opacity;
      void main(){
        float a=1.-smoothstep(.10,.5,length(gl_PointCoord-.5));
        gl_FragColor=vec4(.86,.95,1.,opacity*a);
        #include <colorspace_fragment>
      }
    `,
  });
  const cloud = new T.Points(geometry, material);
  cloud.frustumCulled = false;
  cloud.renderOrder = 6;
  cloud.visible = false;
  let index = 0,
    until = 0,
    seed = 1654;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  return {
    cloud,
    emit(point, time, big) {
      const spread = big ? 5.6 : 3.65;
      for (let i = 0; i < (big ? 100 : 56); i++) {
        const a = random() * Math.PI * 2;
        const speed = spread * (0.14 + random() ** 2);
        const flake = i % 6 !== 0;
        positions.setXYZ(index, point.x, point.y, point.z + 0.07);
        velocities.setXYZ(
          index,
          Math.cos(a) * speed,
          Math.sin(a) * speed + 0.86,
          random() * 2,
        );
        life.setXYZ(
          index,
          time,
          0.24 + random() * 0.38,
          flake ? 0.017 + 0.087 * random() : 0.23 + 0.43 * random(),
        );
        index = (index + 1) % count;
      }
      positions.needsUpdate = velocities.needsUpdate = life.needsUpdate = true;
      until = time + 0.63;
    },
    update(time, height) {
      uniforms.seconds.value = time;
      uniforms.pixels.value = height;
      cloud.visible = time < until;
    },
    reset() {
      until = 0;
      life.array.fill(0);
      life.needsUpdate = true;
    },
    dispose() {
      cloud.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
