// Check every texel in the transparent gutter around an isolated cutout.
// Supply integer pixel edges [left, top, right, bottom], right/bottom exclusive.
export function checkGutter(
  [width, height],
  [left, top, right, bottom],
  alpha,
  padding = 1,
  threshold = 0.38
) {
  if (
    ![width, height, left, top, right, bottom, padding].every(Number.isSafeInteger) ||
    padding < 1 ||
    left < 0 ||
    top < 0 ||
    right > width ||
    bottom > height ||
    left + 2 * padding >= right ||
    top + 2 * padding >= bottom ||
    !(threshold > 0 && threshold <= 1)
  )
    throw Error('Invalid gutter bounds');
  const check = (x, y) => {
    const a = alpha((x + 0.5) / width, (y + 0.5) / height);
    if (!(a >= 0 && a < threshold)) throw Error('Cutout touches gutter at ' + [x, y]);
  };
  for (let n = 0; n < padding; n++) {
    for (let x = left; x < right; x++) {
      check(x, top + n);
      check(x, bottom - 1 - n);
    }
    for (let y = top + padding; y < bottom - padding; y++) {
      check(left + n, y);
      check(right - 1 - n, y);
    }
  }
}

// Check triangle geometry and regular barycentric samples in UV space.
// alpha(u,v) returns coverage in [0,1]. Use solid=true only for opaque receivers.
export function inspect(
  { position: p, uv, index },
  { alpha, solid = false, steps = 16, threshold = 0.4 } = {}
) {
  if (!Number.isSafeInteger(steps) || steps <= 0) throw Error('Expected a positive integer sample count');
  if (!Number.isFinite(threshold) || threshold <= 0 || threshold > 1) throw Error('Invalid alpha threshold');
  if (solid && typeof alpha !== 'function') throw Error('Solid checks require alpha samples');
  if (
    !p.length ||
    p.length % 3 ||
    uv.length * 3 !== p.length * 2 ||
    !index.length ||
    index.length % 3 ||
    !p.every(Number.isFinite) ||
    !uv.every((v) => Number.isFinite(v) && v >= 0 && v <= 1) ||
    !index.every((i) => Number.isInteger(i) && i >= 0 && 3 * i < p.length)
  )
    throw Error('Invalid vertex or texture bounds');
  let tested = 0,
    empty = 0,
    area = 0,
    texels = 0;
  const diff = (arr, i, j, n) => Array.from({ length: n }, (_, k) => arr[i * n + k] - arr[j * n + k]);
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = index.slice(i, i + 3);
    const [x, y, z] = diff(p, b, a, 3),
      [l, m, n] = diff(p, c, a, 3);
    const [s, t] = diff(uv, b, a, 2),
      [u, v] = diff(uv, c, a, 2);
    const space = Math.hypot(y * n - z * m, z * l - x * n, x * m - y * l),
      tex = Math.abs(s * v - t * u);
    if (space < 1e-9 || tex < 1e-12) throw Error('Degenerate triangle at ' + i / 3);
    area += space / 2;
    texels += tex / 2;
    if (alpha)
      for (let j = 0; j <= steps; j++)
        for (let k = 0; k <= steps - j; k++) {
          const coverage = alpha(
            uv[a * 2] + (j * s + k * u) / steps,
            uv[a * 2 + 1] + (j * t + k * v) / steps
          );
          if (!Number.isFinite(coverage) || coverage < 0 || coverage > 1) throw Error('Invalid alpha sample');
          if (coverage < threshold) empty++;
          tested++;
        }
  }
  if (solid && empty) throw Error(empty + ' transparent samples on a solid receiver');
  return { triangles: index.length / 3, area, uvArea: texels, tested, empty };
}
