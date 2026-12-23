// Painted frame coordinates are in the gallery's 250 × 350 card space.
// The art box includes a small bleed under the irregular inked edges.
export const painted = [
  {
    id: 'C1',
    name: 'Bonfire',
    file: 'rim-bonfire',
    sample: 'strike',
    title: 41,
    slot: 86,
    effect: 260,
    box: [20, 111, 210, 110],
  },
  {
    id: 'C2',
    name: 'Winter Formal',
    file: 'rim-heirloom',
    sample: 'defend',
    title: 46,
    slot: 89,
    effect: 273,
    box: [24, 115, 202, 114],
  },
  {
    id: 'C3',
    name: 'Broken Crown',
    file: 'rim-laurel',
    sample: 'wind-up',
    title: 42,
    slot: 86,
    effect: 276,
    box: [14, 111, 219, 118],
  },
];
export const subjects = ['strike', 'defend', 'wind-up'];
// Each row begins in the white space between two subjects, not at an
// assumed atlas interval. The hand-drawn poses vary slightly in height.
export const variants = [
  { name: 'Rough ink', file: 'ink', cuts: [0, 500, 1029, 1536] },
  { name: 'Gouache', file: 'gouache', cuts: [0, 501, 994, 1536] },
  { name: 'Brush & ink', file: 'brush', cuts: [0, 494, 1001, 1536] },
];

async function image(file) {
  const img = new Image();
  img.src = './assets/challenge/studies/' + file + '.webp';
  await img.decode();
  return img;
}

function surface(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d');
}

// Key the matte only along the perimeter and in the art aperture. The
// highlights in the painted wood, print and parchment stay opaque.
async function loadRim(frame) {
  const sheet = await image(frame.file);
  const ctx = surface(750, 1050);
  ctx.drawImage(sheet, 0, 0, 750, 1050);
  const pixels = ctx.getImageData(0, 0, 750, 1050);
  const data = pixels.data;
  const [left, top, width, height] = frame.box.map((n) => n * 3);
  for (let y = 0; y < 1050; y++) {
    for (let x = 0; x < 750; x++) {
      if (
        x > 17 &&
        x < 733 &&
        y > 85 &&
        y < 980 &&
        !(x >= left && x < left + width && y >= top && y < top + height)
      )
        continue;
      const i = (y * 750 + x) * 4;
      const white = Math.min(data[i], data[i + 1], data[i + 2]);
      if (white > 235) data[i + 3] = (250 - white) * 17;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  frame.rim = ctx.canvas;
}

async function loadSubject(variant, scenes) {
  const img = await image((scenes ? '' : 'flat-') + variant.file);
  const cuts = scenes ? [0, 512, 1024, 1536] : variant.cuts;
  const key = scenes ? 'scenes' : 'white';
  variant[key] = subjects.map((_, row) => {
    const pad = scenes ? 2 : 0;
    const h = cuts[row + 1] - cuts[row] - 2 * pad;
    const ctx = surface(img.width, h);
    ctx.drawImage(img, 0, cuts[row] + pad, img.width, h, 0, 0, img.width, h);
    if (!scenes) {
      // Collapse minor near-white compression noise to an exact white
      // matte so an exported illustration can be selected by color.
      const pixels = ctx.getImageData(0, 0, img.width, h);
      const data = pixels.data;
      for (let i = 0; i < data.length; i += 4) {
        if (Math.min(data[i], data[i + 1], data[i + 2]) >= 244) data[i] = data[i + 1] = data[i + 2] = 255;
      }
      ctx.putImageData(pixels, 0, 0);
      ctx.canvas.dataset.matte = 'white';
    }
    return ctx.canvas;
  });
}

export function loadStudies(includeScenes = false) {
  return Promise.all([
    ...painted.map(loadRim),
    ...variants.map((v) => loadSubject(v, false)),
    ...(includeScenes ? variants.map((v) => loadSubject(v, true)) : []),
    document.fonts.load('bold 23px Hand'),
    document.fonts.load('31px Bangers'),
  ]);
}
