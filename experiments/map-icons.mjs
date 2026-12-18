import {icon} from '../icons.mjs';

const marks = {
  door: 'M2 21h20M5 21V3h14v18M5 3l10 3v15L5 19M12 13h-.5',
  scout: 'M2 12Q12 -2 22 12Q12 26 2 12ZM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  supplies: 'M3 7h18v13H3zM7 7V4h10v3M3 12h18m-12-2v5m6-5v5',
  bell: 'M4 17h16l-2-3V9a6 6 0 0 0-12 0v5zM10 20q2 3 4 0M12 2v1',
  steps: 'M5 13C1 6 8 0 10 6l-1 7zM6 16l3-1 1 3-3 1zM15 16l-1-6c1-6 8-3 5 6zM15 19l3 1-1 2h-3z',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
  key: 'M12 8a5 5 0 1 1-10 0 5 5 0 0 1 10 0Zm-1 3 10 10m-5-5 3-3m0 6 2-2',
  bolt: 'M14 2 4 14h7l-1 8 10-13h-7z',
  cross: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  pack: 'M5 20V9a7 7 0 0 1 14 0v11H5ZM8 20v-8h8v8M9 8h6m-7 7h8',
  menu: 'M4 6h16M4 12h16M4 18h16',
  center: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6M15 12a3 3 0 1 0-6 0 3 3 0 1 0 6 0',
  plus: 'M4 12h16M12 4v16',
  minus: 'M4 12h16',
  pass: 'M3 5h18v14H3zM7 9h3v3H7zm6 1h5M6 15h11',
  spool: 'M5 4h14M5 20h14M7 4v16M17 4v16M7 9l10-3m-10 8 10-3M7 18l10-3',
  seal: 'M18 9a6 6 0 1 0-12 0 6 6 0 0 0 12 0ZM8 14 6 22l6-4 6 4-2-8',
  film: 'M3 4h18v16H3zM7 4v16m10 0V4M7 12h10',
  pick: 'M4 21 18 7V3h3v5L7 22z',
  scrap: 'M2 17l6-6 5 5-6 6zM10 8l5-6 7 7-6 5z',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',
};

export function glyph(id) {
  if (!Object.hasOwn(marks, id)) return icon(id);
  return '<svg class="glyph" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' + marks[id] + '"/></svg>';
}

const itemMarks = {aid:'cross', staff:'key', brass:'key', lockpick:'pick', fuse:'bolt', toolkit:'hammer'};
export const itemIcon = id => glyph(itemMarks[id] ?? id);
const featureMarks = {
  pump:'bolt', cameras:'scout', research:'deck', battery:'bolt', medicine:'cross', locker:'lock',
  hidden:'lock', case:'lock', emergency:'lock', backstage:'door', bench:'scrap', tools:'hammer',
  fuse:'bolt', box:'bolt', drain:'wind', journal:'deck', bleachers:'fist', rift:'spool', reserve:'pass', fund:'seal',
};
export const featureIcon = id => glyph(featureMarks[id] ?? 'supplies');
