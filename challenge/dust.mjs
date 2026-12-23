import * as T from '../isometric/three.mjs';

// One draw call per burst. Broad, soft clouds slow as they spread, while
// smaller grains keep their momentum and fall back under gravity.
export function puff(point, sanity) {
  const geometry = new T.BufferGeometry();
  const particles = [],
    uv = [],
    indices = [];
  for (let i = 0; i < 52; i++) {
    const angle = i * 2.4 + Math.random() * 0.4;
    const speed = 0.22 + Math.random() * 0.85;
    const seed = Math.random();
    for (let j = 0; j < 4; j++) particles.push(Math.cos(angle) * speed, Math.sin(angle) * speed, seed);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    const n = i * 4;
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.setAttribute('position', new T.Float32BufferAttribute(particles, 3));
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    uniforms: {
      age: { value: 0 },
      size: { value: point.z },
      tint: { value: new T.Color(sanity ? 0xdaec9e : 0xb4c7ef) },
    },
    vertexShader: `
      uniform float age,size;
      varying float seed,grain,life;
      varying vec2 coord;
      void main(){
        seed=position.z;
        grain=step(104.,float(gl_VertexID));
        life=min(1.,age*(1.+seed*.48));
        float spread=mix(1.-pow(1.-life,4.),life*2.75,grain);
        vec2 offset=position.xy*spread;
        offset.y+=mix(.90*life,-1.65*life*life+.65*life,grain);
        float width=mix(.48+seed*.5+.48*life,.05+seed*.07,grain);
        coord=uv-.5;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(size*(offset+coord*width),0.,1.);
      }`,
    fragmentShader: `
      uniform vec3 tint;
      varying float seed,grain,life;
      varying vec2 coord;
      void main(){
        vec2 p=coord;
        float a=atan(p.y,p.x);
        float edge=length(p)+.024*sin(5.*a+18.*seed+life*4.)+.02*cos(8.*a-6.*life);
        float soft=1.-smoothstep(.04,.49,edge);
        float fleck=1.-smoothstep(.28,.48,length(p));
        float alpha=mix(soft*.61,fleck,grain)*(1.-smoothstep(.04,1.,life));
        vec3 ash=mix(vec3(.20,.145,.20),tint,.34+.66*seed);
        vec3 color=mix(ash,vec3(1.,.94,.79),max(grain*.75,.45-2.*life));
        gl_FragColor=vec4(color,alpha);
        #include <colorspace_fragment>
      }`,
  });
  const cloud = new T.Mesh(geometry, material);
  cloud.position.set(point.x, point.y, 310);
  cloud.frustumCulled = false;
  cloud.renderOrder = 100;
  return cloud;
}
