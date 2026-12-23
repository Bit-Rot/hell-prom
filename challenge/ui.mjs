import { icon } from '../isometric/sprites.mjs';
import { names, cast, outcomes, owned, character, die, locked, socketOf } from './dice.mjs';
import { mundane, globalFields, actFields, rules, emptyCount } from './floor.mjs';
import { marks } from './atlas.mjs';
import { cards, labels, healing, canBuy, price, forgeCards } from './run.mjs';

export const esc = (v) =>
  String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
export const btn = (text, op, v = '', style = '', disabled = false, attr = '') =>
  `<button data-op="${op}" data-value="${esc(v)}" class="${style}" ${disabled ? 'disabled' : ''} ${attr}>${text}</button>`;
const symbol = (op, id, label) =>
  btn(icon(id), op, '', 'square', false, 'aria-label="' + label + '" title="' + label + '"');
export const menuButton = () => symbol('menu', 'menu', 'Menu');
const group = (html) => '<div class="actions">' + html + '</div>';
export const head = (title, sub = 'Challenge Dice') => '<small>' + sub + '</small><h2>' + title + '</h2>';
const portrait = (name) => './assets/isometric/riso/cast/' + cast[name][1] + '-neutral.webp';
const titles = ['I', 'II', 'III'];
const stock = mundane.map((label) => die('utility', label, 'stock-' + label));
const roster = names.map(character);
export function definitions(r) {
  return new Map([...stock, ...roster, ...owned(r)].map((d) => [d.id, d]));
}
const slot = (d, area) =>
  `<span class="anchor" data-die="${esc(d.id)}" data-slot="${area}/${esc(d.id)}"></span>`;
export function hud(r, checking) {
  const resources =
    r.status === 'playing'
      ? `<span>${icon('heart')}HP ${r.hp}/${r.settings.hp}</span><span>${icon('seal')}Luck ${r.luck}</span>`
      : '';
  const stats = `<div class="stats">${resources}<span class="supplies" aria-live="polite">${icon('supplies')}<span class="currency">Supplies </span>${r.supplies}</span></div>`;
  const dice = owned(r)
    .filter((d) => !checking || !r.pending.dice.some((result) => result.id === d.id))
    .map((d) => {
      const title = d.family === 'character' ? d.label + ' · ' + d.faces[0] : d.label;
      return `<button class="piece ${d.family}" aria-label="${esc(title)}" title="${esc(title)}">${slot(d, 'hud')}</button>`;
    })
    .join('');
  return `<header>${stats}${menuButton()}</header><footer>${dice}</footer>`;
}
export function vendor(r) {
  return (
    '<h2>Utility vendor</h2><div class="stock">' +
    stock
      .map(
        (d) =>
          '<div>' +
          btn(
            slot(d, 'vendor'),
            'buy',
            d.label,
            'piece',
            !canBuy(r),
            'aria-label="Buy ' + d.label + ' for ' + price + ' supply"',
          ) +
          '<span class="price"><b>' +
          price +
          '</b> supply</span><strong>' +
          d.label +
          '</strong></div>',
      )
      .join('') +
    '</div>'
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
    head(name, 'The Lobby') +
    '<p>[PLACEHOLDER] ' +
    cast[name][2] +
    '</p>' +
    btn('Continue', 'close', '', 'primary') +
    '</div></div>'
  );
}
const cardArt = {
  Strike: 'strike',
  Defend: 'defend',
  Gambit: 'lucky',
  Focus: 'balanced',
  Bash: 'bash',
  Riposte: 'riposte',
  Dash: 'dash',
  Fireworks: 'fireworks',
  Backstep: 'backstep',
  Jab: 'jab',
  hp: 'chocolate-cookie',
  sanity: 'half-moon-charm',
  campfire: ['furnace-pin', 'candle', 'blight'],
  forge: ['forge-tongs', 'blight'],
  crate: ['catch-tray', 'salvage-guard', 'anvil-drop'],
  boss: ['battering-ram', 'blight'],
};
function card(
  title,
  detail,
  op,
  value,
  disabled = false,
  match = false,
  art = cardArt[value] ?? cardArt[title],
) {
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
function socket(p, face, key) {
  const id = p.slots[key];
  const symbol =
    face === 'Arcane'
      ? icon('relic')
      : `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${marks[face]}"/></svg>`;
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
function choice(p, { name, needs, used }, i) {
  const sanity = p.target != null;
  const art = cardArt[sanity ? 'boss' : p.source][i];
  const sockets = sanity ? '' : needs.map((face, j) => socket(p, face, i + '/' + j)).join('');
  const detail = sanity ? needs[0] : needs.length ? needs.join(' + ') : 'No dice needed';
  const content = `<img alt="" draggable="false" src="./assets/cards/${art}.webp"><span><strong>${esc(name)}</strong><span class="requires">${esc(detail)}</span></span>`;
  return `<div class="outcome" style="--slots:${sockets ? needs.length : 0}">${btn(content, 'accept', i, 'finish' + (used ? ' match' : ''), !used)}<div class="sockets">${sockets}</div></div>`;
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
  if (!p.dice) {
    const prompt = sanity
      ? 'The door needs a Sanity total of ' + p.target + '. Fall short and you’ll lose one die.'
      : 'Match ' +
        p.faces[0] +
        ' for ' +
        p.rewards[0] +
        '. Add ' +
        p.faces[1] +
        ' for ' +
        p.rewards[1] +
        ' too.';
    return (
      '<h2>' +
      title +
      '</h2><p>' +
      esc(prompt) +
      '</p>' +
      group(btn('Walk away', 'leave') + btn(sanity ? 'Try the door' : 'Open crate', 'roll', '', 'primary'))
    );
  }
  const sum = sanity ? p.dice.reduce((total, d) => total + d.value, 0) : 0;
  const hint = sanity
    ? `Target ${p.target} · <strong class="sum">Rolled ${sum}</strong>`
    : 'Drag dice into matching slots to hold them. Tap to take them back.';
  // Match HUD order so the two groups don't cross during the opening toss.
  const tray = p.dice
    .map((d, i) => ({ d, i }))
    .sort((a, b) => Number(b.d.index != null) - Number(a.d.index != null))
    .map(({ d, i }) => trayDie(r, d, i))
    .join('');
  const reroll = btn(
    'Reroll<span>(-1 Luck)</span>',
    'reroll',
    '',
    'reroll',
    !r.luck || p.dice.every((_, i) => locked(p, i)),
  );
  const choices = outcomes(p)
    .map((o, i) => choice(p, o, i))
    .join('');
  return `<div class="check-body"><section class="tabletop">
    ${head(title, sanity ? 'Sanity check' : 'Skill check')}<p>${hint}</p>
    <div class="tray ${sanity ? 'numeric' : ''}">${tray}</div>${reroll}
    </section><div class="choices">${choices}</div></div>`;
}
export function encounterPanel(r) {
  const p = r.pending;
  switch (p.type) {
    case 'check':
      return checkView(r);
    case 'result':
      return (
        head(p.title, 'Result') +
        '<p>' +
        p.message +
        '</p>' +
        group(btn('Continue', 'continue', '', 'primary'))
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
        card('Restore 1 die', r.sanity.length + ' / ' + r.settings.sanity + ' Sanity', 'restore', 'sanity') +
        '</div>'
      );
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
        forgeCards
          .map((name) =>
            card(
              name,
              r.forged?.[name] ?? 'Choose',
              'card',
              name,
              false,
              false,
              r.forged?.[name] === 'Cursed' ? 'blight' : cardArt[name],
            ),
          )
          .join('') +
        '</div>'
      );
    case 'treasure':
      return (
        '<h2>Treasure</h2><p>Pick a card or skip this reward permanently. This preview won’t change your deck.</p><div class="cards">' +
        cards.map((c) => card(c, 'Take', 'card', c)).join('') +
        '</div>' +
        group(btn('Skip', 'leave'))
      );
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
