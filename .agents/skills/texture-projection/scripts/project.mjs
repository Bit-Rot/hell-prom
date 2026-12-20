import { project } from '../../projection-artwork/scripts/guides.mjs';

// Top-left pixel origin. UVs refer to the full texture (upload with flipY=false).
// Optional landmarks use the same face/corner order as the receiving geometry.
export function bake(faces, size, frame, landmarks) {
  if (size?.length !== 2 || ![...size].every((n) => Number.isFinite(n) && n > 0))
    throw Error('Invalid texture size');
  const position = [],
    uv = [],
    index = [],
    lookup = new Map();
  for (const [i, face] of faces.entries()) {
    if (face.length < 3) throw Error('A face needs at least three corners');
    if (landmarks && landmarks[i]?.length !== face.length) throw Error('Missing face landmarks');
    const indices = face.map((p, j) => {
      const xy = landmarks?.[i]?.[j] ?? project(p, frame);
      if (p.length !== 3 || xy.length !== 2 || ![...p, ...xy].every(Number.isFinite)) throw Error('Bad vertex');
      const st = xy.map((v, k) => v / size[k]);
      if (st.some((x) => x < 0 || x > 1)) throw Error('Outside texture: ' + xy);
      const key = [...p, ...st].join(',');
      if (!lookup.has(key)) {
        lookup.set(key, position.length / 3);
        position.push(...p);
        uv.push(...st);
      }
      return lookup.get(key);
    });
    for (let j = 2; j < indices.length; j++) index.push(indices[0], indices[j - 1], indices[j]);
  }
  return { position, uv, index };
}

// Pin the top corners and lower visible corners once. Both sides share the seam.
export function boxPins([back, right, front, left, bottomRight, bottomFront, bottomLeft]) {
  return [
    [back, right, front, left],
    [front, right, bottomRight, bottomFront],
    [left, front, bottomFront, bottomLeft],
  ];
}
