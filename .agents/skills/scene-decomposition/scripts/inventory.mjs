// Each part belongs to one reusable object. Each placement instantiates an object.
export function inventory(parts, placements) {
  const keys = new Set(),
    objects = new Set(),
    ids = new Set(),
    maps = new Set();
  for (const { group, name, map } of parts) {
    const key = group + '/' + name;
    if (!group || !name || !map || keys.has(key)) throw Error('Missing or duplicate part ' + key);
    keys.add(key);
    maps.add(map);
    objects.add(group);
  }
  for (const { id, group, at } of placements) {
    if (!objects.has(group) || !id || ids.has(id) || at?.length !== 3 || !at.every(Number.isFinite))
      throw Error('Invalid placement ' + id);
    ids.add(id);
  }
  for (const group of objects) if (!placements.some((p) => p.group === group)) throw Error('Unused ' + group);
  return { objects: [...objects], maps: [...maps], instances: ids.size, parts: keys.size };
}
