import { cards } from '../../content.mjs';
import { foes } from '../../encounters.mjs';
import { statuses } from '../../statuses.mjs';
import { playerDebuffs } from '../../enemy-rules.mjs';
import { esc } from '../escape.mjs';
import { classmates, unlocks, maxHearts } from '../unlocks.mjs?v=61';
import { afflictions } from '../afflictions.mjs?v=61';
import { owned, pairs } from '../dice.mjs?v=66';
import { rules, mundane } from '../floor.mjs?v=61';
import { utility } from '../run.mjs?v=66';
import { scenarios, presets } from './scenarios.mjs';
import { cardKeys, playerStats, enemyStats, stats, statusOptions } from './edit.mjs';

const cap = (s) => s.replace(/([A-Z])/g, ' $1').replace(/^./, (m) => m.toUpperCase());
const list = (items, render) => items.map(render).join('');
const group = (name, body) => `<h4>${esc(name)}</h4>${body}`;
const grid = (html) => `<div class="tc-grid">${html}</div>`;
const button = (name, cmd, v = '', extra = '') =>
  `<button data-cmd="${esc(cmd)}" data-arg="${esc(v)}" ${extra}>${esc(name)}</button>`;
const field = (name, key, v, attrs = 'min="0"') =>
  `<label>${esc(name)}<input data-field="${key}" value="${esc(v ?? 0)}" type="number" required ${attrs}></label>`;
const check = (name, key, value) =>
  `<label class="tc-check"><input type="checkbox" data-field="${key}" ${value ? 'checked' : ''}>${esc(name)}</label>`;
const select = (name, key, v, options) =>
  `<label>${esc(name)}<select data-field="${key}" aria-label="${esc(name || key)}">${list(
    options,
    (entry) => {
      const [value, label] = Array.isArray(entry) ? entry : [entry, entry];
      return `<option value="${esc(value)}" ${String(value) === String(v) ? 'selected' : ''}>${esc(label)}</option>`;
    },
  )}</select></label>`;
const keys = cardKeys.map((k) => [k, cards[k].name]);
const row = (html) => '<div class="tc-row">' + html + '</div>';
const box = (html) => '<div class="tc-box">' + html + '</div>';
const search = (placeholder) =>
  `<input class="tc-search" placeholder="${placeholder}" aria-label="${placeholder}" type="search">`;
function launcher() {
  return (
    search('Search encounters…') +
    list([...new Set(scenarios.map((s) => s.group))], (g) =>
      group(
        g,
        grid(
          list(
            scenarios.filter((s) => s.group === g),
            (s) => button(s.name, 'launch', s.id, `data-filter="${g}"`),
          ),
        ),
      ),
    )
  );
}
function player(r) {
  return (
    group(
      'Run',
      grid(
        field('Max HP', 'maxHp', r.settings.hp, 'min="1"') +
          list(stats, (k) => field(k === 'hp' ? 'HP' : cap(k), 'stat:' + k, r[k])) +
          select('Act', 'act', r.act, [
            [0, 'I'],
            [1, 'II'],
            [2, 'III'],
          ]) +
          field('Boss target', 'threshold', rules(r.settings, r.act).threshold) +
          field('Sanity limit', 'sanityLimit', r.settings.sanity) +
          field('Freeze limit', 'freeze', r.settings.freeze),
      ),
    ) +
    '<label>Seed<input data-field="seed" maxlength="80" required value="' +
    esc(r.settings.seed) +
    '"></label>' +
    check('Auto-slot dice', 'autoSlot', r.settings.autoSlot) +
    group(
      'Party',
      list(r.party, (n, i) => select('Slot ' + (i + 1), 'party:' + i, n, classmates)) +
        button('Rebuild starter deck', 'deck:starter'),
    ) +
    group(
      'Classmates',
      list(classmates, (n) =>
        row(
          field(n + ' · hearts', 'hearts:' + n, r.hearts[n], `min="0" max="${maxHearts}"`) +
            check('Alternate starter', 'alternate:' + n, r.alternate[n]),
        ),
      ),
    )
  );
}
function dice(r) {
  const p = r.pending;
  return (
    row(select('', 'addDie', '', [['', '+ Utility die'], ...utility]) + button('+ Sanity', 'sanity')) +
    row(
      button('Clear forced rolls', 'random') + (p?.target != null ? field('Target', 'target', p.target) : ''),
    ) +
    list(['utility', 'character', 'sanity'], (family) =>
      group(
        cap(family),
        list(
          owned(r).filter((d) => d.family === family),
          (d) => {
            const cmd = 'die:' + d.id + ':',
              sanity = d.family === 'sanity';
            const faces = sanity ? [0, 1, 2, 3, 4, 5, 6] : [['', 'Blank'], ...utility, ...pairs];
            const active = p?.dice?.find((other) => other.id === d.id);
            const level =
              d.level ??
              (String(d.faces[0]).includes('/') ? 3 : d.faces.filter(Boolean).length === 4 ? 2 : 1);
            const header = row(
              '<strong>' +
                esc(d.label) +
                '</strong>' +
                (family === 'utility' && mundane.includes(d.label)
                  ? select('', cmd + 'tier', level, [
                      [1, 'Tier 1'],
                      [2, 'Tier 2'],
                      [3, 'Tier 3'],
                    ])
                  : '') +
                (family === 'character' ? button('Reset', cmd + 'reset') : button('Remove', cmd + 'remove')),
            );
            const force = select('Roll', cmd + 'force', d.fixedFace ?? '', [
              ['', 'Random'],
              ...d.faces.map((f, i) => [i, i + 1 + ' · ' + (f ?? 'Blank')]),
            ]);
            const affliction = sanity
              ? select('Affliction', cmd + 'affliction', d.affliction ?? '', [
                  ['', 'Clean'],
                  ...Object.entries(afflictions).map(([id, a]) => [id, a.name]),
                ])
              : '';
            return box(
              header +
                row(force + affliction + (active ? '<b>' + esc(active.value ?? 'Blank') + '</b>' : '')) +
                '<details data-open="' +
                cmd +
                '"><summary>Faces · ' +
                esc(d.faces.map((v) => v ?? '–').join(' / ')) +
                '</summary>' +
                grid(list(d.faces, (f, i) => select('Face ' + (i + 1), cmd + 'face:' + i, f ?? '', faces))) +
                '</details>',
            );
          },
        ),
      ),
    )
  );
}
function deck(r) {
  return (
    select('', 'deck:add', '', [['', '+ Add card'], ...keys]) +
    row(button('Starter deck', 'deck:starter') + button('Empty deck', 'deck:clear')) +
    group(
      'Run deck · ' + r.deck.length,
      list(r.deck, (c, i) =>
        box(
          row(
            '<strong>' +
              esc(cards[c.key].name) +
              (c.up ? ' +' : '') +
              '</strong>' +
              button(c.up ? 'Base' : 'Upgrade', 'deck:upgrade:' + i) +
              button('Copy', 'deck:duplicate:' + i) +
              button('×', 'deck:remove:' + i, '', 'aria-label="Remove ' + esc(cards[c.key].name) + '"'),
          ),
        ),
      ),
    )
  );
}
function conditions(obj, kind, i) {
  return (
    '<div class="tc-tags">' +
    list(statusOptions(kind), (id) =>
      check(statuses[id].name, 'battle:' + kind + 'Status:' + i + ':' + id, obj.statuses.includes(id)),
    ) +
    '</div>'
  );
}
function combat(r) {
  const b = r.pending?.combat?.battle;
  if (!b)
    return group(
      'Battles',
      list(
        scenarios.filter((s) => s.group === 'Battles'),
        (s) => button(s.name, 'launch', s.id),
      ),
    );
  return (
    group(
      'Enemies',
      list(b.enemies, (e, i) => {
        const profile = e.profile ?? foes[e.key];
        const moves = profile.moves.map((m, j) => [
          j,
          j +
            1 +
            ' · ' +
            (m.id ??
              [
                m.damage != null ? 'Attack ' + m.damage + (m.times ? ' × ' + m.times : '') : '',
                m.block ? 'Block ' + m.block : '',
                m.strength ? 'Strength +' + m.strength : '',
                m.status?.id,
              ]
                .filter(Boolean)
                .join(' · ')),
        ]);
        return box(
          '<strong>' +
            esc(foes[e.key].name) +
            '</strong>' +
            select('Next move', 'battle:enemy:' + i + ':next', e.next, moves) +
            grid(
              list(
                enemyStats.filter((k) => k !== 'next'),
                (k) =>
                  field(
                    k === 'hp' ? 'HP' : cap(k),
                    'battle:enemy:' + i + ':' + k,
                    e[k],
                    ['hp', 'maxHp'].includes(k) ? 'min="1"' : 'min="0"',
                  ),
              ),
            ),
        );
      }),
    ) +
    group(
      'Combat dice',
      button('+ Die', 'battle:add', 6) +
        list(b.dice, (d, i) =>
          box(
            row(
              select('Face', 'battle:pip:' + i, d.value, [1, 2, 3, 4, 5, 6]) +
                button('Remove', 'battle:remove:' + i),
            ) + conditions(d, 'die', i),
          ),
        ),
    ) +
    group(
      'Hand',
      list(b.hand, (c, i) =>
        box(
          row(
            select('Card ' + (i + 1), 'battle:hand:' + i, c?.key ?? '', [['', 'Empty'], ...keys]) +
              (c ? button(c.up ? 'Base' : 'Upgrade', 'battle:upgrade:' + i) : ''),
          ) + (c ? conditions(c, 'card', i) : ''),
        ),
      ),
    ) +
    group(
      'Player',
      grid(
        list(playerStats, (k) => field(cap(k), 'battle:player:' + k, b[k])) +
          list(Object.keys(playerDebuffs), (k) => field(cap(k), 'battle:debuff:' + k, b.afflictions[k])),
      ),
    )
  );
}
function progression(r) {
  return (
    button('Unlock everything', 'all') +
    search('Filter unlocks…') +
    list([...new Set(unlocks.map((u) => u.group))], (g) =>
      group(
        g,
        list(
          unlocks.filter((u) => u.group === g),
          (u) =>
            '<div data-filter="Unlocks">' +
            check(u.title, 'unlock:' + u.id, r.unlocks.includes(u.id)) +
            '</div>',
        ),
      ),
    )
  );
}
function library(r, names, copy) {
  return (
    group(
      'Scenarios',
      row(
        button('Test a copy of my run', 'copy', '', copy ? '' : 'disabled') +
          button('Set restart point', 'checkpoint'),
      ) + grid(list(Object.keys(presets), (n) => button(n, 'preset', n))),
    ) +
    group(
      'Saved setups',
      row(
        '<input placeholder="Name this setup" aria-label="Preset name" maxlength="60" id="tc-name">' +
          button('Save', 'save'),
      ) +
        list(names, (n) =>
          row(
            button(n, 'load', n) +
              button('Duplicate', 'duplicate', n) +
              button('×', 'delete', n, 'aria-label="Delete ' + esc(n) + '"'),
          ),
        ),
    ) +
    group(
      'JSON',
      row(
        button('Export current', 'export') +
          button('Import file', 'import') +
          '<input type="file" accept=".json,application/json" hidden>',
      ),
    )
  );
}
export const tabs = {
  Launch: launcher,
  Player: player,
  Dice: dice,
  Deck: deck,
  Combat: combat,
  Unlocks: progression,
  Presets: library,
};
export function shell() {
  return `<button class="tc-toggle" data-cmd="toggle" title="Inspector (F3)">Test Chamber <kbd>F3</kbd></button>
 <aside hidden aria-label="Test Chamber">
 <div class="tc-head"><strong>Test Chamber</strong><small></small>${button('⇄', 'dock', '', 'title="Switch sides" aria-label="Switch sides"')}${button('Exit', 'exit', '', 'title="Return to game (F2)"')}${button('−', 'toggle', '', 'aria-label="Collapse inspector"')}</div>
 <div class="tc-tools">${button('Room', 'room') + button('Undo', 'undo', '', 'title="Ctrl+Z"') + button('Retry', 'retry', '', 'title="F4 · identical"') + button('New roll', 'fresh', '', 'title="Shift+F4"')}</div>
 <nav>${list(Object.keys(tabs), (name) => button(name, 'tab', name))}</nav>
 <div class="tc-alert" role="status"></div><div class="tc-content"></div>
 </aside>`;
}
