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
    if (map === 'water') material.color.multiplyScalar(2.3);
    if (!cleared) material.color.multiplyScalar(0.62);
    const mesh = new T.Mesh(geo, material);
    mesh.name = key ?? 'Shadows';
    if (inspect) mesh.userData = { id, group, label, triangles: index.length / 3 };
    root.add(mesh);
  }
  return root;
}
