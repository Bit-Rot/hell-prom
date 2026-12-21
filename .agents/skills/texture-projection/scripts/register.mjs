// Detect the actual margins of separated, axis-aligned illustrations after
// the artist or encoder has nudged them inside a regular guide grid.
export function registerGrid({ size: [w, h], alpha }, cols, rows, padding = 4, threshold = 0.38) {
  if (
    ![cols, rows, padding].every((n) => Number.isSafeInteger(n) && n > 0) ||
    !Number.isFinite(threshold) ||
    threshold <= 0 ||
    threshold > 1
  )
    throw Error('Invalid grid');
  const on = (x, y) => alpha((x + 0.5) / w, (y + 0.5) / h) >= threshold;
  const cuts = (n, length, occupied) => {
    const result = [0];
    for (let i = 1; i < n; i++) {
      const mid = Math.round((length * i) / n);
      let boundary;
      for (let d = 0; d < (length / n) * 0.28 && boundary === undefined; d++)
        for (const k of [mid - d, mid + d]) {
          if (!occupied.subarray(k - padding, k + padding).some(Boolean)) {
            boundary = k;
            break;
          }
        }
      if (!boundary) throw Error('No clear gutter around ' + mid + ' in ' + length);
      result.push(boundary);
    }
    return [...result, length];
  };
  const hitX = new Uint8Array(w),
    hitY = new Uint8Array(h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y)) hitX[x] = hitY[y] = 1;
  const ys = cuts(rows, h, hitY),
    result = [];
  for (let j = 0; j < rows; j++) {
    hitX.fill(0);
    for (let y = ys[j]; y < ys[j + 1]; y++) for (let x = 0; x < w; x++) if (on(x, y)) hitX[x] = 1;
    const xs = cuts(cols, w, hitX);
    for (let i = 0; i < cols; i++) {
      let l = w,
        t = h,
        r = 0,
        b = 0;
      for (let y = ys[j]; y < ys[j + 1]; y++)
        for (let x = xs[i]; x < xs[i + 1]; x++)
          if (on(x, y)) {
            l = Math.min(l, x);
            t = Math.min(t, y);
            r = Math.max(r, x + 1);
            b = Math.max(b, y + 1);
          }
      if (l >= r || t >= b) throw Error('Empty atlas cell ' + [i, j]);
      if (l < padding || t < padding || r > w - padding || b > h - padding)
        throw Error('Cutout at sheet edge ' + [i, j]);
      result.push([l - padding, t - padding, r + padding, b + padding]);
    }
  }
  return result;
}

// Six outer corners of a box in isometric projection are support points.
// The seventh (internal) corner follows by the parallelogram rule. Review
// that seam against the actual drawing before using the result.
export function boxLandmarks({ size: [w, h], alpha }, [l, t, r, b], inset = 4) {
  const dirs = [
    [0, -1],
    [1, -0.65],
    [-1, -0.65],
    [1, 0.65],
    [0, 1],
    [-1, 0.65],
  ];
  const best = dirs.map(() => -Infinity),
    points = [];
  for (let y = t; y < b; y++)
    for (let x = l; x < r; x++) {
      if (alpha(x / w, y / h) < 0.65) continue;
      for (const [i, [dx, dy]] of dirs.entries()) {
        const score = x * dx + y * dy;
        if (score > best[i]) {
          best[i] = score;
          points[i] = [x, y];
        }
      }
    }
  if (!points.length) throw Error('No solid box face');
  const [back, right, left, br, bf, bl] = points;
  const front = [bf[0], right[1] + left[1] - back[1]];
  return [back, right, front, left, br, bf, bl].map((p) =>
    p.map((n, i) => n + Math.sign((i ? t + b : l + r) / 2 - n) * inset)
  );
}
