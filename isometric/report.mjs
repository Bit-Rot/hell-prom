// Project only the information available to the player for the interactive CLI.
import { items, thresholds, encounters, wings, relics, curses } from './content.mjs';

export function report(game) {
  const { run, s, w } = game;
  const options = (list) =>
    list.flatMap((o, index) => {
      if (!game.available(o)) return [];
      const choices =
        o.requirement?.items?.map((id) => ({ id, name: items[id].name, held: run.inventory[id] || 0 })) ?? null;
      const needs = game.need(o);
      return [
        {
          index,
          label: o.label,
          effects: o.effects,
          choices,
          needs,
          allowed: !needs && (!choices || choices.some((c) => c.held > 0)),
        },
      ];
    });
  const rooms = Object.values(game.school)
    .filter((r) => game.known(r.id))
    .map((room) => {
      const { id, name, rect, kind } = room;
      const fog = run.curses.includes('fog') && !w.visited.includes(id);
      return {
        id,
        name,
        rect,
        current: id === game.current,
        state: w.visited.includes(id) ? 'visited' : 'scouted',
        encounter: { name: encounters[kind].name, damage: game.damage(kind) },
        route: game.route(id) ?? null,
        blocked: s.movement === 'interior' ? room.blocked : null,
        features: game
          .features(id)
          .map((f) => ({ id: f.id, name: f.name, at: f.at, options: fog ? [] : options(f.options) })),
      };
    });
  const doors = game.doors.map((d) => ({
    id: d.id,
    from: d.from,
    dir: d.dir,
    boss: d.to === 'bell',
    label: d.to === 'bell' ? 'Boss entrance' : game.known(d.to) ? game.school[d.to].name : 'Unknown room',
    to: game.known(d.to) ? d.to : null,
    scouting: game.scoutable(d).length ? game.scoutCost : 0,
    route: game.route(d.from, thresholds[d.dir].cell),
  }));
  const pending = run.pending ? { type: run.pending.type } : null;
  if (pending?.type === 'entrance') pending.choices = options(game.choices());
  if (pending?.type === 'draft') pending.choices = run.draft.map((id) => ({ id, ...curses[id] }));
  return {
    status: run.status,
    actNumber: run.act + 1,
    layout: wings[w.layout].name,
    settings: s,
    current: game.current,
    rooms,
    doors,
    pending,
    hp: run.hp,
    maxHp: game.maxHP,
    charges: w.charges,
    supplies: run.supplies,
    inventory: Object.keys(run.inventory)
      .filter((id) => run.inventory[id])
      .map((id) => ({ id, ...items[id], amount: run.inventory[id] })),
    movement: w.movement,
    movementLimit: game.limit,
    cell: w.cell,
    point: w.point ?? null,
    curses: run.curses.map((k) => curses[k]),
    relics: run.relics.map((k) => relics[k]),
    allowance: null,
    directBoss: doors.every((d) => d.boss),
    bossDamage: game.damage('boss'),
    summary: run.status === 'playing' ? null : run.metrics,
  };
}
