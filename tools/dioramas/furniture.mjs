// Each entry defines a separate three-face receiver. Render the guide at the
// same heading as the game. Opaque face registration happens after painting.
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { box } from '../../.agents/skills/primitive-design/scripts/primitives.mjs';
import { sheet } from '../../.agents/skills/projection-artwork/scripts/guides.mjs';
export const furniture = {
  woodwork: {
    desk: [1.64, 0.88, 1.05],
    stool: [0.64, 0.55, 0.64],
    shelf: [2.24, 3, 0.74],
    counter: [3.1, 1.08, 1.13],
    keys: [2.55, 1.6, 0.39],
    bench: [2.86, 1.06, 1.32],
  },
  hardware: {
    locker: [1.05, 2.6, 0.85],
    drawers: [1.24, 2.05, 0.9],
    lab: [1.74, 0.98, 1.16],
    console: [3.65, 1.13, 0.95],
    cupboard: [2.15, 2.34, 0.8],
    batteries: [0.56, 0.48, 0.36],
  },
  fixtures: {
    keyboard: [2.8, 1.78, 1],
    service: [1.96, 2.75, 0.35],
    seat: [3.1, 0.48, 0.74],
    gate: [1.92, 2.78, 0.33],
    hedge: [1.94, 0.78, 1.14],
    tray: [0.74, 0.1, 0.5],
  },
};
const dir = 'out/playtest/campus/';
mkdirSync(dir, { recursive: true });
for (const [name, items] of Object.entries(furniture)) {
  const { svg, frames } = sheet(
    1500,
    1000,
    Object.entries(items).map(([id, size], i) => ({
      id,
      faces: box(...size),
      rect: [500 * (i % 3) + 37, 500 * Math.floor(i / 3) + 36, 426, 428],
      colors: name === 'hardware' ? ['#8e9c98', '#2b303c', '#485563'] : ['#b77850', '#442036', '#783d39'],
    })),
    '#211a32'
  );
  execFileSync('convert', ['svg:-', dir + name + '-guide.png'], { input: svg });
  writeFileSync(dir + name + '.json', JSON.stringify(frames));
}
