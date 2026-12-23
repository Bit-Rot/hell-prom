import { cards } from '../content.mjs';
import { prints } from './illustrations.mjs';
import { frames, paintFrame } from './frame-designs.mjs';

const chooser = document.querySelector('#cards');
const upgrade = document.querySelector('#upgrade');
const size = document.querySelector('#size');
const copy = document.querySelector('#copy');
const note = document.querySelector('#note');
const instructions = note.textContent;
const gallery = document.querySelector('section');

document.addEventListener('contextmenu', (event) => event.preventDefault());
chooser.add(new Option('Mixed examples', ''));
const keys = Object.keys(prints).sort((a, b) => cards[a].name.localeCompare(cards[b].name));
for (const key of keys) chooser.add(new Option(cards[key].name, key));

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
  for (const { frame, button } of previews) {
    const card = { key: chooser.value || frame.sample, up: upgrade.checked };
    const [back, front] = button.querySelectorAll('canvas');
    button.setAttribute('aria-label', paintFrame(back, frame, card, false));
    paintFrame(front, frame, card, true);
  }
}

function resize() {
  gallery.style.setProperty('--size', size.value + 'px');
  gallery.classList.toggle('large', size.valueAsNumber > 260);
}

resize();
size.addEventListener('input', resize);
await Promise.all([document.fonts.load('bold 23px Hand'), document.fonts.load('31px Bangers')]);
chooser.addEventListener('change', repaint);
upgrade.addEventListener('change', repaint);
repaint();
