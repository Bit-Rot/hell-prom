import * as T from './three.mjs';
import { roomModel, point, onCell, doorPoint, unit } from './rooms.mjs';
import { sprite, objectSprite, objectSymbol, icon, shadow, Steps } from './sprites.mjs';
import { thresholds, items } from './content.mjs';

const rad = Math.PI / 180,
  clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x));
const ease = (t) => t * t * (3 - 2 * t);
const right = new T.Vector3(Math.SQRT1_2, 0, -Math.SQRT1_2);
const toward = new T.Vector3(Math.SQRT1_2, 0, Math.SQRT1_2);
const offset = (p, x, z) => p.clone().addScaledVector(right, x).addScaledVector(toward, z);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const enemy = { boss: 'bell-ringer', elite: 'banner-husk', fight: 'blinkfang' };
const foes = { cafe: 'dock-rat', science: 'bramble-gourd', security: 'archive-index-hound', gym: 'bramble-gourd' };
const surface = new T.Plane(new T.Vector3(0, 1, 0), 0);

function follow(points, t) {
  const lengths = points.map((p, i) => (i ? points[i - 1].distanceTo(p) : 0));
  let remain = lengths.reduce((a, b) => a + b, 0) * clamp(t);
  for (let i = 1; i < points.length; i++) {
    if (remain <= lengths[i] && lengths[i]) return points[i - 1].clone().lerp(points[i], remain / lengths[i]);
    remain -= lengths[i];
  }
  return points.at(-1).clone();
}

export class Stage {
  constructor(canvas, overlay, move) {
    this.canvas = canvas;
    this.overlay = overlay;
    this.move = move;
    this.audio = new Steps();
    this.renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(34, 1, 0.1, 400);
    this.scene.add(new T.HemisphereLight(0xfff2de, 0xb2a4e1, 1.77));
    const key = new T.DirectionalLight(0xffecd0, 1.65);
    key.position.set(4, 9, 6);
    this.scene.add(key);
    const fill = new T.DirectionalLight(0x9ec5ff, 0.85);
    fill.position.set(-5, 3, 1);
    this.scene.add(fill);
    this.zoom = 1;
    this.world = new T.Group();
    this.scene.add(this.world);
    this.invalidate = () => {
      if (!this.frame)
        this.frame = requestAnimationFrame((t) => {
          this.frame = null;
          this.paint(t);
        });
    };
    this.resize = () => {
      this.camera.aspect = innerWidth / innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(innerWidth, innerHeight, false);
      if (this.game) this.focus(this.overview, false);
    };
    addEventListener('resize', this.resize);
    this.resize();
    this.bind();
  }
  bind() {
    const contacts = new Map();
    let drag, span;
    const distance = () => {
      const [a, b] = contacts.values();
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    this.canvas.onpointerdown = (e) => {
      if (this.busy || this.game.run.pending || this.game.run.status !== 'playing') return;
      this.canvas.setPointerCapture(e.pointerId);
      contacts.set(e.pointerId, e);
      drag = { x: e.x, y: e.y, at: this.pose.target.clone(), moved: false };
      this.tween = null;
      if (contacts.size === 2) {
        span = distance();
        drag.moved = true;
      }
    };
    this.canvas.onpointermove = (e) => {
      if (!contacts.has(e.pointerId) || !drag) return;
      contacts.set(e.pointerId, e);
      if (contacts.size === 2) {
        const next = distance();
        if (span && next) this.magnify(next / span);
        span = next;
        return;
      }
      const dx = drag.x - e.x,
        dy = drag.y - e.y;
      if (Math.hypot(dx, dy) < 5) return;
      drag.moved = true;
      const ratio = (2 * this.pose.dist * Math.tan(17 * rad)) / innerHeight;
      this.pose.target = offset(drag.at, dx * ratio, (dy * ratio) / Math.SQRT1_2);
      this.invalidate();
    };
    this.canvas.onlostpointercapture = (e) => {
      contacts.delete(e.pointerId);
      drag = null;
    };
    this.canvas.onpointerup = (e) => {
      if (drag && !drag.moved && !this.busy) this.pick(e);
      contacts.delete(e.pointerId);
      drag = null;
    };
    this.canvas.onkeydown = (e) => {
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!step || this.busy || this.game.fighting) return;
      e.preventDefault();
      this.tween = null;
      this.pose.target = offset(this.pose.target, ...step.map((x) => x * this.pose.dist * 0.07));
      this.invalidate();
    };
    this.canvas.onwheel = (e) => {
      e.preventDefault();
      this.magnify(Math.exp(-e.deltaY * 0.0012));
    };
  }
  pick(e) {
    const ray = new T.Raycaster();
    ray.setFromCamera({ x: (2 * e.x) / innerWidth - 1, y: 1 - (2 * e.y) / innerHeight }, this.camera);
    const hit = ray.ray.intersectPlane(surface, new T.Vector3());
    if (!hit) return;
    for (const id of this.game.w.cleared) {
      const [x, z, w, d] = this.game.plan[id].rect;
      const u = (hit.x / unit - x) / w,
        v = (hit.z / unit - z) / d;
      if (u < 0 || v < 0 || u >= 1 || v >= 1) continue;
      this.move({
        type: 'move',
        room: id,
        cell: [Math.floor(u * 5), Math.floor(v * 5)],
        point: [clamp(u, 0.14, 0.86), clamp(v, 0.14, 0.86)],
      });
      break;
    }
  }
  magnify(factor) {
    if (!this.pose || this.busy || this.game.fighting) return;
    this.tween = null;
    this.overview = false;
    const next = clamp(this.pose.dist / factor, 8, 180);
    this.zoom = clamp((this.zoom * this.pose.dist) / next, 0.38, 2.1);
    this.pose.dist = next;
    this.invalidate();
  }
  focus(overview = false, animate = true) {
    const g = this.game,
      room = g.encounter,
      battle = g.fighting;
    this.overview = overview && !battle;
    let target = point(room),
      size = room.rect[2] + room.rect[3];
    if (this.overview) {
      const bounds = Object.values(g.school)
        .filter((r) => g.known(r.id))
        .map((r) => r.rect);
      const x = Math.min(...bounds.map((b) => b[0])),
        z = Math.min(...bounds.map((b) => b[1]));
      const w = Math.max(...bounds.map((b) => b[0] + b[2])) - x,
        d = Math.max(...bounds.map((b) => b[1] + b[3])) - z;
      target.set((x + w / 2) * unit, 0, (z + d / 2) * unit);
      size = w + d;
    }
    target.y = battle ? 1.05 : 0.72;
    const aspect = this.camera.aspect;
    const width = unit * size * Math.SQRT1_2;
    const normal = Math.max(width * 0.91 + 2.55, (width + 2.1) / aspect) * (this.overview ? 1.11 : 1);
    const dist = battle
      ? Math.max(11.8, (g.s.party.length > 3 ? 16 : 14.4) / aspect)
      : normal / 0.61 / (this.overview ? 1 : this.zoom);
    const end = { target, dist, pitch: battle ? 23 : 45 };
    this.tween = null;
    if (this.pose && animate && !reduced()) {
      this.tween = { start: performance.now(), from: this.pose, end, ms: battle ? 690 : 460 };
    } else this.pose = end;
    this.invalidate();
  }
  mark(p, kind, value, label, html, disabled = false) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = kind;
    el.dataset.value = value;
    el.setAttribute('aria-label', label);
    el.title = label;
    el.innerHTML = html;
    el.disabled = disabled;
    this.overlay.append(el);
    const rank = el.classList.contains('room-tag') ? 2 : el.classList.contains('map-door') ? 1 : 0;
    this.marks.push({ p, el, rank });
    return el;
  }
  actor(file, height, pos, kind) {
    const body = sprite(file, height, this.invalidate),
      disc = shadow(height * 0.3);
    body.position.copy(pos);
    body.name = kind;
    this.actors.push({ body, disc });
    this.world.add(disc, body);
    return body;
  }
  partyPositions() {
    const g = this.game,
      room = g.encounter,
      party = g.s.party;
    const base = g.fighting ? point(room) : g.w.point ? point(room, ...g.w.point) : onCell(room, g.w.cell);
    return party.map((id, i) => {
      const spread = (i - (party.length - 1) / 2) * Math.min(1.29, 4.7 / (party.length - 1));
      const p = g.fighting
        ? offset(base, 1.67 + spread * 0.81, 0.71 + spread * 0.45)
        : offset(base, spread, 0.22 - Math.abs(spread) * 0.26);
      const [x, z, w, d] = room.rect;
      p.x = clamp(p.x, x * unit + 0.28, (x + w) * unit - 0.28);
      p.z = clamp(p.z, z * unit + 0.28, (z + d) * unit - 0.28);
      return p;
    });
  }
  async present(game, { scouting = false, highlight = '', action = null } = {}) {
    const prev = this.game;
    const origins = this.party?.map((b) => b.position.clone());
    const first = !prev || prev.run.act !== game.run.act || action === 'restart';
    this.game = game;
    this.world.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    this.world.clear();
    this.marks = [];
    this.actors = [];
    this.props = [];
    this.overlay.replaceChildren();
    const g = game,
      pending = g.run.pending;
    const doors = g.doors;
    for (const room of Object.values(g.school)) {
      const id = room.id;
      if (!g.known(id)) continue;
      const current = id === g.current,
        cleared = g.w.cleared.includes(id);
      const model = roomModel(
        room,
        current,
        cleared || current,
        doors.filter((d) => d.from === id)
      );
      if (g.fighting && !current) {
        model.material.transparent = true;
        model.material.opacity = 0.1;
        model.material.depthWrite = false;
      }
      this.world.add(model);
      if (enemy[room.kind] && !cleared && (!g.fighting || current)) {
        const pos = offset(point(room), -2.04, -0.85);
        const body = this.actor(
          foes[id] || enemy[room.kind],
          room.kind === 'boss' ? 3.5 : room.kind === 'elite' ? 3 : 2.4,
          pos,
          'enemy'
        );
        body.material.color.set(current ? 0xffffff : 0xd5dbe9);
      }
      if (pending || g.run.status !== 'playing') continue;
      if (!current) {
        const p = point(room, 0.72, room.rect[3] > room.rect[2] ? 0.55 : 0.78);
        p.y = 0.12;
        const tag = this.mark(
          p,
          'room-tag' + (cleared ? '' : ' known'),
          id,
          room.name,
          (!cleared && g.damage(room.kind) ? icon('blade') + '−' + g.damage(room.kind) + ' ' : '') + room.name
        );
        tag.dataset.room = id;
      }
      if (!cleared && !highlight) continue;
      for (const obj of g.features(id)) {
        const variants = obj.options.filter((o) => g.available(o));
        const costs = variants.flatMap((o) => o.requirement?.items || []);
        const matched = highlight && costs.includes(highlight);
        if (!cleared && !matched) continue;
        const ready = variants.some(
          (o) => !g.need(o) && (!o.requirement?.items || o.requirement.items.some((k) => g.run.inventory[k]))
        );
        const p = onCell(room, obj.at);
        const prop = objectSprite(objectSymbol[obj.id] || 'supplies', ready);
        prop.position.copy(p);
        prop.position.y = 0.14;
        prop.material.opacity = highlight && !matched ? 0.35 : 1;
        this.world.add(prop);
        this.props.push(prop);
        const choice = costs.find((k) => g.run.inventory[k]) || costs[0];
        const tag = this.mark(
          prop.position,
          'feature-pin' + (matched ? ' matched' : ''),
          id + '/' + obj.id,
          obj.name + ' · ' + room.name + (choice ? ' · ' + items[choice].name : ''),
          choice ? '<i>' + icon(choice) + '</i>' : ''
        );
        tag.dataset.room = id;
      }
    }
    if (!pending && g.run.status === 'playing')
      for (const d of doors) {
        const source = g.school[d.from],
          p = doorPoint(source, d);
        p.y = 'nw'.includes(d.dir[0]) ? 1.15 : 0.32;
        const cost = g.route(d.from, thresholds[d.dir].cell)?.cost;
        const label =
          (scouting ? 'Scout ' : '') +
          thresholds[d.dir].name +
          ' door from ' +
          source.name +
          ' · ' +
          (d.to === 'bell' ? 'Boss entrance' : g.known(d.to) ? g.school[d.to].name : 'Unknown room');
        const el = this.mark(
          p,
          'map-door ' + d.dir + (d.to === 'bell' ? ' boss' : '') + (scouting ? ' scout' : ''),
          d.id,
          label,
          icon(scouting ? 'scout' : 'door') +
            (d.to === 'bell' ? '<i>' + icon('crown') + '</i>' : !scouting && cost ? '<i>' + cost + '</i>' : ''),
          scouting ? !g.scoutable(d).length || g.w.charges < g.scoutCost : cost == null || cost > g.w.movement
        );
        el.dataset.from = d.from;
      }
    this.marks.sort((a, b) => a.rank - b.rank);
    const positions = this.partyPositions();
    this.party = g.s.party.map((id, i) => {
      const body = this.actor('party/' + id, 2.04, positions[i], 'party');
      body.userData.flip = g.fighting;
      return body;
    });
    this.canvas.dataset.room = g.current;
    this.canvas.dataset.rooms = Object.keys(g.school).filter((id) => g.known(id)).length;
    this.canvas.dataset.party = this.party.length;
    this.canvas.dataset.enemies = this.actors.length - this.party.length;
    const moving = !first && !reduced() && (g.travel || action === 'boss');
    const route = [];
    let crossings = 0;
    for (const step of g.travel || []) {
      if (step.exit) {
        route.push(doorPoint(g.school[step.exit.from], step.exit));
        crossings++;
      }
      if (g.s.movement === 'interior') route.push(onCell(g.school[step.room], step.point));
      else if (step !== g.travel.at(-1)) route.push(point(g.school[step.room]));
    }
    // A crossing takes twice the previous 240 ms. Teammates leave in succession.
    const duration = moving ? (crossings ? crossings * 480 : Math.max(360, (g.travel?.length || 1) * 270)) : 0;
    const lag = 105;
    const total = moving ? duration + lag * (this.party.length - 1) : 0;
    if (first) this.zoom = 1;
    if (
      first ||
      highlight ||
      action === 'scout' ||
      action === 'center' ||
      prev.current !== g.current ||
      prev.fighting !== g.fighting ||
      (moving && this.overview)
    ) {
      this.focus(!!highlight || action === 'scout' || (first && g.s.knowledge === 'full'), !first);
      if (moving && this.tween) {
        this.tween.ms = duration + (g.fighting ? 240 : 0);
        this.tween.walkTime = duration;
        this.tween.track = [this.tween.from.target, ...route.map((p) => p.clone().setY(0.72)), this.tween.end.target];
      }
    }
    this.invalidate();
    if (!moving) return;
    this.busy = true;
    this.canvas.dataset.moving = 'true';
    await new Promise((resolve) => {
      this.walk = {
        start: performance.now(),
        duration,
        total,
        lag,
        paths: positions.map((p, i) => [origins[i], ...route, p]),
        beat: -1,
        resolve,
      };
    });
    this.busy = false;
    delete this.canvas.dataset.moving;
  }
  placeMarkers(project) {
    const taken = [];
    const at = (p) => {
      const v = project(p);
      return [((v.x + 1) * innerWidth) / 2, ((1 - v.y) * innerHeight) / 2];
    };
    const fit = (x, y, w, h) =>
      x > w &&
      y > h &&
      x < innerWidth - w &&
      y < innerHeight - h &&
      !taken.some(([a, b, u, v]) => Math.abs(x - a) < w + u && Math.abs(y - b) < h + v);
    for (const body of this.party) {
      const [x, y] = at(body.position);
      taken.push([x, y - 17, 14, 18]);
    }
    // Feature hit areas remain attached to the actual sprites. Give doors
    // priority over text when neighbouring anchors converge in perspective.
    for (const { p, el, rank } of this.marks) {
      const [x, y] = at(p);
      const w = rank === 2 ? el.offsetWidth / 2 + 2 : 21;
      const h = rank === 2 ? 14 : 21;
      const choices =
        rank === 0
          ? [[0, -21]]
          : rank === 1
            ? [
                [0, 0],
                [0, -28],
                [28, 0],
                [-28, 0],
                [0, 28],
                [24, -24],
                [-24, -24],
                [0, -44],
                [44, 0],
                [-44, 0],
              ]
            : [
                [0, 0],
                [0, -18],
                [0, -33],
                [24, -12],
                [-24, -12],
                [0, 16],
                [-36, 0],
                [36, 0],
              ];
      let shift = choices.find(([dx, dy]) => fit(x + dx, y + dy, w, h));
      el.style.visibility = !shift && rank === 2 ? 'hidden' : '';
      shift ??= choices[0];
      const a = x + shift[0],
        b = y + shift[1];
      el.style.left = a + 'px';
      el.style.top = (rank === 0 ? y : b) + 'px';
      if (!el.style.visibility) taken.push([a, b, w, h]);
    }
  }
  paint(now) {
    if (!this.game) return;
    if (this.tween) {
      const { start, from, end, ms, track, walkTime } = this.tween;
      const f = ease(clamp((now - start - Math.max(0, ms - 680)) / Math.min(ms, 680)));
      const target = track ? follow(track, (now - start) / walkTime) : from.target.clone().lerp(end.target, f);
      this.pose = {
        target,
        dist: from.dist + (end.dist - from.dist) * f,
        pitch: from.pitch + (end.pitch - from.pitch) * f,
      };
      if (f === 1) this.tween = null;
    }
    if (this.walk) {
      const w = this.walk,
        t = now - w.start;
      const beat = Math.floor(t / 188);
      if (beat > w.beat && t < w.total) {
        this.audio.tap(beat);
        w.beat = beat;
      }
      this.party.forEach((body, i) => {
        const elapsed = t - i * w.lag,
          moving = elapsed > 0 && elapsed < w.duration;
        const phase = (elapsed / 188) * Math.PI;
        const path = w.paths[i],
          progress = elapsed / w.duration;
        body.position.copy(follow(path, progress));
        if (moving) {
          const dx = follow(path, progress + 0.05)
            .sub(body.position)
            .dot(right);
          if (Math.abs(dx) > 0.01) body.userData.flip = dx < 0;
        } else if (progress >= 1) body.userData.flip = this.game.fighting;
        body.position.y = moving ? Math.abs(Math.sin(phase)) * 0.102 : 0;
        body.material.rotation = moving ? Math.sin(phase) * 0.052 : 0;
      });
      if (t >= w.total) {
        this.walk = null;
        w.resolve();
      }
    }
    const { target, dist, pitch } = this.pose;
    this.camera.position.copy(target).addScaledVector(toward, dist * Math.cos(pitch * rad));
    this.camera.position.y += dist * Math.sin(pitch * rad);
    this.camera.lookAt(target);
    this.camera.updateMatrixWorld();
    this.canvas.dataset.pitch = pitch.toFixed(2);
    for (const { body, disc } of this.actors) {
      const img = body.material.map.image,
        h = body.userData.height;
      body.scale.set(h * (img ? img.width / img.height : 0.72), h, 1);
      // Mirror the party to look left while facing the enemy.
      body.material.map.repeat.x = body.userData.flip ? -1 : 1;
      body.material.map.offset.x = body.userData.flip ? 1 : 0;
      body.renderOrder = 60 - Math.round(body.position.distanceTo(this.camera.position) * 10) / 100;
      disc.position.set(body.position.x, 0.11, body.position.z);
    }
    const project = (p) => p.clone().project(this.camera);
    for (const prop of this.props) {
      const distance = prop.position.clone().applyMatrix4(this.camera.matrixWorldInverse).z;
      const s = clamp((-distance * 0.61 * 43) / innerHeight, 0.94, 3);
      prop.scale.set(s, s, 1);
    }
    this.placeMarkers(project);
    this.renderer.render(this.scene, this.camera);
    if (this.walk || this.tween) this.invalidate();
  }
}
