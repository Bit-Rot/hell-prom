// Right handed Y-up coordinates. Define faces independently for selective UV seams.
export function box(w, h, d, base = 0) {
  const corners = (y) => [
    [-w / 2, y, -d / 2],
    [w / 2, y, -d / 2],
    [w / 2, y, d / 2],
    [-w / 2, y, d / 2],
  ];
  const a = corners(base + h),
    b = corners(base);
  return [a, [a[2], a[1], b[1], b[2]], [a[3], a[2], b[2], b[3]]];
}
export function panel(w, h, axis = 'z') {
  return [
    [
      [-w / 2, h],
      [w / 2, h],
      [w / 2, 0],
      [-w / 2, 0],
    ].map(([u, y]) =>
      axis === 'x' ? [0, y, -u] : axis === 'z' ? [u, y, 0] : [u / Math.SQRT2, y, -u / Math.SQRT2]
    ),
  ];
}
export function stats(faces) {
  return { faces: faces.length, triangles: faces.reduce((n, f) => n + f.length - 2, 0) };
}
