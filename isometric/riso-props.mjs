// Set dressing for SCHOOL DRAFT 1, built as geometry instead of cutouts.
// Every prop is a handful of boxes, drums, tubes and faceted balls pushed
// into the room's own mesh, so it takes the same palette, paint scans and
// halftone as the walls and floor it stands on.
const ink = 0x190924, plum = 0x341839, violet = 0x56255a, pink = 0xe64166, gold = 0xf1b337, orange = 0xe77e3b,
  teal = 0x0f9088, leaf = 0x67a57a, green = 0x3f7460, cream = 0xf9e3b5, sand = 0xe4be8b, clay = 0x91695a;

// A small modelling kit over the room builder's triangle sink. Props are
// written around their own origin facing +z; `at` places and turns them.
function kit(tri) {
  let ox = 0, oz = 0, cos = 1, sin = 0, s = 1;
  const P = ([x, y, z]) => [ox + (x * cos + z * sin) * s, y * s, oz + (-x * sin + z * cos) * s];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  // Wind each face so it looks away from `centre`.
  function face(a, b, c, colour, centre) {
    const u = sub(b, a), v = sub(c, a), o = sub(a, centre);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0) tri(P(a), P(c), P(b), colour);
    else tri(P(a), P(b), P(c), colour);
  }
  const quad = (a, b, c, d, colour, centre) => { face(a, b, c, colour, centre); face(a, c, d, colour, centre); };
  const turn = ([x, y, z], yaw, pitch, roll) => {
    let c = Math.cos(roll), n = Math.sin(roll);
    [x, y] = [x * c - y * n, x * n + y * c];
    c = Math.cos(pitch); n = Math.sin(pitch);
    [y, z] = [y * c - z * n, y * n + z * c];
    c = Math.cos(yaw); n = Math.sin(yaw);
    return [x * c + z * n, y, -x * n + z * c];
  };
  // A box centred on (x, y, z). `colour` may list [right, left, top, bottom, front, back].
  function cuboid(x, y, z, w, h, d, colour, { yaw = 0, pitch = 0, roll = 0 } = {}) {
    const centre = [x, y, z];
    const corner = (i, j, k) => { const p = turn([i * w / 2, j * h / 2, k * d / 2], yaw, pitch, roll); return [p[0] + x, p[1] + y, p[2] + z]; };
    const pick = (f) => (Array.isArray(colour) ? colour[f] : colour);
    quad(corner(1, -1, -1), corner(1, 1, -1), corner(1, 1, 1), corner(1, -1, 1), pick(0), centre);
    quad(corner(-1, -1, -1), corner(-1, 1, -1), corner(-1, 1, 1), corner(-1, -1, 1), pick(1), centre);
    quad(corner(-1, 1, -1), corner(1, 1, -1), corner(1, 1, 1), corner(-1, 1, 1), pick(2), centre);
    quad(corner(-1, -1, -1), corner(1, -1, -1), corner(1, -1, 1), corner(-1, -1, 1), pick(3), centre);
    quad(corner(-1, -1, 1), corner(1, -1, 1), corner(1, 1, 1), corner(-1, 1, 1), pick(4), centre);
    quad(corner(-1, -1, -1), corner(1, -1, -1), corner(1, 1, -1), corner(-1, 1, -1), pick(5), centre);
  }
  const block = (x, z, w, h, d, colour, y = 0, o) => cuboid(x, y + h / 2, z, w, h, d, colour, o);
  // An upright drum or cone from radius r0 at y up to r1 at y + h.
  function drum(x, y, z, r0, r1, h, colour, sides = 8, top = colour) {
    const centre = [x, y + h / 2, z];
    const ring = (r, yy) => Array.from({ length: sides }, (_, i) => { const a = (i + 0.5) / sides * Math.PI * 2; return [x + Math.cos(a) * r, yy, z + Math.sin(a) * r]; });
    const low = ring(r0, y), high = ring(r1, y + h);
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      quad(low[i], low[j], high[j], high[i], colour, centre);
      if (r1 > 0.001) face([x, y + h, z], high[i], high[j], top, centre);
      if (r0 > 0.001) face([x, y, z], low[i], low[j], colour, centre);
    }
  }
  // A tube swept along points; radii taper along it.
  function tube(points, radii, colour, sides = 6) {
    const rings = points.map((p, i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
      let t = sub(b, a);
      const len = Math.hypot(...t) || 1;
      t = t.map((v) => v / len);
      const up = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      let u = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]];
      const ul = Math.hypot(...u) || 1;
      u = u.map((v) => v / ul);
      const w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
      const r = Array.isArray(radii) ? radii[Math.min(radii.length - 1, i)] : radii;
      return Array.from({ length: sides }, (_, k) => { const g = k / sides * Math.PI * 2; return p.map((v, n) => v + (u[n] * Math.cos(g) + w[n] * Math.sin(g)) * r); });
    });
    for (let i = 0; i < rings.length - 1; i++) {
      const centre = points[i].map((v, n) => (v + points[i + 1][n]) / 2);
      for (let k = 0; k < sides; k++) quad(rings[i][k], rings[i][(k + 1) % sides], rings[i + 1][(k + 1) % sides], rings[i + 1][k], colour, centre);
    }
    for (const end of [0, rings.length - 1]) for (let k = 0; k < sides; k++)
      face(points[end], rings[end][k], rings[end][(k + 1) % sides], colour, points[end === 0 ? 1 : end - 1]);
  }
  // A faceted ball. `colour` may be a function of (band, slice).
  function ball(x, y, z, r, colour, { bands = 4, slices = 7, tall = 1 } = {}) {
    const centre = [x, y, z];
    const at = (b, sl) => { const phi = b / bands * Math.PI, th = sl / slices * Math.PI * 2; return [x + Math.sin(phi) * Math.cos(th) * r, y + Math.cos(phi) * r * tall, z + Math.sin(phi) * Math.sin(th) * r]; };
    for (let b = 0; b < bands; b++) for (let sl = 0; sl < slices; sl++) {
      const c = typeof colour === 'function' ? colour(b, sl) : colour;
      if (b === 0) face(at(0, 0), at(1, sl), at(1, sl + 1), c, centre);
      else if (b === bands - 1) face(at(bands, 0), at(b, sl), at(b, sl + 1), c, centre);
      else quad(at(b, sl), at(b, sl + 1), at(b + 1, sl + 1), at(b + 1, sl), c, centre);
    }
  }
  // A printed drop shadow: a flat dark shape slipped out from under the prop.
  function shade(x, z, w, d, colour = violet) {
    const cx = x - 0.14, cz = z + 0.1, n = 12, y = 0.024;
    const rim = (i) => { const a = i / n * Math.PI * 2; return [cx + Math.cos(a) * w / 2, y, cz + Math.sin(a) * d / 2]; };
    for (let i = 0; i < n; i++) face([cx, y, cz], rim(i), rim(i + 1), colour, [cx, -1, cz]);
  }
  const pool = (x, z, r, colour, sides = 9) => drum(x, 0.02, z, r, r, 0.014, colour, sides);
  function at(x, z, yaw, scale, draw) {
    [ox, oz, cos, sin, s] = [x, z, Math.cos(yaw), Math.sin(yaw), scale];
    draw();
  }
  return { cuboid, block, drum, tube, ball, shade, pool, at, face };
}

// The props. Each draws itself around the origin, standing on y = 0.
function library(k) {
  const { cuboid, block, drum, tube, ball, shade, pool, face } = k;
  const arc = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
  return {
    lockers() {
      shade(0, 0, 2.2, 0.8);
      for (let i = 0; i < 3; i++) {
        const x = (i - 1) * 0.66, body = i % 2 ? leaf : green;
        block(x, 0, 0.64, 2, 0.56, [body, body, ink, ink, body, body]);
        block(x, 0, 0.7, 0.08, 0.6, ink, 2);
        block(x, 0, 0.7, 0.1, 0.6, plum);
        for (const y of [1.72, 1.62, 1.52]) cuboid(x, y, 0.29, 0.36, 0.035, 0.02, ink);
        cuboid(x, 1.0, 0.285, 0.6, 0.03, 0.02, ink);
        cuboid(x + 0.2, 1.2, 0.3, 0.07, 0.16, 0.04, gold);
        cuboid(x + 0.2, 0.62, 0.3, 0.07, 0.16, 0.04, gold);
      }
      // One door has been left open, and it is not a locker colour inside.
      cuboid(0.36, 1.5, 0.52, 0.5, 0.94, 0.04, [leaf, leaf, ink, ink, leaf, cream], { yaw: -1.05 });
      cuboid(0.66, 1.5, 0.275, 0.52, 0.9, 0.02, pink);
    },
    vending() {
      shade(0, 0, 1.4, 1);
      block(0, 0, 1.16, 1.98, 0.86, [pink, pink, ink, ink, ink, ink], 0.12);
      for (const [x, z] of [[-0.48, -0.33], [0.48, -0.33], [-0.48, 0.33], [0.48, 0.33]]) block(x, z, 0.1, 0.14, 0.1, ink);
      for (const sx of [-1, 1]) {
        cuboid(sx * 0.585, 1.5, 0, 0.012, 0.2, 0.7, cream, { pitch: 0.5 });
        cuboid(sx * 0.585, 0.95, 0, 0.012, 0.12, 0.7, teal, { pitch: 0.5 });
      }
      cuboid(-0.17, 1.38, 0.435, 0.7, 1.16, 0.02, cream);
      const snacks = [pink, gold, teal, orange, leaf, violet];
      for (let row = 0; row < 4; row++) {
        cuboid(-0.17, 0.92 + row * 0.27, 0.45, 0.7, 0.03, 0.03, ink);
        for (let col = 0; col < 4; col++) cuboid(-0.42 + col * 0.167, 1.02 + row * 0.27, 0.45, 0.11, 0.16, 0.03, snacks[(row * 3 + col * 5) % snacks.length]);
      }
      cuboid(0.4, 1.55, 0.435, 0.24, 0.6, 0.02, violet);
      cuboid(0.4, 1.7, 0.45, 0.14, 0.12, 0.02, cream);
      for (let i = 0; i < 6; i++) cuboid(0.35 + (i % 2) * 0.1, 1.52 - Math.floor(i / 2) * 0.08, 0.45, 0.06, 0.05, 0.02, gold);
      cuboid(0.4, 1.12, 0.45, 0.05, 0.14, 0.02, gold);
      cuboid(-0.1, 0.52, 0.44, 0.8, 0.26, 0.03, plum);
      cuboid(-0.1, 0.56, 0.46, 0.7, 0.12, 0.03, clay, { pitch: -0.3 });
    },
    trophy() {
      shade(0, 0, 1.6, 0.8);
      block(0, 0, 1.36, 0.3, 0.62, ink);
      block(0, 0, 1.36, 0.1, 0.62, ink, 2);
      cuboid(0, 1.15, -0.27, 1.3, 1.72, 0.05, violet);
      for (const x of [-0.65, 0.65]) for (const z of [-0.27, 0.27]) block(x, z, 0.07, 1.72, 0.07, ink, 0.3);
      for (const y of [0.3, 1.12]) block(0, 0, 1.3, 0.05, 0.56, clay, y);
      const cup = (x, y, h, colour) => {
        drum(x, y, 0, 0.13, 0.13, 0.06, ink, 6);
        drum(x, y + 0.06, 0, 0.04, 0.04, h * 0.45, colour, 5);
        drum(x, y + 0.06 + h * 0.45, 0, 0.07, 0.15, h * 0.55, colour, 7, plum);
      };
      cup(-0.4, 0.35, 0.5, gold);
      cup(0.05, 0.35, 0.66, gold);
      cup(0.42, 0.35, 0.4, pink);
      cup(-0.3, 1.17, 0.56, gold);
      cup(0.3, 1.17, 0.7, cream);
    },
    fountain() {
      shade(0, 0.2, 1.3, 0.6);
      cuboid(0, 0.95, -0.02, 1.2, 1.5, 0.1, green);
      for (const [x, y] of [[-0.3, 0.98], [0.3, 0.72]]) {
        cuboid(x, y, 0.28, 0.54, 0.3, 0.5, [leaf, leaf, cream, ink, leaf, leaf]);
        cuboid(x, y + 0.155, 0.28, 0.4, 0.012, 0.36, teal);
        cuboid(x + 0.16, y + 0.22, 0.14, 0.07, 0.12, 0.07, gold);
        cuboid(x, y - 0.08, 0.535, 0.3, 0.07, 0.012, ink);
      }
      pool(0.25, 0.75, 0.3, pink, 7);
    },
    desk() {
      shade(0.05, 0.1, 1.3, 1.25);
      cuboid(0, 0.74, 0, 0.96, 0.06, 0.66, [clay, clay, orange, ink, clay, clay]);
      cuboid(0, 0.5, 0, 0.8, 0.03, 0.5, ink);
      for (const x of [-0.42, 0.42]) for (const z of [-0.27, 0.27]) block(x, z, 0.045, 0.72, 0.045, cream);
      cuboid(-0.1, 0.8, 0, 0.3, 0.05, 0.22, pink, { yaw: 0.3 });
      // The chair, pulled out a little.
      cuboid(0.08, 0.46, 0.72, 0.46, 0.06, 0.44, teal);
      cuboid(0.08, 0.86, 0.94, 0.46, 0.4, 0.05, teal, { pitch: 0.14 });
      for (const x of [-0.13, 0.29]) for (const z of [0.53, 0.9]) block(x, z, 0.04, z > 0.8 ? 0.7 : 0.44, 0.04, cream);
    },
    backpacks() {
      shade(0, 0.05, 1.4, 0.8);
      ball(-0.28, 0.4, 0, 0.44, violet, { tall: 0.95 });
      cuboid(-0.28, 0.3, 0.36, 0.42, 0.34, 0.14, plum);
      cuboid(-0.28, 0.42, 0.44, 0.3, 0.035, 0.02, gold);
      ball(0.34, 0.33, 0.12, 0.38, teal, { tall: 0.9 });
      cuboid(0.34, 0.26, 0.42, 0.36, 0.28, 0.12, green);
      tube(arc(5, (t) => [-0.28 + Math.cos(t * Math.PI) * 0.16, 0.74 + Math.sin(t * Math.PI) * 0.16, 0]), 0.03, ink, 4);
      tube([[0.62, 0.28, 0.2], [0.82, 0.04, 0.4], [1, 0.03, 0.34]], 0.035, ink, 4);
    },
    wetfloor() {
      pool(0.1, 0.3, 0.62, teal, 8);
      pool(0.36, 0.5, 0.34, teal, 7);
      for (const sz of [-1, 1]) {
        cuboid(0, 0.5, sz * 0.14, 0.52, 1.02, 0.04, gold, { pitch: sz * -0.27 });
        cuboid(0, 0.62, sz * 0.165, 0.3, 0.26, 0.01, pink, { pitch: sz * -0.27 });
        cuboid(0, 0.3, sz * 0.26, 0.4, 0.05, 0.01, ink, { pitch: sz * -0.27 });
      }
      cuboid(0, 1.0, 0, 0.3, 0.07, 0.1, orange);
    },
    bulletin() {
      shade(0, 0.1, 1.9, 0.6);
      for (const x of [-0.86, 0.86]) {
        block(x, 0, 0.07, 2.0, 0.07, clay);
        cuboid(x, 0.05, 0, 0.1, 0.07, 0.6, ink);
      }
      cuboid(0, 1.5, 0, 1.72, 1.0, 0.07, [clay, clay, clay, clay, orange, clay]);
      cuboid(0, 1.5, 0.04, 1.56, 0.84, 0.02, sand);
      cuboid(0, 0.62, 0, 1.66, 0.66, 0.05, cream);
      const notes = [[-0.5, 1.68, cream, 0.1], [-0.12, 1.6, pink, -0.15], [0.3, 1.72, cream, 0.06], [0.55, 1.4, gold, -0.1], [-0.38, 1.33, teal, 0.2], [0.08, 1.3, cream, -0.05]];
      for (const [x, y, c, roll] of notes) cuboid(x, y, 0.06, 0.27, 0.32, 0.012, c, { roll });
      for (const [x, y] of [[-0.5, 1.82], [0.3, 1.86], [0.55, 1.54]]) ball(x, y, 0.08, 0.03, pink, { bands: 2, slices: 4 });
    },
    trash() {
      shade(0, 0.05, 1.1, 0.9);
      drum(0, 0, 0, 0.32, 0.42, 0.86, green, 9, plum);
      drum(0, 0.84, 0, 0.45, 0.45, 0.07, ink, 9, plum);
      cuboid(-0.1, 0.98, 0.05, 0.36, 0.2, 0.3, cream, { yaw: 0.5, roll: 0.3 });
      cuboid(0.16, 0.95, -0.08, 0.28, 0.16, 0.24, sand, { yaw: -0.4, pitch: 0.3 });
      ball(0.08, 1.1, 0.12, 0.13, pink, { bands: 3, slices: 5 });
      ball(-0.55, 0.1, 0.4, 0.11, cream, { bands: 3, slices: 5 });
      cuboid(0.55, 0.04, 0.42, 0.26, 0.05, 0.2, cream, { yaw: 0.7 });
      pool(0.2, 0.52, 0.3, leaf, 7);
    },
    tentacles() {
      shade(0, 0, 1.6, 1.3);
      cuboid(0, 0.05, 0, 1.3, 0.1, 1.05, ink);
      for (let i = -2; i <= 2; i++) cuboid(i * 0.24, 0.105, 0, 0.07, 0.02, 0.9, gold);
      const arm = (x, z, lean, height, curl, r) => {
        const path = arc(9, (t) => {
          const a = t * curl;
          return [x + Math.sin(a) * lean * t * 1.4 + lean * 0.12 * t, height * (t - 0.16 * t * t * (curl > 2 ? 1.6 : 0.4)) + 0.05, z + Math.cos(a * 0.7) * 0.18 * t - (curl > 2 ? Math.sin(a) * 0.2 * t : 0)];
        });
        tube(path, path.map((_, i) => r * (1 - i / 10.5)), leaf, 6);
        for (let i = 1; i < 8; i += 2) ball(path[i][0], path[i][1], path[i][2] + r * (1 - i / 10.5) * 0.9, 0.05, pink, { bands: 2, slices: 4 });
      };
      arm(-0.28, 0.1, -0.5, 2.1, 3.3, 0.2);
      arm(0.3, -0.1, 0.55, 1.75, 2.9, 0.18);
      arm(0, 0.26, 0.25, 1.3, 3.8, 0.15);
      arm(-0.38, -0.25, -0.75, 1.05, 2.4, 0.13);
      arm(0.42, 0.25, 0.8, 0.8, 3.4, 0.11);
    },
    eyes() {
      pool(0, 0, 0.66, pink, 9);
      pool(-0.2, 0.25, 0.4, pink, 7);
      const eyes = [[0, 1.3, 0, 0.24], [-0.42, 0.95, 0.1, 0.2], [0.44, 1.02, 0.05, 0.21], [-0.2, 0.62, 0.3, 0.17], [0.26, 0.56, 0.28, 0.16], [0.62, 0.5, -0.1, 0.15], [-0.62, 0.45, -0.05, 0.15], [0.1, 0.9, -0.3, 0.18]];
      for (const [x, y, z, r] of eyes) {
        tube([[x * 0.2, 0.03, z * 0.2], [x * 0.7, y * 0.5, z * 0.6], [x, y - r * 0.6, z]], [0.07, 0.05, 0.04], ink, 5);
        ball(x, y, z, r, cream, { bands: 4, slices: 8 });
        // Every one of them is looking at the door.
        ball(x + r * 0.5, y + r * 0.08, z + r * 0.55, r * 0.6, pink, { bands: 3, slices: 6 });
        ball(x + r * 0.78, y + r * 0.12, z + r * 0.85, r * 0.3, ink, { bands: 2, slices: 5 });
      }
    },
    roses() {
      pool(0.1, 0.1, 0.6, pink, 8);
      const stem = (x, z, lean, h) => {
        const path = arc(5, (t) => [x + Math.sin(t * 2.2) * lean, h * t, z + Math.sin(t * 3 + x) * 0.12]);
        tube(path, [0.06, 0.05, 0.045, 0.04, 0.04, 0.03], ink, 5);
        for (let i = 1; i < 5; i++) drum(path[i][0] + (i % 2 ? 0.07 : -0.07), path[i][1], path[i][2], 0.04, 0, 0.14, ink, 4);
        const [bx, by, bz] = path[5];
        ball(bx, by + 0.12, bz, 0.25, plum, { bands: 3, slices: 6, tall: 0.85 });
        for (let p = 0; p < 4; p++) cuboid(bx, by + 0.1 + p * 0.03, bz, 0.5 - p * 0.09, 0.09, 0.5 - p * 0.09, p % 2 ? ink : violet, { yaw: p * 0.6, pitch: 0.12 });
        cuboid(bx + 0.2, by - 0.25, bz, 0.26, 0.03, 0.14, ink, { roll: -0.5 });
      };
      stem(-0.3, 0, -0.25, 1.15);
      stem(0.15, -0.1, 0.2, 1.75);
      stem(0.45, 0.2, 0.4, 0.8);
    },
    sun() {
      drum(0, 0.016, 0, 0.62, 0.62, 0.012, ink, 12);
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2, b = a + 0.2, len = i % 2 ? 1.15 : 0.9;
        face([Math.cos(a - 0.16) * 0.58, 0.03, Math.sin(a - 0.16) * 0.58], [Math.cos(a + 0.16) * 0.58, 0.03, Math.sin(a + 0.16) * 0.58], [Math.cos(b) * len, 0.03, Math.sin(b) * len], ink, [0, -1, 0]);
      }
      drum(0, 0.03, 0, 0.46, 0.46, 0.008, gold, 12);
      drum(0, 0.04, 0, 0.4, 0.4, 0.008, plum, 12);
    },
    disco() {
      shade(0, 0, 1.3, 1.2);
      drum(0, 0, 0, 0.42, 0.36, 0.1, ink, 8);
      for (const a of [0.5, 2.6, 4.7]) tube([[0, 0.1, 0], [Math.cos(a) * 0.5, 0.02, Math.sin(a) * 0.5]], 0.035, ink, 4);
      tube([[0, 0.1, 0], [0, 0.72, 0]], 0.045, ink, 5);
      tube(arc(8, (t) => [Math.cos(Math.PI * (1 + t)) * 0.74, 1.42 + Math.sin(Math.PI * (1 + t)) * 0.74, 0]), 0.04, ink, 4);
      const tiles = [cream, teal, cream, plum, sand, pink, cream, teal, violet];
      ball(0, 1.42, 0, 0.6, (b, sl) => tiles[(b * 5 + sl * 2 + (b % 2)) % tiles.length], { bands: 7, slices: 12 });
      tube([[0.5, 1.75, 0.2], [0.75, 0.7, 0.35], [0.5, 0.05, 0.45]], 0.012, cream, 3);
      tube([[-0.45, 1.8, 0.2], [-0.72, 0.9, 0.3], [-0.42, 0.06, 0.4]], 0.012, cream, 3);
      tube([[-0.6, 1.3, 0.25], [0.6, 1.1, 0.32]], 0.01, cream, 3);
    },
    punch() {
      shade(0, 0, 1.6, 1.3);
      drum(0, 0, 0, 0.36, 0.2, 0.16, cream, 9);
      drum(0, 0.16, 0, 0.14, 0.16, 0.2, cream, 7);
      drum(0, 0.36, 0, 0.26, 0.72, 0.42, teal, 11, plum);
      drum(0, 0.76, 0, 0.75, 0.75, 0.07, pink, 11, pink);
      drum(0, 0.835, 0, 0.64, 0.64, 0.01, green, 11);
      for (let i = 0; i < 11; i += 2) { const a = (i + 0.5) / 11 * Math.PI * 2; ball(Math.cos(a) * 0.62, 0.6, Math.sin(a) * 0.62, 0.09, cream, { bands: 2, slices: 5 }); }
      const path = arc(10, (t) => [0.1 + Math.sin(t * 3.4) * 0.5 * t + 0.25 * t, 0.84 + Math.sin(t * 2.7) * 0.72, 0.1 + Math.cos(t * 3) * 0.3 * t]);
      tube(path, path.map((_, i) => 0.15 * (1 - i / 12)), leaf, 6);
      for (let i = 1; i < 9; i += 2) ball(path[i][0], path[i][1] - 0.02, path[i][2] + 0.1 * (1 - i / 12), 0.045, ink, { bands: 2, slices: 4 });
      cuboid(-0.3, 0.86, 0.2, 0.2, 0.03, 0.2, orange, { yaw: 0.6 });
      cuboid(0.2, 0.86, -0.34, 0.16, 0.03, 0.16, gold, { yaw: 0.2 });
    },
    arch() {
      shade(0, 0.1, 3, 0.7);
      const shades = [ink, cream, teal, cream, ink, pink, cream];
      arc(12, (t) => t).forEach((t, i) => {
        const a = Math.PI * t, x = -Math.cos(a) * 1.2, y = 1.05 + Math.sin(a) * 1.25;
        const c = shades[i % shades.length];
        ball(x, y, (i % 2) * 0.12, 0.3, c, { bands: 4, slices: 7, tall: 1.15 });
        if (c === cream) for (const e of [-0.1, 0.1]) ball(x + e, y + 0.04, (i % 2) * 0.12 + 0.26, 0.055, ink, { bands: 2, slices: 4 });
        if (i % 3 === 1) ball(x * 0.86, y - 0.3, 0.22, 0.2, i % 2 ? pink : plum, { bands: 3, slices: 6, tall: 1.15 });
      });
      for (const sx of [-1, 1]) {
        for (const [y, c] of [[0.72, cream], [0.38, ink]]) ball(sx * 1.24, y, 0.05, 0.27, c, { bands: 4, slices: 7, tall: 1.15 });
        tube([[sx * 1.22, 0.3, 0.05], [sx * 1.2, 0.04, 0.05]], 0.015, ink, 3);
        drum(sx * 1.2, 0, 0.05, 0.14, 0.1, 0.1, pink, 6);
      }
    },
    banner() {
      shade(0, 0.05, 3, 0.5);
      for (const sx of [-1, 1]) {
        drum(sx * 1.4, 0, 0, 0.2, 0.14, 0.08, sand, 7);
        tube([[sx * 1.4, 0.08, 0], [sx * 1.4, 1.95, 0]], 0.04, gold, 5);
        ball(sx * 1.4, 2.05, 0, 0.12, cream, { bands: 3, slices: 6 });
      }
      const n = 8, top = (t) => 1.9 - Math.sin(t * Math.PI) * 0.18, low = (t, i) => top(t) - 0.62 - (i % 2 ? 0.12 : 0) + Math.sin(t * 9) * 0.05;
      for (let i = 0; i < n; i++) {
        const a = i / n, b = (i + 1) / n, xa = -1.4 + a * 2.8, xb = -1.4 + b * 2.8;
        const za = Math.sin(a * Math.PI * 3) * 0.06, zb = Math.sin(b * Math.PI * 3) * 0.06;
        for (const side of [0.012, -0.012]) {
          const centre = [(xa + xb) / 2, 1.5, (za + zb) / 2 - side * 8];
          face([xa, top(a), za + side], [xb, top(b), zb + side], [xb, low(b, i + 1), zb + side], cream, centre);
          face([xa, top(a), za + side], [xb, low(b, i + 1), zb + side], [xa, low(a, i), za + side], cream, centre);
        }
        if (i > 0 && i < n - 1 && i !== 4) cuboid((xa + xb) / 2, top((a + b) / 2) - 0.3, (za + zb) / 2 + 0.03, 0.2, 0.3 - (i % 3) * 0.05, 0.012, pink, { roll: (i % 2 ? 1 : -1) * 0.08 });
      }
    },
    jukebox() {
      shade(0, 0, 1.4, 1);
      block(0, 0, 1.1, 0.12, 0.72, ink);
      block(0, 0, 1.0, 1.1, 0.64, [sand, sand, sand, ink, pink, sand], 0.12);
      // The arched top, as a fan of slabs.
      const rim = arc(8, (t) => [Math.cos(Math.PI * t) * 0.5, 1.22 + Math.sin(Math.PI * t) * 0.62]);
      for (let i = 0; i < 8; i++) {
        const [xa, ya] = rim[i], [xb, yb] = rim[i + 1], centre = [0, 1.3, 0];
        k.face([xa, ya, 0.32], [xb, yb, 0.32], [0, 1.22, 0.32], cream, centre);
        k.face([xa, ya, -0.32], [xb, yb, -0.32], [0, 1.22, -0.32], sand, centre);
        k.face([xa, ya, 0.32], [xb, yb, 0.32], [xb, yb, -0.32], sand, centre);
        k.face([xa, ya, 0.32], [xb, yb, -0.32], [xa, ya, -0.32], sand, centre);
      }
      for (const [r, c] of [[0.56, pink], [0.46, teal]]) tube(arc(9, (t) => [Math.cos(Math.PI * t) * r, 1.22 + Math.sin(Math.PI * t) * r * 1.2, 0.34]), 0.045, c, 5);
      for (const sx of [-1, 1]) tube([[sx * 0.56, 0.14, 0.34], [sx * 0.56, 1.22, 0.34]], 0.045, pink, 5);
      cuboid(0, 1.42, 0.335, 0.6, 0.36, 0.02, plum);
      for (let i = -2; i <= 2; i++) cuboid(i * 0.11, 1.42, 0.35, 0.04, 0.3, 0.02, gold, { roll: 0.5 });
      cuboid(0, 1.06, 0.335, 0.74, 0.16, 0.03, ink);
      for (let i = -3; i <= 3; i++) cuboid(i * 0.1, 1.06, 0.355, 0.06, 0.08, 0.02, i % 2 ? cream : gold);
      cuboid(0, 0.58, 0.335, 0.7, 0.66, 0.02, violet);
      for (let i = -2; i <= 2; i++) cuboid(i * 0.13, 0.58, 0.35, 0.03, 0.6, 0.02, gold);
      tube([[0.3, 0.3, 0.36], [0.62, 0.5, 0.5], [0.5, 0.9, 0.4], [0.2, 0.75, 0.36]], [0.05, 0.045, 0.035, 0.02], ink, 5);
    },
    oven() {
      shade(0, 0.05, 1.5, 1.1);
      pool(0.1, 0.62, 0.42, orange, 8);
      block(0, 0, 1.1, 0.95, 0.8, [cream, cream, ink, ink, cream, cream]);
      block(0, -0.34, 1.1, 0.4, 0.1, sand, 0.95);
      for (const [x, z] of [[-0.27, -0.1], [0.27, -0.1], [-0.27, 0.2], [0.27, 0.2]]) drum(x, 0.95, z, 0.15, 0.15, 0.03, plum, 7, gold);
      cuboid(0, 0.48, 0.405, 0.86, 0.62, 0.02, ink);
      cuboid(0, 0.48, 0.42, 0.62, 0.36, 0.02, orange);
      cuboid(0, 0.48, 0.432, 0.4, 0.2, 0.02, pink);
      cuboid(0, 0.84, 0.45, 0.8, 0.045, 0.05, gold);
      for (let i = -2; i <= 2; i++) ball(i * 0.2, 1.18, -0.28, 0.05, i ? ink : pink, { bands: 2, slices: 5 });
    },
    tvcart() {
      shade(0, 0.05, 1.4, 1.1);
      for (const x of [-0.45, 0.45]) for (const z of [-0.3, 0.3]) { block(x, z, 0.05, 1.15, 0.05, ink); ball(x, 0.06, z, 0.07, plum, { bands: 2, slices: 5 }); }
      for (const y of [0.3, 1.12]) block(0, 0, 1.0, 0.05, 0.7, clay, y);
      block(0, 0, 0.6, 0.14, 0.44, plum, 0.35);
      cuboid(0, 0.42, 0.225, 0.36, 0.03, 0.02, gold);
      block(0, 0, 0.94, 0.76, 0.66, ink, 1.17);
      cuboid(-0.08, 1.55, 0.335, 0.66, 0.56, 0.02, cream);
      const fuzz = [teal, ink, cream, pink, sand, ink, cream, teal, plum];
      for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) if ((r * 7 + c * 3) % 4) cuboid(-0.355 + c * 0.11, 1.33 + r * 0.11, 0.35, 0.1, 0.1, 0.012, fuzz[(r * 5 + c * 2) % fuzz.length]);
      for (const y of [1.7, 1.55, 1.4]) ball(0.36, y, 0.34, 0.035, gold, { bands: 2, slices: 4 });
      tube([[0.1, 1.93, 0], [0.42, 2.45, -0.1]], 0.015, ink, 3);
      tube([[-0.1, 1.93, 0], [-0.4, 2.4, -0.1]], 0.015, ink, 3);
      tube([[0.3, 0.4, -0.3], [0.7, 0.05, -0.2], [1.0, 0.03, 0.3], [0.8, 0.03, 0.7]], 0.025, ink, 4);
    },
    filing() {
      shade(0, 0.1, 1.1, 1.1);
      block(0, 0, 0.74, 1.9, 0.7, [green, green, ink, ink, green, green]);
      for (let i = 0; i < 4; i++) {
        const y = 0.28 + i * 0.45, out = i === 2 ? 0.38 : 0;
        if (out) block(0, 0.35 + out / 2, 0.62, 0.36, out, [leaf, leaf, plum, ink, leaf, leaf], y - 0.18);
        cuboid(0, y, 0.36 + out, 0.64, 0.38, 0.02, leaf);
        cuboid(0, y + 0.02, 0.38 + out, 0.24, 0.05, 0.03, gold);
      }
      for (const [x, r] of [[-0.14, 0.2], [0.02, -0.15], [0.16, 0.3]]) cuboid(x, 1.42, 0.56, 0.2, 0.3, 0.02, pink, { roll: r, pitch: 0.2 });
      cuboid(0.3, 0.03, 0.9, 0.22, 0.012, 0.3, pink, { yaw: 0.5 });
      cuboid(-0.2, 0.03, 1.1, 0.22, 0.012, 0.3, pink, { yaw: -0.3 });
      cuboid(0.55, 0.03, 0.6, 0.22, 0.012, 0.3, cream, { yaw: 1.1 });
    },
    plants() {
      shade(0, 0.05, 2.2, 0.9);
      block(0, 0, 1.9, 0.08, 0.62, clay, 0.66);
      for (const x of [-0.85, 0.85]) for (const z of [-0.24, 0.24]) block(x, z, 0.07, 0.66, 0.07, ink);
      block(0, 0, 1.7, 0.05, 0.5, clay, 0.22);
      const pot = (x, y, z, r, c, h) => { drum(x, y, z, r * 0.75, r, r * 1.3, orange, 7, plum); ball(x, y + r * 1.3 + h * 0.45, z, h * 0.55, c, { bands: 3, slices: 6, tall: 1.15 }); };
      pot(-0.68, 0.74, 0, 0.17, leaf, 0.6);
      pot(-0.22, 0.74, 0.05, 0.14, green, 0.42);
      pot(0.25, 0.74, -0.04, 0.19, leaf, 0.75);
      pot(0.7, 0.74, 0.04, 0.15, teal, 0.5);
      pot(-0.4, 0.27, 0, 0.14, green, 0.34);
      tube([[0.25, 1.2, 0.1], [0.5, 0.9, 0.36], [0.44, 0.45, 0.42], [0.6, 0.12, 0.5]], [0.04, 0.035, 0.03, 0.02], leaf, 5);
      ball(0.25, 1.62, 0, 0.12, pink, { bands: 3, slices: 6 });
      drum(1.1, 0, 0.4, 0.13, 0.17, 0.2, orange, 6, plum);
    },
    bench() {
      shade(0, 0.05, 2.1, 0.7);
      cuboid(0, 0.46, 0, 1.9, 0.08, 0.42, clay);
      for (const x of [-0.7, 0.7]) block(x, 0, 0.1, 0.42, 0.36, ink);
      cuboid(-0.45, 0.52, 0, 0.5, 0.04, 0.46, cream);
      cuboid(-0.45, 0.33, 0.23, 0.5, 0.36, 0.03, cream);
      cuboid(-0.45, 0.2, 0.245, 0.5, 0.05, 0.02, pink);
      ball(0.45, 0.7, 0, 0.3, teal, { tall: 0.75, bands: 3, slices: 7 });
      tube(arc(5, (t) => [0.45 + Math.cos(t * Math.PI) * 0.2, 0.88 + Math.sin(t * Math.PI) * 0.14, 0.05]), 0.025, ink, 4);
      cuboid(0.9, 0.05, 0.5, 0.3, 0.1, 0.14, plum, { yaw: 0.5 });
      cuboid(1.0, 0.05, 0.25, 0.3, 0.1, 0.14, plum, { yaw: -0.2 });
    },
    boiler() {
      shade(0, 0.05, 1.8, 1.5);
      pool(0.2, 0.75, 0.4, pink, 7);
      for (const a of [0.6, 2.2, 3.8, 5.4]) block(Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0.12, 0.2, 0.12, ink);
      drum(0, 0.2, 0, 0.62, 0.62, 1.5, clay, 10, orange);
      drum(0, 1.7, 0, 0.62, 0.3, 0.26, orange, 10, clay);
      for (const y of [0.5, 1.4]) drum(0, y, 0, 0.65, 0.65, 0.07, ink, 10);
      cuboid(0, 0.72, 0.6, 0.46, 0.36, 0.06, ink);
      cuboid(0, 0.72, 0.635, 0.32, 0.22, 0.02, pink);
      for (let i = -1; i <= 1; i++) cuboid(i * 0.1, 0.72, 0.65, 0.03, 0.22, 0.02, ink);
      cuboid(0.12, 1.2, 0.62, 0.26, 0.26, 0.04, cream);
      cuboid(0.15, 1.24, 0.645, 0.03, 0.12, 0.02, pink, { roll: -0.7 });
      tube([[0, 1.96, 0], [0, 2.4, 0], [0.5, 2.6, 0], [1.1, 2.6, 0]], 0.09, gold, 6);
      tube([[-0.55, 1.0, 0.1], [-0.95, 1.0, 0.1], [-0.95, 0.1, 0.1]], 0.07, gold, 6);
      drum(-0.95, 1.08, 0.1, 0.16, 0.16, 0.03, pink, 8);
    },
    rack() {
      shade(0, 0.05, 2.3, 0.8);
      for (const x of [-0.95, 0.95]) { tube([[x, 0.05, 0], [x, 1.85, 0]], 0.035, ink, 5); cuboid(x, 0.04, 0, 0.08, 0.06, 0.6, ink); }
      tube([[-0.95, 1.85, 0], [0.95, 1.85, 0]], 0.035, ink, 5);
      const clothes = [[pink, 1.15], [teal, 0.8], [violet, 1.3], [gold, 0.7], [cream, 1.05], [plum, 0.9]];
      clothes.forEach(([c, len], i) => {
        const x = -0.7 + i * 0.26, yaw = (i % 2 ? 1 : -1) * 0.25;
        cuboid(x, 1.74 - len / 2, 0, 0.06, len, 0.46 - (i % 3) * 0.06, c, { yaw });
        cuboid(x, 1.74 - len + 0.04, 0, 0.07, 0.08, 0.5 - (i % 3) * 0.06, i % 2 ? gold : cream, { yaw });
      });
      // A dress form that has been fitted for somebody.
      tube([[1.45, 0.05, 0.2], [1.45, 0.9, 0.2]], 0.03, ink, 4);
      drum(1.45, 0, 0.2, 0.22, 0.16, 0.06, ink, 6);
      drum(1.45, 0.9, 0.2, 0.2, 0.16, 0.3, cream, 7);
      drum(1.45, 1.2, 0.2, 0.16, 0.24, 0.34, cream, 7, sand);
      ball(1.45, 1.62, 0.2, 0.06, gold, { bands: 2, slices: 5 });
    },
    couch() {
      shade(0, 0.05, 2.6, 1.2);
      block(0, 0, 1.9, 0.42, 0.82, violet);
      block(0, -0.34, 1.9, 0.56, 0.2, [violet, violet, plum, ink, violet, violet], 0.42);
      for (const x of [-1.02, 1.02]) block(x, 0, 0.2, 0.66, 0.86, plum);
      cuboid(-0.46, 0.46, 0.06, 0.86, 0.1, 0.62, leaf, { roll: 0.04 });
      cuboid(0.46, 0.44, 0.06, 0.86, 0.1, 0.62, leaf, { roll: -0.07 });
      for (const x of [-0.7, -0.2, 0.3, 0.7]) cuboid(x, 0.5, 0.06, 0.04, 0.012, 0.62, gold);
      cuboid(0.3, 0.62, -0.14, 0.4, 0.34, 0.12, pink, { pitch: -0.3, yaw: 0.2 });
      block(1.55, 0.05, 0.5, 0.55, 0.5, ink);
      block(1.55, 0.05, 0.3, 0.34, 0.3, plum, 0.55);
      drum(1.6, 0.6, 0.2, 0.09, 0.11, 0.16, gold, 6, clay);
      drum(1.38, 0.55, 0.22, 0.06, 0.07, 0.11, cream, 6, clay);
    },
    stack() {
      shade(0, 0.05, 1.7, 1.5);
      for (let i = 0; i < 4; i++) {
        const yaw = i * 0.55 + 0.1, y = 0.72 + i * 0.62, lean = i * 0.05;
        cuboid(lean, y, 0, 0.92, 0.06, 0.62, [clay, clay, i % 2 ? orange : sand, ink, clay, clay], { yaw, roll: i * 0.03 });
        for (const [lx, lz] of [[-0.4, -0.25], [0.4, -0.25], [-0.4, 0.25], [0.4, 0.25]]) {
          const c = Math.cos(yaw), n = Math.sin(yaw);
          block(lean + lx * c + lz * n, -lx * n + lz * c, 0.04, 0.58, 0.04, cream, y - 0.6);
        }
      }
      cuboid(0.25, 2.92, 0, 0.44, 0.05, 0.42, teal, { roll: 0.35, yaw: 0.4 });
      cuboid(0.47, 3.12, -0.08, 0.05, 0.4, 0.42, teal, { roll: 0.35, yaw: 0.4 });
      cuboid(0.8, 0.03, 0.7, 0.3, 0.012, 0.22, cream, { yaw: 0.4 });
    },
    dj() {
      shade(0, 0.05, 4, 1.2);
      block(0, 0, 2.2, 0.95, 0.75, [plum, plum, ink, ink, plum, plum]);
      for (let i = -3; i <= 3; i++) cuboid(i * 0.3, 0.5, 0.385, 0.1, 0.7, 0.02, i % 2 ? pink : gold, { roll: 0.25 });
      for (const x of [-0.6, 0.6]) { drum(x, 0.95, 0, 0.3, 0.3, 0.05, ink, 10, plum); drum(x, 1.0, 0, 0.1, 0.1, 0.02, gold, 8); cuboid(x + 0.26, 1.03, -0.14, 0.04, 0.03, 0.34, cream, { yaw: 0.4 }); }
      block(0, 0, 0.4, 0.1, 0.5, violet, 0.95);
      for (let i = 0; i < 4; i++) ball(-0.1 + (i % 2) * 0.2, 1.08, -0.1 + Math.floor(i / 2) * 0.2, 0.04, i % 2 ? pink : gold, { bands: 2, slices: 4 });
      for (const sx of [-1, 1]) {
        block(sx * 1.6, 0, 0.72, 1.6, 0.62, ink);
        ball(sx * 1.6, 1.1, 0.27, 0.27, clay, { bands: 4, slices: 8, tall: 1 });
        ball(sx * 1.6, 1.1, 0.42, 0.1, plum, { bands: 2, slices: 6 });
        ball(sx * 1.6, 0.48, 0.25, 0.2, clay, { bands: 3, slices: 7 });
        cuboid(sx * 1.6, 1.52, 0.315, 0.3, 0.06, 0.02, gold);
      }
    },
    // Darkroom bench: three trays, a safelight, prints pegged on a line.
    trays() {
      shade(0, 0.05, 2.5, 1.1);
      block(0, 0, 2.1, 0.08, 0.8, ink, 0.82);
      for (const [x, z] of [[-0.95, -0.32], [0.95, -0.32], [-0.95, 0.32], [0.95, 0.32]]) block(x, z, 0.09, 0.82, 0.09, ink);
      block(0, 0, 1.9, 0.05, 0.6, plum, 0.3);
      [pink, teal, gold].forEach((c, i) => {
        const x = (i - 1) * 0.64;
        block(x, 0.02, 0.5, 0.09, 0.56, cream, 0.9);
        cuboid(x, 0.992, 0.02, 0.42, 0.01, 0.48, c);
        if (i === 1) cuboid(x + 0.03, 1.0, 0.04, 0.24, 0.01, 0.3, cream, { yaw: 0.2 });
      });
      block(-0.98, -0.3, 0.05, 0.85, 0.05, ink, 0.9);
      block(0.98, -0.3, 0.05, 0.85, 0.05, ink, 0.9);
      cuboid(0, 1.72, -0.3, 1.96, 0.02, 0.02, ink);
      [[-0.66, 0.1, cream], [-0.28, -0.12, pink], [0.14, 0.08, cream], [0.56, -0.1, violet]].forEach(([x, r, c]) => {
        cuboid(x, 1.52, -0.3, 0.26, 0.34, 0.015, c, { roll: r });
        cuboid(x, 1.7, -0.29, 0.05, 0.07, 0.03, gold);
      });
      drum(0.86, 0.9, -0.22, 0.1, 0.1, 0.05, ink, 7);
      tube([[0.86, 0.95, -0.22], [0.86, 1.25, -0.22], [0.74, 1.38, -0.1]], 0.025, ink, 5);
      drum(0.7, 1.3, -0.06, 0.16, 0.07, 0.14, pink, 7, pink);
    },
    // Chemistry stores: a shelf unit of flasks, two of them not right.
    shelf() {
      shade(0, 0.1, 1.9, 0.9);
      for (const x of [-0.8, 0.8]) block(x, 0, 0.07, 2.05, 0.46, ink);
      cuboid(0, 1.0, -0.2, 1.6, 2.0, 0.04, plum);
      const liquids = [teal, pink, gold, leaf, violet, orange];
      for (let row = 0; row < 4; row++) {
        const y = 0.12 + row * 0.5;
        block(0, 0, 1.66, 0.05, 0.46, clay, y);
        for (let col = 0; col < 5; col++) {
          const x = -0.6 + col * 0.3, c = liquids[(row * 2 + col * 3) % liquids.length], odd = (row + col) % 3 === 0;
          if (row === 1 && col === 3) continue;
          if (odd) { drum(x, y + 0.05, 0, 0.11, 0.035, 0.24, c, 7); drum(x, y + 0.29, 0, 0.035, 0.045, 0.1, cream, 6); }
          else { drum(x, y + 0.05, 0, 0.075, 0.075, 0.22, c, 7, cream); drum(x, y + 0.27, 0, 0.05, 0.05, 0.03, ink, 6); }
        }
      }
      // The one that fell, and what it is doing to the floor.
      pool(0.5, 0.62, 0.34, pink, 9);
      pool(0.72, 0.5, 0.16, gold, 7);
      drum(0.36, 0.03, 0.66, 0.075, 0.075, 0.2, cream, 7);
      ball(0.52, 0.12, 0.6, 0.07, pink, { bands: 2, slices: 5 });
      ball(0.66, 0.2, 0.5, 0.045, gold, { bands: 2, slices: 5 });
    },
    // Hall of Fame: one lit plinth and a cup nobody was awarded.
    plinth() {
      shade(0, 0.05, 1.5, 1.1);
      drum(0, 0, 0, 0.62, 0.56, 0.14, ink, 8);
      drum(0, 0.14, 0, 0.46, 0.42, 0.72, [violet, plum][0], 8, plum);
      drum(0, 0.86, 0, 0.54, 0.54, 0.08, ink, 8, clay);
      cuboid(0, 0.52, 0.43, 0.42, 0.16, 0.02, gold);
      drum(0, 0.94, 0, 0.2, 0.2, 0.06, ink, 7);
      drum(0, 1.0, 0, 0.06, 0.06, 0.26, gold, 6);
      drum(0, 1.26, 0, 0.1, 0.3, 0.44, gold, 9, plum);
      for (const sx of [-1, 1]) tube([[sx * 0.24, 1.6, 0], [sx * 0.44, 1.56, 0], [sx * 0.46, 1.38, 0], [sx * 0.2, 1.32, 0]], 0.03, gold, 5);
      for (const [x, z, c, r] of [[0.7, 0.5, pink, 0.4], [-0.66, 0.56, cream, -0.3], [0.3, 0.8, teal, 1]]) cuboid(x, 0.03, z, 0.26, 0.012, 0.09, c, { yaw: r });
      ball(-0.5, 0.1, 0.78, 0.09, pink, { bands: 2, slices: 5 });
    },
    // The auditorium's stage, drawn for a room three cells wide with its
    // back to the north wall: two platforms either side of a carpeted aisle
    // that runs out from the door behind the curtain, thrones for a prom
    // court on one side and the band's gear on the other.
    stage() {
      const top = 0.7, deep = 3.8, half = 11.4, gap = 2.0;
      for (const sx of [-1, 1]) {
        const mid = sx * (half + gap) / 2, wide = half - gap;
        block(mid, 0.2 + deep / 2, wide, top, deep, [plum, plum, clay, plum, violet, plum]);
        cuboid(mid, top - 0.03, 0.2 + deep + 0.02, wide, 0.09, 0.07, gold);
        cuboid(mid, top + 0.012, 0.2 + deep / 2, wide - 0.5, 0.02, deep - 0.5, sand);
        // Footlights along the lip.
        for (let i = 0; i < 6; i++) {
          const x = sx * (gap + 0.9 + i * 1.6);
          drum(x, top, 0.2 + deep - 0.3, 0.17, 0.22, 0.16, ink, 6, i % 2 ? gold : cream);
        }
        // Two steps down into the aisle.
        block(sx * (gap - 0.32), 2.5, 0.64, 0.47, 1.7, [clay, clay, sand, clay, clay, clay]);
        block(sx * (gap - 0.86), 2.5, 0.46, 0.23, 1.7, [clay, clay, sand, clay, clay, clay]);
        // The house curtain, closed across the back of each platform in
        // heavy folds, and drawn back in a swag beside the door.
        for (let k = 0; k < 21; k++) drum(sx * (gap + 0.45 + k * 0.44), top, 0.34, 0.25, 0.22, 1.95, k % 3 === 1 ? violet : k % 3 ? orange : pink, 6);
        for (let k = 0; k < 3; k++) drum(sx * (gap + 0.2 + k * 0.36), top, 0.62, 0.26 - k * 0.03, 0.18, 1.95, k % 2 ? pink : violet, 6);
        ball(sx * (gap + 0.9), top + 0.9, 0.62, 0.17, gold, { bands: 3, slices: 6 });
        tube([[sx * (gap + 0.9), top + 0.9, 0.62], [sx * (gap + 0.5), top + 0.55, 0.9], [sx * (gap + 0.55), top + 0.2, 0.95]], [0.05, 0.04, 0.06], gold, 5);
      }
      // The valance: scallops in two colours with a gold fringe, and the crest over the door.
      cuboid(0, 2.5, 0.5, half * 2, 0.3, 0.8, plum);
      for (let i = -10; i <= 10; i++) {
        if (i === 0) continue;
        cuboid(i * 1.08, 2.2, 0.72, 1.08, 0.36, 0.4, i % 2 ? violet : pink);
        cuboid(i * 1.08, 1.99, 0.74, 1.08, 0.07, 0.38, gold);
      }
      cuboid(0, 2.25, 0.86, 1.0, 1.0, 0.1, gold, { roll: Math.PI / 4 });
      cuboid(0, 2.25, 0.92, 0.72, 0.72, 0.06, pink, { roll: Math.PI / 4 });
      ball(0, 2.25, 0.98, 0.16, cream, { bands: 3, slices: 6 });
      // The runner from the door out onto the floor.
      cuboid(0, 0.022, 4.6, 2.0, 0.02, 9.6, gold);
      cuboid(0, 0.034, 4.6, 1.7, 0.02, 9.6, pink);
      // Stage right: two thrones nobody has been crowned into, and a lectern.
      for (const [x, c] of [[-8.9, pink], [-7.3, violet]]) {
        block(x, 1.3, 0.9, 0.5, 0.8, [plum, plum, c, plum, plum, plum], top);
        cuboid(x, top + 1.25, 0.95, 0.9, 1.6, 0.14, c);
        cuboid(x, top + 2.1, 0.95, 1.06, 0.14, 0.18, gold);
        for (const s of [-1, 1]) { ball(x + s * 0.5, top + 2.22, 0.95, 0.1, gold, { bands: 2, slices: 5 }); cuboid(x + s * 0.45, top + 0.62, 1.3, 0.1, 0.24, 0.8, gold); }
      }
      block(-4.6, 2.6, 0.7, 1.05, 0.5, [violet, violet, plum, violet, violet, violet], top);
      cuboid(-4.6, top + 1.1, 2.6, 0.8, 0.06, 0.6, clay, { pitch: -0.3 });
      tube([[-4.6, top + 1.1, 2.75], [-4.6, top + 1.5, 2.85], [-4.75, top + 1.62, 3.0]], 0.025, ink, 5);
      ball(-4.78, top + 1.64, 3.04, 0.07, ink, { bands: 2, slices: 5 });
      // Stage left: the band's gear, set up for a song that never ended.
      block(9.9, 1.2, 1.1, 1.5, 0.9, ink, top);
      for (const y of [0.42, 1.08]) drum(9.9, top + y - 0.02, 1.7, 0.01, 0.32, 0.04, plum, 8, clay);
      block(8.5, 1.1, 0.9, 0.9, 0.8, ink, top);
      ball(6.6, top + 0.42, 1.5, 0.44, (b, sl) => (sl % 2 ? pink : cream), { bands: 3, slices: 8 });
      drum(5.7, top + 0.5, 2.3, 0.26, 0.26, 0.22, cream, 8, sand);
      tube([[5.7, top, 2.3], [5.7, top + 0.5, 2.3]], 0.03, ink, 4);
      drum(7.4, top + 0.56, 2.4, 0.22, 0.22, 0.2, teal, 8, sand);
      tube([[7.4, top, 2.4], [7.4, top + 0.56, 2.4]], 0.03, ink, 4);
      for (const [x, z, y] of [[5.2, 1.3, 1.25], [7.9, 1.2, 1.4]]) { tube([[x, top, z], [x, top + y, z]], 0.025, ink, 4); drum(x, top + y, z, 0.36, 0.3, 0.03, gold, 9); }
      tube([[3.7, top, 2.9], [3.7, top + 1.45, 2.9], [3.82, top + 1.52, 3.05]], 0.025, ink, 5);
      ball(3.85, top + 1.54, 3.09, 0.07, ink, { bands: 2, slices: 5 });
      block(3.7, 2.9, 0.5, 0.03, 0.5, ink, top);
    },
    // A block of folding seats pushed back against the wall.
    seats() {
      shade(0, 0.3, 4.2, 2.2);
      for (let row = 0; row < 2; row++) for (let i = 0; i < 5; i++) {
        const x = (i - 2) * 0.78, z = row * 0.95, c = (i + row) % 2 ? pink : violet, down = !(row === 1 && i === 3);
        cuboid(x, 0.62, z - 0.2, 0.62, 0.72, 0.08, c);
        if (down) cuboid(x, 0.44, z + 0.08, 0.6, 0.08, 0.5, c); else cuboid(x, 0.66, z - 0.12, 0.6, 0.5, 0.08, c);
        for (const s of [-1, 1]) cuboid(x + s * 0.33, 0.3, z, 0.05, 0.6, 0.5, ink);
        cuboid(x, 0.99, z - 0.2, 0.66, 0.06, 0.1, gold);
      }
      cuboid(1.2, 0.03, 1.5, 0.3, 0.012, 0.1, cream, { yaw: 0.5 });
      ball(-1.4, 0.1, 1.45, 0.09, pink, { bands: 2, slices: 5 });
    },
    // A follow spot on a tripod, and the pool of light it has been holding for thirty years.
    spot() {
      shade(0, 0, 1.3, 1.0);
      for (const a of [0, 2.1, 4.2]) tube([[Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55], [0, 1.2, 0]], 0.035, ink, 4);
      tube([[0, 1.2, 0], [0, 1.6, 0]], 0.05, ink, 5);
      cuboid(0, 1.82, 0.1, 0.5, 0.5, 1.0, [plum, plum, violet, ink, plum, plum], { pitch: 0.38 });
      cuboid(0, 1.63, 0.56, 0.42, 0.42, 0.06, gold, { pitch: 0.38 });
      cuboid(0, 1.6, 0.6, 0.3, 0.3, 0.04, cream, { pitch: 0.38 });
      pool(0, 3.6, 1.5, cream, 12);
      pool(0, 3.6, 1.15, gold, 12);
    },
    // The crown, on a cushion, on a stand at the foot of the stage.
    crown() {
      shade(0, 0, 1.2, 1.0);
      drum(0, 0, 0, 0.36, 0.28, 0.14, plum, 8);
      drum(0, 0.14, 0, 0.12, 0.12, 0.74, gold, 6);
      drum(0, 0.88, 0, 0.36, 0.4, 0.06, plum, 8, plum);
      cuboid(0, 1.02, 0, 0.62, 0.16, 0.62, pink, { yaw: 0.4 });
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) ball(sx * 0.3, 1.0, sz * 0.3, 0.06, gold, { bands: 2, slices: 4 });
      drum(0, 1.1, 0, 0.24, 0.26, 0.12, gold, 9, plum);
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; drum(Math.cos(a) * 0.24, 1.22, Math.sin(a) * 0.24, 0.07, 0.0, 0.2, gold, 4); ball(Math.cos(a) * 0.24, 1.44, Math.sin(a) * 0.24, 0.035, i % 2 ? pink : teal, { bands: 2, slices: 4 }); }
    },
  };
}

// Where things stand, by room: [prop, u, v, turn in quarter-turns, scale].
// u and v run 0 to 1 across the floor; a turn of 1 faces the prop east.
// Two or three to a room, put where somebody would have left them: the
// machines against a wall, the bins in corners, the bags by a table, and the
// things that grew here wherever they found a drain or a dark spot.
export const dressing = {
  lobby: [['vending', 0.73, 0.055, 0], ['backpacks', 0.27, 0.66, 0.6, 0.9], ['banner', 0.8, 0.84, -0.45, 0.8]],
  hall: [['lockers', 0.5, 0.045, 0, 1.15], ['fountain', 0.9, 0.035, 0], ['wetfloor', 0.66, 0.6, 0.3]],
  math: [['bulletin', 0.045, 0.52, 1], ['backpacks', 0.52, 0.6, 0.3, 0.85], ['eyes', 0.9, 0.9, 0, 0.9]],
  english: [['desk', 0.52, 0.52, 0.25], ['trash', 0.92, 0.1, 0], ['sun', 0.5, 0.86, 0.1, 0.85]],
  science: [['tentacles', 0.1, 0.9, 0.2, 0.85], ['backpacks', 0.54, 0.5, 2.3, 0.85], ['trash', 0.92, 0.9, 0]],
  art: [['bulletin', 0.045, 0.5, 1], ['sun', 0.5, 0.52, 0.3], ['roses', 0.9, 0.88, 0, 1]],
  nurse: [['roses', 0.44, 0.34, 0, 0.9], ['trash', 0.9, 0.1, 0], ['wetfloor', 0.62, 0.72, -0.4]],
  shop: [['trash', 0.88, 0.86, 0], ['backpacks', 0.3, 0.84, 0.5], ['sun', 0.6, 0.56, 0.2, 0.8]],
  library: [['desk', 0.76, 0.56, -0.3], ['backpacks', 0.3, 0.82, 0.7, 0.9], ['sun', 0.56, 0.84, 0, 0.9]],
  cafe: [['vending', 0.5, 0.05, 0], ['punch', 0.5, 0.52, 0.2], ['trash', 0.93, 0.9, 0]],
  auditorium: [['arch', 0.5, 0.5, 0, 1.3], ['jukebox', 0.1, 0.82, 0.5, 1.1], ['disco', 0.88, 0.8, 0, 1.05]],
  bell: [['sun', 0.5, 0.6, 0, 1.2], ['roses', 0.14, 0.86, 0, 1]],
  security: [['bulletin', 0.045, 0.56, 1], ['eyes', 0.88, 0.86, 0, 0.85], ['trash', 0.12, 0.9, 0]],
  utility: [['wetfloor', 0.42, 0.6, 0.35], ['trash', 0.86, 0.82, 0], ['tentacles', 0.14, 0.86, 0.3, 0.75]],
  courtyard: [['roses', 0.76, 0.7, 0, 1.2], ['tentacles', 0.28, 0.56, 0.4, 0.9], ['trash', 0.1, 0.88, 0]],
  music: [['jukebox', 0.94, 0.5, 3, 1.1], ['disco', 0.2, 0.84, 0, 0.95]],
  council: [['trophy', 0.5, 0.05, 0], ['bulletin', 0.045, 0.6, 1], ['eyes', 0.88, 0.86, 0, 0.85]],
  gym: [['trophy', 0.04, 0.3, 1], ['arch', 0.5, 0.07, 0, 1.3], ['backpacks', 0.1, 0.88, 0.4]],
  pool: [['lockers', 0.28, 0.035, 0], ['tentacles', 0.5, 0.5, 0.3, 1.1], ['wetfloor', 0.1, 0.56, 0.5]],
  homeec: [['oven', 0.05, 0.5, 1], ['trash', 0.92, 0.9, 0], ['backpacks', 0.5, 0.56, 0.4, 0.85]],
  av: [['tvcart', 0.52, 0.62, 0.2], ['eyes', 0.88, 0.86, 0, 0.8]],
  office: [['filing', 0.05, 0.62, 1], ['bulletin', 0.955, 0.5, 3], ['trash', 0.86, 0.9, 0]],
  greenhouse: [['plants', 0.5, 0.6, 0.1], ['roses', 0.84, 0.84, 0, 1.1], ['tentacles', 0.14, 0.84, 0.2, 0.8]],
  lockers: [['lockers', 0.3, 0.035, 0], ['bench', 0.5, 0.86, 0.05], ['wetfloor', 0.84, 0.3, 0.4]],
  boiler: [['boiler', 0.74, 0.62, 0.15, 0.9], ['tentacles', 0.16, 0.86, 0.3, 0.75]],
  drama: [['rack', 0.56, 0.74, 0.1], ['disco', 0.14, 0.84, 0, 0.9]],
  detention: [['stack', 0.52, 0.54, 0.2, 0.85], ['bulletin', 0.045, 0.5, 1], ['eyes', 0.9, 0.9, 0, 0.85]],
  lounge: [['couch', 0.62, 0.74, 2.1], ['vending', 0.8, 0.055, 0], ['trash', 0.1, 0.9, 0]],
  coat: [['rack', 0.5, 0.6, 0.1, 0.9], ['backpacks', 0.2, 0.84, 0.5]],
  dance: [['dj', 0.5, 0.05, 0, 1.15], ['arch', 0.5, 0.34, 0, 1.6], ['punch', 0.12, 0.82, 0.3, 1.2]],
  darkroom: [['trays', 0.5, 0.56, 0.1], ['bulletin', 0.045, 0.5, 1], ['eyes', 0.88, 0.88, 0, 0.75]],
  chem: [['shelf', 0.95, 0.5, 3], ['wetfloor', 0.5, 0.64, 0.4], ['tentacles', 0.14, 0.86, 0.3, 0.7]],
  fame: [['plinth', 0.5, 0.52, 0.1], ['trophy', 0.25, 0.05, 0], ['banner', 0.82, 0.86, -0.4, 0.8]],
  wings: [['rack', 0.3, 0.26, 0.2, 0.9], ['spot', 0.74, 0.3, 1.2, 0.75], ['backpacks', 0.24, 0.8, 0.5, 0.8]],
  house: [['stage', 0.5, 0.012, 0], ['seats', 0.07, 0.42, 1], ['seats', 0.07, 0.64, 1], ['crown', 0.3, 0.3, 0.15], ['punch', 0.9, 0.5, 3, 1.1], ['spot', 0.86, 0.9, 2.45]],
};
// Built for one room and one wall: never moved out of a doorway's way.
const fixed = new Set(['stage']);
export const dressed = (id) => !!dressing[id];

// Called by the room builder with its triangle sink and the room's size.
// A prop never stands in a doorway: if a door is too close it crosses to the
// matching spot on the other side of the room.
// Where each of a room's props ends up, in floor units around its centre:
// [prop, x, z, turn, scale]. The room builder draws from this, and the stage
// asks it where to hang a marker.
export function placed(room, W, D) {
  const list = dressing[room.id];
  if (!list) return [];
  const doors = Object.entries(room.exits ?? {}).map(([dir, d]) => {
    const o = d.offset - 0.5;
    return { n: [o * W, -D / 2], s: [o * W, D / 2], w: [-W / 2, o * D], e: [W / 2, o * D] }[dir[0]];
  });
  const clear = (x, z, reach) => doors.every(([dx, dz]) => Math.hypot(x - dx, z - dz) > reach);
  return list.map(([name, u, v, turn = 0, scale = 1]) => {
    if (fixed.has(name)) return [name, (u - 0.5) * W, (v - 0.5) * D, turn, scale, u, v];
    const reach = 1.5 + scale * 0.5;
    const onWall = v < 0.12 || u < 0.12 || u > 0.88;
    const tries = v < 0.12 ? [[u, v, turn], [1 - u, v, turn], [u < 0.5 ? u + 0.2 : u - 0.2, v, turn]]
      : u < 0.12 || u > 0.88 ? [[u, v, turn], [u, 1 - v, turn], [u, v < 0.5 ? v + 0.22 : v - 0.22, turn]]
        : [[u, v, turn], [1 - u, v, -turn], [u, 1 - v, turn]];
    const [pu, pv, pt] = tries.find(([a, b]) => clear((a - 0.5) * W, (b - 0.5) * D, onWall ? reach : reach * 0.8)) ?? tries[0];
    return [name, (pu - 0.5) * W, (pv - 0.5) * D, pt, scale, pu, pv];
  });
}
export function dress(room, tri, W, D) {
  if (!dressing[room.id]) return;
  const k = kit(tri), props = library(k);
  for (const [name, x, z, turn, scale] of placed(room, W, D)) k.at(x, z, turn * Math.PI / 2, scale, props[name]);
}
