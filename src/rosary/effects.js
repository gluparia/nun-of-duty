import * as T from "three";

// These two small camera-facing patches share a shader. Depth testing
// keeps the glow behind the silhouette, even when the wrist turns.
export function accents(wrist) {
  const uniforms = { flash: { value: 0 }, smoke: { value: 0 } };
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: `
      varying vec2 coord;
      varying float mist;
      void main(){
        vec4 p = modelViewMatrix * vec4(0.,0.,0.,1.);
        coord=uv;
        mist=position.z;
        p.xy+=position.xy*length(modelViewMatrix[0].xyz);
        gl_Position=projectionMatrix*p;
      }
    `,
    fragmentShader: `
      uniform float smoke, flash;
      varying vec2 coord;
      varying float mist;
      void main(){
        if(mist<.5){
          vec2 v=(coord-.5)*2.;
          float d=length(v);
          float angle=atan(v.y,v.x);
          float rays=pow(abs(cos(angle*3.+.9)),9.);
          float glow=exp(-d*5.)+exp(-d*11.)+rays*max(0.,1.-d)*.6;
          glow*=1.-smoothstep(.75,1.,d);
          gl_FragColor=vec4(mix(vec3(1.,.49,.09),vec3(1.,.96,.75),exp(-d*8.)),glow*flash);
        } else {
          float h=coord.y;
          float wave=sin(13.*h-smoke*9.);
          float dx=coord.x-.5-h*(.19+.16*wave);
          float fade=smoothstep(0.,.12,h)*(1.-smoothstep(.32,.96,h));
          float width=.022+.16*h;
          float wisp=exp(-abs(dx)/width)+.42*exp(-abs(dx+h*.29*sin(16.*h-smoke*6.))/width);
          float opacity=fade*wisp*smoothstep(0.,.27,smoke-h*.66)*(1.-smoothstep(.53,.995,smoke));
          opacity*=1.-smoothstep(.3,.49,abs(coord.x-.5));
          gl_FragColor=vec4(.61,.69,.85,opacity*.64);
        }
      }
    `,
  });
  const light = new T.Mesh(new T.PlaneGeometry(1.67, 1.67), material);
  // The shader uses Z as the effect ID and the mesh origin for depth.
  const veil = new T.Mesh(
    new T.PlaneGeometry(1.08, 1.61).translate(0, 0.805, 1),
    material,
  );
  light.position.set(0, 0.2, -3.77);
  veil.position.set(0, 0.477, 0.04);
  light.frustumCulled = veil.frustumCulled = false;
  wrist.add(light, veil);
  return {
    update(pose) {
      light.visible = pose.flash > 0;
      veil.visible = pose.smoke > 0;
      uniforms.flash.value = pose.flash;
      uniforms.smoke.value = pose.smoke;
    },
    dispose() {
      material.dispose();
    },
  };
}
