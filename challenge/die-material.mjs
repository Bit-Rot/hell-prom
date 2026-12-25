import { dieEffect, seals } from './die-effects.mjs?v=61';
import * as T from '../isometric/three.mjs';
import { atlas, symbols } from './atlas.mjs?v=61';

// Project a subdivided cube onto a rounded core. Keep the six face UVs
// separate across the curved seams, with continuous normals at the joins.
function roundedBox() {
  const g = new T.BoxGeometry(1, 1, 1, 22, 22, 22);
  const { position, normal } = g.attributes;
  const sides = [];
  for (let i = 0; i < position.count; i++) {
    const n = new T.Vector3().fromBufferAttribute(normal, i);
    sides.push(n.z > 0 ? 0 : n.z < 0 ? 1 : n.x > 0 ? 2 : n.x < 0 ? 3 : n.y > 0 ? 4 : 5);
    const p = new T.Vector3().fromBufferAttribute(position, i);
    const core = p.clone().clampScalar(-0.34, 0.34);
    const round = p.sub(core).normalize();
    const v = core.addScaledVector(round, 0.16);
    round.addScaledVector(v, 0.21).normalize();
    position.setXYZ(i, v.x, v.y, v.z);
    normal.setXYZ(i, round.x, round.y, round.z);
  }
  g.setAttribute('sideId', new T.Float32BufferAttribute(sides, 1));
  g.clearGroups();
  return g;
}

const vertexShader = `
attribute float sideId;
uniform float tiles[6];
varying vec2 tex;
varying vec3 N, local;
void main(){
  float tile=tiles[int(sideId)];
  tex=(vec2(mod(tile,8.),7.-floor(tile/8.))+uv)/8.;
  local=position;
  N=normalMatrix*normal;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const fragmentShader = `
uniform sampler2D markings;
uniform vec3 pigment, sealTint;
uniform float activeDie;
uniform bool grayscale;
varying vec2 tex;
varying vec3 N, local;
float hash(vec3 p) {
  p=fract(p*.1031);
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
}
void main(){
  vec3 n=normalize(N);
  vec3 light=normalize(vec3(-.46,.83,.44));
  float gloss=dot(n,normalize(light+vec3(.0,.0,1.)));
  float shine=pow(max(gloss,0.),38.);
  float edge=smoothstep(.54,.68,length(local));
  float grain=hash(floor(local*92.));
  float wear=step(.973,grain)*edge;
  float diffuse=.32+.85*max(0.,dot(n,light))+.23*n.y;
  vec3 body=pigment*(diffuse+.045*(grain-.5)+.14*wear)
    +vec3(.98,.97,.8)*(.21*shine+.15*pow(shine,5.)+.018*wear)
    +pigment*.22*pow(1.-max(n.z,0.),3.);
  // Affliction color rims the die. Keep the green face and black pips readable.
  if(dot(sealTint,sealTint) > 0.){
    float border = smoothstep(.555,.696,length(local));
    body = mix(body, sealTint*(.95+.26*shine+.1*grain), border*.9);
  }
  float ink=texture2D(markings,tex).a;
  vec2 d=vec2(-1.15,1.9)/1024.;
  float bevel=texture2D(markings,tex+d).a-texture2D(markings,tex-d).a;
  vec3 color=mix(body,vec3(.002,.001,.004),smoothstep(.12,.77,ink));
  color+=vec3(.36,.32,.25)*max(bevel,0.)*(1.-ink);
  color*=1.-.67*max(-bevel,0.);
  float rim=1.-smoothstep(.0,.97,n.z);
  color+=activeDie*vec3(.18,.82,.65)*(.35+.75*rim)*(1.-ink);
  if(grayscale) color=vec3(dot(color,vec3(.2126,.7152,.0722)));
  gl_FragColor=vec4(color,1.);
  #include <colorspace_fragment>
}`;

const colors = {
  Strength: 0xff7155,
  Speed: 0xffc041,
  Sanity: 0xbcf128,
  Intelligence: 0x65cfff,
  utility: 0x5078ad,
  character: 0xffb918,
  sanity: 0xbcf128,
};
// Mesh normals run +Z, -Z, +X, -X, +Y, -Y. Use this same order for
// painting the faces and turning the rolled face toward the camera.
const order = (die) => (die.family === 'sanity' ? [4, 0, 2, 5, 1, 3] : [0, 1, 2, 3, 4, 5]);
// Read the lowercase t by row: top, then left/front/right, then bottom and back.
// Rotate the net with the mesh so the rolled face stays at the intersection.
const nets = [
  [4, 3, 0, 2, 5, 1],
  [4, 2, 1, 3, 5, 0],
  [4, 0, 2, 1, 5, 3],
  [4, 1, 3, 0, 5, 2],
  [1, 3, 4, 2, 0, 5],
  [0, 3, 5, 2, 1, 4],
];
export function faceNet(die, result) {
  const faces = order(die);
  const front = result ? faces.indexOf(result.face ?? die.faces.indexOf(result.value)) : 0;
  return nets[front].map((i) => faces[i]);
}
export function faceTiles(die) {
  return order(die).map((i) => symbols.indexOf(die.faces[i] === 0 ? null : die.faces[i]));
}
export function faceRotation(die, result) {
  const index = result.face ?? die.faces.indexOf(result.value);
  const q = Math.PI / 2;
  const [x, y] = [
    [0, 0],
    [0, 2 * q],
    [0, -q],
    [0, q],
    [q, 0],
    [-q, 0],
  ][order(die).indexOf(index)];
  return new T.Quaternion().setFromEuler(new T.Euler(x, y, 0));
}
export async function dieFactory() {
  const geometry = roundedBox(),
    markings = await atlas(),
    materials = new Map();
  const plane = new T.PlaneGeometry(1.55, 0.49);
  const shade = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader:
      'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'varying vec2 v;void main(){float a=1.-smoothstep(.05,.5,length(v-.5)); gl_FragColor=vec4(.02,.005,.02,a*.68);}',
  });
  const auraPlane = new T.PlaneGeometry(2, 2);
  const aura = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { activeDie: { value: 0 } },
    vertexShader:
      'varying vec2 v; void main(){v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform float activeDie;
    void main(){
      vec2 q=max(abs(v)-.32,0.);
      float dist=max(0.,length(q)-.14);
      float bloom=exp(-dist*dist*mix(32.,16.,activeDie));
      vec3 tint=mix(vec3(1.,.77,.36),vec3(.36,1.,.83),activeDie);
      gl_FragColor=vec4(tint,bloom*(.56+.19*activeDie));
    }`,
  });
  return (die) => {
    const { family } = die;
    const tiles = faceTiles(die);
    const key = family + (die.affliction ?? '') + tiles.join(',');
    if (!materials.has(key))
      materials.set(
        key,
        new T.ShaderMaterial({
          uniforms: {
            activeDie: { value: 0 },
            grayscale: { value: false },
            tiles: { value: tiles },
            markings: { value: markings },
            pigment: { value: new T.Color(colors[family]) },
            sealTint: { value: new T.Color(seals[die.affliction]?.color ?? 0) },
          },
          vertexShader,
          fragmentShader,
        }),
      );
    const group = new T.Group(),
      body = new T.Mesh(geometry, materials.get(key)),
      shadow = new T.Mesh(plane, shade);
    shadow.position.set(0.04, -0.61, -1);
    const halo = new T.Mesh(auraPlane, aura);
    halo.position.z = -0.6;
    halo.visible = false;
    // Duplicate dice share a material. Set the uniforms for this draw only.
    body.onBeforeRender = halo.onBeforeRender = function () {
      this.material.uniforms.activeDie.value = group.userData.active ? 1 : 0;
      if (this === body) this.material.uniforms.grayscale.value = !!group.userData.grayscale;
      this.material.uniformsNeedUpdate = true;
    };
    group.add(body, shadow, halo);
    return { group, body, shadow, halo, effect: dieEffect(group, die.affliction) };
  };
}
