import { createImpact } from './impact.mjs?v=72';
import * as T from '../isometric/three.mjs';
import { loadHallway, hallwayModel, doorTarget } from '../isometric/hallway.mjs';
import { point, doorPoint, unit } from '../isometric/rooms.mjs';
import { Lens, framing } from '../isometric/camera.mjs';
import { sprite, shadow, icon, Steps } from '../isometric/sprites.mjs';
import { props } from '../isometric/prop-data.mjs';
import { ward } from '../isometric/ward.mjs';
import { projectedModel, projectedTextures } from '../isometric/projected.mjs';
import { arc, composition, dialogueScale, entrance, returnToMap, smooth, squash } from './framing.mjs?v=65';
import { defaults, tuning, ease, timing } from './tuning.mjs?v=70';
import { loadEnvironment } from './environment.mjs?v=3';
import { foeFor } from './combat.mjs?v=70';
import { directions } from './floor.mjs?v=61';
import { available, classmates, hearts, has } from './unlocks.mjs?v=70';
import { cast, inWorld } from './dice.mjs?v=70';
import { doors, destination } from './run.mjs?v=70';

const vec = (x = 0, z = 0, y = 0) => new T.Vector3(x, y, z);
const toward = vec(1, 1).normalize(),
  right = vec(1, -1).normalize();
const radial = Math.PI / 180;
// Leave a clear gap between the horse's head and the player before the zoom.
const encounterSpacing = (source) => (source === 'caravan' ? 1.6 : 0.96);
const middleStop = (settings) => settings.midZoom / 50 - 1;
// Space the cast along screen-right and camera depth in the same world units as the run.
const lobbySpot = (u, v) =>
  right
    .clone()
    .multiplyScalar(u * 0.32)
    .addScaledVector(toward, v * 0.29 - 1);
const dummyHeight = 2.45,
  dummyWidth = dummyHeight * (497 / 600);
const mannequin = 'challenge/mannequin';
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// Reuse the Still Ward's projected linen, frame, rails and contact shadow.
const bed = {
  ...ward,
  title: 'Rest site',
  parts: ward.parts.filter((part) => part.group === 'Bed'),
  placements: [{ id: 'Rest site', group: 'Bed', at: [0, 0.055, 0] }],
};
import { features as sites, roomFeatures as features, mysteries } from './encounters.mjs?v=66';
function featureModel(model, source) {
  const name =
    { dummy: 'dummy', treasure: 'treasure', silverPile: 'silverPile', gift: 'gift', boss: 'portal' }[
      source
    ] ?? features[source];
  return name && model.getObjectByName(name);
}
const crate = {
  title: features.hallucination,
  folder: 'props',
  parts: props['packing-crate'].map((part) => ({ ...part, group: 'crate' })),
  shadows: { crate: [0.51, 0.49] },
  placements: [{ id: 'crate', group: 'crate', at: [0, 0.035, 0], scale: 1.55 }],
};
const lobbyRoom = { id: 'lobby', rect: [-1.125, -1.125, 2.25, 2.25], exits: {} };

function roomPlan(r, id) {
  const a = r.rooms[id];
  return {
    id: String(id),
    rect: [a.x, a.y, a.w, a.h],
    exits: Object.fromEntries(
      doors(r, id).map((d) => [d.dir, { to: d.boss ? 'bell' : d.to, offset: d.offset }]),
    ),
  };
}
function dispose(model) {
  model.removeFromParent();
  model.traverse((o) => {
    if (o.isMesh) o.geometry.dispose();
    o.material?.dispose();
  });
}
export async function createScene(canvas, overlay, handle, world) {
  const [maps, bedMaps, crateMaps, environment] = await Promise.all([
    loadHallway(),
    projectedTextures(bed),
    projectedTextures(crate),
    loadEnvironment(),
  ]);
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  const camera = new T.PerspectiveCamera(34, 1, 0.1, 600),
    scene = new T.Scene();
  const lens = new Lens(),
    target = vec(),
    steps = new Steps();
  const models = new Map(),
    actors = new Map(),
    markers = [];
  let layoutOverride,
    state,
    hero,
    arriving,
    shot,
    level,
    frame,
    walk,
    tween,
    zoomLevel = 0,
    zoomDistance = 0,
    busy = false;
  const invalidate = () => {
    frame ??= requestAnimationFrame(paint);
  };
  const room = (id) => (state.rooms ? roomPlan(state, id) : lobbyRoom);
  function actor(file, pos, h) {
    const body = sprite(file, h, invalidate, true),
      disc = shadow(h * 0.24);
    body.position.copy(pos);
    environment.prepare(body);
    environment.prepare(disc);
    scene.add(body, disc);
    actors.set(body, { disc, h });
    return body;
  }
  function encounterActors(pending, source, center) {
    const keys = pending.foes ?? [source];
    return keys.map((key, i) => {
      const height =
        { forge: 2.08, campfire: 1.48, caravan: 2.72 }[key] ?? (pending.kind === 'boss' ? 3.9 : 2.85);
      const file =
        ['fight', 'reward'].includes(pending.type) && !['blinkfang', 'bell-ringer'].includes(key)
          ? key
          : 'challenge/' + key;
      const pos = center.clone().addScaledVector(right, encounterSpacing(key) + i * 1.7);
      return actor(file, pos, keys.length > 1 ? 2.35 : height);
    });
  }
  function actorParts(body) {
    return [body, actors.get(body).disc];
  }
  function showActor(body, visible) {
    for (const part of actorParts(body)) part.visible = visible;
  }
  function removeActor(body) {
    dispose(actors.get(body).disc);
    dispose(body);
    actors.delete(body);
  }
  function mark(pos, kind, label, op, value, { html, outward, prop } = {}) {
    const node = document.createElement('button');
    node.className = kind;
    node.dataset.op = op;
    node.dataset.value = value;
    node.setAttribute('aria-label', label);
    if (html) node.innerHTML = '<span>' + html + '</span>';
    overlay.append(node);
    markers.push({ pos, node, outward, prop });
  }
  function lobby() {
    const hall = hallwayModel(lobbyRoom, unit, maps, { active: true, cleared: true, doors: [] });
    // Keep residents and their shadows in the hall's transition, apart from the player.
    function resident(file, pos, height) {
      hall.add(...actorParts(actor(file, pos, height)));
    }
    scene.add(hall);
    models.set('lobby', { model: hall });
    const unlocked = classmates.filter((n) => available(state, n));
    unlocked.forEach((name, i) => {
      // Keep the founding party centered even as the second row fills.
      const x = i < 5 ? [0, -10, 10, -20, 20][i] : (i - 7) * 10;
      const pos = lobbySpot(x, i < 5 ? -21 + Math.abs(x) * 0.55 : -3 + Math.abs(x) * 0.32);
      resident('isometric/riso/cast/' + cast[name][1], pos, 2.3);
      mark(pos, 'person', name, 'talk', name, {
        html: name + '<small class="bond-count" aria-hidden="true">' + hearts(state, name) + '</small>',
      });
    });
    const npc = (u, v, file, op, label, glyph, aria = label) => {
      const pos = lobbySpot(u, v);
      resident(file, pos, 2.35);
      mark(pos, 'person ' + op, aria, op, '', { html: icon(glyph) + label });
    };
    if (state.bag) npc(-12, 14, mannequin, 'vendor', 'Provisions', 'pack');
    else if (!state.mode) npc(-12, 14, mannequin, 'vendor', 'Vendor', 'pack', 'Utility vendor');
    if (!state.mode)
      npc(12, 14, 'isometric/riso/cast/hue', 'simulator', 'Simulate', 'scout', 'Simulate a run');
    npc(0, 11, 'isometric/riso/cast/briar', 'unlocks', 'Unlocks', 'key');
    const shop = has(state, 'exchange');
    if (shop) npc(-6, 20, 'isometric/riso/cast/rina', 'exchange', 'Exchange', 'fund', 'Gift exchange');
    if (state.plots.length)
      mark(lobbySpot(shop ? 6 : 0, shop ? 19 : 17), 'person garden', 'Magic Seeds', 'garden', '', {
        html: icon('supplies') + 'Seeds',
      });
    const dummy = new T.Group();
    dummy.name = 'dummy';
    dummy.position.copy(lobbySpot(19, 23.5));
    const straw = sprite('challenge/practice-dummy', dummyHeight, invalidate, true);
    straw.scale.set(dummyWidth, dummyHeight, 1);
    straw.position.y = 0.05;
    dummy.add(shadow(0.56), straw);
    hall.add(dummy);
    environment.prepare(hall);
    mark(dummy.position, 'feature dummy', 'Test dummy', 'dummy', '', { prop: dummy });
    mark(lobbySpot(0, 27.5), 'departure witch primary', 'Depart', 'depart', '', {
      html: icon('door') + 'Depart',
    });
  }
  // Active trim can change on a crossing. Keep every wall in place.
  function reveal(r, id, focusId) {
    const plan = roomPlan(r, id);
    const w = plan.rect[2];
    const exits = doors(r, id),
      open = exits.filter((d) => d.seen).map((d) => d.dir);
    const active = id === focusId,
      present = Object.keys(sites).filter((k) => r.rooms[id][k]),
      gift = !!r.rooms[id].gift,
      lost = !!r.rooms[id].treasure,
      hallucination = !!r.rooms[id].hallucination,
      pile = !!r.rooms[id].silverPile,
      rest = !!r.rooms[id].rest;
    const key = [active, lost, hallucination, pile, rest, gift, ...present, ...open].join('/');
    const old = models.get(id);
    if (old?.key === key) return old.model;
    if (old) dispose(old.model);
    const model = hallwayModel(plan, unit, maps, {
      active,
      cleared: true,
      doors: exits,
      open,
      lost,
      lockers: present.includes('locker') ? { x: 0, scale: 0.65 } : undefined,
      separate: true,
    });
    if (lost) model.userData.treasure = model.userData.lost;
    for (const site of present) {
      const prop = new T.Group();
      prop.name = sites[site];
      const height = site === 'booth' ? 2.65 : site === 'mascot' ? 1.68 : 2.1;
      if (site === 'locker') {
        const bank = model.getObjectByName('locker-bank');
        bank.position.set(-1.3, 0, 0.32);
        prop.add(bank);
      } else {
        const item = sprite('challenge/' + site, height, invalidate, true);
        item.position.y = 0.05;
        item.scale.set(height * { kiln: 0.91, incinerator: 0.9, mascot: 1.07, booth: 0.85 }[site], height, 1);
        prop.add(shadow(0.86), item);
      }
      prop.position.set(-1.64, 0, lost ? -1.1 : -1.73);
      model.add(prop);
      model.userData[site] = prop.position.clone().setY(height);
    }
    if (gift) {
      const parcel = sprite('challenge/gift', 1.55, invalidate, true);
      parcel.name = features.gift;
      parcel.scale.set(1.58, 1.55, 1);
      parcel.position.y = 0.06;
      const group = new T.Group();
      group.name = 'gift';
      group.position.set(-1.48, 0, -1.35);
      group.add(shadow(0.8), parcel);
      model.add(group);
      model.userData.gift = group.position.clone().setY(1.6);
    }
    if (pile) {
      const coins = sprite('challenge/silver-pile', 1.08, invalidate, true);
      if (r.bag) coins.material.color.set(0xffc34a);
      coins.name = features.silverPile;
      coins.scale.set(1.58, 1.08, 1);
      const pile = new T.Group();
      pile.name = 'silverPile';
      pile.position.set((w * unit) / 2 - 1.85, 0, 2.16);
      coins.position.y = 0.07;
      pile.add(shadow(0.78), coins);
      model.add(pile);
      model.userData.silverPile = pile.position.clone().setY(1.15);
    }
    if (hallucination) {
      const mesh = projectedModel(crate, crateMaps);
      mesh.position.set((-w * unit) / 2 + 1.25, 0, 2.08);
      model.add(mesh);
      model.userData.hallucination = mesh.position.clone().setY(0.97);
    }
    if (rest) {
      const mesh = projectedModel(bed, bedMaps);
      // Opposite the crate, clear of the central path and east doorway.
      mesh.position.set((w * unit) / 2 - 2.05, 0, -2.28);
      model.add(mesh);
      model.userData.rest = mesh.position.clone().setY(1.08);
    }
    const layout = layoutOverride?.(id);
    if (layout) {
      for (const [name, [x, z]] of Object.entries(layout.positions)) {
        const prop = featureModel(model, name);
        if (!prop) continue;
        prop.position.x = model.userData[name].x = x;
        prop.position.z = model.userData[name].z = z;
      }
      for (const {
        file,
        pos: [x, z],
        height,
        aspect = 0.95,
      } of layout.stations) {
        const body = sprite(file, height, invalidate, true);
        body.scale.set(height * aspect, height, 1);
        body.position.set(x, 0.05, z);
        const disc = shadow(0.8);
        disc.position.set(x, 0.06, z);
        model.add(disc, body);
      }
    }
    environment.prepare(model);
    model.position.copy(point(plan));
    scene.add(model);
    models.set(id, { model, key });
    return model;
  }
  // Detach only the claimed prop before reveal() rebuilds the room. The
  // reward follows its world position even if the camera is still moving.
  const pickups = new Set();
  function collect(id, source, label) {
    const { model } = models.get(id);
    if (layoutOverride?.(id)) models.get(id).key = null;
    const anchor = model.localToWorld(model.userData[source].clone());
    const node = document.createElement('span');
    node.className = 'pickup-gain';
    node.innerHTML = label;
    node.setAttribute('aria-hidden', 'true');
    node.hidden = true;
    canvas.parentElement.append(node);
    const drop = { node, anchor, start: performance.now() };
    if (!reduced()) {
      const prop = featureModel(model, source);
      scene.attach(prop);
      const coins = source === 'silverPile';
      const origin = prop.position.clone().setY(coins ? 0.55 : 0.7);
      drop.prop = prop;
      drop.effect = environment.sweep({
        parts: [prop],
        origin,
        radius: coins ? 1.1 : 1.55,
        tuning: { brushSize: tuning.brushSize * 0.35, sweepWidth: tuning.sweepWidth * 0.25 },
      });
      drop.effect.apply(0);
    }
    pickups.add(drop);
    invalidate();
  }
  function finishDrop(drop) {
    if (!drop.prop) return;
    drop.effect.dispose();
    dispose(drop.prop);
    drop.prop = drop.effect = null;
  }
  function paintPickups(now, w, h) {
    for (const drop of pickups) {
      const age = Math.max(0, now - drop.start);
      if (drop.prop) {
        if (age >= 360 || reduced()) finishDrop(drop);
        else drop.effect.apply(age / 360);
      }
      const { node, anchor } = drop;
      if (age >= 1050) {
        node.remove();
        pickups.delete(drop);
        continue;
      }
      const p = anchor.clone().project(camera);
      const t = age / 1050;
      const rise = reduced() ? 0 : Math.min(94, h * 0.13) * (1 - (1 - t) ** 2);
      const pop = reduced() ? 1 : 1 + 0.23 * Math.sin(Math.min(1, age / 260) * Math.PI);
      node.hidden = p.z < 0 || p.z > 1;
      node.style.left = ((p.x + 1) * w) / 2 + 'px';
      node.style.top = ((1 - p.y) * h) / 2 - rise + 'px';
      node.style.transform = 'translate(-50%, -100%) scale(' + pop + ')';
      node.style.opacity = String(Math.min(1, (1 - t) * 3.6));
      invalidate();
    }
  }
  function pins(r) {
    canvas.style.cursor = '';
    overlay.replaceChildren();
    markers.length = 0;
    if (r.pending || r.status !== 'playing') return;
    for (const id of r.visited) {
      const plan = room(id);
      for (const d of doors(r, id)) {
        if (d.seen) continue;
        const pos = doorPoint(plan, d);
        const { outward } = doorTarget(plan, d.dir, pos);
        const [dx, dz] = directions[d.dir[0]];
        const arrow = outward ?? pos.clone().add(vec(dx, dz));
        mark(
          outward ?? pos,
          'exit' + (d.boss ? ' boss' : ''),
          d.dir.toUpperCase() + ' · ' + d.name + ' from room ' + id,
          'enter',
          id === r.current ? d.dir : id + '/' + d.dir,
          { html: d.boss ? icon('crown') : '', outward: { from: pos, to: arrow } },
        );
      }
      const layout = layoutOverride?.(id);
      for (const {
        pos: [x, z],
        label,
        value,
      } of layout?.stations ?? []) {
        mark(point(plan).add(vec(x, z)), 'station', label, 'station', value, { html: label });
      }
      for (const [feature, label] of Object.entries(features)) {
        if (!r.rooms[id][feature]) continue;
        const model = models.get(id).model;
        const pos = model.userData[feature].clone().add(model.position);
        if (layout) pos.y = 0;
        mark(
          pos,
          'feature ' + feature,
          (r.bag && feature === 'silverPile' ? 'Gold Pile' : label) + ' in room ' + id,
          feature,
          id === r.current ? '' : id,
          {
            prop: featureModel(model, feature),
            html: layout ? label : undefined,
          },
        );
      }
    }
  }
  function focus(to, ms) {
    if (reduced() || !ms) {
      target.copy(to);
      tween = null;
    } else tween = { from: target.clone(), to, start: performance.now(), ms };
    invalidate();
  }
  function roomBounds(plan) {
    return { center: point(plan), width: plan.rect[2] * unit, depth: plan.rect[3] * unit };
  }
  // Level changes include the cast and their shadows. Keep the outgoing
  // camera and models alive until the brush has cleared the entire frame.
  function sweepLevel(direction, done) {
    const entering = direction === 'in';
    // Boss fights already have a hidden floor. Size the exit to the actors
    // and switch directly to the next act while the old room stays hidden.
    const bounds = shot ? null : roomBounds(room(state.current));
    const effect = environment.sweep({
      parts: scene.children.filter((part) => part.visible),
      markers,
      origin: entering ? bounds.center : hero.position,
      room: bounds,
      tuning,
    });
    world.dataset.framing = 'level-' + direction;
    overlay.inert = true;
    level = {
      effect,
      entering,
      done,
      duration: entering ? tuning.levelInMs : tuning.levelOutMs,
    };
    effect.apply(entering ? 1 : 0);
    invalidate();
  }
  function animateLevel(now) {
    level.start ??= now;
    const t = Math.min(1, (now - level.start) / level.duration);
    level.effect.apply(level.entering ? 1 - t : t);
    if (t < 1) return invalidate();
    const { effect, done } = level;
    level = null;
    effect.dispose();
    overlay.inert = false;
    delete world.dataset.framing;
    done?.();
  }
  function show(r, startDice) {
    if (!state || state.act !== r.act || inWorld(r.pending)) {
      for (const drop of pickups) {
        finishDrop(drop);
        drop.node.remove();
      }
      pickups.clear();
    }
    if (state && state.act !== r.act && !reduced()) {
      sweepLevel('out', () => {
        display(r);
        startDice();
      });
      return true;
    }
    if (state && shot && !inWorld(r.pending) && state.act === r.act) {
      // Keep the old shell and its pivots alive until the return finishes.
      release(r).then(() => show(r));
      return;
    }
    return display(r, startDice);
  }
  function display(r, startDice) {
    const old = state;
    state = r;
    const lobbyChange =
      old &&
      !r.rooms &&
      !old.rooms &&
      (has(old, 'exchange') !== has(r, 'exchange') ||
        old.plots.length !== r.plots.length ||
        classmates.some((n) => available(old, n) !== available(r, n) || hearts(old, n) !== hearts(r, n)));
    const fresh = !old || old.act !== r.act || lobbyChange;
    if (fresh) {
      walk = arriving = null;
      shot?.environment.dispose();
      for (const body of actors.keys()) removeActor(body);
      for (const { model } of models.values()) dispose(model);
      models.clear();
      shot = null;
      overlay.inert = false;
      delete world.dataset.framing;
      canvas.parentElement.style.removeProperty('--isolate');
      markers.length = 0;
      overlay.replaceChildren();
      if (!r.rooms) lobby();
      if (!old || old.act == null || !r.rooms) setZoom(0, !!old);
      const center = point(room(r.current));
      const start = center.clone().add(vec(0.4, 0.4));
      if (!r.rooms) start.addScaledVector(right, 1.6);
      hero = actor(mannequin, start, 2.15);
      focus(center, 0);
    }
    if (r.rooms) {
      const changed =
        fresh ||
        models.get(r.current)?.key === null ||
        r.current !== old.current ||
        Object.keys(features).some((k) => !!r.rooms[r.current][k] !== !!old.rooms[r.current][k]);
      if (changed) for (const id of r.visited) reveal(r, id, r.current);
      if (
        !inWorld(r.pending) &&
        (changed || old.pending?.type !== r.pending?.type || r.status !== old.status)
      )
        pins(r);
    }
    if (inWorld(r.pending) && !shot) {
      frameSubjects(r, fresh);
      invalidate();
      if (shot.duration) {
        shot.startDice = startDice;
        return true;
      }
      return;
    }
    // Opening the lobby gets an entrance. Resuming a saved run is immediate.
    if (fresh && !lobbyChange && (old || !r.rooms) && !reduced()) sweepLevel('in');
    invalidate();
  }
  function eventSource(p) {
    // A legacy party replacement defers rolling the formation until the new party is ready.
    if (p.type === 'fight' && !p.combat) return;
    if (p.type === 'shop') return 'caravan';
    if (p.type === 'fight' || p.type === 'reward' || p.type === 'extraction') return p.foe ?? foeFor(p.kind);
    if (mysteries[p.source] || p.source === 'campfire' || p.source === 'forge') return p.source;
  }
  function frameSubjects(r, fresh) {
    const p = r.pending;
    const model = models.get(r.current ?? 'lobby').model;
    const source =
      eventSource(p) ??
      (p.source === 'bed'
        ? 'rest'
        : p.type === 'treasure'
          ? 'treasure'
          : (p.source ?? r.rooms[r.current].event ?? 'boss'));
    let subject = featureModel(model, source);
    let members;
    const standalone = !subject;
    if (standalone) {
      // Continue from the doorway reveal. Reloading a saved encounter skips the walk.
      members = arriving ?? encounterActors(p, source, model.position);
      [subject] = members;
      for (const [i, body] of members.entries())
        if (p.type === 'reward' || p.type === 'extraction' || p.combat?.battle.enemies[i].hp === 0)
          showActor(body, false);
      arriving = null;
      if (fresh && source === 'caravan')
        hero.position.copy(model.position).addScaledVector(right, -encounterSpacing(source));
    } else if (fresh && features[source]) hero.position.copy(approach(model, source));
    // The boss door belongs to the shell except when it is the subject.
    const shell = subject.parent.name === 'shell' ? subject.parent : null;
    if (shell) model.add(subject);
    tween = null;
    const starts = timing(tuning);
    shot = {
      tuning,
      starts,
      shell,
      source,
      subject,
      standalone,
      combat: ['fight', 'reward'].includes(p.type),
      playerStart: hero.position.clone(),
      members: members ?? [subject],
      startsAt: (members ?? [subject]).map((body) => body.position.clone()),
      environment: environment.begin({
        models,
        markers,
        hero,
        subject,
        tuning,
        room: roomBounds(room(r.current)),
      }),
      start: performance.now(),
      duration: fresh || reduced() ? 0 : Math.max(starts.dialogue + tuning.dialogueMs, starts.dice),
      progress: 0,
    };
    if (shot.duration) world.dataset.framing = 'enter';
    else animateFrame(shot.start);
    overlay.inert = true;
  }
  function dissolve(subject) {
    // The billboard pivots at its feet and faces the camera, even as it pitches.
    const { x: width, y: height } = subject.scale;
    const up = vec(0, 0, 1).applyQuaternion(camera.quaternion);
    return environment.sweep({
      parts: actorParts(subject),
      origin: subject.position.clone().addScaledVector(up, height * 0.5),
      radius: Math.hypot(width, height) * 0.5,
      tuning: { brushSize: tuning.brushSize * height * 0.16, sweepWidth: tuning.sweepWidth * height * 0.1 },
    });
  }
  function impact(beats) {
    try {
      steps.unlock();
    } catch {
      steps.enabled = false;
    }
    return new Promise((done) => {
      shot.impact = {
        ...createImpact(beats, { world, members: shot.members, hero, right, steps, still: reduced() }),
        done,
      };
      invalidate();
    });
  }
  function defeat(ids) {
    const bodies = ids.map((id) => shot.members[id]);
    if (reduced()) {
      for (const body of bodies) showActor(body, false);
      return;
    }
    const effects = bodies.map(dissolve);
    world.dataset.framing = 'defeat';
    return new Promise((done) => {
      shot.defeat = { bodies, effects, done, start: performance.now() };
      invalidate();
    });
  }
  function animateDefeat(now) {
    const { bodies, effects, done, start } = shot.defeat;
    const t = Math.max(0, (now - start) / 480);
    if (t < 1) {
      for (const effect of effects) effect.apply(t);
      return invalidate();
    }
    for (const effect of effects) effect.dispose();
    for (const body of bodies) showActor(body, false);
    shot.defeat = null;
    delete world.dataset.framing;
    done();
  }
  function release(next) {
    world.dataset.framing = 'return';
    shot.consumed = shot.standalone || (features[shot.source] && !next.rooms[state.current][shot.source]);
    shot.start = performance.now();
    shot.duration = reduced() ? 0 : shot.tuning.returnMs;
    invalidate();
    return new Promise((done) => {
      shot.done = done;
      if (!shot.duration) animateFrame(shot.start);
    });
  }
  function animateFrame(now) {
    const t = shot.duration ? Math.min(1, Math.max(0, (now - shot.start) / shot.duration)) : 1;
    const phase = shot.done
      ? returnToMap(t, shot.tuning)
      : entrance(shot.duration ? t * shot.duration : Infinity, shot.tuning);
    shot.progress = phase.camera;
    shot.motion = phase.subjects;
    if (phase.room !== shot.lastRoom) {
      shot.environment.apply(phase.room);
      shot.lastRoom = phase.room;
    }
    if (!shot.done && t * shot.duration >= shot.starts.dialogue && t < 1) {
      if (world.dataset.framing !== 'dialogue') world.dataset.framing = 'dialogue';
      const choices = world.querySelector('.choices');
      if (choices) choices.style.scale = String(dialogueScale(phase.dialogue, shot.tuning));
    }
    if (shot.startDice && (t === 1 || t * shot.duration >= shot.starts.dice)) {
      shot.startDice();
      shot.startDice = null;
    }
    if (t < 1) invalidate();
    else if (shot.done) {
      const { subject, standalone, startsAt, playerStart, done } = shot;
      shot.environment.dispose();
      if (standalone) shot.members.forEach(removeActor);
      else {
        shot.shell?.add(subject);
        subject.position.copy(startsAt[0]);
        subject.scale.setScalar(1);
        subject.visible = !shot.consumed;
      }
      hero.position.copy(playerStart);
      shot = null;
      overlay.inert = false;
      delete world.dataset.framing;
      done();
    } else {
      if (state.rooms) {
        markers.length = 0;
        overlay.replaceChildren();
      }
      world.querySelector('.choices')?.style.removeProperty('scale');
      delete world.dataset.framing;
      shot.duration = 0;
      world.inert = world.hasAttribute('data-rolling');
    }
  }
  function pose(layout) {
    const { subject, members, source, standalone, playerStart, startsAt, motion, consumed } = shot;
    const mix = ease(shot.tuning.moveEase, motion);
    const { scale, offset, maxWidth } = layout;
    const pair = members.length === 2;
    const player = target.clone().addScaledVector(right, pair ? -layout.lane : -offset);
    arc(hero.position, playerStart, player, toward, shot.tuning.playerArc * scale, mix);
    hero.scale.multiplyScalar(1 + (scale - 1) * mix);
    for (const [i, body] of members.entries()) {
      const object = target.clone().addScaledVector(right, pair ? i * layout.lane : offset);
      if (!standalone) object.sub(body.parent.position);
      arc(body.position, startsAt[i], object, toward, -shot.tuning.objectArc * scale, mix);
      const width = standalone
        ? body.scale.x
        : ({ dummy: dummyWidth, rest: 3.95, treasure: 2.1, boss: 6.7, locker: 3 }[source] ?? 2.6);
      const size = Math.min(
        scale * (source === 'boss' ? 0.39 : 1),
        (pair ? layout.lane * 0.83 : maxWidth) / width,
        layout.maxHeight / body.scale.y,
      );
      if (standalone) body.scale.multiplyScalar(1 + (size - 1) * mix);
      else body.scale.setScalar(1 + (size - 1) * mix);
    }
    if (consumed && subject.visible) {
      const [sy, sx] = squash((1 - motion) * 1.45, shot.tuning);
      subject.scale.multiply(vec(sx, sx, sy));
      subject.visible = sy > 0;
      if (standalone) actors.get(subject).disc.visible = subject.visible;
    }
  }
  // Anchor the hit areas, health bars and intent to the billboards' ground
  // pivots. Their projected size changes with both camera and sprite scale.
  function placeFighter(node, body, w, h) {
    if (!node) return;
    const foot = body.position.clone().applyMatrix4(camera.matrixWorldInverse);
    const pixels = (h * camera.projectionMatrix.elements[5]) / (-2 * foot.z);
    foot.applyMatrix4(camera.projectionMatrix);
    const x = ((1 + foot.x) * w) / 2,
      bottom = ((1 - foot.y) * h) / 2;
    node.style.left = x + 'px';
    node.style.top = bottom + 'px';
    if (shot.impact) shot.impact.project(body, x, bottom, pixels);
    node.style.setProperty('--body-width', body.scale.x * pixels + 'px');
    node.style.setProperty('--body-height', body.scale.y * pixels + 'px');
  }
  // A replacement click cancels both the path and the action awaiting arrival.
  function stopWalking() {
    if (!walk) return;
    for (const event of walk.events) event.cancel?.();
    arriving?.forEach(removeActor);
    arriving = null;
    walk.resolve(false);
    walk = tween = null;
    hero.position.y = 0;
    invalidate();
  }
  function approachMarker(op, value) {
    const pin = markers.find(({ node }) => node.dataset.op === op && node.dataset.value === value);
    if (!pin) return;
    const side = pin.pos.dot(right) > 0 ? -1 : 1;
    const spot = pin.pos
      .clone()
      .setY(0)
      .addScaledVector(right, side * (state.rooms ? 2.4 : 1.45));
    if (hero.position.distanceTo(spot) < 0.25) return;
    return walkTo([spot], [], false);
  }
  function walkTo(points, events = [], follow = true) {
    stopWalking();
    steps.unlock();
    const path = [hero.position.clone(), ...points];
    let total = 0;
    const lengths = points.map((p, i) => {
      total += p.distanceTo(path[i]);
      return total;
    });
    if (follow) focus(points.at(-1), Math.min(1150, 300 + total * 35));
    if (reduced()) {
      for (const event of events) event.update(1, 1);
      hero.position.copy(points.at(-1));
      return Promise.resolve(true);
    }
    return new Promise((resolve) => {
      walk = {
        path,
        lengths,
        total,
        events,
        start: performance.now(),
        duration: Math.min(3600, Math.max(170, total * 71)),
        beat: -1,
        resolve,
      };
      invalidate();
    });
  }
  function approach(model, type) {
    const offset =
      {
        rest: vec(-0.7, 1.85),
        gift: vec(1.15, 0.45),
        hallucination: vec(1.46, -0.6),
        silverPile: vec(-1.35, 0.65),
        treasure: vec(-0.55, 1.65),
      }[type] ?? vec(0.45, 1.4);
    return model.userData[type].clone().add(model.position).setY(0).add(offset);
  }
  async function travel(action, next, at, onCross) {
    // A successful boss check already committed the player to this crossing.
    if (shot) {
      busy = true;
      await release(next);
      overlay.inert = true;
    }
    const travelTuning = tuning;
    const { path, exit } =
      action.type === 'accept'
        ? { path: [], exit: doors(state).find((d) => d.to === next.current) }
        : destination(state, action);
    const points = [],
      events = [];
    if (exit) path.push(exit);
    // Start loading the sprite during the approach, but reveal it with its room.
    const pending = next.pending?.type === 'replace' ? next.pending.resume : next.pending;
    const source = pending && eventSource(pending);
    if (exit?.to === next.current && source) {
      arriving = encounterActors(pending, source, point(roomPlan(next, next.current)));
      for (const body of arriving) showActor(body, false);
    }
    for (const { from, dir, to } of path) {
      const plan = room(from),
        p = doorPoint(plan, { dir, offset: plan.exits[dir].offset });
      const normal = vec(...directions[dir[0]]);
      points.push(p.clone().addScaledVector(normal, -1.25));
      if (exit?.to === to && next.current !== to) break; // unopened boss portal
      if (state.visited.includes(to)) {
        let crossed = false;
        events.push({
          index: points.length,
          update: (t) => {
            if (t < 0.5 || crossed) return;
            crossed = true;
            // A redirect must route from the room the player is actually in.
            onCross({ ...state, current: to });
          },
        });
      } else {
        const index = points.length;
        let leaf, discovery;
        const departure = 'nw'.includes(dir[0]);
        let crossed = false;
        events.push({
          index,
          cancel: () => {
            discovery?.dispose();
            if (leaf) leaf.rotation.y = crossed ? leaf.userData.openAngle : 0;
          },
          update: (t, arrivalProgress) => {
            if (t <= 0) return;
            if (departure) leaf ??= models.get(from).model.getObjectByName(from + '/' + dir);
            if (t >= 0.5 && !crossed) {
              crossed = true;
              // Entry is committed at the threshold. Keep walking freely in quiet rooms.
              if (next.pending) {
                busy = true;
                overlay.inert = true;
              } else onCross(next);
              const arrival = reveal(next, to, to);
              if (arriving) for (const body of arriving) showActor(body, true);
              if (travelTuning.roomReveal !== 'Off' && arrivalProgress < 1) {
                if (next.pending) {
                  const pin = markers.find(
                    ({ node }) => node.dataset.op === 'enter' && node.dataset.value === action.value,
                  );
                  pin?.node.remove();
                }
                discovery = environment.sweep({
                  parts: arriving ? [arrival, ...arriving.flatMap(actorParts)] : [arrival],
                  origin: travelTuning.roomReveal === 'Doorway' ? p : arrival.position,
                  room: roomBounds(roomPlan(next, to)),
                  tuning: travelTuning,
                });
              }
              if (!leaf) {
                const back = doors(next, to).find((d) => d.to === from);
                leaf = arrival.getObjectByName(to + '/' + back.dir);
              }
            }
            if (discovery) {
              discovery.apply(1 - arrivalProgress);
              if (arrivalProgress === 1) discovery.dispose();
            }
            if (leaf)
              leaf.rotation.y =
                leaf.userData.openAngle * smooth(Math.min(1, Math.max(0, (t - (departure ? 0 : 0.5)) * 2)));
          },
        });
      }
      points.push(p, p.clone().addScaledVector(normal, 1.25));
    }
    const center = point(room(next.current));
    if (Object.hasOwn(features, action.type)) {
      points.push(approach(models.get(next.current).model, action.type));
    } else if (!exit || exit.to === next.current) {
      const offset =
        source || inWorld(next.pending)
          ? right.clone().multiplyScalar(-encounterSpacing(source))
          : vec(0.4, 0.4);
      points.push(at ?? center.add(offset));
    }
    if (!(await walkTo(points, events, !layoutOverride?.(state.current) || !!exit))) return false;
    overlay.inert = false;
    busy = false;
    return true;
  }
  function advance(now) {
    const { path, lengths, total, duration, events, start, resolve } = walk;
    const t = Math.min(1, Math.max(0, (now - start) / duration));
    const distance = total * t;
    let i = 0;
    while (i < lengths.length - 1 && lengths[i] < distance) i++;
    const prev = lengths[i - 1] ?? 0;
    hero.position.lerpVectors(path[i], path[i + 1], (distance - prev) / (lengths[i] - prev || 1));
    hero.position.y = 0.105 * Math.abs(Math.sin((now - start) / 56));
    for (const { index, update } of events) {
      const beyond = distance - lengths[index];
      // Keep the hinge on its original short arc. A new room unfolds over
      // the remaining walk from its threshold, even after a long route.
      update(Math.min(1, Math.max(0, 0.5 + beyond / 3.4)), Math.max(0, beyond) / (total - lengths[index]));
    }
    const beat = Math.floor((now - start) / 176);
    if (beat > walk.beat) {
      steps.tap(beat);
      walk.beat = beat;
    }
    if (t === 1) {
      hero.position.copy(path.at(-1));
      walk = null;
      resolve(true);
    } else invalidate();
  }
  function paint(now) {
    frame = null;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h || !state) return;
    if (level) animateLevel(now);
    if (walk) advance(now);
    if (tween) {
      const t = Math.max(0, Math.min(1, (now - tween.start) / tween.ms));
      target.lerpVectors(tween.from, tween.to, smooth(t));
      if (t === 1) tween = null;
      else invalidate();
    }
    if (lens.tick(now)) invalidate();
    if (shot?.duration) animateFrame(now);
    if (shot?.defeat) animateDefeat(now);
    // Follow the subjects during practice so the camera never overtakes the dummy.
    const mix = shot ? ease(shot.tuning.cameraEase, state.rooms ? shot.progress : shot.motion) : 0;
    const layout = shot && composition(w, h, shot.combat, shot.source === 'caravan');
    camera.aspect = w / h;
    const { dist: base, pitch, height } = framing(lens.value + (1 - lens.value) * mix, camera.aspect, 1);
    const wide = layoutOverride?.(state.current)?.distance ?? 1;
    const dist = base * (1 + (wide - 1) * (1 - mix));
    const look = target.clone().setY(height * (1 - mix));
    camera.position.copy(look).addScaledVector(toward, dist * Math.cos(pitch * radial));
    camera.position.y += dist * Math.sin(pitch * radial);
    camera.lookAt(look);
    camera.setViewOffset(w, h, 0, shot ? h * (0.5 - layout.baseline) * mix : 0, w, h);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    canvas.parentElement.style.setProperty('--isolate', mix);
    for (const [body, { h }] of actors) {
      const image = body.material.map.image;
      body.scale.set(h * (image ? image.width / image.height : 0.75), h, 1);
    }
    if (shot) pose(layout);
    if (shot?.combat) {
      placeFighter(world.querySelector('[data-fighter="party"]'), hero, w, h);
      for (const node of world.querySelectorAll('[data-enemy]'))
        placeFighter(node.parentElement, shot.members[Number(node.dataset.enemy)], w, h);
    }
    if (shot?.impact) {
      const effect = shot.impact;
      let running;
      try {
        running = effect.frame(now, w, h, camera);
      } catch (error) {
        // Cosmetic effects must never strand a resolved turn behind inert input.
        console.error(error);
      }
      if (running) invalidate();
      else {
        effect.canvas.remove();
        shot.impact = null;
        effect.done();
      }
    }
    // The hero must clear both depth-writing props and transparent sprites.
    hero.material.depthTest = !shot;
    for (const [body, { disc, h: baseHeight }] of actors) {
      body.renderOrder = shot && body === hero ? 1000 : 60 - body.position.distanceTo(camera.position) * 0.1;
      disc.position.set(body.position.x, 0.06, body.position.z);
      const size = body.scale.y / baseHeight;
      disc.scale.set(size, size * 0.74, 1);
      disc.material.opacity = 0.34 + 0.38 * mix;
    }
    for (const { node, pos, outward } of markers) {
      // A billboard's top follows camera up as the lens pitches.
      const ndc = pos.clone();
      if (node.dataset.op === 'dummy') ndc.add(vec(0, 0, dummyHeight).applyQuaternion(camera.quaternion));
      ndc.project(camera);
      node.style.left = ((ndc.x + 1) * w) / 2 + 'px';
      node.style.top = ((1 - ndc.y) * h) / 2 + 'px';
      node.hidden = ndc.z > 1 || ndc.z < 0;
      if (outward) {
        const a = outward.from.clone().project(camera),
          b = outward.to.clone().project(camera);
        node.style.setProperty('--angle', Math.atan2((a.y - b.y) * h, (b.x - a.x) * w) + 'rad');
      }
    }
    if (!state.rooms)
      overlay.style.setProperty(
        '--pin-scale',
        Math.min(1, framing(middleStop(defaults), camera.aspect, 1).dist / base),
      );
    overlay.style.setProperty(
      '--scale',
      Math.min(1, Math.max(0.55, (h / dist) * (state.rooms ? 0.078 : 0.045))),
    );
    paintPickups(now, w, h);
    renderer.render(scene, camera);
  }
  function resize() {
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    invalidate();
  }
  new ResizeObserver(resize).observe(canvas);
  function setZoom(stop, animate) {
    zoomLevel = stop;
    const mid = middleStop(tuning);
    // Keep labels readable in the single-room lobby overview, even with a custom middle stop.
    const far = state.rooms ? -1 : Math.max(-1, Math.min(-0.08, mid - 0.33));
    const goal = [far, mid, 1][stop + 1];
    lens.set(goal, performance.now(), animate && !reduced());
    zoomDistance = Math.abs(goal - lens.value);
    invalidate();
  }
  function magnify(delta) {
    if (!delta || shot || busy || (level && !level.entering)) return;
    // Accept another step in the last 5% of travel, even on the shorter zoom stops.
    if (Math.abs(lens.value - lens.goal) > zoomDistance * 0.05) return;
    const next = zoomLevel + Math.sign(delta);
    if (next >= -1 && next <= 1) setZoom(next, true);
  }
  const ray = new T.Raycaster();
  // Keep the keyboard pins and let pointer users click the model itself.
  function featureAt(e) {
    ray.setFromCamera({ x: (2 * e.x) / innerWidth - 1, y: 1 - (2 * e.y) / innerHeight }, camera);
    if (!state.rooms) {
      const dummy = featureModel(models.get('lobby').model, 'dummy');
      if (ray.intersectObject(dummy).length) return { type: 'dummy' };
      return;
    }
    let nearest = Infinity,
      hit;
    for (const id of state.visited ?? []) {
      const model = models.get(id)?.model;
      for (const [type, label] of Object.entries(features)) {
        if (!state.rooms[id][type]) continue;
        const mesh = model?.getObjectByName(type === 'treasure' ? 'chest' : label);
        const distance = mesh && ray.intersectObject(mesh)[0]?.distance;
        if (distance < nearest) {
          nearest = distance;
          hit = { type, id };
        }
      }
    }
    return hit;
  }
  function pick(e) {
    const hit = featureAt(e);
    if (hit) return handle(hit.type, hit.id === state.current ? '' : hit.id);
    const p = ray.ray.intersectPlane(new T.Plane(vec(0, 0, 1), 0), vec());
    if (!p) return;
    for (const id of state.visited ?? [undefined]) {
      const [x, y, w, h] = room(id).rect;
      if (p.x < x * unit || p.x > (x + w) * unit || p.z < y * unit || p.z > (y + h) * unit) continue;
      if (id !== state.current) handle('travel', id, p);
      else walkTo([p]);
      return;
    }
  }
  canvas.parentElement.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      magnify(-e.deltaY);
    },
    { passive: false },
  );
  const contacts = new Map();
  let drag, span;
  const distance = () => {
    const [a, b] = contacts.values();
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  canvas.parentElement.addEventListener('pointerdown', (e) => {
    // Right drags may start over a map pin. Leave its primary click to the button.
    if (busy || shot || level) return;
    if (e.button !== 2 && (e.button !== 0 || e.target !== canvas)) return;
    canvas.setPointerCapture(e.pointerId);
    contacts.set(e.pointerId, e);
    drag = { x: e.x, y: e.y, at: target.clone(), moved: contacts.size > 1, button: e.button };
    if (contacts.size === 2) span = distance();
  });
  canvas.onpointermove = (e) => {
    if (!drag || !contacts.has(e.pointerId)) {
      if (e.pointerType === 'mouse' && !busy && !shot && state)
        canvas.style.cursor = featureAt(e) != null ? 'pointer' : '';
      return;
    }
    contacts.set(e.pointerId, e);
    if (contacts.size === 2) {
      // One step per pinch, with a small dead zone for finger jitter.
      const change = distance() - span;
      if (span && Math.abs(change) >= 12) {
        magnify(change);
        span = 0;
      }
      return;
    }
    const dx = drag.x - e.x,
      dy = drag.y - e.y;
    if (Math.hypot(dx, dy) < 5) return;
    drag.moved = true;
    tween = null;
    const { dist, pitch } = framing(lens.value, camera.aspect, 1);
    const ratio = (2 * dist * Math.tan(17 * radial)) / innerHeight;
    target
      .copy(drag.at)
      .addScaledVector(right, dx * ratio)
      .addScaledVector(toward, (dy * ratio) / Math.sin(pitch * radial));
    invalidate();
  };
  canvas.onpointerup =
    canvas.onlostpointercapture =
    canvas.onpointercancel =
      (e) => {
        if (!contacts.delete(e.pointerId)) return;
        const primaryClick = e.type === 'pointerup' && drag?.button === 0 && e.button === 0 && !drag.moved;
        if (primaryClick && !busy && !shot && !level) pick(e);
        drag = null;
      };
  return {
    show,
    reset(layout) {
      stopWalking();
      layoutOverride = layout;
      state = null;
      tween = null;
    },
    travel,
    collect,
    impact,
    get sound() {
      return steps.enabled;
    },
    set sound(enabled) {
      steps.enabled = enabled;
    },
    defeat,
    stopWalking,
    approachMarker,
    refreshMidZoom() {
      if (state && zoomLevel === 0) setZoom(0, true);
    },
    busy: () => busy || !!world.dataset.framing,
  };
}
