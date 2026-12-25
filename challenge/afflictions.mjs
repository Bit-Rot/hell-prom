import { balance, pay } from './inventory.mjs';
import { random } from './floor.mjs?v=61';
export const afflictions = {
  pride: { name: 'Pride', description: 'Cannot roll in Sanity checks.' },
  greed: { name: 'Greed', description: 'Lose 10 Silver after each check.' },
  lust: { name: 'Lust', description: 'The first roll is locked for this check.' },
  envy: { name: 'Envy', description: 'Each face used turns blank until cleansed.' },
  gluttony: { name: 'Gluttony', description: 'Cannot be held during rerolls.' },
  wrath: { name: 'Wrath', description: 'Lose 2 HP after each check.' },
  sloth: { name: 'Sloth', description: 'Adds Lethargy to your deck after the next check, then clears.' },
};
export const afflicted = (r) => r.sanity?.filter((d) => d.affliction) ?? [];
export const canAfflict = (r) => r.sanity?.some((d) => !d.affliction);
export function afflict(r) {
  const clean = r.sanity.filter((d) => !d.affliction);
  if (!clean.length) return;
  const pick = random([r.settings.seed, 'affliction', r.act, r.current].join('/'));
  const kinds = Object.keys(afflictions).filter(
    (k) =>
      (k !== 'pride' || r.sanity.filter((d) => d.affliction !== 'pride').length > 1) &&
      (k !== 'gluttony' || r.settings.freeze > 0),
  );
  clean[pick(clean.length)].affliction = kinds[pick(kinds.length)];
}
export function purify(d) {
  for (const i of d.blanked ?? []) d.faces[i] = d.originalFaces[i];
  delete d.originalFaces;
  delete d.blanked;
  delete d.affliction;
}
export function resolveAfflictions(r, rolls) {
  for (const { id, face } of rolls) {
    const d = r.sanity.find((d) => d.id === id);
    switch (d?.affliction) {
      case 'greed':
        pay(r,Math.min(balance(r),10));
        break;
      case 'wrath':
        r.hp = Math.max(0, r.hp - 2);
        break;
      case 'envy':
        d.originalFaces ??= [...d.faces];
        d.blanked ??= [];
        if (!d.blanked.includes(face)) d.blanked.push(face);
        d.faces[face] = 0;
        break;
      case 'sloth':
        r.deck.push({ id: ++r.lastCard, key: 'lethargy', up: false });
        purify(d);
        break;
    }
  }
}
