import { variants, subjects } from './study-sheets.mjs';
import { cards } from '../content.mjs';
import { prints } from './illustrations.mjs';
import { describe } from './card-ui.mjs';
import { draw, layouts, loadPaintings } from './wireframe-layout.mjs';

const find = (selector) => document.querySelector(selector);
const chooser = find('#card'),
  upgrade = find('#up'),
  hand = find('#hand');
const params = new URLSearchParams(location.search);
const original =
  params.get('set') === 'original' || (!params.has('set') && ['0', '1', '2'].includes(params.get('layout')));
const painted = params.get('set') === 'painted';
const indices = painted ? [6, 7, 8] : original ? [0, 1, 2] : [1, 3, 4, 5];
const checks = [...document.querySelectorAll('#layers input')];
if (painted) {
  find('h1').textContent = 'Painted B0';
  document.title = 'Painted B0 · Challenge Dice · Hell Prom';
  find('#compare').textContent = 'Side borders →';
  find('#paintings').hidden = true;
}
if (original) {
  find('h1').textContent = 'Card wireframes';
  find('#compare').textContent = 'Center notch borders →';
}
find('#options').style.setProperty('--columns', indices.length);
const focusCards = [
  'strike',
  'brace',
  'wind-up',
  'calibration-press',
  'tension-bar',
  'ratchet-guard',
  'siege-engine',
  'defend',
];
const keys = Object.keys(prints).sort((a, b) => cards[a].name.localeCompare(cards[b].name));
for (const [label, group] of [
  ['Examples', focusCards],
  ['Other cards', keys.filter((k) => !focusCards.includes(k))],
]) {
  const options = document.createElement('optgroup');
  options.label = label;
  for (const key of group) options.append(new Option(cards[key].name, key));
  chooser.append(options);
}
chooser.value = keys.includes(params.get('card')) ? params.get('card') : 'brace';
upgrade.checked = params.has('up');
let view = params.get('view') === 'guide' ? 'guide' : 'live';
let active =
  params.has('layout') && indices.includes(Number(params.get('layout')))
    ? Number(params.get('layout'))
    : painted
      ? 6
      : original
        ? 1
        : 4;
const scenes = new Map();
function option(index, position) {
  const layout = layouts[index];
  const button = document.createElement('button');
  button.innerHTML =
    '<span class="label"><b>' +
    (painted ? '0' + (position + 1) : original ? String.fromCharCode(65 + index) : 'B' + position) +
    '</b> ' +
    (index === 1 && !original ? 'Open sides' : layout.name) +
    '</span><span class="stack" role="img"></span><span class="hint">' +
    (index === 1 && !original ? 'The illustration reaches the outer edge on both sides.' : layout.hint) +
    '</span>';
  button.addEventListener('click', () => {
    active = index;
    render();
    centerSelection();
  });
  if (painted) {
    button.querySelector('.hint').remove();
    const column = document.createElement('div');
    column.className = 'painting';
    const link = document.createElement('a');
    link.href = layout.src;
    link.download = 'b0-' + layout.file + '.webp';
    link.textContent = 'Download frame ↓';
    link.setAttribute('aria-label', 'Download ' + layout.name + ' frame');
    column.append(button, link);
    find('#options').append(column);
  } else find('#options').append(button);
  return button;
}
const options = indices.map(option);
function read(copy, button) {
  if (button.getAttribute('aria-pressed') === 'true') return;
  for (const item of hand.children) item.setAttribute('aria-pressed', String(item === button));
  const { title, slots, text } = describe(copy);
  const label = document.createElement('strong');
  label.textContent = title + ' · ' + (slots.map((s) => s.label).join(' + ') || 'Free');
  find('#reading').replaceChildren(label, '  ' + text);
}
function render() {
  const copy = { key: chooser.value, up: upgrade.checked };
  for (const el of document.querySelectorAll('[data-view]'))
    el.setAttribute('aria-pressed', String(el.dataset.view === view));
  options.forEach((button, i) => {
    button.setAttribute('aria-pressed', String(active === indices[i]));
    draw(button.querySelector('.stack'), copy, indices[i], view === 'guide', scenes.get(copy.key));
  });
  const handKeys = Array.from(
    new Set([copy.key, 'strike', 'wind-up', 'calibration-press', 'tension-bar']),
  ).slice(0, 4);
  hand.replaceChildren();
  for (const key of handKeys) {
    const button = document.createElement('button');
    const stack = document.createElement('span');
    stack.className = 'stack';
    stack.setAttribute('role', 'img');
    const example = { key, up: copy.up };
    draw(stack, example, active, false, scenes.get(key));
    button.append(stack);
    button.onclick = button.onfocus = button.onpointermove = () => read(example, button);
    hand.append(button);
  }
  read(copy, hand.firstElementChild);
  measure();
  applyLayers();
}
function applyLayers() {
  const visible = checks.filter((box) => box.checked).map((box) => box.value);
  for (const canvas of document.querySelectorAll('[data-layer]')) {
    canvas.hidden = !visible.includes(canvas.dataset.layer);
  }
  find('#all').disabled = visible.length === checks.length;
  find('#isolate').disabled = visible.length === 1 && visible[0] === 'frame';
  const url = new URL(location.href);
  if (visible.length === checks.length) url.searchParams.delete('layers');
  else url.searchParams.set('layers', visible.join(','));
  url.searchParams.set('set', painted ? 'painted' : original ? 'original' : 'borders');
  url.searchParams.set('card', chooser.value);
  url.searchParams.set('layout', active);
  url.searchParams.set('view', view);
  if (upgrade.checked) url.searchParams.set('up', '1');
  else url.searchParams.delete('up');
  history.replaceState(null, '', url);
  url.searchParams.set('set', original || painted ? 'borders' : 'original');
  url.searchParams.delete('layout');
  find('#compare').href = url.href;
  url.searchParams.set('set', 'painted');
  find('#paintings').href = url.href;
}
function setLayers(values) {
  for (const box of checks) box.checked = values.includes(box.value);
  applyLayers();
}
if (params.has('layers')) {
  const initial = params.get('layers').split(',');
  for (const box of checks) box.checked = initial.includes(box.value);
}
find('#isolate').onclick = () => setLayers(['frame']);
find('#all').onclick = () => setLayers(checks.map((box) => box.value));
find('#layers').onchange = applyLayers;

function measure() {
  const bounds = hand.querySelector('.stack')?.getBoundingClientRect();
  if (bounds)
    find('#scale').textContent =
      layouts[active].name + ' · ' + Math.round(bounds.width) + ' × ' + Math.round(bounds.height) + ' px';
}
const sheet = new Image();
sheet.src = './assets/challenge/studies/flat-ink.webp';
await Promise.all([
  document.fonts.load('bold 23px Hand'),
  document.fonts.load('31px Bangers'),
  sheet.decode(),
  painted && loadPaintings(),
]);
const cuts = variants.find((v) => v.file === 'ink').cuts;
for (const [i, key] of subjects.entries()) {
  const canvas = document.createElement('canvas');
  canvas.width = sheet.width;
  canvas.height = cuts[i + 1] - cuts[i];
  canvas.getContext('2d').drawImage(sheet, 0, -cuts[i]);
  scenes.set(key, canvas);
}
for (const el of document.querySelectorAll('[data-view]'))
  el.onclick = () => {
    view = el.dataset.view;
    render();
  };
chooser.onchange = upgrade.onchange = render;
document.addEventListener('contextmenu', (e) => e.preventDefault());
function centerSelection() {
  const strip = find('#options');
  if (strip.scrollWidth <= strip.clientWidth) return;
  const box = options[indices.indexOf(active)].getBoundingClientRect();
  strip.scrollLeft += box.left - strip.getBoundingClientRect().left + (box.width - strip.clientWidth) / 2;
}
window.addEventListener('resize', () => {
  measure();
  centerSelection();
});
render();
centerSelection();
