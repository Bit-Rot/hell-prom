import { cards } from '../content.mjs';
import { foes } from '../encounters.mjs';
import { statuses } from '../statuses.mjs';
import { canUpgrade, slotRules, countdownCost, reuseCount } from '../game.mjs';
import { battleView, moves, preview } from './combat.mjs';

export const esc = (v) =>
  String(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
export const btn = (text, op, v = '', style = '', disabled = false, attr = '') =>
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

export function card(copy, action = '', handMoves = null) {
  if (!copy) return '<div class="card-space"></div>';
  const { title, text, slots, detail } = describe(copy);
  const json = esc(JSON.stringify(copy));
  const sockets = handMoves
    ? slots
        .map(({ index, label }, i) => {
          const target = ':' + copy.id + ':' + index;
          const dice = handMoves
            .filter((m) => m.startsWith('place:') && m.endsWith(target))
            .map((m) => m.split(':')[1]);
          return `<button class="socket-hit" data-accept="${dice.join(' ')}" data-place="${target}" disabled style="left:${50 + (i - (slots.length - 1) / 2) * 29}%" aria-label="${esc(title + ' · ' + label)}"></button>`;
        })
        .join('')
    : '';
  return `<article class="print"><div class="portrait" data-print="${json}">
    ${btn('', 'inspectCard', '', 'inspect-hit', false, 'aria-label="' + esc('Inspect ' + title + ' · ' + text + ' ' + detail) + '"')}
    ${sockets}</div>${action}</article>`;
}
export function inspectCard(copy) {
  const { title, text, detail } = describe(copy);
  const upgrade =
    !copy.obstruction && canUpgrade(copy)
      ? '<p><b>Upgrade</b> · ' +
        esc(cards[copy.key].upgraded) +
        ' · ' +
        esc(
          slotRules({ ...copy, up: true })
            .map(ruleName)
            .join(' / '),
        ) +
        '</p>'
      : '';
  return (
    '<h2>' +
    esc(title) +
    '</h2>' +
    card(copy) +
    '<p>' +
    esc(text) +
    '</p><p>' +
    esc(detail) +
    '</p>' +
    upgrade +
    btn('Back', 'close')
  );
}
export function gallery(r, kind) {
  const list = kind === 'deck' ? r.deck : battleView(r)[kind];
  return (
    '<h2>' +
    { deck: 'Deck', draw: 'Draw pile · unordered', discardPile: 'Discard pile' }[kind] +
    ' · ' +
    list.length +
    '</h2><div class="catalogue">' +
    list.map((c) => card(c)).join('') +
    '</div>'
  );
}
const command = (label, name, disabled = false, attr = '') =>
  btn(label, 'combat', name, 'witch', disabled, attr);
function effects(values) {
  return Object.entries(values)
    .filter(([, n]) => n && typeof n !== 'object')
    .map(([key, n]) =>
      esc(
        (statuses[key]?.name ?? key.replace(/[A-Z]/g, (m) => ' ' + m).replace(/^./, (v) => v.toUpperCase())) +
          (n === true ? '' : ' ' + n),
      ),
    )
    .join(' · ');
}
export function combatPanel(r) {
  const b = battleView(r),
    legal = moves(r),
    player = b.player,
    e = b.enemies[0],
    i = e.intent;
  const intent = [
    i.damage != null ? 'Attack ' + i.damage + (i.hits ? ' × ' + i.hits : '') : '',
    i.block ? 'Block +' + i.block : '',
    ...[i.status, ...(i.statuses ?? [])].filter(Boolean).map((s) => effects({ [s.id]: s.count })),
    i.wait,
  ]
    .filter(Boolean)
    .join(' · ');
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
        : command(
            c.ready ? 'Cast' : c.obstruction ? 'Curse' : c.statuses.includes('stunned') ? 'Stunned' : 'Cast',
            'play:' + c.id,
            !c.ready,
          );
      return card(c, action, legal);
    })
    .join('');
  const dice = b.loose
    .map(
      (d) =>
        `<button class="pip" data-combat-die="${d.id}" aria-pressed="false" ${b.discard ? 'disabled' : ''} aria-label="Die ${d.face ?? 'unknown'} ${esc(d.statuses.join(' '))}">${d.face ?? '?'}${d.statuses.length ? '<small>' + esc(d.statuses.join(' ')) + '</small>' : ''}</button>`,
    )
    .join('');
  return `<div class="duel">
    <div class="combatant"><strong>Party · ${r.hp}/${r.settings.hp} HP</strong>Block ${b.block}
      <span>${effects({ ...player, ...player.afflictions, ...player.cardEffects })}</span></div>
    <div class="combatant opponent"><strong>${esc(foes[e.key].name)} · ${e.hp}/${e.maxHp} HP</strong>Block ${e.block} · ${esc(intent)}
      <span>${effects({ strength: e.strength, weak: e.weak, vulnerable: e.vulnerable, poison: e.poison, ...e.effects })}</span></div>
    <div class="combat-log" role="status">Turn ${b.turn} · ${esc(b.line || b.notice || 'Choose a die')}</div>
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
    <div class="piles">${btn('Draw · ' + b.drawCount, 'draw', '', 'witch')}${btn('Deck', 'deck', '', 'witch')}${btn('Discard · ' + b.discardCount, 'discardPile', '', 'witch')}</div>
    <div class="combat-hand">${hand}</div>
    <div class="combat-tools">${btn('Auto Turn', 'autoTurn', '', 'witch')}${btn('Auto Battle', 'autoBattle', '', 'witch')}${btn('Win Fight', 'winFight', '', 'witch')}${command('End Turn', 'end-turn', !!b.discard)}</div></div>`;
}

export function combatInput(world, handle) {
  let selected, drag;
  const slots = () => world.querySelectorAll('.socket-hit');
  function mark(id) {
    selected = id;
    for (const slot of slots()) slot.disabled = !id || !slot.dataset.accept.split(' ').includes(id);
    for (const die of world.querySelectorAll('.pip'))
      die.setAttribute('aria-pressed', String(die.dataset.combatDie === id));
    const reroll = world.querySelector('[data-roll-again]');
    if (reroll) reroll.disabled = !id || !Number(reroll.dataset.rollAgain);
  }
  world.addEventListener('click', (e) => {
    const die = e.target.closest('[data-combat-die]')?.dataset.combatDie;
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
    const slot = document.elementFromPoint(e.clientX, e.clientY)?.closest('.socket-hit:enabled');
    const id = selected;
    const stop = (event) => event.stopPropagation();
    const el = drag.el;
    el.addEventListener('click', stop, { once: true });
    setTimeout(() => el.removeEventListener('click', stop), 0);
    reset();
    if (slot) handle('combat', 'place:' + id + slot.dataset.place);
  });
  world.addEventListener('pointercancel', reset);
  world.addEventListener('lostpointercapture', (e) => {
    if (drag?.id === e.pointerId) reset();
  });
  return reset;
}
