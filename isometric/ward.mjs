import * as T from './three.mjs';
import { parts, placements } from './ward-data.mjs';

const assets = new Map();
export async function wardTextures() {
  const loader = new T.TextureLoader();
  const names = [...new Set(parts.map((p) => p.map))];
  return new Map(
    await Promise.all(
      names.map(async (name) => {
        if (!assets.has(name)) {
          const url = new URL('../assets/isometric/ward/' + name + '.webp', import.meta.url);
          assets.set(
            name,
            loader
              .loadAsync(url.href)
              .then((texture) => {
                texture.flipY = false;
                texture.colorSpace = T.SRGBColorSpace;
                texture.anisotropy = 4;
                return texture;
              })
              .catch((error) => {
                assets.delete(name);
                throw error;
              })
          );
        }
        return [name, await assets.get(name)];
      })
    )
  );
}

// Trace a short vertical extrusion of the actual painted alpha boundary.
// This uses the same salt mask for the top, inner coves and detached islets.
// The side art is sampled in elevation, never stretched down from the top.
function erodedRim(material, salt, width, length, reach) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.bankMask = { value: salt };
    shader.uniforms.uvPerUnit = { value: [1 / length, 1 / width] };
    shader.uniforms.reach = { value: reach };
    shader.vertexShader =
      'varying vec3 shoreWorld;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nshoreWorld = (modelMatrix * vec4(transformed,1.)).xyz;'
      );
    shader.fragmentShader =
      `
      uniform mat4 projectionMatrix;
      uniform sampler2D bankMask;
      uniform vec2 uvPerUnit;
      uniform float reach;
      varying vec3 shoreWorld;
    ` +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      vec2 bankUV = (vMapUv-.5) * reach + .5;
      vec2 dx = dFdx(bankUV), dy = dFdy(bankUV);
      if (textureGrad(bankMask,bankUV,dx,dy).a >= .38) discard;
      // A ray through the top plane advances toward the back as it descends.
      vec3 eye = projectionMatrix[3][3] > .5
        ? vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2])
        : cameraPosition - shoreWorld;
      float thickness = .43;
      vec3 ray = eye * (thickness / max(.01, eye.y));
      vec2 delta = vec2(ray.z,-ray.x)*uvPerUnit;
      // Skip overscan pixels whose entire ray lies outside the source image.
      if(any(lessThan(max(bankUV, bankUV+delta),vec2(0.))) ||
         any(greaterThan(min(bankUV, bankUV+delta),vec2(1.))))discard;
      float t = 0.;
      const int steps = 16;
      for (int i=1;i<=steps;i++) {
        float offset = float(i)/float(steps);
        if(textureGrad(bankMask,bankUV+delta*offset,dx,dy).a >= .38) {
          t=offset;
          break;
        }
      }
      if(t==0.)discard;
      float stepSize=1./float(steps);
      for (int j=0;j<4;j++){
        stepSize*=.5;
        if(textureGrad(bankMask,bankUV+delta*(t-stepSize),dx,dy).a >= .38)t-=stepSize;
      }
      vec2 contact = (bankUV+delta*t-.5)/uvPerUnit;
      float along = (contact.x+contact.y)*.5;
      float height = .89 + .07*sin(3.1*along) + .04*sin(12.*along);
      float h = t/height;
      if(h>1.)discard;
      vec2 stoneUV=vec2(.05+.9*abs(fract(along*.135)*2.-1.),.133+.208*h);
      vec3 stone=textureLod(map,stoneUV,1.).rgb;
      diffuseColor.rgb *= stone * (.91-.5*smoothstep(.78,1.,h)) * (.42+.58*smoothstep(.0,.09,h));
      vec4 clip = projectionMatrix * viewMatrix * vec4(shoreWorld-ray*t,1.);
      gl_FragDepth = .5*(clip.z/clip.w)+.5;
    `
      );
  };
}

const shadows = {
  Bed: [1.67, 0.97],
  Cabinet: [0.79, 0.69],
  Rock: [0.27, 0.23],
  Cotton: [0.48, 0.26],
  Reeds: [0.43, 0.24],
  Bloom: [0.49, 0.26],
};
function shade([w, d]) {
  const corners = [
    [-1, -0.66],
    [-0.78, -1],
    [0.94, -0.86],
    [1, 0.82],
    [0.69, 1],
    [-0.91, 0.76],
  ];
  return {
    name: 'Contact shadow',
    map: null,
    uv: corners.flatMap(() => [0, 0]),
    position: corners.flatMap(([x, z]) => [x * w - 0.08, 0.009, z * d + 0.08]),
    index: [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5],
  };
}

// Batch by sheet during play. Keep names and independent visibility in the inspector.
export function wardModel(textures, { inspect = false, cleared = true, features = [] } = {}) {
  const root = new T.Group();
  root.name = 'Still Ward';
  const batches = new Map();
  const anchors = (root.userData.anchors = new Map());
  for (const { id, group, at, scale, swap } of placements) {
    const [x, y, z] = at;
    if (group === 'Cabinet' && features.some((f) => f.id === 'medicine'))
      anchors.set('medicine', new T.Vector3(x + 0.44, y + 1.1, z + 0.05));
    const pieces = parts.filter((p) => p.group === group);
    if (shadows[group]) pieces.push(shade(shadows[group]));
    for (const piece of pieces) {
      const key = inspect ? id + '/' + piece.name : piece.map;
      if (!batches.has(key))
        batches.set(key, {
          id,
          group,
          label: piece.name,
          map: piece.map,
          position: [],
          uv: [],
          index: [],
        });
      const batch = batches.get(key);
      const start = batch.position.length / 3;
      const p = piece.position;
      for (let i = 0; i < p.length; i += 3) {
        batch.position.push(
          x + p[i + (swap ? 2 : 0)] * scale,
          y + p[i + 1] * scale,
          z + p[i + (swap ? 0 : 2)] * scale
        );
      }
      batch.uv.push(...piece.uv);
      for (const n of piece.index) batch.index.push(start + n);
    }
  }
  for (const [key, { id, group, label, map, position, uv, index }] of batches) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(position, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    const material = new T.MeshBasicMaterial(
      map
        ? {
            map: textures.get(map) ?? null,
            side: 2,
            alphaTest: 0.38,
          }
        : { color: 0x411936, opacity: 0.33, transparent: true, depthWrite: false, side: 2 }
    );
    // The flat shadow polygons only need one draw, even on mirrored placements.
    if (!map) material.forceSinglePass = true;
    if (map === 'rim') {
      const salt = parts.find((p) => p.name === 'Salt bank').position;
      const width = Math.abs(salt[6] - salt[0]),
        length = Math.abs(salt[5] - salt[2]);
      erodedRim(material, textures.get('salt'), width, length, Math.abs(position[6] - position[0]) / width);
    }
    if (!cleared) material.color.multiplyScalar(0.62);
    const mesh = new T.Mesh(geo, material);
    mesh.name = key ?? 'Shadows';
    if (inspect) mesh.userData = { id, group, label, triangles: index.length / 3 };
    root.add(mesh);
  }
  return root;
}
