import { icon } from '../isometric/sprites.mjs';
import { eligible, smithable, curses } from './combat.mjs';
import { cards } from '../content.mjs';
import { combatPanel, card, btn, esc } from './card-ui.mjs';
export { btn, esc };
import {
  names,
  cast,
  checkOptions,
  owned,
  inWorld,
  singleRoll,
  pool,
  character,
  die,
  shopDie,
  socketOf,
} from './dice.mjs';
import { mundane, globalFields, actFields, rules, emptyCount } from './floor.mjs';
import { maskPosition } from './atlas.mjs';
import { canRestore, healing, canBuy, price, cleanseCost, dieCost, shopDice } from './run.mjs';

const symbol = (op, id, label) =>
  btn(icon(id), op, '', 'square', false, 'aria-label="' + label + '" title="' + label + '"');
export const menuButton = () => symbol('menu', 'menu', 'Menu');
const group = (html) => '<div class="actions">' + html + '</div>';
export const head = (title) => '<h2>' + title + '</h2>';
const portrait = (name) => './assets/isometric/riso/cast/' + cast[name][1] + '-neutral.webp';
const titles = ['I', 'II', 'III'];
const stock = mundane.map((label) => die('utility', label, 'stock-' + label));
const shopStock = shopDice.map((label) => shopDie(label, 'stock-' + label));
const roster = names.map(character).sort((a, b) => Number(eligible(b.label)) - Number(eligible(a.label)));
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
export function hud(r) {
  const park = inWorld(r.pending);
  const vitals =
    r.status === 'playing'
      ? counter('heart', 'HP', r.hp + '/' + r.settings.hp) + counter('luck', 'Luck', r.luck)
      : '';
  const stats =
    r.status === 'lobby'
      ? ''
      : `<div class="stats" aria-label="Run" aria-live="polite">${vitals}${counter('silver', 'Silver', r.silver)}</div>`;
  const deck = r.deck ? symbol('deck', 'deck', 'Deck') : '';
  const collected = Object.entries(r.resources)
    .map(([name, n]) => counter(name, name, n))
    .join('');
  const resources = `<div class="resources" aria-label="Resources" aria-live="polite">${counter('fractals', 'Fractals', r.fractals)}${collected}</div>`;
  // Leave gaps for dice in play so all other dice slide straight down and back.
  const active = new Set(
    park ? (r.pending.dice ?? (r.pending.type === 'check' ? pool(r) : [])).map((d) => d.id) : [],
  );
  const dice = owned(r)
    .map((d) => {
      if (active.has(d.id)) return `<span class="gap ${d.family}"></span>`;
      const title =
        d.family === 'character' ? d.label + ' · ' + d.faces.filter(Boolean).join(' / ') : d.label;
      return `<button class="piece ${d.family}" aria-label="${esc(title)}" title="${esc(title)}">${slot(d, park ? 'park' : 'hud')}</button>`;
    })
    .join('');
  return `<header>${stats}${resources}${deck}${menuButton()}</header><footer${park ? ' inert class="parked" aria-hidden="true"' : ''}>${dice}</footer>`;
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
    .map(({ key, cost, sold }) =>
      card(
        { key },
        btn(sold ? 'Sold' : richText(cost + ' [Silver]'), 'buyCard', key, 'offer', sold || cost > r.silver),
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
    <section><h3>Utility Dice</h3><p>Three matching faces. Spend once for a bonus.</p>${diceStock(r, p.diceStock, dieCost, 'Silver')}
    <p>${r.utility.length === 3 ? 'Utility Dice full' : r.utility.length + ' / 3 dice carried'}</p>
    ${service}<p>${curse ? 'Lift the curse on ' + esc(cards[curse.key].name + ' #' + curse.id) : 'No afflictions'}</p></section></div>` +
    group(btn('Leave shop', 'continue', '', 'primary'))
  );
}
export function depart(r) {
  return (
    head(r.pending?.type === 'replace' ? 'Choose replacements to continue' : 'Choose your party') +
    '<div class="roster">' +
    roster
      .map((d) => {
        const n = d.label,
          selected = r.party.includes(n);
        return btn(
          '<img alt="" src="' +
            portrait(n) +
            '">' +
            slot(d, 'roster') +
            '<b>' +
            n +
            '</b><span class="pair">' +
            richText(cast[n][0].map((face) => '[' + face + ']').join(' ')) +
            '</span>',
          'select',
          n,
          selected ? 'chosen' : '',
          !eligible(n) || r.pending?.kept?.includes(n) || (!selected && r.party.length === 3),
          'aria-pressed="' + selected + '"',
        );
      })
      .join('') +
    '</div>' +
    group(
      btn(
        r.pending ? 'Continue' : 'Start run',
        r.pending ? 'resume' : 'start',
        '',
        'primary',
        r.party.length !== 3,
      ),
    )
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
function socket(p, face, key) {
  const id = p.slots[key];
  const symbol = `<i class="face-mark" aria-hidden="true" style="mask-position:${maskPosition(face)}"></i>`;
  const content = id ? slot({ id }, 'socket/' + key) + symbol : symbol;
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
    r.settings.freeze && !singleRoll(p) && !placed && r.luck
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
function effectText(e) {
  return [
    e.method === 'melt' ? 'Remove card' : e.method === 'reforge' ? 'Upgrade card' : '',
    e.silver && '+' + e.silver + ' [Silver]',
    e.fractals && '+' + e.fractals + ' [Fractal]',
    e.sanity && '+1 Sanity die',
    e.hp && (e.hp > 0 ? '+' : '') + e.hp + ' [HP]',
    e.cleanse && 'Lift Affliction',
    e.target && 'Sanity check (' + e.target + ')',
  ]
    .filter(Boolean)
    .join(' · ');
}
function effectLabel(o, committed = false) {
  const success = o.used?.length;
  const preview = !committed && !success && o.bonusAvailable && !o.blocked;
  const upside =
    o.base.hp < 0
      ? 'No damage'
      : o.bonus?.method === 'melt'
        ? effectText({ silver: o.bonus.silver })
        : o.bonus?.cleanse
          ? 'Lift Affliction'
          : o.bonus && effectText(o.bonus);
  const info = preview ? ' → ' + upside : '';
  const cost =
    o.bonusOnly && !o.blocked && !success
      ? '<b class="expense">Slot to cleanse</b>'
      : o.consumes
        ? '<b class="expense">Spends Utility Die</b>'
        : '';
  return (
    '<span class="requires">' +
    richText(effectText(o.effect) + info) +
    (o.lethal ? ' <b class="expense">Lethal</b>' : '') +
    cost +
    '</span>'
  );
}
function choice(p, o, i) {
  const { name, needs, used, blocked, either, base } = o;
  const sanity = p.target != null;
  const sockets = sanity
    ? ''
    : needs.map((face, j) => socket(p, face, i + '/' + j)).join(either ? '<b>OR</b>' : '');
  const detail = sanity ? '<span class="requires">' + esc(needs[0]) + '</span>' : '';
  const title = esc(name);
  const content = `<span><strong>${title}</strong>${base ? effectLabel(o) : detail}${blocked ? '<span class="blocked">' + esc(blocked) + '</span>' : ''}</span>`;
  return `<div class="outcome${o.bonusAvailable === false ? ' no-bonus' : ''}${blocked ? ' impossible' : ''}">${btn(content, 'accept', i, 'finish' + (used && (!base || used.length) ? ' match' : ''), !used)}${sockets ? '<div class="sockets">' + sockets + '</div>' : ''}</div>`;
}
function tray(r, previewOnly = false) {
  const p = r.pending;
  const dice = p.dice ?? pool(r);
  if (!dice.length) return p.source !== 'dummy' ? '' : '<p class="hint">The task feels impossible</p>';
  const items = dice
    .map((d, i) => ({ d, i }))
    .sort((a, b) => Number(b.d.index != null) - Number(a.d.index != null))
    .map(({ d, i }) =>
      previewOnly
        ? '<span class="rolled">' + slot(d, 'tray') + '</span>'
        : !p.dice
          ? `<button class="unrolled" title="${esc(d.label)}" aria-label="${esc(d.label)}">${slot(d, 'tray')}</button>`
          : trayDie(r, d, i),
    )
    .join('');
  return '<div class="tray" style="--count:' + dice.length + '">' + items + '</div>';
}
const choicesOpen = '<div class="choices">';
export function checkView(r) {
  const p = r.pending;
  const { choices, canReroll } = checkOptions(r);
  const sum = p.target != null && p.dice?.reduce((total, d) => total + d.value, 0);
  const hint =
    p.target == null
      ? ''
      : '<p class="hint">Target ' +
        p.target +
        (p.dice ? ' · <strong class="sum">Rolled ' + sum + '</strong>' : '') +
        '</p>';
  const controls = !p.dice
    ? group(btn('Walk away', 'leave') + btn('Try the door', 'roll', '', 'primary', !pool(r).length))
    : !p.dice.length || singleRoll(p)
      ? ''
      : btn('Reroll<span>(-1 Luck)</span>', 'reroll', '', 'reroll', !canReroll);
  return (
    choicesOpen +
    choices.map((o, i) => choice(p, o, i)).join('') +
    (p.source === 'forge' ? btn('Leave immediately', 'leave') : '') +
    '</div><div class="tabletop">' +
    hint +
    tray(r) +
    controls +
    '</div>'
  );
}
export function encounterPanel(r) {
  const p = r.pending;
  switch (p.type) {
    case 'check':
      return checkView(r);
    case 'result':
      return '<div class="choices">' + btn(esc(p.message) + '<span>Continue</span>', 'continue') + '</div>';
    case 'fight':
      return combatPanel(r);
    case 'rest': {
      const bed = p.source === 'bed';
      const gain = Math.min(healing(r), r.settings.hp - r.hp);
      return (
        choicesOpen +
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
        '<div class="choices"><p class="story">You encounter a forge pulsating with impossibly vibrant purple flame. It looks almost alive. What do you do?</p>' +
        btn('Leave Immediately', 'leave') +
        btn('Try your hand as a smith', 'smith', '', '', false) +
        '</div>' +
        (p.dice?.length ? '<div class="tabletop">' + tray(r, true) + '</div>' : '')
      );
    case 'smith': {
      const approach = checkOptions(r).choices[p.row];
      const method = approach.effect.method;
      const choices = smithable(r, method);
      return (
        '<div class="picker">' +
        head('Choose a card to ' + method) +
        effectLabel(approach, true) +
        btn('Back', 'back') +
        '<div class="catalogue">' +
        choices
          .map((c) => card(c, btn((method === 'melt' ? 'Melt #' : 'Upgrade #') + c.id, 'card', c.id)))
          .join('') +
        '</div>' +
        '</div>' +
        (p.dice?.length ? '<div class="tabletop">' + tray(r, true) + '</div>' : '')
      );
    }
    case 'reward':
    case 'treasure':
      return (
        '<div class="picker">' +
        head(p.type === 'reward' ? 'Victory · Choose a card' : 'Treasure') +
        '<div class="catalogue">' +
        p.cards.map((key) => card({ key }, btn('Take', 'card', key, 'primary'))).join('') +
        '</div>' +
        (p.type === 'reward' ? btn('Skip', 'skip') : btn('Walk away', 'leave')) +
        '</div>'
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
      'Utility dice spent': m.utilityUsed,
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
