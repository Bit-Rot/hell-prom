// Commands operate on a draft. Never grant a debug action to the gameplay action list.
import { cards } from '../../content.mjs';
import { statuses } from '../../statuses.mjs';
import { prints } from '../illustrations.mjs?v=61';
import { addCard, buildDeck, combatGame } from '../combat.mjs?v=66';
import { combatSnapshot } from '../../game.mjs';
import { owned, die, sanityDie, roll, autoSlot } from '../dice.mjs?v=66';
import { purify } from '../afflictions.mjs?v=61';
import { addUtility, unlockAll } from './scenarios.mjs';

export const cardKeys = [...Object.keys(prints), 'lethargy'].sort((a, b) =>
  cards[a].name.localeCompare(cards[b].name),
);
export const stats = [
  'hp',
  'luck',
  'silver',
  'cinder',
  'fractals',
  'gifts',
  'bossEssence',
  'lifetimeEssence',
];
export const playerStats = [
  'turn',
  'block',
  'rerolls',
  'strength',
  'dexterity',
  'weak',
  'thorns',
  'plating',
  'reduce',
  'fury',
  'tempStrength',
  'tempDexterity',
];
export const enemyStats = ['hp', 'maxHp', 'strength', 'block', 'weak', 'vulnerable', 'poison', 'next'];
const number = (v) => {
  const n = Number(v);
  if (v === '' || !Number.isSafeInteger(n) || n < 0) throw Error('Enter a nonnegative integer.');
  return n;
};
function toggle(list, value) {
  const i = list.indexOf(value);
  if (i === -1) list.push(value);
  else list.splice(i, 1);
}
function refreshCheck(r) {
  const p = r.pending;
  if (!p?.dice) return;
  if (p.type === 'smith' || (p.type === 'purify' && p.row != null)) {
    p.type = 'check';
    delete p.row;
    delete p.selected;
  }
  if (p.type !== 'check') return;
  const previous = new Map(p.dice.map((d) => [d.id, d.face]));
  const count = r.rolls;
  p.frozen = [];
  p.slots = {};
  delete p.eligible;
  delete p.dice;
  roll(r);
  r.rolls = count;
  const definitions = new Map(owned(r).map((d) => [d.id, d]));
  for (const d of p.dice) {
    const def = definitions.get(d.id);
    d.face = def.fixedFace ?? previous.get(d.id) ?? d.face;
    d.value = def.faces[d.face];
  }
  p.slots = {};
  autoSlot(r);
}
function changeDie(r, id, field, index, v) {
  const d = owned(r).find((d) => d.id === id);
  if (!d) throw Error('Missing die.');
  if (field === 'remove') {
    const list = d.family === 'sanity' ? r.sanity : r.utility;
    list.splice(list.indexOf(d), 1);
  } else if (field === 'tier') {
    Object.assign(d, die('utility', d.label, d.id, number(v)), { level: number(v) });
  } else if (field === 'affliction') {
    purify(d);
    if (v) d.affliction = v;
  } else if (field === 'force') {
    if (v === '') delete d.fixedFace;
    else d.fixedFace = number(v);
  } else if (field === 'face') {
    d.faces[index] = d.family === 'sanity' ? number(v) : v || null;
    if (d.blanked?.includes(+index)) {
      d.blanked = d.blanked.filter((i) => i !== +index);
      d.originalFaces[index] = d.faces[index];
    }
  }
  if (d.family === 'character') {
    r.characterDice ??= {};
    if (field === 'reset') delete r.characterDice[d.label];
    else {
      const override = (r.characterDice[d.label] ??= {});
      if (field === 'face') override.faces = d.faces;
      if (d.fixedFace == null) delete override.fixedFace;
      else override.fixedFace = d.fixedFace;
    }
  }
}
function editBattle(r, [kind, i, key], v) {
  const g = combatGame(r),
    b = g.battle;
  switch (kind) {
    case 'player':
      if (playerStats.includes(i)) b[i] = number(v);
      break;
    case 'debuff':
      b.afflictions[i] = number(v);
      break;
    case 'enemy': {
      const e = b.enemies[i];
      if (!enemyStats.includes(key)) throw Error('Unknown stat.');
      e[key] = number(v);
      if (key === 'hp') e.maxHp = Math.max(e.maxHp, e.hp);
      if (key === 'maxHp') e.hp = Math.min(e.hp, e.maxHp);
      break;
    }
    case 'add':
      g.addDie(number(v));
      break;
    case 'remove':
      b.dice.splice(i, 1);
      break;
    case 'pip':
      b.dice[i].value = number(v);
      break;
    case 'dieStatus':
      toggle(b.dice[i].statuses, key);
      break;
    case 'cardStatus':
      toggle(b.hand[i].statuses, key);
      break;
    case 'hand':
    case 'upgrade': {
      if (b.pending) throw Error('Resolve the discard first.');
      const old = b.hand[i];
      if (old) b.dice.push(...old.sockets.flat());
      b.waiting.delete(+i);
      const copy =
        kind === 'upgrade' ? { ...old, up: !old.up } : v ? { ...g.makeCard(v), statuses: [] } : null;
      if (copy) g.clearSockets(copy);
      b.hand[i] = copy;
      break;
    }
    default:
      throw Error('Unknown combat edit.');
  }
  r.pending.combat = combatSnapshot(g);
}
export const statusOptions = (target) => Object.keys(statuses).filter((id) => statuses[id].target === target);
export function edit(run, cmd, v) {
  const r = structuredClone(run);
  const [op, a, b, c] = cmd.split(':');
  const p = r.pending;
  switch (op) {
    case 'stat':
      if (!stats.includes(a)) throw Error('Unknown stat.');
      r[a] = number(v);
      if (a === 'hp') r.settings.hp = Math.max(1, r.hp, r.settings.hp);
      break;
    case 'maxHp':
      r.settings.hp = Math.max(1, number(v));
      r.hp = Math.min(r.hp, r.settings.hp);
      break;
    case 'seed':
      r.settings.seed = v;
      break;
    case 'act':
      r.act = number(v);
      break;
    case 'threshold':
      r.settings.acts[r.act].threshold = number(v);
      if (p?.source === 'boss') p.target = number(v);
      break;
    case 'target':
      p.target = number(v);
      break;
    case 'freeze':
      r.settings.freeze = number(v);
      break;
    case 'autoSlot':
      r.settings.autoSlot = v;
      break;
    case 'party': {
      const other = r.party.indexOf(v);
      if (other >= 0) r.party[other] = r.party[a];
      r.party[a] = v;
      break;
    }
    case 'hearts':
      r.hearts[a] = number(v);
      break;
    case 'alternate':
      r.alternate[a] = v;
      if (v) r.hearts[a] = Math.max(r.hearts[a] ?? 0, 5);
      break;
    case 'unlock':
      toggle(r.unlocks, a);
      if (a.startsWith('plot-'))
        r.plots = Array.from(
          { length: r.unlocks.filter((k) => k.startsWith('plot-')).length },
          (_, i) => r.plots[i] ?? null,
        );
      break;
    case 'all':
      unlockAll(r);
      break;
    case 'die':
      changeDie(r, a, b, c, v);
      break;
    case 'addDie':
      addUtility(r, v);
      break;
    case 'sanity': {
      let n = 0;
      while (r.sanity.some((d) => d.id === 'sanity-' + n)) n++;
      r.sanity.push(sanityDie(n));
      r.settings.sanity = Math.max(r.settings.sanity, r.sanity.length);
      break;
    }
    case 'sanityLimit':
      r.settings.sanity = number(v);
      break;
    case 'random':
      for (const d of [...r.sanity, ...r.utility, ...Object.values(r.characterDice ?? {})])
        delete d.fixedFace;
      break;
    case 'battle':
      editBattle(r, [a, b, c], v);
      break;
    case 'deck': {
      if (p?.type === 'smith') {
        p.type = 'check';
        delete p.row;
        delete p.selected;
      }
      const saved = p?.combat;
      if (saved) r.lastCard = Math.max(r.lastCard, saved.id);
      if (a === 'add') addCard(r, v);
      if (a === 'duplicate') r.deck.push({ ...r.deck[b], id: ++r.lastCard });
      if (a === 'upgrade') r.deck[b].up = !r.deck[b].up;
      if (a === 'remove') r.deck.splice(b, 1);
      if (a === 'clear') r.deck = [];
      if (a === 'starter') buildDeck(r);
      if (saved) saved.id = Math.max(saved.id, r.lastCard);
      break;
    }
    default:
      throw Error('Unknown chamber command.');
  }
  if (['hearts', 'alternate', 'party', 'all', 'die', 'addDie', 'sanity', 'autoSlot'].includes(op))
    refreshCheck(r);
  else if (p?.type === 'check' && p.dice && ['stat', 'deck'].includes(op)) autoSlot(r);
  return r;
}
