import { cards } from '../content.mjs';
import { prints } from './illustrations.mjs';
import { frames, paintFrame } from './frame-designs.mjs?v=3';
import { subjects, variants, loadStudies } from './study-sheets.mjs';
const art = document.querySelector('#art');
const downloads = document.querySelector('#downloads');

const chooser = document.querySelector('#cards');
const upgrade = document.querySelector('#upgrade');
const size = document.querySelector('#size');
const copy = document.querySelector('#copy');
const note = document.querySelector('#note [role=status]');
const instructions = note.textContent;
const gallery = document.querySelector('section');

document.addEventListener('contextmenu', (event) => event.preventDefault());
chooser.add(new Option('Mixed examples', ''));
const keys = Object.keys(prints).sort((a, b) => cards[a].name.localeCompare(cards[b].name));
for (const key of subjects) chooser.add(new Option(cards[key].name, key));
const other = document.createElement('optgroup');
other.label = 'Other cards · current art';
for (const key of keys) if (!subjects.includes(key)) other.append(new Option(cards[key].name, key));
chooser.add(other);
chooser.value = 'strike';
if (new URLSearchParams(location.search).has('empty')) art.value = 'blank';

function picks() {
  return previews
    .filter(({ button }) => button.getAttribute('aria-pressed') === 'true')
    .map(({ frame }) => frame.id + ' ' + frame.name)
    .join(', ');
}

function toggle(event) {
  const button = event.currentTarget;
  button.setAttribute('aria-pressed', button.getAttribute('aria-pressed') !== 'true');
  const chosen = picks();
  copy.disabled = !chosen;
  note.textContent = chosen ? 'Your picks · ' + chosen : instructions;
}

copy.addEventListener('click', async () => {
  const chosen = picks();
  try {
    await navigator.clipboard.writeText(chosen);
    note.textContent = 'Copied · ' + chosen;
  } catch {
    note.textContent = chosen;
    window.getSelection().selectAllChildren(note);
  }
});

function tilt(event) {
  const button = event.currentTarget;
  const bounds = button.getBoundingClientRect();
  button.style.setProperty('--ry', ((event.clientX - bounds.left) / bounds.width - 0.5) * 15 + 'deg');
  button.style.setProperty('--rx', (0.5 - (event.clientY - bounds.top) / bounds.height) * 15 + 'deg');
}

const previews = frames.map((frame) => {
  const button = document.createElement('button');
  button.setAttribute('aria-pressed', 'false');
  button.innerHTML =
    '<span class="plate" aria-hidden="true"><canvas></canvas><canvas></canvas></span><span class="caption"><b>' +
    frame.id +
    '</b>' +
    frame.name +
    '</span>';
  button.addEventListener('click', toggle);
  button.addEventListener('pointermove', tilt);
  gallery.append(button);
  return { frame, button };
});

function repaint() {
  const variant = variants.find((v) => v.file === art.value);
  const blank = art.value === 'blank';
  upgrade.disabled = blank;
  chooser.disabled = blank;
  downloads.hidden = !blank;
  for (const { frame, button } of previews) {
    const card = { key: chooser.value || frame.sample, up: upgrade.checked };
    const [back, front] = button.querySelectorAll('canvas');
    const source = variant?.white[subjects.indexOf(card.key)];
    const name = paintFrame(back, frame, blank ? null : card, false, source);
    paintFrame(front, frame, blank ? null : card, true, source);
    button.setAttribute('aria-label', name);
  }
}

function resize() {
  gallery.style.setProperty('--size', size.value + 'px');
  gallery.classList.toggle('large', size.valueAsNumber > 260);
}

resize();
size.addEventListener('input', resize);
try {
  await loadStudies();
} catch (error) {
  note.textContent = 'Could not load the artwork. Reload this page to try again.';
  throw error;
}
for (const frame of frames.filter((f) => f.rim)) {
  const link = document.createElement('a');
  link.textContent = frame.name + ' ↓';
  link.download = frame.file + '.png';
  link.href = '#';
  link.addEventListener('click', () => {
    link.href = frame.rim.toDataURL();
  });
  downloads.append(link);
}
art.addEventListener('change', () => {
  if (variants.some((v) => v.file === art.value) && chooser.value && !subjects.includes(chooser.value))
    chooser.value = 'strike';
  repaint();
});
chooser.addEventListener('change', () => {
  if (chooser.value && !subjects.includes(chooser.value) && art.value !== 'blank') art.value = 'current';
});
chooser.addEventListener('change', repaint);
upgrade.addEventListener('change', repaint);
repaint();
