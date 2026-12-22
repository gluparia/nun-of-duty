import * as T from "three";

// Keep the grain in object space so the snow stays put when the church
// square is rebased. Only the slope calculation needs world coordinates.
function dustSurface(material, depth, tint) {
  const original = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + "/snow";
  material.onBeforeCompile = (shader, renderer) => {
    original.call(material, shader, renderer);
    shader.uniforms.snowDepth = depth;
    shader.uniforms.snowTint = tint;
    shader.vertexShader =
      `
      varying vec3 surfacePoint;
      varying vec3 localPoint;
    ` +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
      localPoint = position;
      surfacePoint = (modelMatrix * vec4(transformed, 1.)).xyz;
      #include <project_vertex>
    `,
      );
    shader.fragmentShader =
      `
      varying vec3 surfacePoint;
      varying vec3 localPoint;
      uniform float snowDepth;
      uniform vec3 snowTint;
      float grain(vec2 p) {
        vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float drift(vec2 p) {
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(grain(i),grain(i+vec2(1.,0.)),f.x),
                   mix(grain(i+vec2(0.,1.)),grain(i+vec2(1.)),f.x), f.y);
      }
    ` +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
      #include <color_fragment>
      float upward = normalize(cross(dFdx(surfacePoint),dFdy(surfacePoint))).y;
      if (upward > .36) {
        vec2 p = localPoint.xz + localPoint.yy * .72;
        float layer = .58*drift(p*1.3)+.28*drift(p*5.3)+.14*drift(p*24.);
        float coat = smoothstep(.36,.94,upward) *
          smoothstep(.71,1.04,layer+snowDepth);
        vec3 frost = snowTint * (.64 + .37*layer) + diffuseColor.rgb*.18;
        diffuseColor.rgb = mix(diffuseColor.rgb,frost,coat*.85);
      }
    `,
      );
  };
}

// One depth-tested draw per exterior. The periodic volume follows the
// player during each walk without attaching the flakes to the camera.
function flurries(uniforms) {
  const geometry = new T.BufferGeometry();
  // A wide curtain behind the scenery and a denser volume close to the
  // player share one buffer, shader and draw call.
  const distant = 12800,
    nearby = 2304;
  const points = new Float32Array((distant + nearby) * 3);
  let seed = 21378;
  for (let i = 0; i < points.length; i++) {
    seed = (seed * 16807) % 2147483647;
    points[i] = seed / 2147483647;
  }
  geometry.setAttribute("position", new T.BufferAttribute(points, 3));
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float seconds, pixels;
      varying float alpha;
      void main(){
        float nearLayer = step(${distant}.0, float(gl_VertexID));
        float span = mix(32.,14.,nearLayer);
        float size = fract(position.x*73.417);
        float phase = position.z*17.+seconds*(.58+size*.4);
        vec3 p = position*vec3(span,10.,span);
        float gust = .74*sin(seconds*.68+position.y*1.6);
        p.x += .57*sin(phase)+(.44+.14*size)*seconds+gust;
        p.z += .41*cos(phase*.83);
        p.y = mod(p.y-seconds*(.82+size*.81),10.);
        p.xz = mod(p.xz-cameraPosition.xz+.5*span,span)-.5*span+cameraPosition.xz;
        vec4 eye = viewMatrix*vec4(p,1.);
        float d = length(eye.xyz);
        alpha = (.51+.42*size)*smoothstep(.65,1.92,d)
          *(1.-smoothstep(.34*span,.5*span,d))
          *smoothstep(0.,.32,p.y)*(1.-smoothstep(8.,10.,p.y));
        gl_Position = projectionMatrix*eye;
        gl_PointSize = clamp(pixels*(.019+.037*size)/max(1.,d),1.6,pixels*.016);
      }
    `,
    fragmentShader: `
      varying float alpha;
      void main(){
        vec2 uv=gl_PointCoord-.5;
        uv.x = 1.15*uv.x-.13*uv.y;
        float r=length(uv);
        gl_FragColor=vec4(.88,.96,1.,alpha*(1.-smoothstep(.12,.5,r)));
        #include <colorspace_fragment>
      }
    `,
  });
  const snow = new T.Points(geometry, material);
  snow.frustumCulled = false;
  snow.renderOrder = 4;
  return snow;
}

export function weather(reduced) {
  const seconds = { value: 0 },
    pixels = { value: 720 },
    depth = { value: 0.19 };
  const night = new T.Color("#8bb2e3"),
    sunrise = new T.Color("#ffe5d5");
  const courtyard = { value: night.clone() };
  return {
    decorate(scene, id) {
      const tint =
        id === "cemetery"
          ? courtyard
          : { value: new T.Color(id === "garden" ? "#eeffff" : "#d9cada") };
      const materials = new Set();
      scene.traverse((item) => {
        if (item.name === "paving" || item.geometry?.hasAttribute("firelight"))
          materials.add(item.material);
      });
      for (const material of materials) dustSurface(material, depth, tint);
      scene.add(flurries({ seconds, pixels }));
    },
    dawn(light) {
      courtyard.value.lerpColors(night, sunrise, light);
    },
    update(dt, height, outdoors) {
      pixels.value = height;
      seconds.value += dt * (reduced.matches ? 0.16 : 1);
      if (outdoors) depth.value = Math.min(0.385, depth.value + dt * 0.006);
    },
    reset() {
      depth.value = 0.19;
      seconds.value = 0;
    },
  };
}
