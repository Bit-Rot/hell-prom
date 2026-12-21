import * as T from './three.mjs';

const assets = new Map();
export async function projectedTextures({ parts, folder }) {
  const loader = new T.TextureLoader();
  const names = [...new Set(parts.map((p) => p.map))];
  return new Map(
    await Promise.all(
      names.map(async (name) => {
        const url = new URL('../assets/isometric/' + folder + '/' + name + '.webp', import.meta.url);
        if (!assets.has(url.href)) {
          assets.set(
            url.href,
            loader
              .loadAsync(url.href)
              .then((texture) => {
                texture.flipY = false;
                texture.colorSpace = T.SRGBColorSpace;
                texture.anisotropy = 4;
                return texture;
              })
              .catch((error) => {
                assets.delete(url.href);
                throw error;
              })
          );
        }
        return [name, await assets.get(url.href)];
      })
    )
  );
}

// Trace a short vertical extrusion of the actual painted alpha boundary.
// The side art is sampled in elevation, never stretched down from the top.
function erodedRim(material, mask, top, outer, { stone, thickness, alongX }) {
  // The first and fourth edges are the U and V axes of the top painting.
  const length = (p, i) => Math.hypot(p[i] - p[0], p[i + 2] - p[2]);
  const reach = length(outer, 3) / length(top.position, 3);
  const { uv } = top;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.bankMask = { value: mask };
    shader.uniforms.uvPerUnit = { value: [1 / length(top.position, 3), 1 / length(top.position, 9)] };
    shader.uniforms.crop = { value: [uv[0], uv[1], uv[4] - uv[0], uv[5] - uv[1]] };
    shader.uniforms.rock = { value: stone };
    shader.uniforms.thickness = { value: thickness };
    shader.uniforms.alongX = { value: alongX };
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
      uniform float reach, thickness;
      uniform bool alongX;
      uniform vec4 crop, rock;
      varying vec3 shoreWorld;
      bool solidAt(vec2 p,vec2 dx,vec2 dy) {
        if (any(greaterThan(abs(p-.5),vec2(.5)))) return false;
        return textureGrad(bankMask, crop.xy+p*crop.zw,dx*crop.zw,dy*crop.zw).a >= .38;
      }
    ` +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      vec2 bankUV = (vMapUv-.5) * reach + .5;
      vec2 dx = dFdx(bankUV), dy = dFdy(bankUV);
      if (solidAt(bankUV,dx,dy)) discard;
      // A ray through the top plane advances toward the back as it descends.
      vec3 eye = projectionMatrix[3][3] > .5
        ? vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2])
        : cameraPosition - shoreWorld;
      vec3 ray = eye * (thickness / max(.01, eye.y));
      vec2 delta = (alongX ? -ray.xz : vec2(ray.z,-ray.x))*uvPerUnit;
      // Skip overscan pixels whose entire ray lies outside the source image.
      if(any(lessThan(max(bankUV, bankUV+delta),vec2(0.))) ||
         any(greaterThan(min(bankUV, bankUV+delta),vec2(1.))))discard;
      float t = 0.;
      const int steps = 16;
      for (int i=1;i<=steps;i++) {
        float offset = float(i)/float(steps);
        if(solidAt(bankUV+delta*offset,dx,dy)) {
          t=offset;
          break;
        }
      }
      if(t==0.)discard;
      float stepSize=1./float(steps);
      for (int j=0;j<4;j++){
        stepSize*=.5;
        if(solidAt(bankUV+delta*(t-stepSize),dx,dy))t-=stepSize;
      }
      vec2 contact = (bankUV+delta*t-.5)/uvPerUnit;
      float along = (contact.x + (alongX ? -contact.y : contact.y))*.5;
      float height = .89 + .07*sin(3.1*along) + .04*sin(12.*along);
      float h = t/height;
      if(h>1.)discard;
      vec2 stoneUV=rock.xy+rock.zw*vec2(abs(fract(along*.135)*2.-1.),h);
      vec3 stone=textureLod(map,stoneUV,1.).rgb;
      diffuseColor.rgb *= stone * (.91-.5*smoothstep(.78,1.,h)) * (.42+.58*smoothstep(.0,.09,h));
      vec4 clip = projectionMatrix * viewMatrix * vec4(shoreWorld-ray*t,1.);
      gl_FragDepth = .5*(clip.z/clip.w)+.5;
    `
      );
  };
}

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
    position: corners.flatMap(([x, z]) => [x * w - 0.08, 0.021, z * d + 0.08]),
    index: [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5],
  };
}

// Batch by sheet during play. Keep names and independent visibility in the inspector.
export function projectedModel(
  { title, parts, placements, shadows = {}, pins = {} },
  textures,
  { inspect = false, active = true, cleared = true, features = [] } = {}
) {
  const root = new T.Group();
  root.name = title;
  const batches = new Map();
  const anchors = (root.userData.anchors = new Map());
  for (const { id, group, at, scale = 1, swap, yaw = 0, pickup } of placements) {
    if (pickup && !inspect && !features.some((f) => f.id === pickup)) continue;
    const [x, y, z] = at;
    for (const [feature, [target, dx, dy, dz]] of Object.entries(pins)) {
      if (target === id && features.some((f) => f.id === feature))
        anchors.set(feature, new T.Vector3(x + dx, y + dy, z + dz));
    }
    const c = Math.cos(yaw) * scale,
      s = Math.sin(yaw) * scale;
    const pieces = parts.filter((p) => p.group === group);
    if (shadows[group]) pieces.push(shade(shadows[group]));
    for (const piece of pieces) {
      // In a neighbouring diorama the sky must stay behind playable floors.
      const backdrop = piece.sky && !active && !inspect;
      const key = inspect
        ? id + '/' + piece.name
        : backdrop
          ? 'sky/' + piece.map
          : piece.light
            ? 'light/' + piece.map
            : piece.rim
              ? 'rim/' + piece.map
              : piece.map;
      if (!batches.has(key))
        batches.set(key, {
          id,
          group,
          label: piece.name,
          map: piece.map,
          rim: piece.rim,
          light: piece.light,
          backdrop,
          position: [],
          uv: [],
          index: [],
        });
      const batch = batches.get(key);
      const start = batch.position.length / 3;
      const p = piece.position;
      for (let i = 0; i < p.length; i += 3) {
        const a = p[i + (swap ? 2 : 0)],
          b = p[i + (swap ? 0 : 2)];
        batch.position.push(x + a * c + b * s, y + p[i + 1] * scale, z + b * c - a * s);
      }
      batch.uv.push(...piece.uv);
      for (const n of piece.index) batch.index.push(start + n);
    }
  }
  for (const [key, { id, group, label, map, rim, light, backdrop, position, uv, index }] of batches) {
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
    if (light) {
      material.transparent = true;
      material.opacity = 0.58;
      material.depthWrite = false;
    }
    if (!map || light) material.forceSinglePass = true;
    if (rim) {
      const top = parts.find((p) => p.group === group && p.name === rim.top);
      erodedRim(material, textures.get(top.map), top, position, rim);
    }
    if (!cleared) material.color.multiplyScalar(0.62);
    const mesh = new T.Mesh(geo, material);
    if (backdrop) {
      material.depthWrite = false;
      mesh.renderOrder = -1;
    }
    mesh.name = key ?? 'Shadows';
    if (inspect) mesh.userData = { id, group, label, fits: rim?.top, triangles: index.length / 3 };
    root.add(mesh);
  }
  return root;
}
