import { features, encounters, boothServices, mysteries } from './encounters.mjs?v=66';
import { afflicted, afflictions } from './afflictions.mjs?v=61';
import { icon } from '../isometric/sprites.mjs';
import { cards } from '../content.mjs';
import { bonds } from './bonds.mjs';
import {
  cost,
  affordable,
  hearts,
  maxHearts,
  cardHearts,
  soloCards,
  normalStarter,
  earned,
  has,
  available,
  classmates,
  offered,
  sanityLimit,
  tier,
  capacity,
} from './unlocks.mjs?v=61';
import { smithable, curses } from './combat.mjs?v=66';
import { combatPanel, card, describe, btn, esc } from './card-ui.mjs?v=65';
export { btn, esc };
import {
  cast,
  magic,
  checkOptions,
  unavailable,
  owned,
  inWorld,
  singleRoll,
  pool,
  character,
  socketOf,
} from './dice.mjs?v=66';
import { globalFields, actFields, rules, emptyCount } from './floor.mjs?v=61';
import { maskPosition } from './atlas.mjs?v=61';
import {
  cinderSite,
  healing,
  cleanseCost,
  simulations,
  diceOffers,
  growth,
  recipients,
  giftPrice,
} from './run.mjs?v=66';

const symbol = (op, id, label) =>
  btn(icon(id), op, '', 'square', false, 'aria-label="' + label + '" title="' + label + '"');
export const menuButton = () => symbol('menu', 'menu', 'Menu');
const group = (html) => '<div class="actions">' + html + '</div>';
export const head = (title) => '<h2>' + title + '</h2>';
const portrait = (name) => './assets/isometric/riso/cast/' + cast[name][1] + '-neutral.webp';
const titles = ['I', 'II', 'III'];
const roster = (r) =>
  classmates.filter((n) => available(r, n) || r.party.includes(n)).map((n) => character(n, r));
export function definitions(r) {
  const offers = r.status === 'lobby' || r.pending?.type === 'shop' ? diceOffers(r).map((o) => o.die) : [];
  const practice = r.pending?.source === 'dummy' ? pool(r) : [];
  return new Map([...offers, ...roster(r), ...owned(r), ...practice].map((d) => [d.id, d]));
}
const slot = (d, area) =>
  `<span class="anchor" data-die="${esc(d.id)}" data-slot="${area}/${esc(d.id)}"></span>`;
const hudIcons = {
  HP: 'heart',
  Luck: 'luck',
  Silver: 'silver',
  Gift: 'gifts',
  Cinder: 'cinder',
  Essence: 'essence',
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
  const garden =
    r.status === 'playing' &&
    !r.pending &&
    r.utility.length < capacity(r) &&
    r.plots.some((p) => p?.age === growth)
      ? symbol('garden', 'supplies', 'Harvest')
      : '';
  const deck = garden + (r.deck ? symbol('deck', 'deck', 'Deck') : '');
  const collected = Object.entries(r.resources)
    .map(([name, n]) => counter(name, name, n))
    .join('');
  const bank = counter('gifts', 'Gifts', r.gifts);
  const gift =
    r.status === 'playing' && recipients(r).length
      ? btn(bank, 'gifts', '', 'gift-bank', false, 'aria-label="Give a gift"')
      : bank;
  const resources = `<div class="resources" aria-label="Resources" aria-live="polite">${counter('fractals', 'Fractals', r.fractals)}${counter('cinder', 'Cinder', r.cinder)}${gift}${counter('essence', 'Boss Essence', r.bossEssence)}${collected}</div>`;
  // Leave gaps for dice in play so all other dice slide straight down and back.
  const active = new Set(
    park ? (r.pending.dice ?? (r.pending.type === 'check' ? pool(r) : [])).map((d) => d.id) : [],
  );
  const dice = owned(r)
    .map((d) => {
      if (active.has(d.id)) return `<span class="gap ${d.family}"></span>`;
      const title = String(d.faces[0]).includes('/')
        ? d.faces[0]
        : d.family === 'character'
          ? d.label + ' · ' + d.faces.filter(Boolean).join(' / ')
          : d.label;
      return `<button class="piece ${d.family}" aria-label="${esc(title)}">${slot(d, park ? 'park' : 'hud')}</button>`;
    })
    .join('');
  return `<header>${stats}${resources}${deck}${menuButton()}</header><footer${park ? ' inert class="parked" aria-hidden="true"' : ''}>${dice}</footer>`;
}
function diceStock(offers, currency, counter = '') {
  return (
    '<div class="stock">' +
    counter +
    offers
      .map(({ die, value, level, cost, available }) => {
        const units = currency === 'Fractal' && cost > 1 ? 'Fractals' : currency;
        const aria = `aria-label="Buy Tier ${level} ${die.faces[0]} for ${cost} ${units}"` +
          (counter ? ' aria-describedby="die-capacity"' : '');
        return (
          '<div>' +
          btn(slot(die, 'vendor'), 'buy', value, 'piece', !available, aria) +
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
  const offers = diceOffers(r);
  const levels = tier(r, 'utility');
  const count = `<span class="vendor-count">${r.utility.length}/${capacity(r)}</span>`;
  return (
    head('Utility vendor ' + count) +
    (r.party.length === 3
      ? '<div class="site-preview">' +
        richText(
          '[Cinder] ' +
            features[cinderSite(r)] +
            ' ' +
            encounters[cinderSite(r)].map((o) => '[' + o.needs[0] + ']').join(' '),
        ) +
        '</div>'
      : '') +
    `<div class="vendor-stock${levels > 1 ? ' tiered' : ''}">` +
    Array.from({ length: levels }, (_, index) => {
      const level = index + 1;
      const dice = offers.filter((o) => o.level === level);
      return `<section><h3>Tier ${level}</h3>${diceStock(dice, 'Fractal')}</section>`;
    }).join('') +
    '</div>'
  );
}
export function progression(r, hide, filter) {
  const rows = offered(r);
  const groups = [...new Set(rows.map((u) => u.group))];
  const options = ['All', ...groups]
    .map((g) => '<option ' + (filter === g ? 'selected' : '') + '>' + g + '</option>')
    .join('');
  const sections = groups
    .filter((g) => filter === 'All' || filter === g)
    .map((group) => {
      const entries = rows.filter((u) => u.group === group && !(hide && has(r, u.id)));
      if (!entries.length) return '';
      return (
        '<section><h3>' +
        group +
        '</h3>' +
        entries
          .map((u) => {
            const done = has(r, u.id);
            const body = '<span><b>' + esc(u.title) + '</b><small>' + esc(u.description) + '</small></span>';
            const price = cost(u.id);
            const label = [
              price.fractals && price.fractals + ' [Fractals]',
              price.cinder && price.cinder + ' [Cinder]',
            ]
              .filter(Boolean)
              .join(' ');
            return done
              ? '<div class="earned">' + body + '<strong>✓ Unlocked</strong></div>'
              : btn(
                  body + '<strong>' + richText(label || 'Unlock') + '</strong>',
                  'unlock',
                  u.id,
                  'learn',
                  !affordable(r, u.id),
                );
          })
          .join('') +
        '</section>'
      );
    })
    .join('');
  return (
    head('Unlocks') +
    '<div class="unlock-tools"><select aria-label="Category" id="unlock-group">' +
    options +
    '</select><label><input type="checkbox" id="hide-earned" ' +
    (hide ? 'checked' : '') +
    '> Hide unlocked</label></div>' +
    '<div class="unlock-list">' +
    (sections || '<p>All unlocked</p>') +
    '</div>'
  );
}
export function garden(r) {
  return (
    head('Magic Seeds') +
    '<div class="garden">' +
    r.plots
      .map((plant, i) => {
        if (!plant && r.status !== 'lobby') return '';
        const title = '<b>Plot ' + (i + 1) + '</b>';
        const ready = plant?.age === growth;
        const action = !plant
          ? btn('Plant seed', 'plant', i, 'witch')
          : ready
            ? btn('Harvest', 'harvest', i, 'witch primary', r.utility.length >= capacity(r))
            : '<progress value="' + plant.age + '" max="' + growth + '"></progress>';
        return (
          '<div>' +
          title +
          (plant ? richText('[' + plant.label + ']') + ' ' + plant.label : '') +
          action +
          '</div>'
        );
      })
      .join('') +
    '</div>'
  );
}
export function simulator() {
  const choices = Object.entries(simulations).map(([value, label]) => btn(label, 'simulate', value));
  return head('Simulate a run') + '<nav>' + choices.join('') + '</nav>';
}
function shopView(r) {
  const p = r.pending,
    curse = curses(r)[0];
  const offers = p.offers
    .map(({ key, name, cost, sold, original }) =>
      card(
        { key },
        btn(
          sold ? 'Sold' : (original ? '<s>' + original + '</s> ' : '') + richText(cost + ' [Silver]'),
          'buyCard',
          key,
          'witch',
          sold || cost > r.silver,
          'aria-label="' + esc(sold ? name + ' sold' : 'Buy ' + name + ' for ' + cost + ' Silver') + '"',
        ),
      ),
    )
    .join('');
  const service = !has(r, 'shop-cleanse')
    ? ''
    : afflicted(r)
        .map((d) =>
          btn(
            afflictions[d.affliction].name + ' · ' + d.label + ' ' + richText(cleanseCost + ' [Silver]'),
            'cleanse',
            d.id,
            'witch',
            r.silver < cleanseCost,
          ),
        )
        .join('') +
      (afflicted(r).length && !curse
        ? ''
        : btn(
            'Remove an Affliction <span>' + richText(cleanseCost + ' [Silver]') + '</span>',
            'cleanse',
            '',
            'witch',
            !curse || r.silver < cleanseCost,
          ));
  const limit = capacity(r);
  const full = r.utility.length >= limit;
  const counter = `<span id="die-capacity" role="status" class="die-capacity${full ? ' full' : ''}">Utility Dice <b>${r.utility.length}/${limit}${full ? ' · Full' : ''}</b></span>`;
  return `<div class="wares">
    <div class="offers">${offers}</div>
    ${diceStock(diceOffers(r), 'Silver', counter)}
    <div class="services">${service}${btn('Leave shop', 'continue', '', 'witch primary')}</div>
  </div>`;
}
export function depart(r) {
  return (
    head(r.pending?.type === 'replace' ? 'Choose replacements to continue' : 'Choose your party') +
    '<div class="roster">' +
    roster(r)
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
            '</b><small class="bond-count">' +
            hearts(r, n) +
            '</small><span class="pair">' +
            richText([...new Set(d.faces.filter(Boolean))].map((face) => '[' + face + ']').join(' ')) +
            '</span>',
          'select',
          n,
          selected ? 'chosen' : '',
          r.pending?.kept?.includes(n) || (!selected && r.party.length === 3),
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
        'witch primary',
        r.party.length !== 3,
      ),
    )
  );
}
export function heartReward(name, rank) {
  if (cardHearts.includes(rank)) return 'Card · ' + cards[soloCards(name)[cardHearts.indexOf(rank)]].name;
  if (rank === 5) return 'Starter · ' + cards[bonds[name].starter].name;
  if (rank === 10) return bonds[name].relic + ' · ' + bonds[name].description;
  const face = rank === 2 ? cast[name][0][0] : rank === 4 ? cast[name][0][1] : magic[name];
  return 'Die · +1 [' + face + '] ' + face;
}
export function talk(name, r = {}) {
  const level = hearts(r, name);
  const choices =
    level >= 5
      ? '<div class="starter-options">' +
        [normalStarter(name), bonds[name].starter]
          .map((key, i) => {
            const chosen = Boolean(r.alternate[name]) === !!i;
            return btn(
              esc(cards[key].name),
              'starter',
              name,
              chosen ? 'chosen' : '',
              chosen,
              'aria-pressed="' + chosen + '"',
            );
          })
          .join('') +
        '</div>'
      : '';
  const rows = Array.from({ length: maxHearts }, (_, i) => {
    const rank = i + 1;
    return (
      '<li class="' +
      (earned(r, name, rank) ? 'reached' : rank === level + 1 ? 'next' : '') +
      '"><strong>' +
      rank +
      '</strong><span>' +
      richText(heartReward(name, rank)) +
      '</span></li>'
    );
  }).join('');
  return (
    '<div class="bond-profile"><img src="' +
    portrait(name) +
    '" alt=""><div>' +
    head(name) +
    '<p>' +
    esc(cast[name][2]) +
    '</p><div class="bond-meter" aria-label="' +
    level +
    ' hearts">' +
    Array.from(
      { length: maxHearts },
      (_, i) => '<i class="hud-icon glyph-heart ' + (i < level ? 'filled' : '') + '"></i>',
    ).join('') +
    '</div></div></div>' +
    choices +
    '<ol class="bond-path">' +
    rows +
    '</ol>'
  );
}
export function giveGift(r) {
  return (
    head('Give a gift') +
    '<div class="recipients">' +
    recipients(r)
      .map((name) => {
        const level = hearts(r, name);
        return btn(
          '<img alt="" src="' +
            portrait(name) +
            '"><span><b>' +
            name +
            '</b><small>' +
            richText(heartReward(name, level + 1)) +
            '</small></span><strong class="bond-count">' +
            level +
            ' → ' +
            (level + 1) +
            '</strong>',
          'give',
          name,
          'gift-option',
        );
      })
      .join('') +
    '</div>' +
    group(btn('Keep gift', 'close'))
  );
}
export function exchange(r) {
  return (
    head('Gift exchange') +
    '<div class="trade">' +
    richText('1 [Gift] → ' + giftPrice + ' [Fractals]') +
    '</div>' +
    group(btn('Trade', 'exchangeGift', '', 'witch primary', !r.gifts))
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
        : `<button class="rolled" data-roll="${d.id}" aria-label="${label}" aria-pressed="false">${slot(d, 'tray')}</button>`;
  const pin =
    r.settings.freeze && !singleRoll(p) && !placed && r.luck && !['lust', 'gluttony'].includes(d.affliction)
      ? btn(
          held ? 'Held' : 'Hold',
          'freeze',
          i,
          'witch pin',
          !held && p.frozen.length >= r.settings.freeze,
          'aria-pressed="' + held + '"',
        )
      : '';
  return '<div class="tray-cell">' + piece + pin + '</div>';
}
function effectText(e) {
  return [
    e.method === 'melt'
      ? 'Remove card'
      : e.count === 2
        ? 'Upgrade 2 cards'
        : e.method === 'reforge'
          ? 'Upgrade card'
          : '',
    e.cinder && '+1 [Cinder]',
    e.afflict && '+1 Affliction',
    e.luck && (e.luck > 0 ? '+' : '') + e.luck + ' [Luck]',
    e.silver && (e.silver > 0 ? '+' : '') + e.silver + ' [Silver]',
    e.fractals && '+' + e.fractals + ' [Fractal]',
    e.sanity && '+1 Sanity die',
    e.hp && (e.hp > 0 ? '+' : '') + e.hp + ' [HP]',
    e.cleanse && 'Lift Affliction',
    e.target && 'Sanity check (' + e.target + ')',
  ]
    .filter(Boolean)
    .join(' · ');
}
function effectLabel(o) {
  return '<span class="requires">' + richText(effectText(o.effect)) + '</span>';
}
function choice(p, o, i) {
  const { name, needs, used, blocked, effect } = o;
  const sanity = p.target != null;
  const sockets =
    sanity || (p.source === 'locker' && i === 2)
      ? ''
      : needs.map((face, j) => socket(p, face, i + '/' + j)).join('');
  const detail = sanity ? '<span class="requires">' + esc(needs[0]) + '</span>' : '';
  const title = esc(name);
  const note = effect ? effectLabel(o) : detail;
  const content = `<span><strong>${title}</strong>${note}${blocked ? '<span class="blocked">' + esc(blocked) + '</span>' : ''}</span>`;
  return `<div class="outcome${needs.length && !sanity && !used ? ' unfilled' : ''}${blocked ? ' impossible' : ''}">${btn(content, 'accept', i, 'finish' + (used && (sanity || used.length) ? ' match' : ''), !used)}${sockets ? '<div class="sockets">' + sockets + '</div>' : ''}</div>`;
}
function tray(r, previewOnly = false) {
  const p = r.pending;
  const dice = p.dice ?? pool(r);
  if (!dice.length) return '';
  const items = dice
    .map((d, i) => ({ d, i }))
    .sort((a, b) => Number(b.d.index != null) - Number(a.d.index != null))
    .map(({ d, i }) =>
      previewOnly
        ? '<span class="rolled">' + slot(d, 'tray') + '</span>'
        : !p.dice
          ? `<button class="unrolled" aria-label="${esc(d.label)}">${slot(d, 'tray')}</button>`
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
  let controls = !p.dice
    ? group(btn('Walk away', 'leave') + btn('Try the door', 'roll', '', 'witch primary'))
    : !p.dice.length || singleRoll(p)
      ? ''
      : btn('Reroll<span>(-1 Luck)</span>', 'reroll', '', 'witch reroll', !canReroll);
  if (features[p.source]) controls = group(btn('Leave', 'leave') + controls + btn('Give up', 'finishAttempt'));
  const newEvent = mysteries[p.source] || features[p.source];
  const title = newEvent ? '<div class="site-title">' + newEvent + '</div>' : '';
  return (
    title +
    (choices.length >= 4 ? '<div class="choices paired">' : choicesOpen) +
    choices
      .map((o, i) =>
        newEvent && p.target == null && o.blocked && o.needs.length === 0 ? '' : choice(p, o, i),
      )
      .join('') +
    '</div><div class="tabletop">' +
    hint +
    tray(r) +
    controls +
    '</div>'
  );
}
export function upgradeCards(r, showUpgrades = false) {
  return smithable(r, 'reforge')
    .filter((c) => !r.pending.selected?.includes(c.id))
    .map((copy) => {
      const print = showUpgrades ? { ...copy, up: true } : copy;
      const { title, text, detail } = describe(print);
      const label = esc('Upgrade ' + title + ' · ' + text + ' · ' + detail);
      return btn(
        '',
        'card',
        copy.id,
        'portrait',
        false,
        `data-print="${esc(JSON.stringify(print))}" aria-label="${label}"`,
      );
    })
    .join('');
}
export function encounterPanel(r) {
  const p = r.pending;
  switch (p.type) {
    case 'booth':
      return (
        choicesOpen +
        btn('Confession Booth<span>Roll dice</span>', 'roll') +
        boothServices
          .map((o, i) =>
            btn(
              o.name + '<span>' + richText('15 [Silver]') + '</span>',
              'service',
              i,
              'witch',
              !!unavailable(r, o.effect),
            ),
          )
          .join('') +
        btn('Leave', 'leave') +
        '</div>'
      );
    case 'purify':
      return (
        '<div class="picker purify">' +
        head('Lift an Affliction') +
        '<div class="purify-list">' +
        afflicted(r)
          .map((d) =>
            btn(
              slot(d, 'cleanse') + '<b>' + afflictions[d.affliction].name + '</b> ' + d.label,
              'purify',
              d.id,
            ),
          )
          .join('') +
        '</div>' +
        btn('Back', 'back') +
        '</div>'
      );
    case 'check':
      return checkView(r);
    case 'result':
      return (
        '<div class="choices">' +
        btn(esc(p.message) + '<span>Continue</span>', 'continue', '', 'witch primary') +
        '</div>'
      );
    case 'fight':
      return combatPanel(r);
    case 'rest': {
      const bed = p.source === 'bed';
      const gain = Math.min(healing(r), r.settings.hp - r.hp);
      return (
        choicesOpen +
        btn(
          (gain ? 'Recover ' + gain + ' HP' : 'Recover HP') + ' · ' + r.hp + ' / ' + r.settings.hp,
          'restore',
          'hp',
        ) +
        btn(
          (r.sanity.length < r.settings.sanity ? 'Restore 1 Sanity die' : 'Restore Sanity') +
            ' · ' +
            r.sanity.length +
            ' / ' +
            r.settings.sanity,
          'restore',
          'sanity',
        ) +
        (bed ? btn('Walk away', 'leave') : '') +
        '</div>'
      );
    }
    case 'smith': {
      const approach = checkOptions(r).choices[p.row];
      const method = approach.effect.method;
      const upgrade = method === 'reforge';
      const cards = upgrade
        ? upgradeCards(r)
        : smithable(r, method)
            .map((c) => card(c, btn('Melt #' + c.id, 'card', c.id)))
            .join('');
      return (
        '<div class="picker">' +
        head(
          approach.effect.count === 2
            ? p.selected
              ? 'Choose second upgrade'
              : 'Choose first upgrade'
            : upgrade
              ? 'Reforge a card'
              : 'Choose a card to remove',
        ) +
        (upgrade ? '' : effectLabel(approach)) +
        '<div class="forge-controls">' +
        btn('Back', 'back') +
        (upgrade ? '<label><input type="checkbox" id="view-upgrades">View upgrades</label>' : '') +
        '</div><div class="catalogue">' +
        cards +
        '</div></div>' +
        (p.dice?.length ? '<div class="tabletop">' + tray(r, true) + '</div>' : '')
      );
    }
    case 'reward':
    case 'treasure':
      return (
        '<div class="picker">' +
        head(p.type === 'reward' ? 'Victory · Choose a card' : 'Treasure') +
        '<div class="catalogue">' +
        p.cards.map((key) => card({ key }, btn('Take', 'card', key, 'witch primary'))).join('') +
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
    group(btn('Return to lobby', 'lobby', '', 'witch primary'))
  );
}
export function settingsView(s, r) {
  function fields(data, definitions, prefix = '') {
    return Object.entries(definitions)
      .filter(([key]) => key !== 'shop' || !r || has(r, 'shop'))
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
          (key === 'sanity' && r ? sanityLimit(r) : max) +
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
    '<h3>Shared floor settings</h3><p>Entrance and boss are extra. Beds, Crates, Silver Piles and treasure chests can share rooms. Leave Silver Piles blank to match the combat count.</p><div class="fields">' +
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
          emptyCount(r && !has(r, 'shop') ? { ...rules(s, i), shop: 0 } : rules(s, i)) +
          ' without encounters</span></summary><div class="fields">' +
          fields(act, actFields, i + '.') +
          '</div></details>',
      )
      .join('') +
    '<p class="error" role="alert"></p><div class="actions"><button class="witch" type="button" data-op="defaults">Restore defaults</button><button class="witch primary" type="submit">Apply & reset</button></div></form>'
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
