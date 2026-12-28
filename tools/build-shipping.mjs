// Stage a fresh static site so a previous preview cannot leave its menu behind.
import { cp, mkdir, mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const out = join(root, 'out/playtest');
await mkdir(out, { recursive: true });
const dest = await mkdtemp(join(out, 'shipping-'));
const experiments = ['isometric-tape.html', 'isometric-cards.html'];
const marker = 'data-build="non-shipping"';
for (const name of experiments) {
  const html = await readFile(join(root, name), 'utf8');
  if (!html.includes(marker)) throw Error('Check the build marker in ' + name);
  await writeFile(join(dest, name), html.replace(marker, 'data-build="shipping"'));
}
for (const name of await readdir(root)) {
  if (experiments.includes(name)) continue;
  if (!/\.(html|mjs|css)$/.test(name) &&
      !['.nojekyll', 'assets', 'challenge', 'content', 'experiments', 'isometric', 'vendor'].includes(name)) continue;
  await cp(join(root, name), join(dest, name), {
    recursive: true,
    filter: path => path !== join(root, 'isometric/tape-cheats.mjs'),
  });
}
console.log(relative(root, dest));
