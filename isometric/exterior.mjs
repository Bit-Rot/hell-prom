import { interiorWings } from './interior-wings.mjs';
import { projectDoor, unit } from './rooms.mjs';

export const saveSlot = 'exterior-art-1';
export const padding = 4; // World units between edges. One grid square is eight units.
export const layouts = structuredClone(interiorWings);

// Expand the grid pitch, then inset each footprint on all four sides.
// A room spanning multiple squares stays continuous across internal seams.
const gap = padding / unit;
const pitch = 1 + gap;
for (const { plan } of Object.values(layouts)) {
  for (const room of Object.values(plan)) {
    const [x, z, w, d] = room.rect;
    room.rect = [x * pitch, z * pitch, w * pitch - gap, d * pitch - gap];
    // Project both ends of a crossing from the same original grid coordinate,
    // even when the opposite door belongs to a shorter wall.
    for (const [dir, exit] of Object.entries(room.exits)) {
      const length = ('ns'.includes(dir[0]) ? w : d) * pitch;
      exit.offset = (exit.offset * length - gap / 2) / (length - gap);
    }
  }
}

export function doorTarget(room, dir, p) {
  return projectDoor(dir, p, { inset: 0.08, width: 1.65, height: 2.1 });
}

export function exteriorDistance(distance, aspect, zoom) {
  const portrait = Math.min(1, Math.max(0, 1.5 - aspect));
  return distance * (pitch * (1 + .32 * portrait)) ** Math.max(0, -zoom);
}

export const acceptsRoom = (layout, id) => layout === 'west' && id === 'nurse';
export class RoomLoadError extends Error {}

export async function loadRoom(room, unit, options) {
  try {
    const { wardModel, wardTextures } = await import('./ward.mjs');
    const maps = await wardTextures();
    return () => wardModel(maps, options);
  } catch (cause) {
    throw new RoomLoadError('Could not load ' + room.name, { cause });
  }
}
