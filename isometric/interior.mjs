import * as T from './three.mjs';
import { hallwayModel, loadHallway } from './hallway.mjs';
import { props } from './prop-data.mjs';
import { furnishingPlan } from './furnishings.mjs';

export const swingDoors = true;
export const saveSlot = 'interior-art-1';
export { interiorWings, interiorWings as layouts } from './interior-wings.mjs';
export { partyPath, doorTarget } from './hallway.mjs';

const textures = new Map();
function texture(key) {
  if (!textures.has(key)) {
    const url = new URL('../assets/isometric/props/' + key + '.webp', import.meta.url);
    const pending = new T.TextureLoader().loadAsync(url.href).then((map) => {
      map.flipY = false;
      map.colorSpace = T.SRGBColorSpace;
      map.anisotropy = 4;
      return map;
    }).catch((error) => {
      textures.delete(key);
      throw error;
    });
    textures.set(key, pending);
  }
  return textures.get(key);
}

export class RoomLoadError extends Error {}

export async function loadRoom(room, unit, options) {
  const plan = furnishingPlan(room, unit, options.features);
  const keys = new Set(plan.pieces.flatMap(({ key }) => props[key].map((part) => part.map)));
  const [hall, maps] = await Promise.all([
    loadHallway(),
    Promise.all(Array.from(keys, async (key) => [key, await texture(key)])),
  ]).catch(cause => {
    throw new RoomLoadError('Could not load artwork for ' + room.name, { cause });
  });
  // Allocate the geometry only after the whole visible map is ready.
  return () => paintedRoom(room, unit, options, plan, hall, new Map(maps));
}

export function paintedRoom(room, unit, options, plan, hall, maps) {
  const model = hallwayModel(room, unit, hall, { ...options, ...plan });
  const anchors = new Map();
  if (plan.lost) anchors.set('lost', model.userData.lost);
  if (plan.backstage) anchors.set('backstage', new T.Vector3(plan.backstage.x, 0.01, plan.backstage.z));
  if (plan.lockers?.feature) {
    anchors.set(plan.lockers.feature, new T.Vector3(plan.lockers.x, 1.8 * plan.lockers.scale, -unit * room.rect[3] / 2 + 0.89));
  }
  const batches = new Map();
  const shadows = [];
  for (const { key, x, y, z, scale, mirror, feature } of plan.pieces) {
    const [sx, sy, sz] = Array.isArray(scale) ? scale : [scale, scale, scale];
    let height = 0, radiusX = 0, radiusZ = 0;
    for (const part of props[key]) {
      if (!batches.has(part.map)) batches.set(part.map, { positions: [], uvs: [], indices: [] });
      const { positions, uvs, indices } = batches.get(part.map);
      const start = positions.length / 3;
      for (let i = 0; i < part.position.length; i += 3) {
        const u = sx * part.position[i], v = sy * part.position[i + 1], w = sz * part.position[i + 2];
        height = Math.max(height, v);
        radiusX = Math.max(radiusX, Math.abs(mirror ? w : u));
        radiusZ = Math.max(radiusZ, Math.abs(mirror ? u : w));
        positions.push(x + (mirror ? w : u), y + v, z + (mirror ? u : w));
      }
      uvs.push(...part.uv);
      for (const i of part.index) indices.push(start + i);
    }
    if (!y) {
      const w = radiusX * 0.93, d = radiusZ * 0.82;
      shadows.push(x - w, 0.021, z, x, 0.021, z + d, x + w, 0.021, z,
        x + w, 0.021, z, x, 0.021, z - d, x - w, 0.021, z);
    }
    if (feature) anchors.set(feature, new T.Vector3(x, y + height * 0.53, z));
  }
  for (const [key, { positions, uvs, indices }] of batches) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    // These cutouts already have the Last Waltz palette baked in.
    const material = new T.MeshBasicMaterial({ map: maps.get(key) ?? null, side: 2, alphaTest: 0.5 });
    if (!options.cleared) material.color.multiplyScalar(0.6);
    const mesh = new T.Mesh(geo, material);
    mesh.name = key;
    model.add(mesh);
  }
  if (shadows.length) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(shadows, 3));
    const material = new T.MeshBasicMaterial({ color: 0x201020, transparent: true, opacity: 0.42, depthWrite: false });
    model.add(new T.Mesh(geo, material));
  }
  model.userData.anchors = anchors;
  return model;
}
