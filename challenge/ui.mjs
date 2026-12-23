import { icon } from '../isometric/sprites.mjs';
import { names, cast, outcomes } from './dice.mjs';
import { mundane, arcane, globalFields, actFields, rules, emptyCount } from './floor.mjs';
import { cards, labels, healing, threshold } from './run.mjs';

export const esc = (v) => String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
export const btn = (text, op, v = '', style = '', disabled = false, attr = '') =>
  `<button data-op="${op}" data-value="${esc(v)}" class="${style}" ${disabled ? 'disabled' : ''} ${attr}>${text}</button>`;
const symbol = (op, id, label) =>
  btn(icon(id), op, '', 'square', false, 'aria-label="' + label + '" title="' + label + '"');
export const menuButton = () => symbol('menu', 'menu', 'Menu');
const group = (html) => '<div class="actions">' + html + '</div>';
export const head = (title, sub = 'Challenge Dice') => '<small>' + sub + '</small><h2>' + title + '</h2>';
const portrait = (name) => './assets/isometric/riso/cast/' + cast[name][1] + '-neutral.webp';
const faceIcon = {
  Rope: 'spool',
  Pick: 'pick',
  Hammer: 'hammer',
  Fire: 'flame',
  Heal: 'cross',
  Boot: 'steps',
  Sneak: 'lock',
  Ear: 'wind',
  Eye: 'scout',
  Mask: 'pass',
  Demonic: 'blade',
  Angelic: 'seal',
  Divination: 'bolt',
  Illusion: 'film',
  Enchantment: 'heart',
  Arcane: 'relic',
  Strength: 'fist',
  Dexterity: 'key',
  Charisma: 'pass',
  Wisdom: 'scout',
  Constitution: 'heart',
  Intelligence: 'deck',
};
const face = (f) => icon(faceIcon[f] ?? 'relic') + f;
const titles = ['I', 'II', 'III'];
const slots = (r) =>
  '<div class="slots">' +
  Array.from({ length: 3 }, (_, i) =>
    r.utility[i] ? btn(face(r.utility[i]) + ' ×', 'remove', i, 'chosen') : '<span>Empty</span>',
  ).join('') +
  '</div>';
export function hud(r) {
  const home = r.status === 'lobby';
  if (r.pending?.type === 'fight') return '';
  const title = home ? 'The Lobby' : labels[r.rooms[r.current].kind];
  const top = home
    ? 'Hell Prom / Challenge Dice'
    : 'Act ' + titles[r.act] + ' / ' + (r.visited.length - 1) + ' explored';
  const bar = home
    ? ''
    : '<div class="stats">' +
      [
        ['heart', 'HP', r.hp + '/' + r.settings.hp],
        ['relic', 'Sanity', r.sanity],
        ['seal', 'Luck', r.luck],
        ['crown', 'Boss', threshold(r)],
      ]
        .map(([id, k, v]) => '<span>' + icon(id) + '<em>' + k + '</em> ' + v + '</span>')
        .join('') +
      '</div>';
  const zoom =
    symbol('out', 'minus', 'Zoom out') + symbol('center', 'center', 'Recenter') + symbol('in', 'plus', 'Zoom in');
  const foot = home
    ? btn(icon('pack') + 'Utility dice ' + r.utility.length + '/3', 'vendor') +
      btn('Choose dice ' + icon('door'), 'depart', '', 'primary')
    : btn(icon('pack') + 'Dice', 'kit') + btn(icon('steps') + 'Floor map', 'map', '', 'primary');
  return (
    '<header><div class="brand"><small>' +
    top +
    '</small><h1>' +
    title +
    '</h1></div>' +
    bar +
    menuButton() +
    '</header>' +
    '<div class="camera">' +
    zoom +
    '</div><footer>' +
    foot +
    '</footer>'
  );
}
export function vendor(r) {
  const stock = (pool) =>
    '<div class="stock">' + pool.map((f) => btn(face(f), 'buy', f, '', r.utility.length >= 3)).join('') + '</div>';
  return (
    head('Utility vendor', 'Free · Tier 1') +
    '<p>One icon, five blanks. Bring up to three dice. Only matched dice are spent when you accept an outcome.</p>' +
    slots(r) +
    '<h3>Mundane</h3>' +
    stock(mundane) +
    '<h3>Arcane</h3>' +
    stock(arcane) +
    group(btn('Done', 'close') + btn('Choose characters', 'depart', '', 'primary'))
  );
}
export function depart(r) {
  return (
    head('Choose three dice', 'Departure / ' + r.party.length + ' of 3') +
    '<p>Each character die has two attribute faces and four blanks. Attributes have no matching events yet.</p>' +
    '<div class="roster">' +
    names
      .map((n) => {
        const selected = r.party.includes(n);
        return btn(
          '<img alt="" src="' + portrait(n) + '"><b>' + n + '</b><span>' + cast[n][0] + '</span>',
          'select',
          n,
          selected ? 'chosen' : '',
          !selected && r.party.length === 3,
          'aria-pressed="' + selected + '"',
        );
      })
      .join('') +
    '</div><h3>Utility dice</h3>' +
    slots(r) +
    group(btn('Visit vendor', 'vendor') + btn('Start run', 'start', '', 'primary', r.party.length !== 3))
  );
}
export function talk(name) {
  return (
    '<div class="conversation"><img alt="" src="' +
    portrait(name) +
    '"><div>' +
    head(name, 'The Lobby') +
    '<p>[PLACEHOLDER] ' +
    cast[name][2] +
    '</p>' +
    btn('Continue', 'close', '', 'primary') +
    '</div></div>'
  );
}
export function kit(r) {
  return (
    head('Challenge dice', 'Act ' + titles[r.act]) +
    '<h3>Character · two matching faces</h3>' +
    r.party.map((n) => '<p>' + n + ' — ' + cast[n][0] + '</p>').join('') +
    '<h3>Utility · one matching face</h3><p>' +
    (r.utility.join(', ') || 'No utility dice remaining') +
    '</p><h3>Sanity · ' +
    r.sanity +
    ' of ' +
    r.settings.sanity +
    '</h3><p>Each die rolls 0, 0, 1, 1, 2 or 2.</p><h3>Boss threshold · ' +
    threshold(r) +
    '</h3><p>Each new room lowers the target by ' +
    rules(r.settings, r.act).reduction +
    '. A failed check costs one Sanity die.</p>'
  );
}
export function mapView(r) {
  const known = new Set(r.visited);
  const cells = new Map();
  for (const id of known) {
    const a = r.rooms[id];
    cells.set(id, { a, exits: Object.keys(a.exits), known: true });
    for (const to of Object.values(a.exits)) if (!known.has(to)) cells.set(to, { a: r.rooms[to], exits: [] });
  }
  const positions = [...cells.values()];
  const axis = (k) => Math.min(...positions.map(({ a }) => a[k]));
  const x = axis('x'),
    y = axis('y');
  const symbols = {
    combat: 'blade',
    mystery: 'question',
    rest: 'cross',
    shop: 'pack',
    treasure: 'relic',
    empty: 'center',
    entrance: 'door',
  };
  return (
    head('Floor map', 'Act ' + titles[r.act] + ' / Boss threshold ' + threshold(r)) +
    '<p>Tap a visited room to return. Dim tiles are unexplored. A crown marks the boss door.</p><div class="scroll"><div class="map">' +
    positions
      .map(({ a, exits, known }) => {
        const here = r.current === a.id,
          boss = a.kind === 'boss';
        const title = here ? 'You are here' : known ? labels[a.kind] : boss ? 'Boss' : 'Unknown';
        const path = exits.map((dir) => '<i class="' + dir + '"></i>').join('');
        return btn(
          path +
            (known ? icon(symbols[a.kind] ?? 'crown') : boss ? icon('crown') : '?') +
            (known && a.crate ? '<b>+</b>' : ''),
          'travel',
          a.id,
          here ? 'here' : known ? 'known' : boss ? 'crown' : 'unknown',
          here || !known,
          'title="' +
            title +
            '" aria-label="' +
            title +
            '" style="grid-area:' +
            (a.y - y + 1) +
            ' / ' +
            (a.x - x + 1) +
            '"',
        );
      })
      .join('') +
    '</div></div><p>Gold marks your position. + indicates an unopened crate.</p>'
  );
}
const cardArt = {
  Strike: 'strike',
  Defend: 'defend',
  Gambit: 'lucky',
  Focus: 'balanced',
  hp: 'chocolate-cookie',
  sanity: 'half-moon-charm',
  campfire: ['furnace-pin', 'candle', 'blight'],
  forge: ['forge-tongs', 'blight'],
  crate: ['catch-tray', 'salvage-guard', 'anvil-drop'],
  boss: ['battering-ram', 'blight'],
};
function card(title, detail, op, value, disabled = false, match = false, art = cardArt[value] ?? cardArt[title]) {
  return btn(
    '<strong class="card-name">' +
      title +
      '</strong><span class="card-art"><img alt="" src="./assets/cards/' +
      art +
      '.webp"></span><span class="card-text">' +
      detail +
      '</span>',
    op,
    value,
    'card ' + (match ? 'match' : ''),
    disabled,
  );
}
export function checkView(r) {
  const p = r.pending,
    sanity = p.target != null;
  const title = {
    boss: 'Boss door',
    crate: 'Supply crate',
    campfire: 'Abandoned Campfire',
    forge: 'Infernal Forge',
  }[p.source];
  const rolled = !!p.dice;
  const hint = sanity
    ? p.source === 'boss'
      ? 'Failure costs one die and leaves the door closed.'
      : 'Failure costs one Sanity die.'
    : p.source === 'crate'
      ? '[PLACEHOLDER] Attempt for Tier 1 resources. Only matched dice are spent.'
      : p.source === 'forge'
        ? '[PLACEHOLDER] Preview the result for ' + p.card + '.'
        : 'Spend Fire and Heal to rest. Any arcane face adds the full reward.';
  const sum = rolled && sanity ? ' / Sum ' + p.dice.reduce((n, d) => n + d.value, 0) : '';
  const dice = rolled
    ? '<div class="dice">' +
      p.dice
        .map((d, i) => {
          const active = p.frozen.includes(i);
          const content = sanity ? d.value : d.value ? face(d.value) : '—';
          return btn(
            '<b>' +
              content +
              '</b><span>' +
              (d.index != null && d.value ? 'Utility' : d.label) +
              '</span>' +
              (active ? '<small>Held</small>' : ''),
            'freeze',
            i,
            'die ' + (active ? 'chosen' : ''),
            !r.luck || (!active && p.frozen.length >= r.settings.freeze),
            'aria-pressed="' + active + '"',
          );
        })
        .join('') +
      '</div>'
    : '<p>' +
      (sanity
        ? r.sanity + ' Sanity dice · Maximum sum ' + 2 * r.sanity
        : 'Utility dice · ' + (r.utility.join(', ') || 'None remaining')) +
      '</p>';
  const options = outcomes(p)
    .map(({ name, needs, used }, i) => {
      const spent = used?.filter((i) => p.dice[i].index != null).length;
      return card(
        name,
        (needs.join(' + ') || 'No match needed') + (spent ? ' · Spend ' + spent : ''),
        'accept',
        i,
        !used,
        !!used,
        sanity ? cardArt.boss[i] : cardArt[p.source][i],
      );
    })
    .join('');
  const tools = rolled
    ? btn(icon('seal') + 'Reroll · 1 Luck', 'reroll', '', '', !r.luck || p.frozen.length === p.dice.length)
    : (['boss', 'forge', 'crate'].includes(p.source) ? btn('Walk away', 'leave') : '') +
      btn('Roll ' + (sanity ? 'Sanity' : 'skill') + ' dice', 'roll', '', 'primary');
  return (
    head(title, sanity ? 'Sanity / Target ' + p.target + sum : 'Skill check') +
    '<p>' +
    hint +
    (sanity && 2 * r.sanity < p.target ? ' Your current dice cannot reach this target.' : '') +
    '</p>' +
    dice +
    '<div class="cards">' +
    options +
    '</div><p>' +
    r.luck +
    ' Luck remaining' +
    (rolled
      ? ' · ' +
        (r.settings.freeze ? 'Tap dice to hold up to ' + r.settings.freeze + '.' : 'Rerolls affect all dice.') +
        ' Choose a highlighted result.'
      : '') +
    '</p>' +
    group(tools)
  );
}
export function encounterPanel(r) {
  const p = r.pending;
  switch (p.type) {
    case 'check':
      return checkView(r);
    case 'result':
      return (
        head(p.title, 'Result') + '<p>' + p.message + '</p>' + group(btn('Continue', 'continue', '', 'primary'))
      );
    case 'fight':
      return (
        head(p.kind === 'boss' ? 'Bell Ringer' : 'Blinkfang', '[PLACEHOLDER] / ' + labels[p.kind]) +
        '<p>Take ' +
        p.damage +
        ' damage · ' +
        r.hp +
        ' → ' +
        Math.max(r.hp - p.damage, 0) +
        ' HP</p>' +
        btn('Resolve fight', 'fight', '', 'primary')
      );
    case 'campfire':
      return (
        head('Abandoned Campfire', 'Mystery') +
        '<p>A few embers still glow. Fire and Heal let you rest. Add an arcane face to recover both HP and Sanity. Otherwise, face a Sanity check of 3.</p>' +
        group(btn('Tend the fire', 'attempt', '', 'primary'))
      );
    case 'rest':
      return (
        head('Rest site', 'Choose one') +
        '<div class="cards">' +
        card('Recover ' + healing(r) + ' HP', r.hp + ' / ' + r.settings.hp + ' HP', 'restore', 'hp') +
        card('Restore 1 die', r.sanity + ' / ' + r.settings.sanity + ' Sanity', 'restore', 'sanity') +
        '</div>'
      );
    case 'forge':
    case 'treasure': {
      const forge = p.type === 'forge';
      return (
        head(forge ? 'Infernal Forge' : 'Treasure', '[PLACEHOLDER] / Card preview') +
        '<p>' +
        (forge
          ? 'Pick a card. Roll Hammer to upgrade it or see it cursed.'
          : 'Pick a card or skip this reward permanently.') +
        ' This preview won’t change your deck.</p><div class="cards">' +
        cards.map((c) => card(c, forge ? 'Forge' : 'Take', 'card', c)).join('') +
        '</div>' +
        group(btn(forge ? 'Leave the forge' : 'Skip', 'leave'))
      );
    }
    case 'shop':
      return (
        head('Shop', '[PLACEHOLDER] / Preview only') +
        '<p>Stock and services are on display. Purchases are unavailable.</p><div class="cards">' +
        [...cards, 'Focus'].map((c, i) => card(c, i === 0 ? 'Half price' : 'Card', '', null, true)).join('') +
        '</div><h3>Utility dice</h3><p>Hammer, Fire, Heal</p><h3>Services</h3><p>Remove a die effect</p>' +
        group(btn('Leave shop', 'continue', '', 'primary'))
      );
  }
}
export function summary(r) {
  const m = r.metrics;
  return (
    head(
      { won: 'Run complete', hp: 'Out of HP', sanity: 'Out of Sanity', abandoned: 'Run abandoned' }[r.status],
      'Act ' + titles[r.act] + ' / ' + esc(r.settings.seed),
    ) +
    '<dl>' +
    Object.entries({
      'Rooms explored': m.rooms,
      'Luck spent': m.luckSpent,
      'Utility dice spent': m.utilitySpent,
      'Sanity dice lost': m.sanityLost,
      'Boss attempts': m.bossAttempts,
    })
      .map(([k, v]) => '<dt>' + k + '</dt><dd>' + v + '</dd>')
      .join('') +
    '</dl>' +
    group(btn('Return to lobby', 'lobby', '', 'primary'))
  );
}
export function settingsView(s) {
  function fields(data, definitions, prefix = '') {
    return Object.entries(definitions)
      .map(
        ([key, [label, min, max]]) =>
          '<label>' +
          label +
          '<input type="number" name="' +
          prefix +
          key +
          '" min="' +
          min +
          '" max="' +
          max +
          '" ' +
          (prefix ? 'placeholder="' + s[key] + '"' : 'required') +
          ' value="' +
          (data[key] ?? '') +
          '"></label>',
      )
      .join('');
  }
  return (
    head('Tune experiment', 'Challenge Dice / v0.1') +
    '<form><label>Seed<input name="seed" maxlength="80" required value="' +
    esc(s.seed) +
    '"></label><h3>Starting resources</h3><div class="fields">' +
    fields(s, globalFields) +
    '</div>' +
    '<h3>Shared floor settings</h3><p>Entrance and boss are extra. Unassigned rooms are empty. The remaining mysteries are Forges.</p><div class="fields">' +
    fields(s, actFields) +
    '</div><h3>Act overrides</h3><p>Leave blank to inherit the shared setting.</p>' +
    s.acts
      .map(
        (act, i) =>
          '<details><summary>Act ' +
          titles[i] +
          ' · <span id="count' +
          i +
          '">' +
          emptyCount(rules(s, i)) +
          ' empty</span></summary><div class="fields">' +
          fields(act, actFields, i + '.') +
          '</div></details>',
      )
      .join('') +
    '<p class="error" role="alert"></p><div class="actions"><button type="button" data-op="defaults">Restore defaults</button><button class="primary" type="submit">Apply & reset</button></div></form>'
  );
}
export function readSettings(form) {
  const data = { acts: [{}, {}, {}] };
  for (const [k, v] of new FormData(form)) {
    if (k === 'seed') data.seed = v.trim();
    else if (k.includes('.')) {
      const [i, field] = k.split('.');
      if (v !== '') data.acts[i][field] = Number(v);
    } else data[k] = Number(v);
  }
  return data;
}
