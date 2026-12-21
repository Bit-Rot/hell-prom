// Fit an isolated drawing to a plane or a folded strip. Pass a world-space
// mapping (horizontal fraction, downward fraction, depth) => [x,y,z].
export function cutout(
  crop,
  point,
  {
    mirror = false,
    profile = [
      [0, 0],
      [1, 0],
    ],
    bands = [crop],
  } = {}
) {
  const [l, t, r, b] = crop;
  if (![l, t, r, b].every(Number.isFinite) || r <= l || b <= t) throw Error('Invalid crop');
  if (
    profile.length < 2 ||
    profile[0][0] !== 0 ||
    profile.at(-1)[0] !== 1 ||
    profile.some(([u, d], i) => !Number.isFinite(d) || !Number.isFinite(u) || (i && u <= profile[i - 1][0]))
  )
    throw Error('Expected increasing profile from 0 to 1');
  if (
    !bands.length ||
    bands.some(
      ([x, y, right, bottom], i) =>
        ![x, y, right, bottom].every(Number.isFinite) ||
        x < l ||
        right > r ||
        right <= x ||
        bottom <= y ||
        bottom > b ||
        y !== (i ? bands[i - 1][3] : t)
    ) ||
    bands.at(-1)[3] !== b
  )
    throw Error('Expected adjacent bands within crop');
  const faces = [],
    uv = [];
  // Some adjacent drawings interlock. Split only where a neighbouring cutout
  // would enter a margin, keeping the original scale on both sides of the join.
  for (const [left, up, right, down] of bands) {
    for (let i = 1; i < profile.length; i++) {
      const [a, k] = profile[i - 1],
        [e, j] = profile[i];
      const min = mirror ? (r - right) / (r - l) : (left - l) / (r - l);
      const max = mirror ? (r - left) / (r - l) : (right - l) / (r - l);
      const edge = (u, v) => [u, (v - t) / (b - t), k + ((j - k) * (u - a)) / (e - a)];
      const lo = Math.max(a, min),
        hi = Math.min(e, max);
      if (hi <= lo) continue;
      const points = [edge(lo, up), edge(hi, up), edge(hi, down), edge(lo, down)];
      uv.push(points.map(([u, v]) => [l + (mirror ? 1 - u : u) * (r - l), t + v * (b - t)]));
      faces.push(points.map((p) => point(...p)));
    }
  }

  return { faces, uv };
}
