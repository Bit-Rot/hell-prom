import { rooms, wings } from './content.mjs';

// The painted experiment has its own footprints. Preserve the room graph,
// shortcut requirements and room IDs so existing expeditions can resume.
export const interiorWings = structuredClone(wings);

const west = interiorWings.west.plan;
west.bell = { rect: [2, -2, 1, 2], exits: { s: { to: 'auditorium', offset: 0.5 } } };
west.auditorium = {
  rect: [2, 0, 1, 2],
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

// The gym hosts the boss entrance in the Field House.
const field = interiorWings.field.plan;
field.bell = { rect: [1, -1, 2, 1], exits: { s: { to: 'gym', offset: 0.5 } } };
field.gym.exits.n = field.gym.exits.w;
delete field.gym.exits.w;

// Collapse the five multi-action props to one outcome. Direct interaction
// applies to the entire wing, including pickups created during a run.
const rewards = { medicine: 'aid', journal: 'brass' };
const costs = { cameras: 'fuse', drain: 'fuse', bleachers: 'toolkit' };
for (const [layout, wing] of Object.entries(interiorWings)) {
  wing.directFeatures = true;
  for (const [id, site] of Object.entries(wing.plan)) {
    site.features = rooms[id].features.map(feature => {
      const key = feature.id;
      if (key === 'backstage') return { ...feature, at: layout === 'west' ? [4, 3] : [4, 1] };
      if (!rewards[key] && !costs[key]) return feature;
      const options = feature.options.filter(o => rewards[key]
        ? o.effects.item === rewards[key]
        : o.requirement?.items?.includes(costs[key]));
      return { ...feature, options };
    });
  }
}
