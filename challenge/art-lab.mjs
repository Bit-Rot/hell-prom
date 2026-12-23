import { cards } from '../content.mjs';
import { illustration } from './illustrations.mjs';
import { frames, paintFrame } from './frame-designs.mjs?v=3';
import { subjects as keys, variants, loadStudies } from './study-sheets.mjs';

const studies = document.querySelector('#studies');
const frame = document.querySelector('#frame');
const original = document.querySelector('#original');
const dialog = document.querySelector('dialog');
const detail = dialog.querySelector('canvas');
const scenes = document.querySelector('#scenes');
const save = document.querySelector('#save');
const styles = [...variants, { name: 'Current art' }];
const columns = () => (original.checked ? styles.length : styles.length - 1);
const caption = (row, col) => cards[keys[row]].name + ' · ' + styles[col].name;
let active;

function artwork(canvas, row, col) {
  const context = canvas.getContext('2d');
  const key = scenes.checked ? 'scenes' : 'white';
  const painting = styles[col][key]?.[row];
  canvas.dataset.matte = '';
  if (painting) {
    canvas.width = painting.width;
    canvas.height = painting.height;
    canvas.dataset.matte = painting.dataset.matte || '';
    context.drawImage(painting, 0, 0);
  } else {
    canvas.width = 960;
    canvas.height = 560;
    context.scale(4, 4);
    for (const front of [false, true]) illustration(context, keys[row], front);
  }
}

function enlarge(row, col) {
  active = { row, col };
  dialog.querySelector('#detail').textContent = caption(row, col);
  artwork(detail, row, col);
  save.download =
    [keys[row], styles[col].file ?? 'current', detail.dataset.matte || 'scene'].join('-') + '.png';
  save.href = detail.toDataURL();
  if (!dialog.open) dialog.showModal();
}
function cycle(delta) {
  enlarge(active.row, (active.col + columns() + delta) % columns());
}
document.querySelector('#prev').onclick = () => cycle(-1);
document.querySelector('#next').onclick = () => cycle(1);
document.querySelector('#close').onclick = () => dialog.close();
dialog.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') cycle(-1);
  if (e.key === 'ArrowRight') cycle(1);
});
document.addEventListener('contextmenu', (e) => e.preventDefault());

function display() {
  const design = frames.find((f) => f.id === frame.value);
  studies.classList.toggle('framed', !!design);
  studies.classList.toggle('with-original', original.checked);
  studies.style.setProperty('--columns', columns());
  studies.replaceChildren();
  const source = document.createElement('canvas');
  for (const [row, key] of keys.entries()) {
    for (let col = 0; col < columns(); col++) {
      const button = document.createElement('button');
      const canvas = document.createElement('canvas');
      const label = document.createElement('span');
      const title = document.createElement('b');
      title.textContent = cards[key].name;
      label.append(title, styles[col].name);
      button.append(canvas, label);
      button.setAttribute('aria-label', 'Enlarge ' + caption(row, col));
      button.onclick = () => enlarge(row, col);
      artwork(design ? source : canvas, row, col);
      if (design) paintFrame(canvas, design, { key }, false, source);
      studies.append(button);
    }
  }
}

for (const f of frames) frame.add(new Option(f.id + ' · ' + f.name, f.id));
try {
  await loadStudies(true);
  frame.onchange = original.onchange = scenes.onchange = display;
  display();
} catch (error) {
  console.error(error);
  studies.textContent = 'Could not load the artwork. Reload this page to try again.';
}
