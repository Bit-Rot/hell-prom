// Orthographic image coordinates. x right, y down. Use the same frame during UV baking.
export function project([x, y, z], { yaw = 45, pitch = 35.26438968, scale = 1, origin = [0, 0] } = {}) {
  const a = (yaw * Math.PI) / 180,
    b = (pitch * Math.PI) / 180;
  return [
    origin[0] + scale * (x * Math.cos(a) - z * Math.sin(a)),
    origin[1] + scale * ((x * Math.sin(a) + z * Math.cos(a)) * Math.sin(b) - y * Math.cos(b)),
  ];
}
export function fit(faces, [left, top, width, height], view = {}) {
  const pts = faces.flat().map((p) => project(p, { yaw: view.yaw, pitch: view.pitch }));
  const [x, y] = [0, 1].map((i) => pts.map((p) => p[i]));
  const span = (a) => Math.max(...a) - Math.min(...a);
  const scale = Math.min(width / span(x), height / span(y));
  if (!Number.isFinite(scale) || scale <= 0) throw Error('Invalid guide bounds');
  const center = (a) => (Math.min(...a) + Math.max(...a)) / 2;
  return { ...view, scale, origin: [left + width / 2 - scale * center(x), top + height / 2 - scale * center(y)] };
}
export function sheet(width, height, parts, background = '#f6f5f4') {
  const frames = {};
  const shapes = parts
    .map(({ id, faces, rect, view, colors }) => {
      if (frames[id]) throw Error('Duplicate guide ' + id);
      const frame = (frames[id] = fit(faces, rect, view));
      return faces
        .map((face, i) => {
          const points = face
            .map((p) =>
              project(p, frame)
                .map((n) => n.toFixed(2))
                .join(',')
            )
            .join(' ');
          return (
            '<polygon stroke="#382a40" stroke-width="3" fill="' +
            (colors?.[i] ?? ['#e4dedf', '#a197a6', '#766479'][i % 3]) +
            '" points="' +
            points +
            '"/>'
          );
        })
        .join('');
    })
    .join('');
  return {
    frames,
    svg:
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      width +
      '" height="' +
      height +
      '"><rect width="100%" height="100%" fill="' +
      background +
      '"/>' +
      shapes +
      '</svg>',
  };
}
