import { icon } from '../isometric/sprites.mjs';
import { gameData } from '../game-data.mjs';
import {
  names,
  cast,
  checkOptions,
  owned,
  hudDice,
  pool,
  character,
  die,
  shopDie,
  socketOf,
} from './dice.mjs';
import { mundane, globalFields, actFields, rules, emptyCount } from './floor.mjs';
import { maskPosition } from './atlas.mjs';
import {
  cards,
  canRestore,
  healing,
  canBuy,
  price,
  forgeCards,
  curses,
  cleanseCost,
  dieCost,
  shopDice,
} from './run.mjs';

export const esc = (v) =>
  String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
export const btn = (text, op, v = '', style = '', disabled = false, attr = '') =>
  `<button data-op="${op}" data-value="${esc(v)}" class="${style}" ${disabled ? 'disabled' : ''} ${attr}>${text}</button>`;
const symbol = (op, id, label) =>
  btn(icon(id), op, '', 'square', false, 'aria-label="' + label + '" title="' + label + '"');
export const menuButton = () => symbol('menu', 'menu', 'Menu');
const group = (html) => '<div class="actions">' + html + '</div>';
export const head = (title) => '<h2>' + title + '</h2>';
const portrait = (name) => './assets/isometric/riso/cast/' + cast[name][1] + '-neutral.webp';
const titles = ['I', 'II', 'III'];
const stock = mundane.map((label) => die('utility', label, 'stock-' + label));
const shopStock = shopDice.map((label) => shopDie(label, 'stock-' + label));
const roster = names.map(character);
export function definitions(r) {
  const offers = r.pending?.type === 'shop' ? shopStock : stock;
  return new Map([...offers, ...roster, ...owned(r)].map((d) => [d.id, d]));
}
const slot = (d, area) =>
  `<span class="anchor" data-die="${esc(d.id)}" data-slot="${area}/${esc(d.id)}"></span>`;
const hudIcons = {
  HP: 'heart',
  Luck: 'luck',
  Silver: 'silver',
  Fractal: 'fractals',
  Fractals: 'fractals',
  Reagent: 'Reagent',
  Greenery: 'Greenery',
  Indulgence: 'Indulgence',
};
// Only known sprite names expand. Text and unrecognized tokens remain literal.
export function richText(text) {
  return esc(text).replace(/\[([A-Za-z]+)\]/g, (token, label) => {
    const attr = `role="img" aria-label="${label}" title="${label}"`;
    if (Object.hasOwn(hudIcons, label))
      return `<i class="inline-icon hud-icon glyph-${hudIcons[label]}" ${attr}></i>`;
    const pos = maskPosition(label);
    return pos ? `<i class="inline-icon face-mark" style="mask-position:${pos}" ${attr}></i>` : token;
  });
}
function counter(id, label, value) {
  const glyph = `<i class="hud-icon glyph-${esc(id)}" aria-hidden="true"></i>`;
  return `<span role="img" class="${id}" title="${label}" aria-label="${label} ${value}">${glyph}${value}</span>`;
}
export function hud(r, checking) {
  const stats =
    r.status === 'playing'
      ? `<div class="stats" aria-label="Run">${counter('heart', 'HP', r.hp + '/' + r.settings.hp)}${counter('luck', 'Luck', r.luck)}</div>`
      : '';
  const collected = Object.entries(r.resources)
    .map(([name, n]) => counter(name, name, n))
    .join('');
  const resources = `<div class="resources" aria-label="Resources" aria-live="polite">${r.status === 'lobby' ? '' : counter('silver', 'Silver', r.silver)}${counter('fractals', 'Fractals', r.fractals)}${collected}</div>`;
  const dice = hudDice(r, checking)
    .map((d) => {
      const title = d.family === 'character' ? d.label + ' · ' + d.faces[0] : d.label;
      return `<button class="piece ${d.family}" aria-label="${esc(title)}" title="${esc(title)}">${slot(d, 'hud')}</button>`;
    })
    .join('');
  return `<header>${stats}${resources}${menuButton()}</header><footer>${dice}</footer>`;
}
function diceStock(r, labels, cost, currency) {
  return (
    '<div class="stock">' +
    labels
      .map((label) => {
        const die = stock.find((d) => d.label === label);
        const aria = 'aria-label="Buy ' + label + ' for ' + cost + ' ' + currency + '"';
        return (
          '<div>' +
          btn(slot(die, 'vendor'), 'buy', label, 'piece', !canBuy(r), aria) +
          '<span class="price"><b>' +
          cost +
          '</b> ' +
          richText('[' + currency + ']') +
          '</span></div>'
        );
      })
      .join('') +
    '</div>'
  );
}
export function vendor(r) {
  return head('Utility vendor') + diceStock(r, mundane, price, 'Fractal');
}
function shopView(r) {
  const p = r.pending,
    curse = curses(r)[0];
  const offers = p.offers
    .map(({ name, cost, sold }) =>
      btn(
        '<strong>' + name + '</strong><span>' + (sold ? 'Sold' : richText(cost + ' [Silver]')) + '</span>',
        'buyCard',
        name,
        'offer',
        sold || cost > r.silver,
      ),
    )
    .join('');
  const service = btn(
    '<strong>Remove an Affliction</strong><span>' + richText(cleanseCost + ' [Silver]') + '</span>',
    'cleanse',
    '',
    'offer',
    !curse || r.silver < cleanseCost,
  );
  return (
    head('Shop') +
    `<div class="wares">
    <section><h3>Cards</h3><div class="offers">${offers}</div></section>
    <section><h3>Utility Dice</h3>${diceStock(r, p.diceStock, dieCost, 'Silver')}
    <p>${r.utility.length === 3 ? 'Utility Dice full' : r.utility.length + ' / 3 dice carried'}</p>
    ${service}<p>${curse ? 'Lift the curse on ' + esc(curse) : 'No afflictions'}</p></section></div>` +
    group(btn('Leave shop', 'continue', '', 'primary'))
  );
}
export function depart(r) {
  return (
    '<h2>Choose three dice</h2><div class="roster">' +
    roster
      .map((d) => {
        const n = d.label,
          selected = r.party.includes(n);
        return btn(
          '<img alt="" src="' + portrait(n) + '">' + slot(d, 'roster') + '<b>' + n + '</b>',
          'select',
          n,
          selected ? 'chosen' : '',
          !selected && r.party.length === 3,
          'aria-pressed="' + selected + '"',
        );
      })
      .join('') +
    '</div>' +
    group(btn('Start run', 'start', '', 'primary', r.party.length !== 3))
  );
}
export function talk(name) {
  return (
    '<div class="conversation"><img alt="" src="' +
    portrait(name) +
    '"><div>' +
    head(name) +
    '<p>[PLACEHOLDER] ' +
    cast[name][2] +
    '</p>' +
    btn('Continue', 'close', '', 'primary') +
    '</div></div>'
  );
}
// Only the Forge shows the sample deck. Use the base cards' text and
// die requirements without importing their combat mechanics.
function deckCard(name, status) {
  const id = { Gambit: 'lucky', Focus: 'balanced' }[name] ?? name.toLowerCase();
  const card = gameData.cards[id];
  const upgraded = status === 'Upgraded',
    cursed = status === 'Cursed';
  const description = upgraded ? card.upgraded : card.text;
  const text = cursed
    ? 'A curse. Cannot be played.'
    : name === 'Riposte'
      ? 'First full block each round deals ' + (upgraded ? 8 : 6) + ' damage back. Exhaust.'
      : description;
  const requirement = cursed ? '×' : (upgraded ? card.upgradedSlots : card.slots)[0];
  const face = { '*': 'Any', E: 'Even', O: 'Odd' }[requirement] ?? requirement;
  const title = cursed ? name + ' (Curse)' : name + (upgraded ? ' +' : '');
  return btn(
    `<strong>${esc(title)}</strong><span class="card-text">${esc(text)}</span><span class="card-slot" aria-label="Die slot ${face}">${face}</span>`,
    'card',
    name,
    'deck-card',
  );
}
function socket(p, face, key) {
  const id = p.slots[key];
  const symbol = `<i class="face-mark" aria-hidden="true" style="mask-position:${maskPosition(face)}"></i>`;
  const content = id ? slot({ id }, 'socket/' + key) : symbol;
  const label = id
    ? 'Return ' + esc(p.dice.find((d) => d.id === id).label) + ' to the tray'
    : esc(face) + ' slot';
  return `<button class="socket" data-socket="${key}" data-need="${face}" ${id ? 'data-roll="' + id + '"' : ''} aria-label="${label}" title="${label}">${content}</button>`;
}
function trayDie(r, d, i) {
  const p = r.pending,
    placed = socketOf(p, d.id),
    held = p.frozen.includes(i);
  const value = d.value || 'blank';
  const label = esc(d.label + ' · ' + value);
  const piece =
    p.target != null
      ? `<span class="rolled" role="img" aria-label="${label}">${slot(d, 'tray')}</span>`
      : placed
        ? `<button class="return" data-return="${d.id}" aria-label="Return ${label}">↩</button>`
        : `<button class="rolled" data-roll="${d.id}" title="${label}" aria-label="${label}" aria-pressed="false">${slot(d, 'tray')}</button>`;
  const pin =
    r.settings.freeze && !placed && r.luck
      ? btn(
          held ? 'Held' : 'Hold',
          'freeze',
          i,
          'pin',
          !held && p.frozen.length >= r.settings.freeze,
          'aria-pressed="' + held + '"',
        )
      : '';
  return '<div class="tray-cell">' + piece + pin + '</div>';
}
function choice(p, { name, needs, used, blocked }, i) {
  const sanity = p.target != null;
  const sockets = sanity ? '' : needs.map((face, j) => socket(p, face, i + '/' + j)).join('');
  const detail = sanity ? '<span class="requires">' + esc(needs[0]) + '</span>' : '';
  const title = richText(name.replace(/\b(Fractals?|Silver)\b/g, '[$1]'));
  const content = `<span><strong>${title}</strong>${detail}${blocked ? '<span class="blocked">' + esc(blocked) + '</span>' : ''}</span>`;
  return `<div class="outcome${blocked ? ' impossible' : ''}" style="--slots:${sockets ? needs.length : 0}">${btn(content, 'accept', i, 'finish' + (used ? ' match' : ''), !used)}<div class="sockets">${sockets}</div></div>`;
}
export function checkView(r) {
  const p = r.pending,
    sanity = p.target != null;
  const title = {
    boss: 'Boss door',
    hallucination: 'Hallucination',
    silverPile: 'Silver Pile',
    campfire: 'Abandoned Campfire',
    forge: 'Infernal Forge',
  }[p.source];
  const preview = !p.dice;
  const { choices: options, canReroll } = checkOptions(r);
  const sum = sanity && !preview ? p.dice.reduce((total, d) => total + d.value, 0) : 0;
  const empty = !pool(r).length;
  const hint = empty
    ? 'The task feels impossible'
    : preview
      ? 'Reach ' + p.target + ' with your Sanity dice.'
      : sanity
        ? `Target ${p.target} · <strong class="sum">Rolled ${sum}</strong>`
        : 'Drag dice into matching slots to hold them. Tap to take them back.';
  // The preview borrows the actual meshes but never samples a face.
  const tray = (p.dice ?? pool(r))
    .map((d, i) => ({ d, i }))
    .sort((a, b) => Number(b.d.index != null) - Number(a.d.index != null))
    .map(({ d, i }) =>
      preview
        ? `<button class="unrolled" title="${esc(d.label)}" aria-label="${esc(d.label)}">${slot(d, 'tray')}</button>`
        : trayDie(r, d, i),
    )
    .join('');
  const controls = preview
    ? group(btn('Walk away', 'leave') + btn('Try the door', 'roll', '', 'primary', empty))
    : empty
      ? ''
      : btn('Reroll<span>(-1 Luck)</span>', 'reroll', '', 'reroll', !canReroll);
  const choices = options.map((o, i) => choice(p, o, i)).join('');
  return `<div class="check-body"><section class="tabletop">
    ${head(title)}<p>${hint}</p>
    ${empty ? '' : `<div class="tray ${sanity ? 'numeric' : ''}">${tray}</div>`}${controls}
    </section><div class="choices">${choices}</div></div>`;
}
export function encounterPanel(r) {
  const p = r.pending;
  switch (p.type) {
    case 'check':
      return checkView(r);
    case 'result':
      return head(p.title) + '<p>' + p.message + '</p>' + group(btn('Continue', 'continue', '', 'primary'));
    case 'fight':
      return (
        head(p.kind === 'boss' ? 'Bell Ringer' : 'Blinkfang') +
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
        head('Abandoned Campfire') +
        '<p>' +
        richText(
          'A few embers still glow. [Fire] and [Heal] let you rest. Add [Arcane] to recover both HP and Sanity. Otherwise, face a Sanity check of 3.',
        ) +
        '</p>' +
        group(btn('Tend the fire', 'attempt', '', 'primary'))
      );
    case 'rest': {
      const bed = p.source === 'bed';
      const gain = Math.min(healing(r), r.settings.hp - r.hp);
      return (
        head(bed ? 'Rest site' : 'Abandoned Campfire') +
        '<div class="options">' +
        btn(
          (gain ? 'Recover ' + gain + ' HP' : 'HP full') + ' · ' + r.hp + ' / ' + r.settings.hp,
          'restore',
          'hp',
          '',
          !canRestore(r, 'hp'),
        ) +
        btn(
          (r.sanity.length < r.settings.sanity ? 'Restore 1 Sanity die' : 'Sanity full') +
            ' · ' +
            r.sanity.length +
            ' / ' +
            r.settings.sanity,
          'restore',
          'sanity',
          '',
          !canRestore(r, 'sanity'),
        ) +
        (bed ? btn('Walk away', 'leave') : '') +
        '</div>'
      );
    }
    case 'forge':
      return (
        '<h2>Infernal Forge</h2><p class="story">You encounter a forge pulsating with impossibly vibrant purple flame. It looks almost alive. What do you do?</p>' +
        '<div class="fork">' +
        btn('Leave Immediately', 'leave') +
        btn(
          'Try your hand as a smith<span>[Upgrade a card or transform it into a curse]</span>',
          'smith',
          '',
          'primary',
        ) +
        '</div>'
      );
    case 'smith':
      return (
        '<h2>Choose a card to forge</h2><div class="forge-deck">' +
        forgeCards.map((name) => deckCard(name, r.forged?.[name])).join('') +
        '</div>'
      );
    case 'treasure':
      return (
        '<h2>Treasure</h2><p>Choose a card or come back later. This preview won’t change your deck.</p><div class="options">' +
        cards.map((c) => btn('Take ' + c, 'card', c)).join('') +
        '</div>' +
        group(btn('Walk away', 'leave'))
      );
    case 'shop':
      return shopView(r);
  }
}
export function summary(r) {
  const m = r.metrics;
  return (
    head(
      { won: 'Run complete', hp: 'Out of HP', sanity: 'Out of Sanity', abandoned: 'Run abandoned' }[r.status],
    ) +
    '<p>Act ' +
    titles[r.act] +
    ' · Seed ' +
    esc(r.settings.seed) +
    '</p>' +
    '<dl>' +
    Object.entries({
      'Rooms explored': m.rooms,
      'Luck spent': m.luckSpent,
      'Utility dice used': m.utilityUsed,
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
          (prefix || key === 'silverPiles'
            ? 'placeholder="' + (s[key] ?? 'Match combat') + '"'
            : 'required') +
          ' value="' +
          (data[key] ?? '') +
          '"></label>',
      )
      .join('');
  }
  return (
    head('Tune experiment') +
    '<form><label>Seed<input name="seed" maxlength="80" required value="' +
    esc(s.seed) +
    '"></label><h3>Starting resources</h3><div class="fields">' +
    fields(s, globalFields) +
    '</div>' +
    '<h3>Shared floor settings</h3><p>Entrance and boss are extra. Beds, Hallucinations, Silver Piles and treasure chests can share rooms. Leave Silver Piles blank to match the combat count. The remaining mysteries are Forges.</p><div class="fields">' +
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
          ' without encounters</span></summary><div class="fields">' +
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
    } else data[k] = v === '' ? null : Number(v);
  }
  return data;
}
