import { maskPosition } from './atlas.mjs';

// Source pixels for the top, sides and bottom of each nine-slice frame.
// The last two offsets keep projecting horns and flames outside the text area.
const frames = [
  ['A1', 'Cut paper', 82, 106, 94],
  ['A2', 'Thornwood', 116, 167, 106],
  ['A3', 'Wax seal', 95, 152, 116],
  ['B1', 'Bone stitch', 112, 128, 112],
  ['B2', 'Night glass', 95, 96, 95],
  ['B3', 'Imp horns', 149, 123, 110, 72, 37],
  ['C1', 'Witchfire', 180, 145, 108, 82, 9],
  ['C2', 'Cathedral', 107, 139, 103],
  ['C3', 'Ragged vellum', 98, 140, 98],
];
const slot = (face) =>
  '<i class="slot" role="img" aria-label="' +
  face +
  '"><i style="mask-position:' +
  maskPosition(face) +
  '"></i></i>';
const examples = {
  single: '<strong>Dodge the swing</strong>' + slot('Dexterity'),
  either:
    '<strong>Gain 2 <i class="fractal" role="img" aria-label="Fractals"></i></strong>' +
    slot('Wisdom') +
    '<b>OR</b>' +
    slot('Rope'),
  blocked: '<strong>Hex the dummy<small>Missing required faces</small></strong>' + slot('Demonic'),
  art: '',
};
const grid = document.querySelector('section');
const copy = document.querySelector('#copy');
const status = document.querySelector('#picks');
const picks = new Set();
function chosen() {
  return [...picks].join(', ');
}
for (const [id, name, top, side, bottom, above = 0, below = 0] of frames) {
  const option = document.createElement('button');
  option.dataset.id = id;
  option.setAttribute('aria-pressed', 'false');
  option.innerHTML = '<span class="label"><b>' + id + '</b>' + name + '</span><span class="sample"></span>';
  const sample = option.querySelector('.sample');
  const cuts = [top, side, bottom];
  const size = (n) => n * 0.33 + 'px';
  const src = new URL('../assets/challenge/options/' + id + '.webp', import.meta.url);
  sample.style.setProperty(
    '--frame',
    'url("' + src.href + '") ' + cuts.join(' ') + ' fill / ' + cuts.map(size).join(' '),
  );
  sample.style.setProperty('--above', size(-above));
  sample.style.setProperty('--below', size(-below));
  option.onclick = () => {
    if (picks.has(id)) picks.delete(id);
    else picks.add(id);
    option.setAttribute('aria-pressed', String(picks.has(id)));
    status.textContent = chosen() || 'No picks yet';
    copy.disabled = !picks.size;
    copy.textContent = picks.size ? 'Copy picks (' + picks.size + ')' : 'Copy picks';
  };
  grid.append(option);
}
for (const button of document.querySelectorAll('[data-example]')) {
  button.onclick = () => {
    for (const item of button.parentElement.children)
      item.setAttribute('aria-pressed', String(item === button));
    grid.dataset.view = button.dataset.example;
    for (const sample of grid.querySelectorAll('.sample')) sample.innerHTML = examples[grid.dataset.view];
  };
}
document.querySelector('[data-example="single"]').click();
for (const input of document.querySelectorAll('input')) {
  input.oninput = () =>
    grid.style.setProperty('--' + input.id, input.value + (input.id === 'width' ? '%' : 'px'));
  input.oninput();
}
copy.onclick = async () => {
  const ids = chosen();
  try {
    await navigator.clipboard.writeText(ids);
    status.textContent = 'Copied ' + ids;
  } catch {
    status.textContent = ids;
    window.getSelection().selectAllChildren(status);
  }
};
