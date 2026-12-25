// The sandbox never migrates data through the player's save slot. Only accept
// the current schema so a stale setup cannot silently change a reproduction.
import { actions, saveVersion, utility } from '../run.mjs?v=66';
import { battleView } from '../combat.mjs?v=66';
import { classmates } from '../unlocks.mjs?v=61';
import { afflictions } from '../afflictions.mjs?v=61';
import { pairs } from '../dice.mjs?v=66';
import { foes } from '../../encounters.mjs';
import { cardKeys, stats } from './edit.mjs';
import { scenarios } from './scenarios.mjs';

export const sessionKey = 'hell-prom.chamber.v1';
export const libraryKey = sessionKey + '.presets';
export const maxBytes = 2_000_000;
export const snapshot = (run, mode = 'room') => ({ run, mode });

export function encode(value) {
  return JSON.stringify({ format: sessionKey, ...value });
}

function valid(condition) {
  if (!condition) throw Error('Incompatible Test Chamber preset.');
}
const integer = (n) => Number.isSafeInteger(n) && n >= 0;
const face = (i) => integer(i) && i < 6;
const symbol = (v) => v === null || utility.includes(v) || pairs.includes(v);
function checkDie(d, family) {
  if (family === 'character') valid(Object.keys(d).every((k) => k === 'fixedFace' || k === 'faces'));
  valid(d.fixedFace == null || face(d.fixedFace));
  if (family === 'character' && !d.faces) return;
  valid(d.faces.length === 6 && d.faces.every(family === 'sanity' ? (n) => integer(n) && n <= 6 : symbol));
  if (d.affliction) valid(Object.hasOwn(afflictions, d.affliction));
}
function checkEncounter(r) {
  const p = r.pending;
  if (!p) return;
  valid(
    ['check', 'result', 'purify', 'smith', 'rest', 'booth', 'shop', 'treasure', 'fight', 'reward'].includes(
      p.type,
    ),
  );
  if (p.source) valid(['boss', 'bed'].includes(p.source) || scenarios.some((s) => s.id === p.source));
  if (p.cards) valid(p.cards.every((k) => cardKeys.includes(k)));
  if (p.offers) valid(p.offers.every((o) => cardKeys.includes(o.key)));
  if (p.dice) valid(p.dice.every((d) => face(d.face)) && Array.isArray(p.frozen) && p.slots);
  if (p.type === 'fight') {
    const b = p.combat.battle;
    valid(
      b.enemies.length &&
        b.enemies.every(
          (e, i) =>
            Object.hasOwn(foes, e.key) &&
            e.id === i &&
            integer(e.next) &&
            !!(e.profile ?? foes[e.key]).moves[e.next],
        ),
    );
    valid(b.hand.every((c) => !c || cardKeys.includes(c.key)));
    battleView(r);
  }
}
export function decode(text) {
  valid(typeof text === 'string' && text.length <= maxBytes);
  const {
    format,
    mode,
    run: r,
  } = JSON.parse(text, (key, value) => {
    if (
      ['__proto__', 'prototype', 'constructor'].includes(key) ||
      /[<>"]/.test(key) ||
      (typeof value === 'string' && /[<>"]/.test(value) && key !== 'seed')
    )
      throw Error('Invalid preset field.');
    return value;
  });
  valid(format === sessionKey && ['room', 'copy'].includes(mode) && r?.version === saveVersion);
  valid(['playing', 'won', 'sanity', 'hp', 'abandoned'].includes(r.status));
  valid(stats.every((k) => integer(r[k])) && integer(r.act) && r.act < 3 && r.settings.acts[r.act]);
  valid(typeof r.settings.seed === 'string' && integer(r.settings.hp) && r.settings.hp > 0);
  valid(r.party.length === 3 && new Set(r.party).size === 3 && r.party.every((n) => classmates.includes(n)));
  valid(Array.isArray(r.unlocks) && r.hearts && r.alternate && Array.isArray(r.plots));
  valid(r.deck.every((c) => cardKeys.includes(c.key) && integer(c.id)));
  for (const [name, d] of Object.entries(r.characterDice ?? {})) {
    valid(classmates.includes(name));
    checkDie(d, 'character');
  }
  for (const family of ['utility', 'sanity'])
    for (const d of r[family]) {
      valid(d.family === family && typeof d.id === 'string');
      checkDie(d, family);
    }
  valid(r.visited.includes(r.current) && r.visited.every((id) => integer(id) && r.rooms[id]));
  valid(
    r.rooms.every(
      (rm, i) =>
        rm.id === i &&
        [rm.x, rm.y].every(Number.isFinite) &&
        [rm.w, rm.h].every((n) => integer(n) && n > 0 && n <= 8) &&
        Object.entries(rm.exits).every(
          ([dir, to]) =>
            /^[nsew]\d*$/.test(dir) && integer(to) && r.rooms[to] && Number.isFinite(rm.offsets[dir]),
        ),
    ),
  );
  if (mode === 'room') valid(r.rooms.length === 2 && r.rooms[0].exits.n === 1 && r.rooms[1].kind === 'boss');
  checkEncounter(r);
  actions(r);
  return snapshot(r, mode);
}

// Persist the restart recipe alongside the current state, never the undo history.
// A preset export is deliberately just one snapshot.
export function saveSession(run, session) {
  return JSON.stringify({
    current: encode(snapshot(run, session.value.mode)),
    checkpoint: session.checkpoint,
  });
}
export function readSession(text) {
  const { current, checkpoint } = JSON.parse(text);
  const value = decode(current);
  if (checkpoint) {
    checkpoint.value = decode(encode(checkpoint.value));
    if (checkpoint.id) valid(scenarios.some((s) => s.id === checkpoint.id));
    if (checkpoint.base)
      decode(encode(snapshot(checkpoint.base, checkpoint.id ? 'copy' : checkpoint.value.mode)));
  }
  return { value, checkpoint };
}
