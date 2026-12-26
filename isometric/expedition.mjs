import {
  wings,
  rooms,
  caches,
  emergencyCabinet,
  shapes,
  thresholds,
  characters,
  items,
  relics,
  curses,
  encounters,
  defaults,
  settingGroups,
} from './content.mjs';

const center = [2, 2];
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
const check = (ok, message = 'That action is unavailable.') => {
  if (!ok) throw Error(message);
};
const roll = (key) => Array.from(key).reduce((n, c) => Math.imul(n ^ c.codePointAt(0), 16777619), 2166136261) >>> 0;
const list = (input) =>
  Array.isArray(input)
    ? input
    : String(input ?? '')
        .split(',')
        .filter(Boolean);
// Both isometric editions use the same trio, including when resuming older saves.
export function configure(input = {}) {
  const result = structuredClone(defaults);
  for (const group of Object.values(settingGroups)) {
    for (const [field, [, values]] of Object.entries(group)) {
      const v = input[field];
      if (v == null) continue;
      if (!values && String(v).trim()) result[field] = String(v).trim().slice(0, 64);
      else if (Array.isArray(values)) {
        if (Number.isInteger(+v) && +v >= values[0] && +v <= values[1]) result[field] = +v;
      } else if (values && Object.hasOwn(values, v)) result[field] = v;
    }
  }
  if (result.equipment !== 'none')
    result.loadout = list(input.loadout)
      .filter((id) => items[id]?.price && (!items[id].exclusive || result.equipment === 'purchase'))
      .slice(0, 2);
  return result;
}
export const price = (settings) =>
  settings.equipment === 'purchase' ? settings.loadout.reduce((sum, key) => sum + items[key].price, 0) : 0;

export function begin(input, profile = { wings: 0, stash: 8 }, bonus = Number(profile.wings >= 3), practice = false, layouts = wings) {
  const settings = configure(input);
  const account = { ...profile };
  if (!practice) account.stash -= price(settings);
  check(account.stash >= 0, 'Not enough supplies for this loadout.');
  const inventory = {};
  for (const item of settings.loadout) inventory[item] = (inventory[item] || 0) + 1;
  const run = {
    preset: 'floor',
    settings,
    act: 0,
    status: 'playing',
    hp: 32,
    supplies: 0,
    inventory,
    practice,
    startingScoutingBonus: bonus,
    relics: [],
    curses: [],
    draft: [],
    pending: null,
    log: [],
    metrics: {
      rooms: 0,
      movement: 0,
      revisits: 0,
      scouts: 0,
      charges: 0,
      damage: 0,
      supplies: 0,
      banked: 0,
      missed: 0,
    },
  };
  return new Expedition(run, account, layouts);
}

export class Expedition {
  constructor(run, profile, layouts = wings) {
    this.layouts = layouts;
    this.run = run;
    this.profile = profile;
    this.s = run.settings;
    if (!run.wing) {
      const names = Object.keys(layouts);
      const layout = names[(names.indexOf(this.s.layout) + run.act) % names.length];
      run.wing = {
        layout,
        room: 'lobby',
        cell: center,
        turn: 0,
        visited: ['lobby'],
        cleared: ['lobby'],
        scouted: [],
        unlocked: [],
        resolved: {},
        movement: this.limit,
        charges:
          this.s.knowledge === 'scouting' ? this.s.charges + run.startingScoutingBonus + this.stat('scouting') : 0,
      };
    }
    this.w = run.wing;
    const wing = this.layouts[this.w.layout];
    this.plan =
      wing.arrange?.((id) => roll(['position', this.s.seed, run.act, this.w.layout, id].join('/')) / 2 ** 32) ??
      wing.plan;
    this.directFeatures = !!wing.directFeatures;
    this.school = {};
    for (const [id, site] of Object.entries(this.plan)) {
      const spec = rooms[site.template ?? id];
      const seed = roll([this.s.seed, run.act, this.w.layout, id].join('/'));
      const kind = site.kind ?? (Array.isArray(spec.entrance) ? spec.entrance[seed % spec.entrance.length] : spec.entrance);
      const objects = [...(site.features ?? spec.features)];
      if (
        run.curses.includes('lockdown') &&
        !['lobby', 'bell'].includes(id) &&
        (id === 'hall' || seed % 3 === 0) &&
        !objects.some((o) => o.id === 'locker')
      )
        objects.push(emergencyCabinet);
      // Reserve doorway cells and the party's starting cell for travel.
      const slots = [
        [1, 3],
        [3, 1],
        [1, 1],
        [3, 3],
        [3, 4],
        [4, 1],
      ];
      const place = (obj) => {
        const at = slots.find((p) => !objects.some((o) => same(o.at, p)));
        objects.push({ ...obj, at });
      };
      if (!site.fixed && this.s.equipment === 'purchase' && caches[id]) place(caches[id]);
      const pickups = site.fixed ? [] : this.pickups(id, kind, seed);
      // Older saves already received these effects when the entrance was resolved.
      if (!run.manualPickups && this.w.cleared.includes(id) && pickups.length) {
        (this.w.resolved[id] ??= []).push(...pickups.map((f) => f.id));
      }
      pickups.forEach(place);
      const blocked = shapes[spec.shape].blocked.filter((p) => !objects.some((o) => same(o.at, p)));
      this.school[id] = { id, ...site, seed, kind, name: site.name ?? spec.name, objects, blocked };
    }
    run.manualPickups = true;
    // Also release saves paused on an old one-button entrance.
    if (run.pending?.type === 'entrance' && !this.fighting && !this.choices().length) {
      this.w.cleared.push(this.w.room);
      run.pending = null;
    }
    if (this.s.knowledge === 'adjacent') this.reveal(this.doors.map((d) => d.to));
  }
  stat(key) {
    return [...this.run.relics.map((k) => relics[k]), ...this.run.curses.map((k) => curses[k])].reduce(
      (sum, e) => sum + (e?.[key] || 0),
      0
    );
  }
  get maxHP() {
    return 32 + this.stat('maxHp');
  }
  get limit() {
    return this.s.movement === 'free' ? 0 : (this.s.movement === 'room' ? 3 : 6) + this.stat('movement');
  }
  get current() {
    return this.run.pending?.type === 'boss' ? 'bell' : this.w.room;
  }
  get encounter() {
    return this.school[this.current];
  }
  get fighting() {
    return ['boss', 'entrance'].includes(this.run.pending?.type) && !!encounters[this.encounter.kind].damage;
  }
  damage(kind) {
    if (!encounters[kind].damage) return 0;
    return Math.max(
      0,
      encounters[kind].damage +
        this.run.act * 2 +
        this.stat('damage') -
        this.stat('armor') +
        (kind === 'boss' ? this.stat('bossDamage') : 0)
    );
  }
  get scoutCost() {
    return 1 + this.stat('scoutingCost');
  }
  known(id) {
    return (
      this.s.knowledge === 'full' || this.w.visited.includes(id) || this.w.scouted.includes(id) || this.current === id
    );
  }
  reveal(ids) {
    for (const id of ids) if (!this.known(id)) this.w.scouted.push(id);
  }
  exits(id) {
    return Object.entries(this.plan[id].exits)
      .filter(([, d]) => !d.locked && (!d.shortcut || this.w.unlocked.includes(d.shortcut)))
      .map(([dir, d]) => ({ ...d, from: id, dir: thresholds[dir] ? dir : dir[0], id: id + '/' + dir }));
  }
  get doors() {
    return this.w.cleared.flatMap((id) => this.exits(id)).filter((d) => !this.w.visited.includes(d.to));
  }
  scoutable(d) {
    if (this.s.knowledge !== 'scouting' || d.to === 'bell') return [];
    return (this.s.range === 'adjacent' ? this.exits(d.from) : [d])
      .map((e) => e.to)
      .filter((id) => id !== 'bell' && !this.known(id));
  }
  // Breadth-first travel on the room graph, or on its expanded 5 x 5 walking grids.
  route(target, cell) {
    const interior = this.s.movement === 'interior';
    if (interior && cell && (!Array.isArray(cell) || cell.length !== 2 || !cell.every(Number.isInteger))) return;
    const queue = [{ id: this.w.room, p: this.w.cell, path: [] }],
      seen = new Set();
    for (const here of queue) {
      const { id, p, path } = here;
      const key = id + (interior ? ':' + p : '');
      if (seen.has(key)) continue;
      seen.add(key);
      if (id === target && (!interior || !cell || same(cell, p))) {
        return { id, cell: p, path, cost: this.limit ? path.length : 0 };
      }
      const add = (room, point, exit) =>
        queue.push({ id: room, p: point, path: [...path, { room, point, exit: exit ?? null }] });
      for (const d of this.exits(id)) {
        if (!this.w.cleared.includes(d.to) || (interior && !same(thresholds[d.dir].cell, p))) continue;
        add(d.to, interior ? thresholds[thresholds[d.dir].opposite].cell : center, d);
      }
      if (interior)
        for (const [dx, dy] of [
          [0, -1],
          [1, 0],
          [0, 1],
          [-1, 0],
        ]) {
          const q = [p[0] + dx, p[1] + dy];
          if (q.every((n) => n >= 0 && n < 5) && !this.school[id].blocked.some((b) => same(b, q))) add(id, q);
        }
    }
  }
  walk(route) {
    check(route && route.cost <= this.w.movement, 'Move closer or refresh movement.');
    this.travel = route.path;
    this.run.metrics.revisits += route.path.filter((s) => s.exit).length;
    this.run.metrics.movement += route.cost;
    this.w.movement -= route.cost;
    this.w.room = route.id;
    this.w.cell = route.cell;
    delete this.w.point;
  }
  available(option) {
    const e = option.effects;
    return !(
      (e.scoutingReward && this.s.scoutingRewards === 'off') ||
      ((e.adjacent || e.scout) && this.s.knowledge !== 'scouting') ||
      (option.requirement?.character && this.s.characters === 'off')
    );
  }
  featureItem(costs, preferred) {
    if (costs.includes(preferred) && this.run.inventory[preferred]) return preferred;
    return costs.find(key => this.run.inventory[key]);
  }
  features(id) {
    return this.school[id].objects.filter(
      (f) =>
        !this.w.resolved[id]?.includes(f.id) &&
        f.options.some(
          (o) =>
            this.available(o) &&
            (f.pickup || this.s.contents === 'multiple' || o.requirement?.items?.some((k) => items[k].exclusive))
        )
    );
  }
  choices() {
    const { kind, id } = this.encounter;
    if (kind === 'mystery') return this.mysteryOptions(id).length > 1 ? rooms[id].mystery : [];
    if (kind === 'healing')
      return [
        { label: 'Treat the party', effects: { heal: 8 } },
        { label: 'Salvage medical supplies', effects: { supplies: 2 } },
      ];
    if (kind === 'safe') return [];
    return [{ label: 'Resolve fight', effects: {} }];
  }
  need(option) {
    const req = option.requirement;
    if (!req?.character) return '';
    if (this.s.characters === 'specific')
      return this.s.party.includes(req.character) ? '' : characters[req.character].name;
    return this.s.party.some((k) => characters[k].traits.includes(req.trait)) ? '' : req.trait;
  }
  mysteryOptions(id) {
    return rooms[id].mystery.filter((o) => this.available(o));
  }
  pickups(id, kind, seed) {
    if (id === 'lobby' || kind === 'boss') return [];
    const found = [];
    const add = (key, name, option) => found.push({ id: key, name, pickup: true, options: [option] });
    const frequency = { off: 0, normal: 2, frequent: 5 }[this.s.scoutingRewards];
    if (this.s.knowledge === 'scouting' && seed % 10 < frequency) {
      add('scoutCache', 'Scouting kit', { label: 'Collect scouting kit', effects: { scout: seed % 2 ? 2 : 1 } });
    }
    if (kind === 'safe' && this.s.contents === 'single') {
      add('supplyCache', 'Supply cache', { label: 'Collect supplies', effects: { supplies: 1 } });
    }
    if (kind === 'mystery') {
      const options = this.mysteryOptions(id);
      if (options.length === 1) add('find', id === 'music' ? 'Instrument cases' : rooms[id].name, options[0]);
    }
    return found;
  }
  supply(count) {
    const amount = count + this.stat('supplies');
    this.run.supplies += amount;
    this.run.metrics.supplies += amount;
  }
  heal(amount) {
    this.run.hp = Math.min(this.maxHP, this.run.hp + Math.max(0, amount + this.stat('healing')));
  }
  relic(room) {
    const pool = Object.keys(relics).filter(
      (k) =>
        !this.run.relics.includes(k) &&
        (!relics[k].scouting || this.s.knowledge === 'scouting') &&
        (!relics[k].movement || this.limit)
    );
    if (!pool.length) return this.supply(4);
    const key = pool[room.seed % pool.length];
    this.run.relics.push(key);
    this.w.charges += relics[key].scouting || 0;
    this.w.movement += relics[key].movement || 0;
  }
  use(option, item, object) {
    check(option && this.available(option) && !this.need(option));
    if (option.requirement?.items) {
      check(option.requirement.items.includes(item) && this.run.inventory[item] > 0, 'Missing tool.');
      this.run.inventory[item]--;
    }
    const e = option.effects;
    if (e.supplies) this.supply(e.supplies);
    if (e.item) this.run.inventory[e.item] = (this.run.inventory[e.item] || 0) + e.amount;
    if (e.heal) this.heal(e.heal);
    if (e.scout) this.w.charges += e.scout;
    if (e.shortcut) this.w.unlocked.push(object.id);
    if (e.adjacent) this.reveal(this.exits(this.w.room).map((d) => d.to));
    if (e.relic) this.relic(this.encounter);
  }
  finish(won) {
    const r = this.run;
    const bank =
      won || this.s.death === 'keep' ? r.supplies : this.s.death === 'half' ? Math.floor(r.supplies / 2) : 0;
    if (!r.practice) {
      this.profile.stash += bank;
      if (won) this.profile.wings++;
    }
    r.metrics.banked += bank;
    r.metrics.missed += this.w.visited.reduce((n, id) => n + this.features(id).length, 0);
    r.supplies = 0;
    r.pending = null;
    // Generated schools can run longer than the three authored wings.
    if (!won || this.s.length === 'wing' || r.act >= Object.keys(this.layouts).length - 1) {
      r.status = won ? 'cleared' : 'dead';
      return;
    }
    if (this.s.modifiers === 'draft') {
      const eligible = {
        blackout: this.s.knowledge === 'scouting',
        lockdown: this.s.contents === 'multiple',
        fog: this.s.knowledge !== 'concealed',
      };
      const rank = (k) => roll(this.s.seed + r.act + k) + (curses[k].reserve ? 2 ** 32 : 0);
      r.draft = Object.keys(curses)
        .filter((k) => eligible[k] !== false && !r.curses.includes(k))
        .sort((a, b) => rank(a) - rank(b))
        .slice(0, 3);
    }
    r.pending = { type: r.draft.length ? 'draft' : 'transition' };
  }
  resolve(action) {
    const r = this.run,
      type = r.pending.type;
    if (['draft', 'transition'].includes(type)) {
      check(action.type === 'next-act');
      if (type === 'draft') {
        check(r.draft.includes(action.curse));
        r.curses.push(action.curse);
      }
      r.act++;
      r.pending = r.wing = null;
      r.draft = [];
      this.heal(12);
      return;
    }
    const boss = type === 'boss';
    check(action.type === (boss ? 'resolve-boss' : 'resolve'));
    const room = this.encounter,
      outcome = encounters[room.kind];
    if (outcome.damage) {
      const hit = Math.min(r.hp, this.damage(room.kind));
      r.hp -= hit;
      r.metrics.damage += hit;
      if (!r.hp) return this.finish(false);
      if (boss) {
        if (!this.layouts[this.w.layout].landing) return this.finish(true);
        // This boss becomes an ordinary transit room once the fight ends.
        this.w.room = room.id;
        this.w.cell = center;
        this.w.visited.push(room.id);
        this.w.cleared.push(room.id);
        r.pending = null;
        return;
      }
      this.supply(outcome.supplies);
      if (outcome.relic) this.relic(room);
    } else this.use(this.choices()[action.choice], action.item);
    this.w.cleared.push(room.id);
    r.pending = null;
  }
  apply(a) {
    const r = this.run,
      w = this.w;
    check(r.status === 'playing');
    if (r.pending) return this.resolve(a);
    switch (a.type) {
      case 'scout': {
        const door = this.doors.find((d) => d.id === a.door);
        check(door && w.charges >= this.scoutCost);
        const reveal = this.scoutable(door);
        check(reveal.length);
        this.reveal(reveal);
        w.charges -= this.scoutCost;
        r.metrics.scouts++;
        r.metrics.charges += this.scoutCost;
        break;
      }
      case 'enter': {
        const d = this.doors.find((d) => d.id === a.door);
        check(d);
        this.walk(this.route(d.from, thresholds[d.dir].cell));
        if (d.to === 'bell') r.pending = { type: 'boss', entrance: d.id };
        else {
          w.visited.push(d.to);
          w.room = d.to;
          if (this.plan[d.to].decor === 'corridor') {
            const back = this.exits(d.to).find(exit => exit.to === d.from);
            w.point = [0.5, back.offset];
          }
          w.cell = this.s.movement === 'interior' ? thresholds[thresholds[d.dir].opposite].cell : center;
          w.movement = this.limit;
          r.metrics.rooms++;
          r.pending = { type: 'entrance', room: d.to };
        }
        this.travel.push({ room: d.to, exit: d, point: w.cell });
        break;
      }
      case 'move':
        this.walk(this.route(a.room, a.cell));
        if (a.point && this.s.movement !== 'interior') {
          check(
            Array.isArray(a.point) &&
              a.point.length === 2 &&
              a.point.every((n) => Number.isFinite(n) && n >= 0 && n <= 1)
          );
          w.point = [...a.point];
        }
        break;
      case 'interact': {
        const id = a.room || w.room;
        check(w.cleared.includes(id));
        const f = this.features(id).find((o) => o.id === a.feature);
        check(f);
        if (this.directFeatures && this.limit) {
          // Pay for reaching the prop and using it in the same saved step.
          const route = this.route(id, f.at);
          if (route?.cost !== 0) this.walk(route);
        } else if (id !== w.room) {
          check(!this.limit);
          this.walk(this.route(id));
        }
        check(this.s.movement !== 'interior' || same(f.at, w.cell));
        this.use(f.options[a.choice], a.item, f);
        if (!this.limit) {
          this.travel ??= [];
          w.point = f.at.map((n) => (n + 0.5) / 5);
        }
        (w.resolved[id] ??= []).push(f.id);
        break;
      }
      case 'rest':
        check(this.limit && w.movement < this.limit);
        w.movement = this.limit;
        break;
      case 'item': {
        const item = items[a.item];
        check(r.inventory[a.item] > 0 && (item.heal || (item.charges && this.s.knowledge === 'scouting')));
        r.inventory[a.item]--;
        if (item.heal) this.heal(item.heal);
        else w.charges += item.charges;
        break;
      }
      case 'boss':
        check(this.doors.length && this.doors.every((d) => d.to === 'bell'));
        r.pending = { type: 'boss' };
        break;
      default:
        throw Error('Unknown action.');
    }
  }
  step(action) {
    const next = new Expedition(structuredClone(this.run), { ...this.profile }, this.layouts);
    next.apply(action);
    const result = new Expedition(next.run, next.profile, this.layouts);
    result.travel = next.travel;
    return result;
  }
}
