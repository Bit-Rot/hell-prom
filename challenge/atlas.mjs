import * as T from '../isometric/three.mjs';
import { names, pairs } from './dice.mjs?v=41';
import { arcane, mundane, attributes } from './floor.mjs?v=41';

// The first row is reserved for blank and numeric faces. The next three
// rows come from the same 8-column alpha mask used by the socket buttons.
const marks = [...mundane, ...arcane, 'Arcane', ...attributes];
export const symbols = [null, 0, 1, 2, 3, 4, 5, 6, ...marks, ...names, '?', ...pairs];

export function maskPosition(face) {
  const cell = marks.indexOf(face);
  if (cell < 0) return null;
  return ((cell % 8) * 100) / 7 + '% ' + Math.floor(cell / 8) * 50 + '%';
}

export async function atlas() {
  const sheet = new Image();
  sheet.src = new URL('../assets/challenge/marks.png', import.meta.url).href;
  await sheet.decode();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext('2d');
  c.drawImage(sheet, 0, 128);
  c.fillStyle = 'white';
  // Zero and the blank face both stay clear. Every pip, including the
  // lone center pip, is a circle of the same radius in atlas pixels.
  for (let value = 1; value <= 6; value++) {
    const dot = (x, y) => {
      c.beginPath();
      c.arc((value + 1) * 128 + x, y, 10.5, 0, 2 * Math.PI);
      c.fill();
    };
    if (value % 2) dot(64, 64);
    if (value >= 2) {
      dot(38, 90);
      dot(90, 38);
    }
    if (value >= 4) {
      dot(38, 38);
      dot(90, 90);
    }
    if (value === 6) {
      dot(38, 64);
      dot(90, 64);
    }
  }
  c.font = '900 84px sans-serif';
  c.textAlign = 'center';
  for (const name of [...names, '?']) {
    const i = symbols.indexOf(name);
    c.fillText(name.slice(0, 2).toUpperCase(), (i % 8) * 128 + 64, Math.floor(i / 8) * 128 + 93, 84);
  }
  for (const pair of pairs) {
    const i = symbols.indexOf(pair);
    pair.split('/').forEach((label, j) => {
      const cell = marks.indexOf(label);
      c.drawImage(
        sheet,
        (cell % 8) * 128,
        Math.floor(cell / 8) * 128,
        128,
        128,
        (i % 8) * 128 + 2 + j * 52,
        Math.floor(i / 8) * 128 + 2 + j * 52,
        72,
        72,
      );
    });
  }
  return new T.CanvasTexture(canvas);
}
