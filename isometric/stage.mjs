import { framing, Lens } from './camera.mjs';
import * as T from './three.mjs';
import { roomModel, point, onCell, doorPoint, unit } from './rooms.mjs';
import { sprite, objectSprite, objectSymbol, icon, shadow, Steps, uprightDepth } from './sprites.mjs';
import { thresholds, items } from './content.mjs';
import { cast, decor } from './riso-cast.mjs';
import { extraDecor, residents } from './riso-school.mjs';
import { dressed, placed } from './riso-props.mjs';
import { bridge, gambles } from './riso-chance.mjs';
import { foeFor } from './riso-foes.mjs';
import * as tape from './tape.mjs';
import { sweep, transitionFor } from './tape-sweep.mjs';

// Challenge Dice's run lens. The tape lobby is also a multi-room map.
const tapeMap = tape.on && document.documentElement.dataset.mech !== 'cards';
const roomWalkMs = 360;
const zoomStops = [-1, 0.25, 1]; // 0%, 62.5%, 100% on the shared framing curve.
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

function disposeModel(model) {
  model.traverse((o) => {
    o.geometry?.dispose();
    o.material?.dispose();
  });
}

function fadeRoom(model) {
  model.traverse(({ material }) => {
    if (!material) return;
    material.transparent = true;
    material.opacity = 0.1;
    // Alpha testing runs after opacity, including on faded cutouts.
    material.alphaTest *= material.opacity;
    material.depthWrite = false;
  });
}


// SCHOOL DRAFT 1 cutouts are seated in the room: a warm paper tint so their
// whites do not glow, ink pooled round the feet, and a printed halftone
// shadow slipped to one side like the props' drop shadows.
let dots;
function ground(body, disc, kind) {
  const m = body.material;
  m.color.set(0xf4e8d6);
  if (kind !== 'decor') {
    // People stand behind walls rather than showing through them; see ghost().
    m.depthTest = true;
    m.customProgramCacheKey = () => 'riso-seated';
    m.onBeforeCompile = (shader) => {
      uprightDepth(shader);
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>',
        '#include <map_fragment>\n\tdiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.09, 0.22), smoothstep(0.13, 0.0, vMapUv.y) * 0.55);');
    };
  }
  if (!dots) {
    const c = document.createElement('canvas');
    c.width = c.height = 160;
    const x = c.getContext('2d');
    x.fillStyle = '#341839';
    const step = 9;
    for (let i = -20; i < 40; i++) for (let j = -20; j < 40; j++) {
      const px = 80 + (i - j) * step * 0.707, py = 80 + (i + j) * step * 0.707;
      const d = Math.hypot(px - 80, py - 80) / 78;
      if (d >= 1) continue;
      x.beginPath();
      x.arc(px, py, step * 0.72 * Math.min(1, 1.25 - d * d * 1.2), 0, Math.PI * 2);
      x.fill();
    }
    dots = new T.CanvasTexture(c);
    dots.colorSpace = T.SRGBColorSpace;
  }
  disc.material.map = dots;
  disc.material.color.set(0xffffff);
  disc.material.opacity = 0.62;
  disc.scale.set(1.5, 0.82, 1);
  disc.userData.slip = -body.userData.height * 0.13;
}

// Where a wall stands in front of somebody, print their outline on it in
// flat ink, so nobody is lost behind the set and nobody shows through it.
function ghost(body) {
  const m = new T.SpriteMaterial({ map: body.material.map, depthWrite: false, depthTest: true, opacity: 0.82 });
  m.depthFunc = 6; // GreaterDepth: only where something nearer has been drawn
  m.customProgramCacheKey = () => 'riso-ghost';
  m.onBeforeCompile = (shader) => {
    uprightDepth(shader);
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\n\tdiffuseColor.rgb = vec3(0.205, 0.094, 0.224);\n\tdiffuseColor.a = smoothstep(0.35, 0.6, diffuseColor.a) * opacity;');
  };
  const g = new T.Sprite(m);
  g.center.copy(body.center);
  g.name = 'ghost';
  return g;
}

export class Stage {
  constructor(canvas, overlay, move, art = null, inspect = null) {
    this.art = art;
    this.canvas = canvas;
    this.overlay = overlay;
    this.feedback = new Map();
    this.move = move;
    this.inspect = inspect;
    this.audio = new Steps();
    this.renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: !tape.on });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.scene = new T.Scene();
    // The wider overview needs enough depth precision to separate floor trim
    // from the room below it, especially in portrait orientation.
    this.camera = art?.padding
      ? new T.PerspectiveCamera(34, 1, 2, 1000)
      : new T.PerspectiveCamera(34, 1, 0.1, tapeMap ? 600 : 400);
    this.scene.add(new T.HemisphereLight(0xfff2de, 0xb2a4e1, 1.77));
    const key = new T.DirectionalLight(0xffecd0, 1.65);
    key.position.set(4, 9, 6);
    this.scene.add(key);
    const fill = new T.DirectionalLight(0x9ec5ff, 0.85);
    fill.position.set(-5, 3, 1);
    this.scene.add(fill);
    this.zoom = 0;
    this.zoomDistance = 0;
    this.lens = new Lens();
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
      if (tape.on) tape.size(this.renderer);
      if (this.game) this.invalidate();
    };
    addEventListener('resize', this.resize);
    if (tape.on) tape.mount(this);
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
    const surface = tapeMap ? this.canvas.parentElement : this.canvas;
    surface.addEventListener('pointerdown', (e) => {
      if (!this.pose || this.busy || this.game.run.pending || this.game.run.status !== 'playing') return;
      if (tapeMap && !tape.idle()) return;
      // Right drags can start on a marker. Its primary click still belongs to the button.
      if (!(tapeMap && e.button === 2) && (e.button !== 0 || e.target !== this.canvas)) return;
      this.canvas.setPointerCapture(e.pointerId);
      contacts.set(e.pointerId, e);
      drag = { x: e.x, y: e.y, at: this.pose.target.clone(), moved: contacts.size > 1, button: e.button };
      if (contacts.size === 2) span = distance();
    });
    this.canvas.onpointermove = (e) => {
      if (!contacts.has(e.pointerId) || !drag) return;
      contacts.set(e.pointerId, e);
      if (contacts.size === 2) {
        const next = distance();
        if (tapeMap) {
          // One stop per gesture. Retain the initial span through small jitters.
          if (span && Math.abs(next - span) >= 12) {
            this.magnify(next - span);
            span = 0;
          }
        } else {
          if (span && next) this.magnify(Math.log(next / span));
          span = next;
        }
        return;
      }
      const dx = drag.x - e.x,
        dy = drag.y - e.y;
      if (Math.hypot(dx, dy) < 5) return;
      this.tween = null;
      drag.moved = true;
      if (tapeMap) this.panned = true;
      const ratio = (2 * this.pose.dist * Math.tan(17 * rad)) / innerHeight;
      const sign = this.game.visit ? -1 : 1;
      this.pose.target = offset(drag.at, sign * dx * ratio, (sign * dy * ratio) / Math.sin(this.pose.pitch * rad));
      this.invalidate();
    };
    this.canvas.onpointerup = this.canvas.onpointercancel = this.canvas.onlostpointercapture = (e) => {
      if (!contacts.delete(e.pointerId)) return;
      const click = e.type === 'pointerup' && e.button === 0 && drag?.button === 0 && !drag.moved;
      drag = null;
      if (click && !this.busy && (!tapeMap || tape.idle())) this.pick(e);
    };
    this.canvas.onkeydown = (e) => {
      const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      // In Experiment 2 the arrows walk the party; they do not slide the camera.
      if (!step || this.busy || this.game.fighting || tape.on) return;
      e.preventDefault();
      this.tween = null;
      this.pose.target = offset(this.pose.target, ...step.map((x) => x * this.pose.dist * 0.07));
      this.invalidate();
    };
    this.canvas.parentElement.addEventListener(
      'wheel',
      (e) => {
        if (e.target.closest('.inventory')) return;
        e.preventDefault();
        const pixels = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
        this.magnify(-pixels * 0.0012);
      },
      { passive: false }
    );
  }
  pick(e) {
    const ray = new T.Raycaster();
    ray.setFromCamera({ x: (2 * e.x) / innerWidth - 1, y: 1 - (2 * e.y) / innerHeight }, this.camera);
    const hit = ray.ray.intersectPlane(surface, new T.Vector3());
    if (!hit) return;
    // Without floating room labels, a revealed floor opens its details
    // until cleared. Cleared floors keep their usual walk action.
    const rooms = this.art ? Object.keys(this.game.school).filter(id => this.game.known(id)) : this.game.w.cleared;
    for (const id of rooms) {
      const [x, z, w, d] = this.game.plan[id].rect;
      const u = (hit.x / unit - x) / w,
        v = (hit.z / unit - z) / d;
      if (u < 0 || v < 0 || u >= 1 || v >= 1) continue;
      if (!this.game.w.cleared.includes(id)) return this.inspect?.(id);
      if (this.game.visit && id === this.game.current) {
        this.walkWithinRoom([clamp(u, .025, .975), clamp(v, .025, .975)]);
        return;
      }
      this.move({
        type: 'move',
        room: id,
        cell: [Math.floor(u * 5), Math.floor(v * 5)],
        point: [clamp(u, 0.14, 0.86), this.game.plan[id].decor === 'corridor' ? clamp(v, 0.01, 0.99) : clamp(v, 0.14, 0.86)],
      });
      break;
    }
  }
  magnify(delta) {
    if (!delta || !this.pose || this.busy || this.game.fighting) return;
    if (tapeMap) {
      if (!tape.idle() || this.game.run.status !== 'playing') return;
      // Ignore bursts in either direction until the final 5% of this particular step.
      if (Math.abs(this.lens.value - this.lens.goal) > this.zoomDistance * 0.05) return;
      const next = this.zoom + Math.sign(delta);
      if (next < -1 || next > 1) return;
      this.zoom = next;
      // A school overview moves to the school's midpoint.
      // Leave ordinary wheel zoom and deliberate panning anchored in place.
      if (this.overview && !this.panned) return this.focus();
    } else {
      this.zoom = clamp(this.zoom + delta, -1, 1);
      if (this.zoom === 1 && this.lens.goal !== 1) return this.focus();
    }
    this.setLens(performance.now(), !reduced());
    this.invalidate();
  }
  setLens(now, animate) {
    // A combat close-up never overwrites the player's exploration stop.
    const goal = this.game.fighting ? 1 : tapeMap ? zoomStops[this.zoom + 1] : this.zoom;
    const changed = goal !== this.lens.goal;
    this.lens.set(goal, now, animate);
    if (changed) this.zoomDistance = Math.abs(goal - this.lens.value);
  }
  focus({ overview = false, animate = true, ms = 520, scouted = [] } = {}) {
    const g = this.game;
    this.panned = false;
    this.overview = overview && !g.fighting;
    const follow = g.encounter.decor === 'corridor' || (tapeMap && !g.fighting);
    const target = follow && g.w.point ? point(g.encounter, ...g.w.point) : point(g.encounter);
    // The live WASD position can be a long way from the last clicked cell.
    if (this.keyboardLead) target.set(this.keyboardLead.x, 0, this.keyboardLead.z);
    if (scouted.length) {
      // Show the reveal and keep the originating door in view at the same zoom.
      const middle = new T.Vector3();
      for (const id of scouted) middle.add(point(g.school[id]));
      target.lerpVectors(this.pose.target, middle.divideScalar(scouted.length), 0.5);
    } else if (overview && !g.fighting) {
      const bounds = Object.values(g.school)
        .filter((r) => g.known(r.id))
        .map((r) => r.rect);
      const x = Math.min(...bounds.map((b) => b[0])),
        z = Math.min(...bounds.map((b) => b[1]));
      const w = Math.max(...bounds.map((b) => b[0] + b[2])) - x;
      const d = Math.max(...bounds.map((b) => b[1] + b[3])) - z;
      target.set((x + w / 2) * unit, 0, (z + d / 2) * unit);
      const width = unit * (w + d) * Math.SQRT1_2;
      // In perspective, the nearest corner fills more of the frame. Allow
      // for that extra depth when fitting the expanded diorama grid.
      if (this.art?.padding) {
        const left = Math.min(...bounds.map(([x, z, , d]) => x - z - d));
        const rightmost = Math.max(...bounds.map(([x, z, w]) => x + w - z));
        const middle = (left + rightmost) * unit * Math.SQRT1_2 / 2;
        target.addScaledVector(right, middle - target.dot(right));
        target.addScaledVector(toward, width * 0.1);
      }
      const fit = (Math.max(width * 0.91 + 2.55, (width + 2.1) / this.camera.aspect) * 1.11) / 0.61;
      const normal = framing(0, this.camera.aspect, g.s.party.length).dist;
      this.zoom = tapeMap ? -1 : clamp(Math.log(normal / fit), -1, 0);
    }
    const now = performance.now();
    const glide = this.pose && animate && !reduced();
    this.setLens(now, glide);
    const scale = this.art?.roomScale?.(g.w.layout,g.current) ?? 1;
    this.tween = glide ? { start: now, from: this.pose.target.clone(), target, ms, fromScale:this.pose.scale,scale } : null;
    if (!glide) this.pose = { target,scale };
    this.invalidate();
  }
  mark(p, kind, value, label, html, disabled = false, target = null) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = kind;
    el.dataset.value = value;
    el.setAttribute('aria-label', label);
    if (!this.art) el.title = label;
    el.innerHTML = html;
    el.disabled = disabled;
    this.overlay.append(el);
    const rank = el.classList.contains('room-tag') ? 2 : el.classList.contains('map-door') ? 1 : 0;
    this.marks.push({ p, el, rank, ...target });
    return el;
  }
  actor(file, height, pos, kind) {
    const body = sprite(file, height, this.invalidate, !!this.art && kind === 'party'),
      disc = shadow(height * 0.3);
    if (document.documentElement.dataset.look === 'riso') ground(body, disc, kind);
    if (tape.on) tape.cutout(body.material, uprightDepth, kind);
    body.position.copy(pos);
    body.name = kind;
    const shade = document.documentElement.dataset.look === 'riso' && kind !== 'decor' ? ghost(body) : null;
    this.actors.push({ body, disc, shade });
    this.world.add(disc, body);
    if (shade) this.world.add(shade);
    return body;
  }
  partyPositions() {
    const g = this.game,
      room = g.encounter,
      party = g.s.party;
    const base = g.fighting ? point(room) : g.w.point ? point(room, ...g.w.point)
      : room.decor === 'stairs' || room.decor === 'landing' ? point(room, 0.45, 0.73) : onCell(room, g.w.cell);
    return party.map((id, i) => {
      const spread = (i - (party.length - 1) / 2) * Math.min(1.29, 4.7 / (party.length - 1));
      const p = g.fighting
        ? offset(base, 1.67 + spread * 0.81, 0.71 + spread * 0.45)
        : offset(base, spread, 0.22 - Math.abs(spread) * 0.26);
      const [x, z, w, d] = room.rect;
      // Allow for the widest portrait's half-width along both back walls
      // and the door frame inset. Keep the open edges accessible as before.
      const inset = this.art ? 0.85 : 0.28;
      p.x = clamp(p.x, x * unit + inset, (x + w) * unit - 0.28);
      p.z = clamp(p.z, z * unit + inset, (z + d) * unit - 0.28);
      return p;
    });
  }
  partyOrigins() {
    return this.party?.map((b, i) => {
      // A keyboard walk may have left the figures far from their last click.
      const spot = tapeMap && tape.state.spots?.[i];
      return spot ? new T.Vector3(spot.x, 0, spot.z) : b.position.clone();
    });
  }
  startWalk(origins, positions, route, duration, resolve) {
    const lag = 105;
    this.canvas.dataset.moving = 'true';
    this.walk = {
      start: performance.now(),
      duration, lag,
      total: duration + lag * (this.party.length - 1),
      paths: positions.map((p, i) => [origins[i], ...route, p]),
      beat: -1,
      resolve,
    };
    this.invalidate();
  }
  walkWithinRoom(destination) {
    // The visit is a live room. Retarget its existing actors, even mid-stride.
    const map = this.game;
    map.w.point = destination;
    const positions = this.partyPositions();
    this.keyboardLead = null;
    // Keep the floor under the pointer when the entire room is in view.
    if (this.zoom > 0) this.focus();
    if (!reduced()) {
      this.startWalk(this.partyOrigins(), positions, [], roomWalkMs, map.moved);
    } else {
      this.walk = null;
      delete this.canvas.dataset.moving;
      this.party.forEach((body, i) => body.position.copy(positions[i]));
      tape.state.spots = null;
      this.paint(performance.now());
      map.moved();
    }
  }
  async openDoor(id) {
    const leaf = this.world.getObjectByName(id);
    if (!leaf) return;
    leaf.rotation.y = 0;
    this.canvas.dataset.opening = id;
    await new Promise((resolve) => {
      this.swing = { leaf, resolve };
      this.invalidate();
    });
    delete this.canvas.dataset.opening;
  }
  async present(game, { scouting = false, highlight = '', action = null } = {}) {
    // The physical door is on whichever side has a north or west wall.
    // Swing a departure door before rebuilding, an arrival door during travel.
    const animate = !reduced();
    const crossing = this.art?.swingDoors && action === 'enter' && animate && game.travel.at(-1)?.exit;
    let arrival;
    if (crossing && crossing.to !== 'bell') {
      if ('nw'.includes(crossing.dir[0])) {
        await this.openDoor(crossing.id);
      } else {
        arrival = game.exits(crossing.to).find(d => d.to === crossing.from);
      }
    }
    const prev = this.game;
    if (prev?.visit && this.walk) {
      // An active portal can take us back before the last follower arrives.
      this.walk = null;
      delete this.canvas.dataset.moving;
    }
    const origins = this.partyOrigins();
    const first = !prev || prev.run.act !== game.run.act || action === 'restart' || action === 'next-floor';
    const g = game, pending = g.run.pending;
    const doors = g.doors;
    // Experiment 2's title shows the whole of tonight's school, known or not, from a long way off.
    const titled = tape.on && tape.state.title;
    const transition = tapeMap && animate && !titled && transitionFor(prev, g, action, this.wasTitle);
    this.wasTitle = titled;
    if (transition?.exit) await sweep(this, 'level-out');
    const rooms = Object.values(g.school).filter(room => titled || g.known(room.id)).map(room => ({
      room,
      current: !titled && room.id === g.current,
      cleared: titled || g.w.cleared.includes(room.id),
      features: titled ? [] : g.features(room.id),
      exits: doors.filter(d => d.from === room.id),
    }));
    if (this.art?.loadRoom) {
      // Keep the previous scene intact while fetching new textures. Never
      // put a procedural shell or its temporary object icons on the art map.
      const visited = new Set([...g.w.visited, g.current]);
      this.canvas.dataset.loading = g.current;
      try {
        await Promise.all(rooms.map(async view => {
          const { room, current, cleared, exits, features } = view;
          if (this.art.acceptsRoom && !this.art.acceptsRoom(g.w.layout, room.id)) return;
          const open = visited.has(room.id) ? g.exits(room.id).filter(d => visited.has(d.to)).map(d => d.dir) : [];
          view.build = await this.art.loadRoom(room, unit, {
            active: current, cleared: cleared || current, doors: exits, open, features, focus: g.encounter.rect,
          });
        }));
      } finally {
        delete this.canvas.dataset.loading;
      }
    }
    this.game = game;
    disposeModel(this.world);
    this.world.clear();
    delete this.canvas.dataset.painted;
    this.marks = [];
    this.actors = [];
    this.props = [];
    this.overlay.replaceChildren();
    for (const { room, current, cleared, features, exits, build } of rooms) {
      const id = room.id;
      const model = build
        ? build()
        : roomModel(room, current, cleared || current, this.art?.mapExits ? null : exits, this.art?.seam);
      if (build) {
        model.position.copy(point(room));
        model.name = id;
        if (current) this.canvas.dataset.painted = id;
      }
      if (!tapeMap && g.fighting && !current) fadeRoom(model);
      this.world.add(model);
      // Experiment 2 keeps a second copy of one room: the way it was earlier that evening.
      if (tape.on && !build) tape.twin(room, model, () => roomModel(room, current, true, this.art?.mapExits ? null : exits, this.art?.seam), this.world);
      if (enemy[room.kind] && !cleared && (!g.fighting || current)) {
        const pos = offset(point(room), -2.04, -0.85);
        const body = this.actor(
          document.documentElement.dataset.look === 'riso'
            ? 'isometric/riso/foes/' + foeFor(room, g.w.layout, g.run.act)
            : tape.on ? tape.foe(room) : foes[id] || enemy[room.kind],
          room.kind === 'boss' ? 3.5 : room.kind === 'elite' ? 3 : 2.4,
          pos,
          'enemy'
        );
        body.material.color.set(current ? 0xffffff : 0xd5dbe9);
        body.userData.room = id;
        if (tapeMap) this.actors.at(-1).disc.userData.tapeRoom = id;
      }
      if (pending || g.run.status !== 'playing') continue;
      if (!this.art && !current) {
        const p = point(room, 0.72, room.rect[3] > room.rect[2] ? 0.55 : 0.78);
        p.y = 0.12;
        const tag = this.mark(
          p,
          'room-tag' + (cleared ? '' : ' known'),
          id,
          tape.on ? tape.state.roomName?.(id, room.name) ?? room.name : room.name,
          (!cleared && g.damage(room.kind) ? icon('blade') + (document.documentElement.dataset.look === 'riso' ? '' : '−' + g.damage(room.kind)) + ' ' : '') + (tape.on ? tape.state.roomName?.(id, room.name) ?? room.name : room.name)
        );
        tag.dataset.room = id;
      }
      if (!cleared && !highlight) continue;
      for (const obj of features) {
        const variants = obj.options.filter((o) => g.available(o));
        const costs = variants.flatMap((o) => o.requirement?.items || []);
        const matched = highlight && costs.includes(highlight);
        if (!cleared && !matched) continue;
        const ready = variants.some(
          (o) => !g.need(o) && (!o.requirement?.items || o.requirement.items.some((k) => g.run.inventory[k]))
        );
        const anchor = model.userData.anchors?.get(obj.id);
        const passage = anchor && obj.id === 'backstage';
        const p = anchor ? anchor.clone().add(model.position) : onCell(room, obj.at);
        if (!anchor) {
          const prop = objectSprite(objectSymbol[obj.id] || 'supplies', ready);
          p.y = 0.14;
          prop.position.copy(p);
          prop.material.opacity = highlight && !matched ? 0.35 : 1;
          if (tapeMap) prop.userData.tapeRoom = id;
          this.world.add(prop);
          this.props.push(prop);
        }
        const choice = g.featureItem(costs, this.art ? highlight : '') || costs[0];
        const tag = this.mark(
          p,
          'feature-pin' + (matched ? ' matched' : '') + (passage ? ' threshold' : ''),
          id + '/' + obj.id,
          obj.name + ' · ' + room.name + (g.directFeatures ? ' · ' + variants[0].label : '') +
            (choice ? ' · ' + items[choice].name : ''),
          obj.id === 'scoutCache'
            ? '<i>+' + variants[0].effects.scout + '</i>'
            : choice
              ? '<i>' + icon(choice) + '</i>'
              : '',
          false,
          passage ? this.art.doorTarget(room, 'e', p) : null
        );
        tag.dataset.room = id;
        tag.classList.toggle('needs-item', !ready);
        if (anchor) tag.classList.add('painted');
      }
    }
    if ((!pending || this.art?.mapExits) && g.run.status === 'playing')
      for (const d of this.art?.mapExits?.(g) ?? (g.layouts[g.w.layout].localDoors ? tape.doorMarkers(g, scouting) : doors)) {
        const source = g.school[d.from],
          p = doorPoint(source, d);
        const bossDoor = d.to === 'bell' && !d.move;
        const wall = 'nw'.includes(d.dir[0]);
        if (!this.art) p.y = wall ? 1.15 : 0.32;
        const threshold = thresholds[d.dir] ?? thresholds[d.dir[0]];
        const cost = pending
          ? null
          : d.move
            ? g.route(d.move.room, d.move.cell)?.cost
            : g.route(d.from, threshold.cell)?.cost;
        const target = this.art?.doorTarget(source, d.dir, p, g.w.layout);
        const label = d.label ??
          (scouting ? 'Scout ' : '') +
          threshold.name +
          ' door from ' +
          source.name +
          ' · ' +
          (d.to === 'bell' ? 'Boss entrance' : g.known(d.to) ? g.school[d.to].name : 'Unknown room');
        const el = this.mark(
          p,
          'map-door ' + d.dir + (d.locked ? ' locked' : d.label ? ' unlocked' : '') + (bossDoor ? ' boss' : '') + (scouting ? ' scout' : ''),
          d.id,
          label,
          (this.art ? '' : icon(scouting ? 'scout' : 'door')) +
            (bossDoor ? '<i>' + icon('crown') + '</i>' : !scouting && cost ? '<i>' + cost + '</i>' : ''),
          !!pending || !!d.locked || (scouting
            ? !!d.move || !g.scoutable(d).length || g.w.charges < g.scoutCost
            : cost == null || cost > g.w.movement),
          target
        );
        if (target?.outward) el.classList.add('threshold');
        if (d.move) el.dataset.move = JSON.stringify(d.move);
        el.dataset.from = d.from;
      }
    this.marks.sort((a, b) => a.rank - b.rank);
    const positions = this.partyPositions();
    const riso = document.documentElement.dataset.look === 'riso';
    this.party = g.s.party.map((id, i) => {
      // The riso pass walks one blank-slate manikin; the trio's slots stay
      // in the rules so saves and routes keep working.
      const body = riso
        ? this.actor('isometric/riso/manikin', 2.1, positions[i], 'party')
        : tape.on ? this.actor(tape.face(id), 2.04, positions[i], 'party')
        : this.actor((this.art?.partyPath ?? 'party/') + id, 2.04, positions[i], 'party');
      body.userData.flip = g.fighting;
      if (riso && i !== 1) body.visible = this.actors.at(-1).disc.visible = false;
      return body;
    });
    if (riso && !g.fighting) {
      // Set dressing first, then the people who live in it.
      for (const [id, pieces] of Object.entries({ ...decor, ...extraDecor })) {
        // Rooms with built set dressing no longer need their cutouts.
        if (!g.school[id] || !g.known(id) || dressed(id)) continue;
        for (const [file, u, v, height] of pieces) {
          const prop = this.actor('isometric/riso/decor/' + file, height, point(g.school[id], u, v), 'decor');
          this.actors.at(-1).disc.visible = false;
          if (!g.w.cleared.includes(id) && id !== g.current) prop.material.color.set(0xb9a9c4);
        }
      }
      // Who is in this wing tonight, and where, is the school's decision.
      for (const [id, spot] of Object.entries(residents(g))) {
        const who = cast[id];
        if (!g.school[spot.room] || !g.known(spot.room)) continue;
        const p = point(g.school[spot.room], ...spot.at);
        this.actor('isometric/riso/cast/' + id, who.height, p, 'resident').userData.flip = true;
        const open = g.w.cleared.includes(spot.room) || spot.room === g.current;
        if (open && !pending && g.run.status === 'playing') {
          const pin = p.clone();
          pin.y = who.height + 0.25;
          const mood = bridge.pin?.(id, spot);
          this.mark(pin, 'resident-pin' + (mood ? ' ' + mood : ''), id, (mood === 'rival' ? 'Face ' : 'Talk to ') + who.name, mood === 'rival' ? '⚔' : mood === 'echo' ? '★' : who.romance ? '♥' : '…');
        }
      }
      // Something in this room might be worth trying your luck on.
      if (!pending && g.run.status === 'playing') for (const id of Object.keys(g.school)) {
        const room = g.school[id];
        if (!g.known(id) || !(g.w.cleared.includes(id) || id === g.current)) continue;
        const live = bridge.at?.(id);
        if (!live) continue;
        const spot = placed(room, room.rect[2] * unit, room.rect[3] * unit).find((x) => x[0] === live);
        if (!spot) continue;
        const pin = point(room, spot[5], spot[6]);
        pin.y = 2.35 * spot[4];
        this.mark(pin, 'gamble-pin', id, 'Try your luck: ' + gambles[live].title, '<i></i>');
      }
      // On the auditorium floor the Class of '96 is still dancing.
      if (g.layouts[g.w.layout]?.encore && g.school.house && g.known('house')) {
        [[0.4, 0.52, 0], [0.61, 0.5, 1], [0.5, 0.7, 2], [0.7, 0.72, 3], [0.3, 0.74, 1], [0.58, 0.88, 0]].forEach(([u, v, k], i) => {
          const body = this.actor('isometric/riso/decor/dancers-' + k, 2.2, point(g.school.house, u, v), 'dancer');
          body.userData.sway = i * 1.9;
          body.userData.home = body.position.clone();
        });
      }
    }
    if (tape.on) tape.dress(this, g, pending);
    this.canvas.dataset.room = g.current;
    this.canvas.dataset.rooms = Object.keys(g.school).filter((id) => g.known(id)).length;
    this.canvas.dataset.party = this.party.length;
    this.canvas.dataset.enemies = this.actors.length - this.party.length;
    const moving = !first && animate && (g.travel || action === 'boss');
    const route = [];
    let crossings = 0;
    for (const step of g.travel || []) {
      if (step.exit) {
        route.push(doorPoint(g.school[step.exit.from], step.exit));
        if (this.art?.padding) {
          const destination = g.school[step.room];
          const dir = thresholds[step.exit.dir].opposite;
          route.push(doorPoint(destination, { dir, ...destination.exits[dir] }));
        }
        crossings++;
      }
      if (g.s.movement === 'interior') route.push(onCell(g.school[step.room], step.point));
      else if (step !== g.travel.at(-1)) route.push(point(g.school[step.room]));
    }
    // A crossing takes twice the previous 240 ms. Teammates leave in succession.
    const duration = moving ? (crossings ? crossings * 480 : Math.max(roomWalkMs, (g.travel?.length || 1) * 270)) : 0;
    const opening = arrival && this.openDoor(arrival.id);
    if (first || action === 'move' || prev.current !== g.current || prev.fighting !== g.fighting)
      this.keyboardLead = null;
    if (first && action !== 'next-floor') this.zoom = 0;
    const overview = action === 'overview' || (!tapeMap && first && g.s.knowledge === 'full');
    if (
      first ||
      overview ||
      action === 'scout' ||
      action === 'center' ||
      (tapeMap && action === 'move') ||
      prev.current !== g.current ||
      prev.fighting !== g.fighting
    ) {
      // Only the party follows doorway waypoints. The camera glides directly
      // to the new centre, keeping the player's exploration lens between rooms.
      this.focus({
        overview,
        animate: !first,
        ms: Math.max(520, duration + 100),
        scouted: action === 'scout' ? g.w.scouted.slice(prev.w.scouted.length) : [],
      });
    }
    const reveal = transition && sweep(this, transition.kind, transition.rooms);
    if (!moving) {
      this.invalidate();
      return reveal;
    }
    this.busy = true;
    await new Promise(resolve => this.startWalk(origins, positions, route, duration, resolve));
    if (opening) await opening;
    if (reveal) await reveal;
    this.busy = false;
    delete this.canvas.dataset.moving;
  }
  floatFeature(value, symbol, text, blocked = false) {
    const mark = this.marks.find(({ el }) => el.dataset.value === value);
    if (!mark) return;
    const el = document.createElement('span');
    el.dataset.feature = value;
    el.className = 'feature-reward' + (blocked ? ' blocked' : '');
    el.setAttribute('role', 'status');
    el.innerHTML = icon(symbol);
    el.append(text);
    // This lives outside the marker layer, which is rebuilt on every action.
    this.feedback.get(value)?.el.remove();
    this.feedback.set(value, { el, p: mark.p.clone() });
    this.overlay.after(el);
    el.onanimationend = () => {
      el.remove();
      if (this.feedback.get(value)?.el === el) this.feedback.delete(value);
    };
    this.invalidate();
  }
  placeMarkers(project) {
    const taken = [];
    // Match Challenge's map marker scale. The tape has several classmates
    // standing much closer together than its doors, even in a single room.
    const scale = tapeMap ? clamp(innerHeight * 0.078 / this.pose.dist, 0.55, 1) : 1;
    if (tapeMap) {
      this.overlay.style.setProperty('--pin-scale', scale);
      const controls = document.getElementById('night-controls');
      if (controls) {
        const { x, y, width, height } = controls.getBoundingClientRect();
        taken.push([x + width / 2, y + height / 2, width / 2, height / 2]);
      }
    }
    const at = (p) => {
      const v = project(p);
      return [((v.x + 1) * innerWidth) / 2, ((1 - v.y) * innerHeight) / 2, v.z];
    };
    for (const { el, p } of this.feedback.values()) {
      const [x, y] = at(p);
      const half = el.offsetWidth / 2 + 6;
      el.style.left = clamp(x, half, innerWidth - half) + 'px';
      el.style.top = Math.max(86, y - 34) + 'px';
    }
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
    for (const { p, el, rank, corners, outward, scaleArrow } of this.marks) {
      const [x, y, depth] = at(p);
      if (tapeMap && (depth > 1 || depth < 0)) {
        el.style.visibility = 'hidden';
        continue;
      }
      // Projected exits are part of the scene. Never shift them away from
      // their threshold to avoid the party or another marker.
      if (corners || outward) {
        let dx = 0, dy = 0;
        if (outward) {
          const [u, v] = at(outward);
          const angle = Math.atan2(v - y, u - x);
          el.style.setProperty('--angle', angle + 'rad');
          // Opposing arrows share a narrow gap at overview zoom.
          const projectedUnit = Math.hypot(u - x, v - y);
          const distance = scaleArrow ? Math.min(15, projectedUnit * 0.85) : 15;
          if (scaleArrow) el.style.setProperty('--arrow-scale', clamp(projectedUnit / 16, 0.32, 1));
          dx = distance * Math.cos(angle);
          dy = distance * Math.sin(angle);
        } else {
          const projected = corners.map(at);
          el.style.width = Math.max(44, ...projected.map(([u]) => Math.abs(u - x) * 2)) + 'px';
          el.style.height = Math.max(44, ...projected.map(([, v]) => Math.abs(v - y) * 2)) + 'px';
        }
        el.style.left = x + dx + 'px';
        el.style.top = y + dy + 'px';
        continue;
      }
      const w = (rank === 2 ? el.offsetWidth / 2 + 2 : 21) * scale;
      const h = (rank === 2 ? 14 : 21) * scale;
      if (tapeMap && el.classList.contains('cast-pin')) {
        const size = el.offsetWidth * scale;
        const half = size / 2 + 1, step = size + 3;
        const cy = y - size * 0.6;
        const offsets = [[0, 0], [0, -1], [-1, 0], [1, 0], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];
        const [dx, dy] = offsets.find(([i, j]) => fit(x + i * step, cy + j * step, half, half)) ?? offsets[0];
        el.style.visibility = '';
        el.style.left = x + dx * step + 'px';
        el.style.top = y + dy * step + 'px';
        taken.push([x + dx * step, cy + dy * step, half, half]);
        continue;
      }
      const choices =
        rank === 0
          ? [[0, el.classList.contains('painted') ? 0 : -21]]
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
    if (!this.game || this.preparingSweep) return;
    if (this.swing) {
      // A first draw can stall while the GPU uploads a new room. Don't
      // skip the swing or let the party and camera race ahead of it.
      const swing = this.swing;
      swing.start ??= now;
      const stall = Math.max(0, now - (swing.last ?? now) - 80);
      swing.last = now;
      swing.start += stall;
      if (this.walk) this.walk.start += stall;
      if (this.tween) this.tween.start += stall;
      const elapsed = now - swing.start;
      swing.leaf.rotation.y = swing.leaf.userData.openAngle * ease(clamp(elapsed / 430));
      if (elapsed >= 540) {
        this.swing = null;
        swing.resolve();
      }
    }
    if (this.tween) {
      const { start, from, target, ms } = this.tween;
      const t = clamp((now - start) / ms);
      this.pose.target.lerpVectors(from, target, ease(t));
      this.pose.scale=this.tween.fromScale+(this.tween.scale-this.tween.fromScale)*ease(t);
      if (t === 1) this.tween = null;
    }
    const zooming = this.lens.tick(now);
    const lens = framing(this.lens.value, this.camera.aspect, this.game.s.party.length);
    this.pose.target.y = lens.height;
    this.pose.dist = this.art?.mapDistance?.(lens.dist, this.camera.aspect, this.lens.value, this.pose.scale) ?? lens.dist;
    this.pose.pitch = lens.pitch;
    // The deckbuilder retains its own room-dependent camcorder framing.
    if (tape.on && !tapeMap) {
      // Held close in a classroom; stepped back in anything longer than it is wide.
      const r = this.game?.school?.[this.game.current]?.rect, deep = r ? Math.max(0, r[3] - 1) * 0.3 + Math.max(0, r[2] - 1) * 0.06 : 0;
      this.pose.dist *= this.game?.fighting ? 0.92 : Math.min(0.98, tape.state.reach + deep);
      this.pose.pitch -= tape.state.tilt;
      if (this.game.encounter.decor === 'rehearsal') this.pose.dist *= 1.22;
    }
    if (tapeMap && !this.tween && !this.walk && tape.state.spotsRoom === this.game.current) {
      if (Object.keys(tape.state.keys).length && !this.game.fighting && tape.idle()) {
        this.keyboardLead = tape.state.spots?.[0];
        this.overview = this.panned = false;
      }
      // Keep the leader in frame as the lens closes, unless the player panned away.
      if (this.keyboardLead && !this.panned && !this.overview) {
        const { target, dist } = this.pose;
        const { x, z } = this.keyboardLead;
        const dx = x - target.x, dz = z - target.z;
        const radius = dist * Math.min(1, this.camera.aspect) * 0.14;
        const distance = Math.hypot(dx, dz);
        if (distance > radius) {
          target.x = x - dx * radius / distance;
          target.z = z - dz * radius / distance;
        }
      }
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
        if (!this.busy) delete this.canvas.dataset.moving;
        w.resolve();
      }
    }
    if (this.game.visit) {
      // The middle stop fits the whole room, regardless of the lights.
      const fit = Math.max(52, 65 / this.camera.aspect);
      // Interpolate between the three stops without overshooting the middle.
      const near = framing(1, this.camera.aspect, 3).dist;
      const far = framing(-1, this.camera.aspect, 3).dist;
      const z = this.lens.value;
      this.pose.dist = z > .25 ? fit * (near / fit) ** ((z - .25) / .75) : fit * (far / fit) ** ((.25 - z) / 1.25);
    }
    const { target, dist, pitch } = this.pose;
    this.camera.position.copy(target).addScaledVector(toward, dist * Math.cos(pitch * rad));
    this.camera.position.y += dist * Math.sin(pitch * rad);
    this.camera.lookAt(target);
    if (this.game.visit) this.camera.rotateZ(Math.PI);
    this.camera.updateMatrixWorld();
    this.canvas.dataset.pitch = pitch.toFixed(2);
    this.canvas.dataset.distance = dist.toFixed(3);
    // Keep the gameplay lens sized for the return underneath the static.
    if (this.vhs) return this.vhs.frame(now);
    let dancing = false;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const { body, disc, shade } of this.actors) {
      const img = body.material.map.image,
        h = body.userData.height;
      body.scale.set(h * (img ? img.width / img.height : 0.72), h, 1);
      // Mirror the party to look left while facing the enemy.
      body.material.map.repeat.x = body.userData.flip ? -1 : 1;
      body.material.map.offset.x = body.userData.flip ? 1 : 0;
      if (body.name === 'dancer') {
        // A slow two-step round a spot on the floor.
        const t = still ? 0 : performance.now() / 1000 + body.userData.sway;
        body.material.rotation = Math.sin(t * 1.5) * 0.045;
        body.position.x = body.userData.home.x + Math.sin(t * 0.75) * 0.24;
        body.position.z = body.userData.home.z + Math.cos(t * 0.75) * 0.15;
        dancing = !still;
      }
      body.renderOrder = 60 - Math.round(body.position.distanceTo(this.camera.position) * 10) / 100;
      disc.position.set(body.position.x + (disc.userData.slip ?? 0), 0.11, body.position.z + (disc.userData.slip ?? 0) * -0.35);
      if (shade) {
        shade.position.copy(body.position);
        shade.scale.copy(body.scale);
        shade.visible = body.visible;
        shade.material.rotation = body.material.rotation;
        shade.renderOrder = body.renderOrder + 0.001;
      }
    }
    const project = (p) => p.clone().project(this.camera);
    for (const prop of this.props) {
      const distance = prop.position.clone().applyMatrix4(this.camera.matrixWorldInverse).z;
      const s = clamp((-distance * 0.61 * 43) / innerHeight, 0.94, 3);
      prop.scale.set(s, s, 1);
    }
    this.placeMarkers(project);
    if (tape.on) tape.light(this, now / 1000);
    this.advanceSweep?.(now);
    this.renderer.render(this.scene, this.camera);
    if (tape.on) tape.capture(this.canvas);
    if (this.advanceSweep || this.swing || this.walk || this.tween || zooming || dancing) this.invalidate();
  }
}
