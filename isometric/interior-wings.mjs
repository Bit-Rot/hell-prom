import { wings } from './content.mjs';

// The painted experiment has its own footprints. Preserve the room graph,
// shortcut requirements and room IDs so existing expeditions can resume.
export const interiorWings = structuredClone(wings);

const west = interiorWings.west.plan;
west.bell = { rect: [2, -2, 1, 2], exits: { s: { to: 'auditorium', offset: 0.5 } } };
west.auditorium = {
  rect: [2, 0, 1, 2],
  backstageAt: [4, 3],
  exits: {
    n: { to: 'bell', offset: 0.5 },
    es: { to: 'library', shortcut: 'backstage', offset: 0.75 },
    w: west.auditorium.exits.w,
    sw: { to: 'hall', offset: 0.5 },
  },
};
west.library = {
  rect: [3, 1, 1, 2],
  exits: {
    wn: { to: 'auditorium', shortcut: 'backstage', offset: 0.25 },
    e: { to: 'english', offset: 0.75 },
    w: { to: 'hall', offset: 0.75 },
  },
};

// Transpose the Annex so its west boss entrance faces north, and the
// southern backstage passage faces east. Keep paired offsets on both sides.
const transpose = { n: 'w', w: 'n', e: 's', s: 'e', se: 'es', nw: 'wn' };
for (const room of Object.values(interiorWings.east.plan)) {
  const [x, z, width, depth] = room.rect;
  room.rect = [z, x, depth, width];
  room.exits = Object.fromEntries(Object.entries(room.exits).map(([dir, exit]) => [transpose[dir], exit]));
}

// Leave space between the stage and the nearer of the two east exits.
const east = interiorWings.east.plan;
east.auditorium.exits.e.offset = 0.375;
east.science.exits.w.offset = 0.75;
east.auditorium.backstageAt = [4, 1];

// The gym hosts the boss entrance in the Field House.
const field = interiorWings.field.plan;
field.bell = { rect: [1, -1, 2, 1], exits: { s: { to: 'gym', offset: 0.5 } } };
field.gym.exits.n = field.gym.exits.w;
delete field.gym.exits.w;
