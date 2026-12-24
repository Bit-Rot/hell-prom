import { dialogueFrames } from './dialogue-frames.mjs';

const roles = [
  ['P', 'Primary', 'Continue', 'End Turn'],
  ['S', 'Secondary', 'View Deck', 'Draw · 5'],
  ['D', 'Disabled', 'Reforge', 'Reroll'],
];
const icons = {
  P2: '<path d="M1 0 9 8 1 6 10 16 0 10 4 10Z"/>',
  P3: '<path d="m0 1 6 7-6 7h4l6-7-6-7Z"/>',
  P4: '<path d="M6 0Q7 7 12 8 7 9 6 16 5 9 0 8 5 7 6 0Z"/>',
  D2: '<path d="M2 7V5a4 4 0 0 1 8 0v2h1v8H1V7Zm2 0h4V5a2 2 0 0 0-4 0Z" fill-rule="evenodd"/>',
  D4: '<path d="M1.5 4 10.5 12M11.5 8a5.5 5.5 0 1 1-11 0 5.5 5.5 0 1 1 11 0" fill="none" stroke="currentColor" stroke-width="1.8"/>',
};
function decorate(id, text) {
  const icon = icons[id]
    ? `<svg aria-hidden="true" viewBox="0 0 12 16" fill="currentColor">${icons[id]}</svg>`
    : '';
  if (id === 'P3') return text + icon;
  return icon + text + (id.startsWith('P') ? icon : '');
}

const gallery = document.querySelector('#gallery');
const preview = document.querySelector('#preview');
const selection = document.querySelector('#selection');
const modes = document.querySelectorAll('[data-mode]');
const copy = document.querySelector('#copy');
for (const [key, name, text, action] of roles) {
  const disabled = key === 'D' ? 'disabled' : '';
  const samples = [1, 2, 3, 4].map((n) => {
    const id = key + n;
    return `<div class="sample">
      <label><input type="radio" name="${key}" value="${id}" aria-label="Choose ${name} ${id}">${id}</label>
      <button class="witch ${key} ${id}" ${disabled} aria-label="${text} · ${id}"><span>${decorate(id, text)}</span></button>
    </div>`;
  });
  gallery.insertAdjacentHTML(
    'beforeend',
    `<section aria-label="${name}"><h2>${name}</h2>${samples.join('')}</section>`,
  );
  preview.insertAdjacentHTML(
    'beforeend',
    `<button class="witch ${key} ${key}1" data-variant="${key}1" ${disabled} aria-label="${action}"><span></span></button>`,
  );
}

function showMode(mode) {
  document.body.className = mode;
  for (const button of modes) button.setAttribute('aria-pressed', button.dataset.mode === mode);
}

function update() {
  const picks = Array.from(gallery.querySelectorAll(':checked'), (input) => input.value);
  selection.textContent = picks.join(' · ');
  picks.forEach((id, index) => {
    const button = preview.children[index];
    button.classList.replace(button.dataset.variant, id);
    button.dataset.variant = id;
    button.querySelector('span').innerHTML = decorate(id, roles[index][3]);
  });
  copy.querySelector('span').textContent = 'Copy link';
  const mode = document.body.className;
  history.replaceState(null, '', '#' + picks.join('-') + (mode === 'idle' ? '' : '-' + mode));
}

function restore() {
  const parts = location.hash.slice(1).split('-');
  roles.forEach(([key], i) => {
    const radios = gallery.querySelectorAll(`input[name="${key}"]`);
    (Array.from(radios).find((r) => r.value === parts[i]) ?? radios[0]).checked = true;
  });
  showMode(['hover', 'pressed'].includes(parts[3]) ? parts[3] : 'idle');
  update();
}

gallery.addEventListener('change', update);
gallery.addEventListener('click', (event) => {
  const button = event.target.closest('button:enabled');
  if (button) button.parentElement.querySelector('input').click();
});
for (const button of modes)
  button.addEventListener('click', () => {
    showMode(button.dataset.mode);
    update();
  });

let timer;
copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    const label = copy.querySelector('span');
    label.textContent = 'Copied!';
    clearTimeout(timer);
    timer = setTimeout(() => (label.textContent = 'Copy link'), 1800);
  } catch {
    window.prompt('Copy link', location.href);
  }
});

window.addEventListener('hashchange', restore);
restore();
dialogueFrames(document.body)();
