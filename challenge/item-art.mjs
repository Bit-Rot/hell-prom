// Small, ink-outlined silhouettes. Coordinates share the same 40-unit stamp.
const gold = '#ffbf49',
  ivory = '#ffe4ab',
  steel = '#98ced3',
  pink = '#ff536b',
  mint = '#83f9bd';
const path = (fill, d) => '<path fill="' + fill + '" d="' + d + '"/>';
const ring = (fill, x, y, r) => '<circle fill="' + fill + '" cx="' + x + '" cy="' + y + '" r="' + r + '"/>';
const shine = path('#fff4c8', 'M29 2l2 5 5 2-5 2-2 5-2-5-5-2 5-2z');
const vial = (fill, mark) =>
  path(steel, 'M14 6h12v11Q45 34 24 37H15Q-4 33 14 17Z') +
  path(fill, 'M10 23l20-1Q40 35 22 35H16Q3 34 10 23Z') +
  path('#d5824b', 'M12 3h16v7H12Z') +
  path(ivory, mark);
const art = {
  Food:
    path(pink, 'M20 12C3 2-1 22 12 35l8-2 6 2C42 20 32 3 20 12Z') +
    path(mint, 'M20 14Q19 0 35 4Q30 12 20 11L15 3Z') +
    path(ivory, 'M8 21q0-9 7-6Z'),
  Key:
    path(gold, 'M20 13Q21 1 11 3Q-1 5 4 17Q6 22 14 20L30 37l7-7-4-5-3 3-2-2 3-3-4-4-3 3-6-6Z') +
    ring('#492636', 11, 11, 4),
  Medicine: vial(pink, 'M18 19h5v4h4v5h-4v5h-5v-5h-5v-5h5Z'),
  Shovel:
    path('#cc8059', 'M27 2l10 10-9 7-4-2-12 14-5-4 14-14-2-4Z') +
    path('#452537', 'M27 7l5 5-6 1-2-3Z') +
    path(steel, 'M4 22l8-6 12 12-8 8-14 2Z') +
    path(ivory, 'M7 32l5-9 4 4Z'),
  Bandage:
    path(ivory, 'M3 22L24 3Q29 0 37 12L16 36Q9 40 3 28Z') +
    path(pink, 'M10 20l10-10 10 10-10 11Z') +
    ring('#693a38', 27, 9, 1) +
    ring('#693a38', 12, 30, 1),
  'Holy Water': vial('#5e83ff', 'M20 14l3 8 8 2-8 3-3 7-3-7-8-3 8-2Z'),
  Antivenom: vial(mint, 'M15 19l11-1-6 6 6 2-12 7 5-6-6-2 7-4Z'),
  Gold: ring('#cc6a24', 16, 23, 14) + ring(gold, 19, 20, 14) + path(ivory, 'M19 10l7 9-7 10-7-10Z') + shine,
  Gem: path('#b24cd6', 'M2 15l10-10h17l9 10-18 22Z') + path('#ff87c5', 'M2 15h36M11 5l9 32 9-32') + shine,
  Heirloom:
    path('#996242', 'M4 5l26-3 6 31-27 5Z') +
    path(ivory, 'M9 9l17-2 5 22-18 3Z') +
    ring('#562c52', 19, 16, 5) +
    path('#562c52', 'M15 29q1-14 12-2Z'),
  'Tarnished Medal':
    path(pink, 'M5 2h30L23 24h-6Z') +
    path(steel, 'M12 2h13l-5 17Z') +
    ring('#c3954e', 20, 26, 12) +
    path(ivory, 'M20 18l3 5 5 1-4 4 1 5-5-3-5 3 1-5-4-4 5-1Z'),
  'Spare Ticket':
    path('#ff9171', 'M2 17L29 3l4 7q-7 5 3 6l2 7-28 14-3-7q6-6-3-6Z') +
    path(ivory, 'M13 16l7 13M20 15l9-4M22 20l9-4'),
  'Brass Knuckles':
    path(gold, 'M3 12Q16 1 35 9l3 11-6 10-6 2q-5-12-14 0l-7-1Z') +
    [9, 20, 31].map((x) => ring('#593334', x, 16, 4)).join(''),
  'Broken Watch':
    ring(gold, 20, 6, 4) +
    ring('#c98248', 20, 23, 15) +
    ring(ivory, 20, 23, 12) +
    path('#602651', 'M19 14l3 8 6 1-9 2ZM10 26l5-4-2-6M26 32l-2-4 7-2'),
};
export function itemIcon(item) {
  return (
    '<svg class="item-art" viewBox="0 0 40 40" role="img" aria-label="' +
    item +
    '" stroke="#240f25" stroke-width="2" stroke-linejoin="round"><title>' +
    item +
    '</title>' +
    art[item] +
    '</svg>'
  );
}
