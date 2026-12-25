import { stats, totals } from './variants.mjs';
import { btn } from './card-ui.mjs?v=65';
const paths = {
  Strength: 'M1 13l4-4 4 4 7-7-2-3 5-2 4 6-3 4-2-2-6 7 2 4-5 3z',
  Speed: 'M14 1L3 14h8L8 23l14-14h-9z',
  Sanity: 'M1 12Q12 -5 23 12Q12 29 1 12ZM8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0',
  Intelligence: 'M1 4Q7 3 11 7v14q-5-4-10-3ZM23 4q-6-1-10 3v14q5-4 10-3Z',
};
export function statIcon(k, n) {
  return (
    '<span class="attribute ' +
    k +
    '" title="' +
    k +
    '" aria-label="' +
    k +
    ' ' +
    n +
    '"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="' +
    paths[k] +
    '"/></svg>' +
    n +
    '</span>'
  );
}
export function counters(r, name) {
  const sizes = totals(r, name ? [name] : r.party);
  if (!name && r.sanity) sizes.Sanity = r.sanity.length;
  return '<span class="counters">' + stats.map((k) => statIcon(k, sizes[k])).join('') + '</span>';
}
export function pools(r, slot) {
  return stats
    .map((k) => {
      const dice = r.pending.dice.filter((d) => d.attribute === k);
      if (!dice.length) return '';
      const sum = dice.reduce((n, d) => n + d.value, 0);
      const tray = dice
        .map(
          (d) =>
            '<span class="rolled" aria-label="' +
            d.label +
            ' · ' +
            d.value +
            '">' +
            slot(d, 'tray') +
            '</span>',
        )
        .join('');
      return (
        '<div class="pool ' +
        k +
        '">' +
        statIcon(k, sum) +
        '<div class="tray" style="--count:' +
        dice.length +
        '">' +
        tray +
        '</div>' +
        btn(
          '↻ −1<i class="hud-icon glyph-luck" aria-hidden="true"></i>',
          'reroll',
          k,
          'pool-roll',
          !r.luck,
          'aria-label="Reroll ' + k + ' for 1 Luck"',
        ) +
        '</div>'
      );
    })
    .join('');
}
