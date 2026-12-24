import { galleryKeys } from './unlocks.mjs?v=61';
import { cards } from '../content.mjs';
import { prints } from './illustrations.mjs?v=61';
import { combatants, mark as statusIcon } from './combatants.mjs?v=2';
import { esc } from './escape.mjs';
import { slotRules, countdownCost, reuseCount } from '../game.mjs';
import { battleView, endFightCost, moves, preview } from './combat.mjs?v=61';

export { esc };
export const btn = (text, op, v = '', style = 'witch', disabled = false, attr = '') =>
  `<button data-op="${op}" data-value="${esc(v)}" class="${style}" ${disabled ? 'disabled' : ''} ${attr}>${text}</button>`;

const ruleName = (rule) =>
  ({ '*': 'Any', '**': 'Pair', '***': 'Triple', E: 'Even', O: 'Odd', '6*': '6 ×' })[rule] ?? rule;
export function describe(copy) {
  const c = preview(copy),
    spec = cards[c.key];
  const curse = !!c.obstruction,
    stun = c.statuses?.includes('stunned');
  const title = (curse ? 'Cursed · ' : '') + spec.name + (c.up ? ' +' : '');
  let text = c.text;
  if (!curse && c.key === 'ratchet-guard' && c.ratchetBlock != null) text = text.replace('X', c.ratchetBlock);
  if (!curse && c.key === 'whirlwind' && c.slots) text = text.replace('X', c.slots[0].dice.length);
  const slots = curse
    ? []
    : stun
      ? [{ index: -1, label: 'Stun' }]
      : (c.slots ?? slotRules(c).map((rule) => ({ rule }))).map(({ rule, remaining, dice = [] }, index) => ({
          index,
          label: countdownCost(rule) ? '◷ ' + (remaining ?? countdownCost(rule)) : ruleName(rule),
          dice,
        }));
  const detail = [
    spec.rarity,
    spec.type,
    c.id ? '#' + c.id : '',
    stun ? 'Stunned · Spend any die to unlock.' : '',
    c.up ? (spec.upgradedDetail ?? spec.detail) : spec.detail,
    reuseCount(c) ? 'Reusable' : '',
    c.ratchetBlock != null ? 'X = ' + c.ratchetBlock : '',
    ...slots.map(
      (s) => s.label + (s.dice?.length ? ' · ' + s.dice.map((d) => d.face ?? '?').join(' + ') : ''),
    ),
  ]
    .filter(Boolean)
    .join(' · ');
  return { title, text, slots, detail };
}

// Targeting follows the cast itself. A buff that triggers on a later reroll
// or Countdown does not choose a victim when it enters play.
const areaAttacks = new Set(['immolate', 'whirlwind', 'chisel-burst', 'pressure-release', 'wide-arc']);
export function needsEnemy(key, turn) {
  if (key === 'crescent-moon-blade') return turn % 2 === 0;
  if (key === 'weight-shift' || key === 'blight') return true;
  return cards[key].type === 'attack' && !areaAttacks.has(key);
}

export function card(copy, action = '', handMoves = null, turn) {
  if (!copy) return '<div class="card-space"></div>';
  const { title, text, slots, detail } = describe(copy);
  const json = esc(JSON.stringify(copy));
  const sockets = handMoves
    ? slots
        .map(({ index, label, dice: seated }, i) => {
          const target = ':' + copy.id + ':' + index;
          const dice = handMoves
            .filter((m) => m.startsWith('place:') && m.endsWith(target))
            .map((m) => m.split(':')[1]);
          const left = 50 + (i - (slots.length - 1) / 2) * 29;
          const top = seated?.at(-1);
          const piece = top
            ? `<i class="seated ${label.startsWith('◷') ? 'countdown' : ''}" style="left:${left}%" ${dieAttrs(top)}></i>`
            : '';
          return `${piece}<button class="socket-hit" data-accept="${dice.join(' ')}" data-place="${target}" disabled style="left:${left}%" aria-label="${esc(title + ' · ' + label)}"></button>`;
        })
        .join('')
    : '';
  const ready = handMoves?.includes('play:' + copy.id);
  const targeted = ready && needsEnemy(copy.key, turn);
  const name = esc(title + ' · ' + text + ' ' + detail);
  return `<article class="print"><div class="portrait" data-print="${json}" ${ready ? 'data-ready="' + copy.id + '"' : 'role="group" aria-label="' + name + '"'}>
    ${ready ? `<button class="aim-hit" data-cast="${targeted ? 'enemy' : 'field'}" aria-label="${targeted ? 'Aim' : 'Cast'} ${name}" aria-pressed="false"></button>` : ''}
    ${sockets}</div>${action}</article>`;
}
function dieAttrs(d) {
  return `data-combat-die="${d.id}" data-face="${d.face ?? '?'}"`;
}
const collection = Object.keys(prints).sort((a, b) => cards[a].name.localeCompare(cards[b].name));
export function gallery(r, kind, upgraded = false) {
  const all = kind === 'gallery',
    visible = all && galleryKeys(r);
  const list = all
    ? collection.filter((key) => visible.has(key)).map((key) => ({ key, up: upgraded }))
    : kind === 'deck'
      ? r.deck
      : battleView(r)[kind];
  return (
    '<h2>' +
    { gallery: 'Card gallery', deck: 'Deck', draw: 'Draw pile · unordered', discardPile: 'Discard pile' }[
      kind
    ] +
    ' · ' +
    list.length +
    '</h2>' +
    (all ? btn(upgraded ? 'Show base cards' : 'Show upgrades', 'versions') : '') +
    '<div class="catalogue">' +
    list.map((c) => card(c)).join('') +
    '</div>'
  );
}
const command = (label, name, disabled = false, attr = '') =>
  btn(
    label,
    'combat',
    name,
    ['end-turn', 'confirm-discard'].includes(name) ? 'witch primary' : 'witch',
    disabled,
    attr,
  );
export function combatPanel(r) {
  const b = battleView(r),
    legal = moves(r);
  const hand = b.hand
    .map((c) => {
      if (!c) return card(null);
      const selected = b.discard?.selected.includes(c.id);
      const action = b.discard
        ? command(
            selected ? 'Undo' : 'Discard',
            'discard:' + c.id,
            !legal.includes('discard:' + c.id),
            'aria-pressed="' + selected + '"',
          )
        : '';
      return card(c, action, legal, b.turn);
    })
    .join('');
  const dice = b.loose
    .map(
      (d) =>
        `<button class="pip" ${dieAttrs(d)} aria-pressed="false" ${b.discard ? 'disabled' : ''} aria-label="Die ${d.face ?? 'unknown'} ${esc(d.statuses.join(' '))}">${d.statuses.length ? '<small>' + d.statuses.map((key) => statusIcon(key)).join('') + '</small>' : ''}</button>`,
    )
    .join('');
  return `<div class="duel${r.pending.foes?.length > 1 ? ' paired-fight' : ''}">
    <button class="cast-zone" aria-label="Cast in the battle area"></button>
    ${combatants(r, b)}
    <span class="battle-status" role="status">${esc(b.line || b.notice || '')}</span>
    <div class="combat-dice">${
      b.discard
        ? 'Choose a discard ' +
          command('Confirm', 'confirm-discard', !legal.includes('confirm-discard')) +
          (legal.includes('skip-discard') ? command('Skip', 'skip-discard') : '')
        : dice +
          '<button class="witch" data-roll-again="' +
          b.rerolls +
          '" aria-label="Reroll selected die · ' +
          b.rerolls +
          ' left" disabled>↻ ' +
          b.rerolls +
          '</button>'
    }</div>
    <div class="piles">${btn('Draw · ' + b.drawCount, 'draw', '', 'witch')}${btn('Discard · ' + b.discardCount, 'discardPile', '', 'witch')}</div>
    <div class="combat-hand">${hand}</div>
    <div class="combat-tools">
      ${btn('Auto Turn', 'autoTurn')}
      ${btn(`End Fight <span>(-${endFightCost}<span class="heart">❤️</span>)</span>`, 'endFight')}
      ${btn('Win Fight', 'winFight')}
      ${command('End Turn', 'end-turn', !!b.discard)}
    </div></div>`;
}

export function combatInput(world, handle, refresh) {
  let selected, drag;
  const slots = () => world.querySelectorAll('.socket-hit');
  function mark(id) {
    selected = id;
    refresh();
    for (const slot of slots()) slot.disabled = !id || !slot.dataset.accept.split(' ').includes(id);
    for (const die of world.querySelectorAll('.pip'))
      die.setAttribute('aria-pressed', String(die.dataset.combatDie === id));
    const reroll = world.querySelector('[data-roll-again]');
    if (reroll) reroll.disabled = !id || !Number(reroll.dataset.rollAgain);
  }
  world.addEventListener('click', (e) => {
    const die = e.target.closest('.pip:enabled')?.dataset.combatDie;
    if (die) mark(selected === die ? null : die);
    if (!selected) return;
    if (e.target.matches('[data-roll-again]:enabled')) handle('combat', 'reroll:' + selected);
    if (e.target.matches('.socket-hit:enabled'))
      handle('combat', 'place:' + selected + e.target.dataset.place);
  });
  world.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.pip:enabled');
    if (!el || e.button || drag) return;
    el.setPointerCapture(e.pointerId);
    drag = { el, x: e.clientX, y: e.clientY, id: e.pointerId };
  });
  world.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId) return;
    const x = e.clientX - drag.x,
      y = e.clientY - drag.y;
    if (!drag.ghost && Math.hypot(x, y) < 6) return;
    if (!drag.ghost) {
      mark(drag.el.dataset.combatDie);
      drag.ghost = drag.el.cloneNode(true);
      drag.ghost.classList.add('flying-die');
      document.body.append(drag.ghost);
    }
    drag.ghost.style.left = e.clientX + 'px';
    drag.ghost.style.top = e.clientY + 'px';
    refresh();
  });
  function reset() {
    drag?.ghost?.remove();
    drag = null;
    mark(null);
  }
  world.addEventListener('pointerup', (e) => {
    if (drag?.id !== e.pointerId) return;
    if (!drag.ghost) {
      drag = null;
      return;
    }
    const slot = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest('.socket-hit:enabled, [data-roll-again]:enabled');
    const id = selected;
    const stop = (event) => event.stopPropagation();
    const el = drag.el;
    el.addEventListener('click', stop, { once: true });
    setTimeout(() => el.removeEventListener('click', stop), 0);
    reset();
    if (slot?.matches('[data-roll-again]')) handle('combat', 'reroll:' + id);
    else if (slot) handle('combat', 'place:' + id + slot.dataset.place);
  });
  world.addEventListener('pointercancel', reset);
  document.addEventListener('contextmenu', reset);
  world.addEventListener('lostpointercapture', (e) => {
    if (drag?.id === e.pointerId) reset();
  });
  return reset;
}
