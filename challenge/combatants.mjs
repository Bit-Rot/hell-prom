import { foes } from '../encounters.mjs';
import { enemyEffects, moveStatuses, playerDebuffs } from '../enemy-rules.mjs';
import { statuses } from '../statuses.mjs';
import { icon } from '../icons.mjs';
import { esc } from './escape.mjs';

const eye =
  '<path fill="#ffe1f0" d="M2 13Q12 -1 22 11Q12 25 2 13Z"/><circle cx="12" cy="12" r="5" fill="#d485ff"/><circle cx="12" cy="12" r="2"/>';
const burn =
  '<path fill="#ff5442" d="M3 14Q3 10 8 6L8 11Q14 6 11 1Q18 4 17 11L20 8Q24 20 13 23Q3 23 3 14Z"/><path fill="#ffec7b" stroke="none" d="M9 18Q9 15 13 12Q13 15 16 17Q17 21 12 21Q9 21 9 18Z"/>';
const arrow = (fill, shade) =>
  `<path fill="${fill}" d="M12 1 23 13H17L18 22H6L7 13H1Z"/><path fill="${shade}" stroke="none" d="M12 5 19 11H15L16 20H12Z"/>`;
const art = {
  buff: arrow('#9cf5b3', '#41b68c'),
  debuff: '<g transform="rotate(180 12 12)">' + arrow('#ff9689', '#e54a64') + '</g>',
  illusion: eye,
  blind: eye + '<path fill="#ff547a" d="M2 20 19 1 22 4 5 23Z"/>',
  frozen:
    '<path fill="#85f6ff" d="M10 1H14V8L20 4L22 8L16 12L22 16L20 20L14 16V23H10V16L4 20L2 16L8 12L2 8L4 4L10 8Z"/>',
  ghost:
    '<path fill="#dedaff" d="M3 22V10A9 9 0 0 1 21 10V22L17 18L12 22L7 18Z"/><path d="M8 9V12M15 9V12" stroke-width="3" stroke-linecap="round"/>',
  dieBurn: burn,
  cardBurn: burn,
  cursed: '<path fill="#dd77ff" d="m12 1 3 7 8 4-8 4-3 7-3-7-8-4 8-4Z"/><circle cx="12" cy="12" r="2"/>',
  stunned:
    '<path fill="#ffb031" d="m14 1 1 7 7-3-4 7 5 5-8-1-3 7-3-7-8 1 5-6-4-6 8 3Z"/><path fill="#fff79c" stroke="none" d="m13 6 1 5 4 2-5 1-1 5-1-5-5-2 5-1Z"/>',
  attack:
    '<path fill="#ff6673" d="M6 15 15 3 23 1 21 9 9 18Z"/><path d="M8 16 22 2 15 4Z" fill="#fff1c4" stroke="none"/><path fill="#ffc467" d="M1 20 6 15 3 12 5 10 14 19 12 21 9 18 4 23Z"/>',
  block:
    '<path fill="#83edff" d="M12 1 22 4 21 14Q20 19 12 23Q4 19 3 14L2 4Z"/><path fill="#3d83da" stroke="none" d="M12 4 19 6 18 14 12 20Z"/>',
  artifact:
    '<path fill="#ffc673" d="m12 1 9 6v10l-9 6-9-6V7Z"/><path fill="#fa628e" d="m12 5 5 7-5 7-5-7Z"/>',
};

const symbols = {
  strength: 'fist',
  dexterity: 'wind',
  weak: 'brokenSword',
  vulnerable: 'debuff',
  thorns: 'spark',
  poison: 'flame',
  plating: 'shield',
  fury: 'flame',
  reduce: 'sap',
  survive: 'heart',
  angry: 'fist',
  calculus: 'split',
  shields: 'shield',
  flint: 'spark',
  loaded: 'die',
  echo: 'wind',
  watchtower: 'crown',
  spillover: 'split',
  calibrationPress: 'hammer',
  furnaceRelay: 'flame',
  pistonEngine: 'hammer',
  pressureBell: 'relic',
  catchTray: 'discard',
  riposte: 'blade',
  rerollFloor: 'die',
  rerollStrength: 'reroll',
  wait: 'question',
};
const label = (key) =>
  statuses[key]?.name ??
  enemyEffects[key]?.[0] ??
  playerDebuffs[key]?.[0] ??
  key.replace(/[A-Z]/g, (m) => ' ' + m).replace(/^./, (m) => m.toUpperCase());

export function mark(key, value = true, tone = '', glyphKey = key) {
  const count = value === true ? '' : esc(value);
  const glyph = art[glyphKey]
    ? `<svg viewBox="0 0 24 24" stroke="#21122d" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true">${art[glyphKey]}</svg>`
    : icon(symbols[glyphKey] ?? (tone === 'harm' ? 'debuff' : 'buff'));
  const name = esc(label(key)) + (count ? ' ' + count : '');
  return `<span class="battle-mark ${tone}" role="img" aria-label="${name}">
    ${glyph}${count ? '<b>' + count + '</b>' : ''}
  </span>`;
}

const dagger = `<svg class="target-dagger" viewBox="0 0 32 48" aria-hidden="true">
  <g stroke="#180e26" stroke-width="3" stroke-linejoin="round">
    <path fill="#f8ac47" d="M12 5 16 2 20 5 19 16H13Z"/>
    <path fill="#65ffca" d="M9 17H23L22 33 16 46 10 33Z"/>
    <path fill="#ffe19a" d="M3 12 13 14 16 11 19 14 29 12 30 19 20 20 16 24 12 20 2 19Z"/>
  </g>
  <path fill="#fffce4" d="M11 21 16 25V41L12 32Z"/>
  <path fill="#ef3261" d="M16 14 19 17 16 21 13 17Z"/>
</svg>`;

function intent(move, targeted) {
  const hits = move.hits > 1 ? '×' + move.hits : '';
  const actions = [
    move.damage != null && mark('attack', move.damage + hits),
    move.block && mark('block', move.block),
    move.strength && mark('strength', move.strength, '', 'buff'),
    ...moveStatuses(move).map(({ id, count }) => mark(id, count, 'harm', 'debuff')),
    ...move.kinds
      .filter((k) => !['block', 'card-status', 'dice-status'].includes(k) && !(k === 'buff' && move.strength))
      .map((k) => mark(k, true, k === 'debuff' ? 'harm' : '')),
    move.wait && mark('wait', true),
  ].filter(Boolean);
  return (
    '<div class="intent" role="group" aria-label="Next move">' +
    (targeted ? dagger : '') +
    actions.join('') +
    '</div>'
  );
}

function vitals(hp, max, block, effects) {
  const badges = Object.entries(effects)
    .filter(([, n]) => n && (typeof n === 'number' || n === true))
    .map(([key, n]) =>
      mark(key, n, playerDebuffs[key] || ['weak', 'vulnerable', 'poison'].includes(key) ? 'harm' : ''),
    )
    .join('');
  const fill = 100 * Math.max(0, Math.min(1, hp / max));
  return `<div class="health"><i style="width:${fill}%"></i><b>${esc(hp)}/${esc(max)} HP</b>
    ${block ? mark('block', block) : ''}
  </div><div class="powers">${badges}</div>`;
}

export function combatants(r, b) {
  const p = b.player;
  const party = vitals(r.hp, r.settings.hp, b.block, {
    strength: p.strength,
    dexterity: p.dexterity,
    weak: p.weak,
    thorns: p.thorns,
    plating: p.plating,
    fury: p.fury,
    reduce: p.reduce,
    survive: p.survive,
    rerollFloor: b.rerollFloor,
    rerollStrength: b.rerollStrength,
    ...p.afflictions,
    ...p.cardEffects,
  });
  return `<div class="fighter" data-fighter="party">
    <span class="actor-hit" tabindex="0" role="img" aria-label="Party"></span><strong>Party</strong>
    ${party}
  </div>
  ${b.enemies.map((e) => opponent(e, e.id === b.target && e.hp > 0)).join('')}`;
}

function opponent(e, targeted) {
  const name = esc(foes[e.key].name);
  const enemy = vitals(e.hp, e.maxHp, e.block, {
    strength: e.strength,
    weak: e.weak,
    vulnerable: e.vulnerable,
    poison: e.poison,
    ...e.effects,
  });
  return `<div class="fighter opponent" data-fighter="enemy">
    <button class="actor-hit" data-enemy="${esc(e.id)}" data-op="combat" data-value="target:${e.id}" aria-label="${name}" aria-pressed="${targeted}" ${e.hp > 0 ? '' : 'disabled'}></button><strong>${name}</strong>
    ${intent(e.intent, targeted)}${enemy}
  </div>`;
}
