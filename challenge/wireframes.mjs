import { variants, subjects } from './study-sheets.mjs';
import { cards } from '../content.mjs';
import { prints } from './illustrations.mjs';
import { describe } from './card-ui.mjs';
import { draw, layouts } from './wireframe-layout.mjs';

const find = (selector) => document.querySelector(selector);
const chooser = find('#card'),
  upgrade = find('#up'),
  hand = find('#hand');
const params = new URLSearchParams(location.search);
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
let view = params.get('view') === 'live' ? 'live' : 'guide';
let active = ['0', '1', '2'].includes(params.get('layout')) ? Number(params.get('layout')) : 1;
const scenes = new Map();
function option(layout, index) {
  const button = document.createElement('button');
  button.innerHTML =
    '<span class="label"><b>' +
    String.fromCharCode(65 + index) +
    '</b> ' +
    layout.name +
    '</span><canvas role="img"></canvas><span class="hint">' +
    layout.hint +
    '</span>';
  button.addEventListener('click', () => {
    active = index;
    render();
    centerSelection();
  });
  find('#options').append(button);
  return button;
}
const options = layouts.map(option);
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
    button.setAttribute('aria-pressed', String(active === i));
    draw(button.querySelector('canvas'), copy, i, view === 'guide', scenes.get(copy.key));
  });
  const handKeys = Array.from(
    new Set([copy.key, 'strike', 'wind-up', 'calibration-press', 'tension-bar']),
  ).slice(0, 4);
  hand.replaceChildren();
  for (const key of handKeys) {
    const button = document.createElement('button');
    const canvas = document.createElement('canvas');
    canvas.setAttribute('role', 'img');
    const example = { key, up: copy.up };
    draw(canvas, example, active, false, scenes.get(key));
    button.append(canvas);
    button.onclick = button.onfocus = button.onpointermove = () => read(example, button);
    hand.append(button);
  }
  read(copy, hand.firstElementChild);
  const url = new URL(location.href);
  url.searchParams.set('card', copy.key);
  url.searchParams.set('layout', active);
  url.searchParams.set('view', view);
  if (copy.up) url.searchParams.set('up', '1');
  else url.searchParams.delete('up');
  history.replaceState(null, '', url);
  measure();
}
function measure() {
  const bounds = hand.querySelector('canvas')?.getBoundingClientRect();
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
  const box = options[active].getBoundingClientRect();
  strip.scrollLeft += box.left - strip.getBoundingClientRect().left + (box.width - strip.clientWidth) / 2;
}
window.addEventListener('resize', () => {
  measure();
  centerSelection();
});
render();
centerSelection();
