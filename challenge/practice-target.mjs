import * as T from '../isometric/three.mjs';
import { shadow } from '../isometric/sprites.mjs';

// A stitched sack on a wooden stand. Bake the light into each facet to
// match the room art and keep the whole target on one floor pivot.
export function practiceTarget() {
  const group = new T.Group();
  const positions = [],
    colors = [];
  const ink = 0x301728,
    wood = 0x925040,
    straw = 0xe6aa64,
    red = 0xd63253,
    cream = 0xffdfa4;
  function triangle(a, b, c, color, light) {
    const tint = new T.Color(color).multiplyScalar(light);
    positions.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) colors.push(tint.r, tint.g, tint.b);
  }
  // Each ring specifies height, radius and an optional horizontal shift.
  function form(profile, color, depth = 1, steps = 12, arm = 0) {
    const point = ([y, r, dx = 0], angle) => {
      const x = dx + r * Math.cos(angle),
        z = r * depth * Math.sin(angle);
      return arm ? [arm * y, 1.4 + y * 0.1 + x, z] : [x, y, z];
    };
    for (let i = 0; i < steps; i++) {
      const a = (i * 2 * Math.PI) / steps,
        b = ((i + 1) * 2 * Math.PI) / steps;
      for (let j = 1; j < profile.length; j++) {
        const low = profile[j - 1],
          high = profile[j];
        const light = high[0] === low[0] ? 1 : 0.36 + 0.58 * Math.max(0, Math.sin((a + b) / 2 - 0.62));
        const p = point(low, a),
          q = point(low, b),
          s = point(high, a),
          t = point(high, b);
        triangle(p, q, t, color, light);
        triangle(p, t, s, color, light);
      }
    }
  }
  form(
    [
      [0, 0.62],
      [0.12, 0.62],
      [0.16, 0.51],
      [0.16, 0],
    ],
    ink,
  );
  form(
    [
      [0.1, 0.55],
      [0.22, 0.5],
      [0.22, 0],
    ],
    wood,
  );
  form(
    [
      [0.2, 0.12],
      [1.85, 0.12],
    ],
    wood,
  );
  for (const y of [0.26, 0.57, 1.72])
    form(
      [
        [y, 0.15],
        [y + 0.07, 0.15],
      ],
      ink,
    );
  form(
    [
      [0.64, 0.23],
      [0.75, 0.39],
      [1.48, 0.48],
      [1.62, 0.29],
      [1.65, 0],
    ],
    straw,
    0.73,
  );
  form(
    [
      [1.66, 0.21],
      [1.77, 0.34],
      [2.18, 0.38],
      [2.31, 0.25],
      [2.34, 0],
    ],
    straw,
    0.86,
  );
  form(
    [
      [1.53, 0.42],
      [1.65, 0.39],
      [1.69, 0.22],
    ],
    red,
    0.8,
  );
  for (const sign of [-1, 1]) {
    form(
      [
        [0.23, 0.105],
        [1.02, 0.105],
        [1.02, 0],
      ],
      wood,
      1,
      8,
      sign,
    );
    form(
      [
        [0.72, 0.115],
        [0.8, 0.115],
      ],
      ink,
      1,
      8,
      sign,
    );
    form(
      [
        [0.8, 0.125],
        [0.96, 0.125],
      ],
      straw,
      1,
      8,
      sign,
    );
    form(
      [
        [2.14, 0.12, 0.25 * sign],
        [2.32, 0.09, 0.41 * sign],
        [2.51, 0, 0.44 * sign],
      ],
      red,
      1,
      8,
    );
    for (const slope of [-1, 1]) {
      const x = sign * 0.13;
      const p = (dx, dy) => [x + dx, 2.04 + dx * slope + dy, 0.306 - sign * dx * 0.28];
      triangle(p(-0.077, 0.03), p(0.077, 0.03), p(0.077, -0.03), ink, 1);
      triangle(p(-0.077, 0.03), p(-0.077, -0.03), p(0.077, -0.03), ink, 1);
    }
  }
  for (const [i, color] of [ink, cream, red, cream, red].entries()) {
    const radius = [0.45, 0.403, 0.325, 0.224, 0.115][i],
      z = 0.36 + 0.008 * i;
    const rim = (a) => [radius * Math.cos(a), 1.145 + radius * Math.sin(a), z];
    for (let j = 0; j < 24; j++)
      triangle([0, 1.145, z], rim((j * Math.PI) / 12), rim(((j + 1) * Math.PI) / 12), color, 1);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const body = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: 2 }));
  body.rotation.y = Math.PI / 4;
  group.add(shadow(0.82), body);
  return group;
}
