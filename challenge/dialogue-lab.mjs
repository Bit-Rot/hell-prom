import { createRenderer } from './dialogue-shape.mjs';

const byId = (id) => document.getElementById(id);
const stage = document.querySelector('.stage');
const preview = byId('prototype');
const canvas = preview.querySelector('canvas');
let draw;
canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
canvas.addEventListener('webglcontextrestored', () => {
  draw = null;
  paint();
});
window.addEventListener('resize', paint);
const original = [...document.querySelectorAll('.choices .box')];
const boxes = [preview, ...original];
const samples = boxes.map((box) => {
  const caption = document.createElement('span');
  caption.className = 'caption';
  box.append(caption);
  return caption;
});
const fields = ['width', 'height', 'shape', 'rim', 'sample', 'content', 'compare', 'border', 'correct'].map(
  byId,
);
const presets = document.querySelectorAll('[data-size]');
const status = document.querySelector('[role=status]');
const dimensions = document.querySelectorAll('.dimension');
const read = (input) => (input.type === 'checkbox' ? String(Number(input.checked)) : input.value);
const defaults = new Map(fields.map((el) => [el, read(el)]));
const startingWidth = Math.min(480, Math.max(160, stage.clientWidth - 44));
defaults.set(byId('width'), String(startingWidth));
const params = new URLSearchParams(location.search);
function restore(values) {
  for (const input of fields) {
    const value = values.get(input.id) ?? defaults.get(input);
    if (input.type === 'checkbox') input.checked = value === '1';
    else {
      input.value = value.slice(0, 180);
      if (!input.value && input.type !== 'text') input.value = defaults.get(input);
    }
  }
}
restore(params);
function paint() {
  const w = byId('width').valueAsNumber,
    h = byId('height').valueAsNumber;
  const index = Number(byId('shape').value),
    rim = byId('rim').value;
  const reference = original[index];
  for (const group of dimensions) {
    const number = group.querySelector('[type=number]');
    if (number !== document.activeElement) number.value = group.querySelector('[type=range]').value;
  }
  for (const button of presets)
    button.setAttribute('aria-pressed', String(button.dataset.size === w + ',' + h));
  stage.style.setProperty('--w', w + 'px');
  stage.style.setProperty('--h', h + 'px');
  // The second cut uses a percentage translation. Resolve it before hiding the original.
  byId('reference').hidden = false;
  original.forEach((el) => (el.hidden = el !== reference));
  for (const box of boxes) {
    box.style.setProperty('--rim', rim);
    box.style.color = rim === '#716c79' ? '#b3aeb8' : '#f9e3b5';
  }
  for (const caption of samples) caption.textContent = byId('content').checked ? byId('sample').value : '';
  const css = getComputedStyle(reference);
  const cut = css.getPropertyValue('--cut');
  preview.style.transform = css.transform;
  preview.style.filter = css.filter;
  byId('reference').hidden = !byId('compare').checked;
  const correct = byId('correct').checked;
  byId('technique').textContent = correct ? 'Option 2 · Corrected SDF' : 'Uncorrected SDF';
  status.textContent = '';
  try {
    draw ??= createRenderer(canvas);
    draw(cut, w, h, rim, byId('border').valueAsNumber, correct);
  } catch (error) {
    byId('technique').textContent = error.message;
  }
}
for (const el of fields) el.addEventListener('input', paint);
for (const group of dimensions) {
  const range = group.querySelector('[type=range]');
  const number = group.querySelector('[type=number]');
  number.oninput = () => {
    if (number.value && number.validity.valid) {
      range.value = number.value;
      paint();
    }
  };
  number.onchange = () => {
    if (number.value) range.value = number.value;
    number.value = range.value;
    paint();
  };
}
for (const button of presets)
  button.onclick = () => {
    [byId('width').value, byId('height').value] = button.dataset.size.split(',');
    paint();
  };
byId('reset').onclick = () => {
  restore(new URLSearchParams());
  paint();
  stage.scrollLeft = 0;
};
byId('copy').onclick = async () => {
  const link = new URL(location.href);
  link.search = '';
  for (const input of fields) link.searchParams.set(input.id, read(input));
  try {
    await navigator.clipboard.writeText(link.href);
    status.textContent = 'Link copied with the current size and settings.';
  } catch {
    status.textContent = link.href;
    window.getSelection().selectAllChildren(status);
  }
};
paint();
