import * as T from "three";

// Small, repeatable grain for the metal and the glove. It never uses
// the game's random stream, and the texture survives context recovery.
function grainTile() {
  const data = new Uint8Array(128 * 128);
  let seed = 724;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    data[i] = seed >>> 24;
  }
  const tile = new T.DataTexture(data, 128, 128, T.RedFormat);
  tile.wrapS = tile.wrapT = T.RepeatWrapping;
  tile.minFilter = T.LinearMipmapLinearFilter;
  tile.magFilter = T.LinearFilter;
  tile.generateMipmaps = true;
  tile.needsUpdate = true;
  return tile;
}

const vertexShader = `
  attribute vec4 surface;
  varying vec4 pigment;
  varying vec3 point, direction, local;
  void main(){
    vec4 p = modelViewMatrix * vec4(position,1.);
    point = p.xyz;
    direction = normalMatrix * normal;
    local = position;
    pigment = surface;
    gl_Position = projectionMatrix * p;
  }
`;

// A small reflection environment in view space. Soft blue sky, the warm
// windows to the left and a fine silver rim keep the engraving legible.
// This pass shades only the prop and writes display colours directly.
const fragmentShader = `
  varying vec4 pigment;
  varying vec3 point, direction, local;
  uniform sampler2D grain;
  uniform vec3 skylight;
  uniform float flash, alarm, sweep, glint;
  uniform float blessing;
  float spot(vec3 a, vec3 b, float sharpness) {
    return pow(max(dot(a,normalize(b)),0.),sharpness);
  }
  void main(){
    vec3 n=normalize(direction);
    vec3 v=normalize(-point);
    vec3 r=reflect(-v,n);
    float rim=1.-clamp(dot(n,v),0.,1.);
    vec2 uv=local.xz+local.y*vec2(.61,.8);
    float fleck=texture2D(grain,uv*.67).r-.5;
    float grainy=texture2D(grain,uv*.22).r-.5;
    float strokes=texture2D(grain,uv*vec2(1.31,.046)).r-.5;
    vec3 gold=vec3(1.,.632,.32);
    vec3 key=normalize(vec3(-.85,.52,-.48));
    float diffuse=dot(n,key)*.5+.5;
    float materialId = pigment.a;
    vec3 tint=pigment.rgb;
    vec3 fill=vec3(.34,.33,.4)+.41*diffuse*gold+max(n.y,0.)*.35*skylight;
    float window=spot(r,vec3(-.86,.54,-.35),10.);
    float silver=spot(r,vec3(.39,.85,-.48),13.);
    float edge=pow(rim,3.5);
    vec3 shine=gold*window+skylight*silver;
    vec3 c;
    if(materialId<1.5){
      float horizon=smoothstep(-.32,.04,r.y);
      float strip=exp(-abs(r.y-.38)*13.);
      float wear=.15*strokes+.16*fleck+.18*grainy;
      vec3 sky=skylight*(.335*horizon+.35*strip+.22*max(r.y,0.));
      vec3 spec=shine*1.29+gold*spot(r,vec3(-.57,.65,.6),36.);
      spec+=skylight*spot(r,vec3(-.42,.82,.23),70.)*1.35;
      spec+=vec3(.65,.69,.74)*pow(max(r.x,0.),14.);
      c=tint*(fill*.57+sky*.83+spec+wear);
      c+=edge*(.19*skylight+.25*gold*diffuse);
      float line=exp(-abs(local.z-sweep)*3.1)*glint;
      c+=line*gold*(.1+.66*horizon+.25*rim);
    } else if (materialId<2.5){
      float grainValue=.20*fleck+.12*grainy+.045*strokes;
      c=tint*fill*(.71+grainValue);
      c+=shine*(.20+grainValue)+skylight*.065*max(n.y,0.);
      c+=edge*(.16+.13*fleck)*mix(skylight,gold,diffuse);
    } else if (materialId<3.5) {
      c=tint*fill*(.73+strokes*.41+grainy*.19)+.28*shine;
    } else {
      c=tint*(fill*.56+rim*.39+max(0.,-n.y)*.31);
      c+=.42*shine*shine+skylight*spot(r,vec3(-.3,.72,.68),23.);
      if(materialId>4.5) c+=alarm*vec3(.93,.11,.032);
    }
    if(blessing>0.){
      if(materialId<1.5){
        // Keep the original engraving, with amber shadows and hot gold rims.
        float light=dot(c,vec3(.3,.6,.1));
        c=vec3(.28,.095,.012)+light*vec3(1.93,1.14,.18);
        c+=smoothstep(.45,1.1,light)*vec3(.2,.42,.72);
        c+=blessing*vec3(1.,.68,.1)*(.13+.53*edge+.09*diffuse);
      } else {
        c+=blessing*vec3(1.,.54,.055)*(.055+.14*rim+.075*max(n.y,0.));
      }
    }
    c+=flash*gold*(.11+.27*diffuse)*smoothstep(1.8,4.6,2.-local.z);
    c+=vec3(.94,.055,.014)*alarm*.32*exp(-length(local-vec3(0.,.18,1.24))*3.);
    gl_FragColor=vec4(c,1.);
  }
`;

export function finishes() {
  const grain = grainTile();
  const uniforms = {
    grain: { value: grain },
    skylight: { value: new T.Vector3() },
    alarm: { value: 0 },
    flash: { value: 0 },
    sweep: { value: 0 },
    glint: { value: 0 },
    blessing: { value: 0 },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
  });
  return {
    material,
    uniforms,
    dispose() {
      grain.dispose();
      material.dispose();
    },
  };
}
