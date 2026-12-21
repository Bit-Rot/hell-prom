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

export function doorTarget(room, dir, p, layout) {
  if (layout === 'west' && room.id === 'auditorium' && dir === 'n') {
    // Align the boss marker with the bell raised above the stage.
    return projectDoor(dir, p, { inset: 1.45, width: 2.7, height: 5.4 });
  }
  if (acceptsRoom(layout, room.id) && room.id === 'gym' && dir === 'n')
    return projectDoor(dir, p, { inset: 0.31, width: 2.7, height: 4.6 });
  return projectDoor(dir, p, { inset: 0.08, width: 1.65, height: 2.1 });
}

export function roomScale(layout, id) {
  return acceptsRoom(layout, id) ? dioramas[id].scale : 1;
}

export function exteriorDistance(distance, aspect, zoom, scale = 1) {
  const portrait = Math.min(1, Math.max(0, 1.5 - aspect));
  // Leave the combat and overview endpoints intact.
  return distance * scale ** (1 - Math.abs(zoom)) * (pitch * (1 + 0.32 * portrait)) ** Math.max(0, -zoom);
}

export const dioramas = {
  lobby: { layout: 'west', scale: 1.02, name: 'Main Lobby', title: 'The Last Check-In' },
  math: { layout: 'west', scale: 1.19, name: 'Math Classroom', title: 'The Crooked Orbit' },
  library: { layout: 'west', scale: 1.19, name: 'Library', title: 'The Paper Tide' },
  english: { layout: 'west', scale: 1.02, name: 'English Classroom', title: 'The Unfinished Sentence' },
  shop: { layout: 'west', scale: 1.02, name: 'Woodshop', title: 'The Iron Orchard' },
  cafe: { layout: 'west', scale: 1.19, name: 'Cafeteria', title: 'The Hungry Spring' },
  security: { layout: 'west', scale: 1.02, name: 'Security Office', title: 'The Night Watch' },
  science: { layout: 'west', scale: 1.02, name: 'Science Lab', title: 'The Lightning Garden' },
  courtyard: { layout: 'west', scale: 1.19, name: 'Garden', title: 'Under Glass' },
  utility: { layout: 'west', scale: 1.02, name: 'Custodian’s Closet', title: 'The Undertow' },
  music: { layout: 'west', scale: 1.02, name: 'Music Room', title: 'The Brass Choir' },
  council: { layout: 'east', scale: 1.02, name: 'Principal’s Office', title: 'The Weight of Office' },
  art: { layout: 'east', scale: 1.02, name: 'Art Classroom', title: 'Through the Canvas' },
  gym: { layout: 'field', scale: 1.19, name: 'Gymnasium', title: 'Sudden Death' },
  bell: { layout: 'west', scale: 1.3, name: 'Bell Tower', title: 'The Last Toll' },
  hall: { layout: 'west', scale: 1.25, name: 'Hallway', title: 'The Watching Wood' },
  nurse: { layout: 'west', scale: 1, name: 'Nurse’s Room', title: 'The Still Ward' },
  auditorium: { layout: 'west', scale: 1.2, name: 'Auditorium', title: 'The Final Curtain' },
  pool: { layout: 'field', scale: 1.55, name: 'Swimming Pool', title: 'The Drowned Sky' },
};
export const acceptsRoom = (layout, id) => Object.hasOwn(dioramas, id) && dioramas[id].layout === layout;
export class RoomLoadError extends Error {}

export async function loadRoom(room, unit, options) {
  try {
    const { projectedModel, projectedTextures } = await import('./projected.mjs');
    const data =
      room.id === 'nurse'
        ? (await import('./ward.mjs')).ward
        : (await import('./diorama-data.mjs')).rooms[room.id];
    const model = { ...data, title: dioramas[room.id].title };
    const maps = await projectedTextures(model);
    return () => projectedModel(model, maps, options);
  } catch (cause) {
    throw new RoomLoadError('Could not load ' + room.name, { cause });
  }
}
