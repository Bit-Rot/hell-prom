import { interiorWings } from './interior-wings.mjs';
import { unit } from './rooms.mjs';
import { thresholds } from './content.mjs';

export const saveSlot = 'exterior-art-1';
// Models and door offsets were authored with four-unit internal seams.
// Increase the space between islands without stretching a multi-cell floor.
export const seam = 4;
export const padding = 10;
const gap = seam / unit;
export const layouts = structuredClone(interiorWings);

// Each chain of east/west or north/south crossings needs one extra gap per
// crossing. Center the chain on its original grid span, even when two paths
// cross different numbers of rooms (e.g. Hallway below Math and Auditorium).
function spread(plan, axis, directions) {
  const shifts = new Map();
  for (const root of Object.keys(plan)) {
    if (shifts.has(root)) continue;
    const chain = [root];
    shifts.set(root, 0);
    for (const id of chain) {
      for (const [dir, { to }] of Object.entries(plan[id].exits)) {
        const side = directions.indexOf(dir[0]);
        if (side < 0 || shifts.has(to)) continue;
        shifts.set(to, shifts.get(id) + (side === 0 ? -1 : 1));
        chain.push(to);
      }
    }
    // Average the translation needed to keep each room centered on its
    // expanded grid cells. All members retain their shared edge spacing.
    let center = 0;
    for (const id of chain) {
      const rect = plan[id].rect;
      center += rect[axis] + (rect[axis + 2] - 1) / 2 - shifts.get(id);
    }
    for (const id of chain) {
      plan[id].rect[axis] =
        (1 + gap) * plan[id].rect[axis] +
        ((padding - seam) / unit) * (center / chain.length + shifts.get(id));
    }
  }
}

for (const wing of Object.values(layouts)) {
  const { plan } = wing;
  spread(plan, 0, 'we');
  spread(plan, 1, 'ns');
  for (const room of Object.values(plan)) {
    const [, , w, d] = room.rect;
    room.rect[2] = w * (1 + gap) - gap;
    room.rect[3] = d * (1 + gap) - gap;
    for (const [dir, exit] of Object.entries(room.exits)) {
      const length = ('ns'.includes(dir[0]) ? w : d) * (1 + gap);
      exit.offset = (exit.offset * length - gap / 2) / (length - gap);
    }
  }
  // The camera's horizontal axis is (+X,-Z). Opposite shifts along those
  // axes move the entire island sideways without changing its depth.
  wing.arrange = (random) =>
    Object.fromEntries(
      Object.entries(plan).map(([id, room]) => {
        const [x, z, w, d] = room.rect;
        const shift = ((random(id) - 0.5) * padding * Math.SQRT1_2) / unit;
        return [id, { ...room, rect: [x + shift, z - shift, w, d] }];
      })
    );
}

// Keep the expedition's frontier (scouting and boss progress) separate
// from the visible exits. A return trip is ordinary travel, never an encounter.
export function mapExits(game) {
  return [...new Set([...game.w.cleared, game.current])].flatMap((id) =>
    game.exits(id).map((door) => {
      if (!game.w.cleared.includes(door.to)) return door;
      const cell = thresholds[thresholds[door.dir].opposite].cell;
      return { ...door, move: { type: 'move', room: door.to, cell } };
    })
  );
}

export function doorTarget(_room, dir, p) {
  const [x, z] = thresholds[dir[0]].delta;
  return { outward: p.clone().set(p.x + x, p.y, p.z + z), scaleArrow: true };
}

// Keep complete source models available in the inspector. The auditorium
// reuses its exit arch for decorative arcades, so omit only the crossing.
const doorGroups = new Set(['Door', 'gate', 'service', 'Portal', 'Bell Door', 'School bell']);
export function mapModel(data) {
  const placements = data.placements.filter(({ id, group }) => id !== 'Math arch' && !doorGroups.has(group));
  const groups = new Set(placements.map((p) => p.group));
  return { ...data, placements, parts: data.parts.filter((part) => groups.has(part.group)) };
}

export function roomScale(layout, id) {
  return acceptsRoom(layout, id) ? dioramas[id].scale : 1;
}

// The isolated viewer keeps its original camera presets.
export function exteriorDistance(distance, aspect, zoom, scale = 1, pitch = 1 + gap) {
  const portrait = Math.min(1, Math.max(0, 1.5 - aspect));
  return distance * scale ** (1 - Math.abs(zoom)) * (pitch * (1 + 0.32 * portrait)) ** Math.max(0, -zoom);
}

export function mapDistance(distance, aspect, zoom, scale) {
  return exteriorDistance(distance, aspect, zoom, scale, 1 + padding / unit);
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
    const model = { ...(options?.inspect ? data : mapModel(data)), title: dioramas[room.id].title };
    const maps = await projectedTextures(model);
    return () => projectedModel(model, maps, options);
  } catch (cause) {
    throw new RoomLoadError('Could not load ' + room.name, { cause });
  }
}
