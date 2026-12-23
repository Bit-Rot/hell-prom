const sheets = [
  [
    'Silhouettes',
    'Domed crest',
    'Flared foot',
    'Chipped slab',
    'Snow cap',
    'Paws',
    'Folded corner',
    'Twin peaks',
    'Bevels',
    'Sloped peak',
  ],
  [
    'Wood, stone & ice',
    'Bound saplings',
    'Split shield',
    'Tree ring',
    'Antler',
    'Sled',
    'Icicles',
    'Bamboo',
    'Stone arch',
    'Glacier',
  ],
  [
    'Folds & stitches',
    'Hood',
    'Folded note',
    'Scarf',
    'Parka',
    'Satchel',
    'Parchment',
    'Pennant',
    'Rope',
    'Rolled hem',
  ],
  ['Creatures', 'Imp', 'Bear', 'Bat wings', 'Dragon', 'Yak', 'Mushroom', 'Halo', 'Ghost', 'Fangs'],
];
const gallery = document.querySelector('#sheets');
const copy = document.querySelector('#copy');
const status = document.querySelector('[role=status]');
const prompt = status.textContent;
const pad = (n) => String(n).padStart(2, '0');
const selection = new Set(new URLSearchParams(location.search).get('picks')?.split(','));

function picks() {
  return Array.from(gallery.querySelectorAll('[aria-pressed=true]'), (el) => el.dataset.number);
}
function update() {
  const ids = picks();
  copy.disabled = !ids.length;
  status.textContent = ids.length ? 'Border picks · ' + ids.join(', ') : prompt;
  // Keep selections when refreshing or sharing the gallery address.
  const url = new URL(location.href);
  if (ids.length) url.searchParams.set('picks', ids.join(','));
  else url.searchParams.delete('picks');
  history.replaceState(null, '', url);
}
sheets.forEach(([title, ...names], index) => {
  const range = pad(index * 9 + 1) + '-' + pad(index * 9 + 9);
  const figure = document.createElement('figure');
  const heading = document.createElement('figcaption');
  const link = document.createElement('a');
  const sheet = document.createElement('div');
  const image = new Image(1122, 1402);
  image.src = './assets/challenge/studies/pencil-' + range + '.webp';
  image.alt = 'Nine pencil studies of card borders on warm paper';
  link.href = image.src;
  link.target = '_blank';
  link.rel = 'noopener';
  link.textContent = 'Full size ↗';
  link.setAttribute('aria-label', 'View ' + title + ' at full size');
  heading.append(title, link);
  sheet.className = 'paper';
  sheet.append(image);
  names.forEach((name, i) => {
    const id = pad(index * 9 + i + 1);
    const button = document.createElement('button');
    button.dataset.number = id;
    button.setAttribute('aria-label', id + ' · ' + name);
    button.setAttribute('aria-pressed', String(selection.has(id)));
    const mark = document.createElement('span');
    mark.textContent = id;
    button.append(mark);
    button.onclick = () => {
      button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
      update();
    };
    sheet.append(button);
  });
  figure.append(heading, sheet);
  gallery.append(figure);
});
update();
copy.onclick = async () => {
  const ids = picks().join(', ');
  try {
    await navigator.clipboard.writeText('Border sketches · ' + ids);
    status.textContent = 'Copied · ' + ids;
  } catch {
    status.textContent = 'Border sketches · ' + ids;
    window.getSelection().selectAllChildren(status);
  }
};
document.addEventListener('contextmenu', (e) => e.preventDefault());
