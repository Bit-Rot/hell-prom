// Chris Aesthetic Experiment 2: the nights. Who is in which room, what they
// say, what the rooms cost you, and the voices that comment on all of it. The
// rules of the school and of the fights are the team's and Experiment 1's;
// this file is the nights laid over them, plus two things from the team's
// 12/24 design notes: Sanity Dice (MIND) and dice checks against the rooms.
import * as tape from './tape.mjs';
import { sound } from './tape-sound.mjs';
import { fight } from './riso-battle.mjs';
import { hit, guard, mend, daze, blank, special, whole, upgraded, graft, canUpgrade, value, isBlank } from './riso-dice.mjs';
import { faceHTML, faceText, esc } from './riso-ui.mjs';
import { starter, bias } from './tape-dice-data.mjs';
import * as dicebox from './tape-dice.mjs';
import * as infinite from './tape-infinite.mjs';
import { foe as infiniteFoe } from './tape-infinite-data.mjs';
import { rooms as rooms1, foes, cast, voices, barks, intro, outro, perkNames, moods, sins, knackKinds, moves as moves1 } from './tape-script.mjs';
import { rooms as rooms2, camp, pairs, outro2, talk2, moves as moves2 } from './tape-script-2.mjs';
import { rooms as rooms3, camp3, outro3, talk3, barks3, bondNames } from './tape-script-3.mjs';

// Bumped with the rebuilt dice (24 Dec): an older night would carry the old ones.
const KEY = 'hell-prom.experiments.tape-3.night';
const query = new URLSearchParams(globalThis.location?.search);
// Each student is one die, a voice, and the things the team's notes say they are good at.
export const roster = {
  sofia: { name: 'Sofia', voice: 'charm', faces: starter.sofia, knacks: ['Charisma', 'Sneak', 'Pick', 'Enchantment'] },
  mirlande: { name: 'Mirlande', voice: 'smarts', faces: starter.mirlande, knacks: ['Charisma', 'Hammer', 'Heal', 'Angelic'] },
  hunter: { name: 'Hunter', voice: 'guts', faces: starter.hunter, knacks: ['Constitution', 'Hammer', 'Eye', 'Demonic'] },
  shaun: { name: 'Shaun', voice: 'guts', faces: starter.shaun, knacks: ['Strength', 'Boot', 'Fire', 'Angelic'] },
  nidal: { name: 'Nidal', voice: 'smarts', faces: starter.nidal, knacks: ['Intelligence', 'Eye', 'Ear', 'Divination'] },
  caleb: { name: 'Caleb', voice: 'weird', faces: starter.caleb, knacks: ['Wisdom', 'Pick', 'Fire', 'Demonic'] },
};
const SANITY = 5, tiers = { 1: [0, 0, 1, 1, 2, 2], 2: [0, 1, 1, 2, 2, 3], 3: [0, 1, 2, 2, 3, 4] };
const fresh = () => ({
  night: 1, party: ['sofia', 'mirlande', 'hunter'], perks: [], rerolls: 0, luck: 3, utility: [], flags: {}, seen: {}, done: {},
  dice: Object.fromEntries(Object.entries(roster).map(([id, r]) => [id, r.faces()])),
  sanity: Array.from({ length: SANITY }, () => ({ tier: 1, state: 'whole', sin: null, dead: [] })),
  start: null,
});
let S = fresh();
try { const saved = JSON.parse(localStorage.getItem(KEY)); if (saved?.sanity && saved?.dice?.sofia) S = { ...fresh(), ...saved }; } catch {}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
const snapshot = () => { S.start = null; S.start = JSON.stringify(S); keep(); };

let host, root, meter, busy = 0;
export const party = () => S.party;
export const state = () => S;
export const isBusy = () => busy > 0;
export const finished = () => !!S.flags.over;
const rooms = () => (S.night === 3 ? rooms3 : S.night === 2 ? rooms2 : rooms1);
// Each night the door of Detention Hall opens on a different part of the school.
const wing = () => ['west', 'west', 'field', 'east'][S.night] ?? 'west';
const wait = (ms) => new Promise((r) => setTimeout(r, globalThis.__fast ? 0 : ms));
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const lit = (room) => !!tape.state.lights[room];
const dieOf = (id) => ({ id: roster[id].voice, who: id, name: roster[id].name, faces: S.dice[id] });
const partyDice = () => S.party.map(dieOf);
const hasVoice = (v) => S.party.some((id) => roster[id].voice === v);
const here = (id) => S.party.includes(id);

// ---------------------------------------------------------------- faces: who is speaking, and how they feel about it
// A speaker can be 'charity' or 'charity:angry'. The mood picks the portrait
// and, if they are standing in the room, how they hold themselves.
const stance = { angry: 'crossed', afraid: 'startle', smug: 'hips', sad: 'hang', shout: 'point' };
const split = (who) => { const [id, mood] = String(who ?? '').split(':'); return { id, mood }; };
const face = (id, mood) => './assets/isometric/tape/cast/' + (cast[id]?.art ?? id) + (mood && moods[id]?.includes(mood) ? '-' + mood : '') + '.webp';

// ---------------------------------------------------------------- the text box
function mount() {
  if (root) return;
  root = document.createElement('section');
  root.id = 'night';
  root.hidden = true;
  root.innerHTML = '<img class="n-face" alt=""><div class="n-box"><b class="n-who"></b><p class="n-text" aria-live="polite"></p><div class="n-opts"></div><small class="n-hint">CLICK · ENTER</small></div>';
  document.body.append(root);
  const hud = document.querySelector('#game') ?? document.body;
  meter = document.createElement('div');
  meter.id = 'mind';
  hud.append(meter);
  // MIND and LUCK sit on the same line as HP. That line is rebuilt whenever the game redraws, so they are put back each time.
  const seat = () => { const row = document.querySelector('#hud .stats'); if (row && meter.parentNode !== row) row.append(meter); };
  const top = document.querySelector('#hud');
  if (top) { new MutationObserver(seat).observe(top, { childList: true, subtree: true }); seat(); }
  const dice = document.createElement('button');
  dice.id = 'night-dice';
  dice.type = 'button';
  dice.innerHTML = 'DICE';
  dice.onclick = () => { if (!busy) showDice(); };
  hud.append(dice);
  const snd = document.createElement('button');
  snd.id = 'night-sound';
  snd.type = 'button';
  const label = () => { snd.textContent = sound.on ? 'SOUND ON' : 'SOUND OFF'; };
  snd.onclick = () => { sound.toggle(); label(); };
  label();
  hud.append(snd);
  const keys = document.createElement('div');
  keys.id = 'night-keys';
  keys.textContent = 'WASD · ARROWS  WALK     E  USE';
  hud.append(keys);
  const card = document.createElement('div');
  card.id = 'night-card';
  card.hidden = true;
  document.body.append(card);
  // Past halfway you cannot tell how bad it is: the meter stops agreeing with itself.
  setInterval(drawMind, 420);
  drawMind();
}
const steps = () => S.sanity.reduce((n, d) => n + (d.state === 'whole' ? 2 : d.state === 'cracked' ? 1 : 0), 0);
function drawMind() {
  diceButton();
  if (!meter) return;
  const total = SANITY * 2, now = steps(), frayed = now < total / 2;
  meter.classList.toggle('fray', frayed);
  meter.classList.toggle('gone', now <= 2);
  const lie = () => (frayed && Math.random() < 0.3 ? pick(['whole', 'cracked', 'lost']) : null);
  meter.innerHTML = '<b>MIND</b><span class="segs">' + S.sanity.map((d) => {
    const shown = lie() ?? d.state;
    return '<span class="sd ' + shown + ' t' + d.tier + '" title="' + esc('Sanity die, tier ' + d.tier + ' · ' + (d.state === 'whole' ? 'whole' : d.state === 'lost' ? 'gone' : 'cracked: ' + (sins[d.sin]?.name ?? '') + ' · ' + (sins[d.sin]?.text ?? ''))) + '"><i></i><i></i>' +
      (shown === 'cracked' ? '<u>' + esc((frayed && Math.random() < 0.4 ? pick(Object.keys(sins)) : d.sin ?? '?').slice(0, 3).toUpperCase()) + '</u>' : '') + '</span>';
  }).join('') + '</span><em>' + (frayed ? pick(['?', '??', 'OK', 'FINE', '—', 'NO SIGNAL']) : now + '/' + total) + '</em><b class="luck">LUCK ' + (frayed && Math.random() < 0.3 ? '?' : S.luck) + '</b>';
  tape.state.mind = Math.max(0, Math.min(0.9, ((total - now) / total) * 0.95));
  // Nearly out of body: the picture pulses, and you can hear why.
  const low = !!host?.game?.() && host.game().run.status === 'playing' && host.hp() <= 8 && !tape.state.dayRoom && !titled;
  document.documentElement.classList.toggle('low-hp', low);
  if (low && ++beat % 3 === 0 && !document.hidden) sound.sfx('heart');
}
let beat = 0;
const label = (id) => voices[id]?.name ?? cast[id]?.name ?? '';
function show(who, text, options) {
  mount();
  const { id, mood } = split(who);
  // A voice only speaks if somebody who has it is in the party.
  if (voices[id] && !hasVoice(id)) return Promise.resolve(0);
  root.hidden = false;
  document.documentElement.classList.add('talking');
  const voice = voices[id], person = cast[id];
  root.className = voice ? 'voice v-' + id : person ? 'person' : 'narration';
  const img = root.querySelector('.n-face');
  img.hidden = !person;
  if (person) { img.src = face(id, mood); img.dataset.side = person.side ?? 'left'; img.className = 'n-face' + (mood ? ' m-' + mood : ''); void img.offsetWidth; img.classList.add('in'); }
  if (person && mood && stance[mood] && !tape.state.dayRoom) tape.pose(id, id === 'katz' && mood === 'angry' ? 'scold' : stance[mood], 5);
  root.querySelector('.n-who').innerHTML = esc(label(id)) + (options?.tag ? ' <span class="n-tag ' + (options.tagClass ?? '') + '">' + esc(options.tag) + '</span>' : '');
  root.querySelector('.n-text').innerHTML = text;
  const opts = root.querySelector('.n-opts');
  opts.innerHTML = (options?.choices ?? []).map((c, i) => '<button type="button" data-i="' + i + '"' + (c.off ? ' disabled' : '') + '>' + (i + 1) + '. ' + c.label + (c.note ? ' <small>' + esc(c.note) + '</small>' : '') + '</button>').join('');
  root.querySelector('.n-hint').hidden = !!options?.choices;
  if (!host?.auto) { if (voice || person) { sound.duck(true); sound.talk(id, text); } else sound.sfx('next'); }
  return new Promise((done) => {
    const finish = (v) => { root.onclick = null; removeEventListener('keydown', keys); sound.hush(); sound.duck(false); if (options?.choices) sound.sfx('choose'); done(v); };
    const keys = (e) => {
      if (options?.choices) { const n = +e.key - 1; if (n >= 0 && n < options.choices.length && !options.choices[n].off) { e.preventDefault(); finish(n); } }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); finish(0); }
    };
    // A beat, so the key that opened the box does not also close it.
    setTimeout(() => addEventListener('keydown', keys), 60);
    root.onclick = (e) => {
      if (options?.choices) { const b = e.target.closest('button[data-i]'); if (b && !b.disabled) finish(+b.dataset.i); }
      else finish(0);
    };
    if (host?.auto) setTimeout(() => finish(options?.choices ? Math.max(0, options.choices.findIndex((c) => !c.off && !c.avoid)) : 0), 0);
  });
}
function hide() {
  if (!root) return;
  root.hidden = true;
  document.documentElement.classList.remove('talking');
}
// A run of lines. Each is [who, text, { if }] or a function to run in between.
async function scene(lines) {
  for (const line of lines ?? []) {
    if (typeof line === 'function') { hide(); await line(api); continue; }
    if (line[2]?.if && !line[2].if(S, api)) continue;
    await show(line[0], line[1], line[2]);
  }
  hide();
}
async function ask(who, text, choices) {
  const i = await show(who, text, { choices });
  hide();
  return i;
}
// A line that does not stop anything: somebody reacting, bottom of the frame.
let barkTimer = 0;
function bark(who, text) {
  mount();
  const { id, mood } = split(who);
  if (!cast[id] || (roster[id] && !here(id))) return;
  let el = document.querySelector('#night-bark');
  if (!el) { el = document.createElement('div'); el.id = 'night-bark'; document.body.append(el); }
  el.innerHTML = '<img alt="" src="' + face(id, mood) + '"><p><b>' + esc(label(id)) + '</b>' + text + '</p>';
  el.classList.remove('go');
  void el.offsetWidth;
  el.classList.add('go');
  sound.talk(id, text, { max: 8 });
  clearTimeout(barkTimer);
  barkTimer = setTimeout(() => el.classList.remove('go'), 3400);
}
const partyBark = (list) => { const mine = list.filter(([who]) => here(split(who).id)); if (mine.length) bark(...pick(mine)); };
function toast(text, cls = '') {
  const el = document.createElement('div');
  el.className = 'night-toast ' + cls;
  el.textContent = text;
  document.body.append(el);
  setTimeout(() => el.remove(), 2800);
}
// A black card over everything, for scenes that are not in a room.
function card(text) {
  mount();
  const el = document.querySelector('#night-card');
  el.hidden = text === null || text === undefined;
  if (!el.hidden) el.innerHTML = '<span>' + text + '</span>';
}

// ---------------------------------------------------------------- MIND, as Sanity Dice
// Five dice. Whole, then cracked (it carries a sin until mended), then gone.
// Every loss is one step on one die; every check rolls whatever is left.
export function mind(delta, why) {
  if (!delta) return;
  const before = steps();
  for (let n = Math.abs(delta); n > 0; n--) {
    if (delta < 0) {
      const live = S.sanity.filter((d) => d.state !== 'lost');
      if (!live.length) break;
      const d = pick(live);
      if (d.state === 'whole') { d.state = 'cracked'; d.sin = pick(Object.keys(sins)); toast('A SANITY DIE CRACKS · ' + sins[d.sin].name.toUpperCase() + ' · ' + sins[d.sin].text, 'bad'); sound.sfx('crack'); }
      else { d.state = 'lost'; d.sin = null; toast('A SANITY DIE IS GONE' + (why ? '  ·  ' + why : ''), 'bad'); sound.sfx('mindloss'); tape.tear('hit'); }
    } else {
      const cracked = S.sanity.filter((d) => d.state === 'cracked'), gone = S.sanity.filter((d) => d.state === 'lost');
      if (cracked.length) { const d = pick(cracked); d.state = 'whole'; d.sin = null; toast('A SANITY DIE IS WHOLE AGAIN' + (why ? '  ·  ' + why : ''), 'good'); }
      else if (gone.length) { const d = pick(gone); d.state = 'cracked'; d.sin = pick(Object.keys(sins)); toast('A SANITY DIE COMES BACK. NOT QUITE RIGHT · ' + sins[d.sin].name.toUpperCase(), 'good'); }
      else break;
      sound.sfx('mindgain');
    }
  }
  if (steps() === before) return;
  keep();
  drawMind();
  if (delta < 0) tape.look();
}
// LUCK is scarce on purpose: six is all anybody can carry.
function luck(n) { const was = S.luck; S.luck = Math.max(0, Math.min(6, S.luck + n)); keep(); drawMind(); if (n > 0) toast(S.luck > was ? 'LUCK +' + (S.luck - was) : 'LUCK is full', 'good'); }
// Roll what is left. Each cracked die does its own damage on the way.
function rollSanity(held = []) {
  return S.sanity.map((d, i) => {
    if (d.state === 'lost') return null;
    if (held[i]) return held[i];
    let k = Math.floor(Math.random() * 6), v = d.dead.includes(k) ? 0 : tiers[d.tier][k];
    // Lust cannot leave a good thing alone.
    if (d.sin === 'lust' && v === Math.max(...tiers[d.tier])) { k = Math.floor(Math.random() * 6); v = d.dead.includes(k) ? 0 : tiers[d.tier][k]; }
    return { i, k, v: d.sin === 'pride' ? 0 : v, sin: d.sin };
  });
}
function sinsBite(rolled) {
  const said = [];
  for (const r of rolled) {
    if (!r?.sin) continue;
    const d = S.sanity[r.i];
    if (r.sin === 'greed' && host.supplies() > 0) { host.spend(2); said.push('GREED −2 supplies'); }
    if (r.sin === 'wrath') { host.setHP(Math.max(1, host.hp() - 2)); said.push('WRATH −2 HP'); }
    if (r.sin === 'envy' && !d.dead.includes(r.k) && tiers[d.tier][r.k] > 0) { d.dead.push(r.k); said.push('ENVY blanks a face'); }
    if (r.sin === 'sloth') { S.flags.sloth = true; said.push('SLOTH −1 reroll next fight'); }
  }
  return said;
}
// A sanity check: meet the number with what your head has left, or lose a step of it.
// quick: no window, for the middle of a fight or anything that should not stop you.
export async function sanity(need, why, { quick = false, cost = 1 } = {}) {
  mount();
  if (!S.sanity.some((d) => d.state !== 'lost')) return false;
  let rolled = rollSanity();
  const sum = () => rolled.reduce((n, r) => n + (r?.v ?? 0), 0);
  if (!quick && !host.auto) {
    sound.sfx('roll');
    for (;;) {
      const ok = sum() >= need, can = !ok && S.luck > 0;
      const held = await checkWindow({
        title: 'SANITY CHECK ' + need, why, ok, total: sum() + ' / ' + need,
        dice: rolled.map((r, i) => (r ? { text: String(r.v), tag: r.sin ? sins[r.sin].name : 'tier ' + S.sanity[r.i].tier, cls: (r.sin ? 'sin ' : '') + (r.v === 0 ? 'zero' : ''), hold: can && r.sin !== 'gluttony' } : { text: '', cls: 'lost' })),
        luck: can, maxHold: 1,
      });
      if (!held) break;
      S.luck--;
      rolled = rollSanity(rolled.map((r, i) => (held.includes(i) ? r : null)));
      sound.sfx('roll');
      drawMind();
    }
  }
  const ok = sum() >= need, bit = sinsBite(rolled);
  if (quick || host.auto) toast('SANITY ' + need + ' · rolled ' + sum() + ' · ' + (ok ? 'held' : 'slipped') + (why ? '  ·  ' + why : ''), ok ? 'good' : 'bad');
  for (const b of bit) toast(b, 'bad');
  sound.sfx(ok ? 'ok' : 'no');
  if (!ok) mind(-cost, why);
  keep();
  drawMind();
  return ok;
}
// The window a check is rolled in. Resolves to null (take it) or the dice to hold through a reroll.
function checkWindow({ title, why, ok, total, dice, luck: canLuck, maxHold = 1, note = '' }) {
  let el = document.querySelector('#night-check');
  if (!el) { el = document.createElement('section'); el.id = 'night-check'; document.body.append(el); }
  el.hidden = false;
  document.documentElement.classList.add('talking');
  const held = new Set();
  const draw = () => {
    el.innerHTML = '<div class="check ' + (ok ? 'ok' : 'no') + '"><h2>' + esc(title) + '</h2>' + (why ? '<p>' + esc(why) + '</p>' : '') +
      '<div class="cd">' + dice.map((d, i) => '<button type="button" class="c-die ' + (d.cls ?? '') + (held.has(i) ? ' held' : '') + '" data-i="' + i + '"' + (d.hold ? '' : ' disabled') + '><b>' + esc(d.text) + '</b><small>' + esc(d.tag ?? '') + '</small></button>').join('') + '</div>' +
      '<p class="c-total">' + total + ' · <b>' + (ok ? 'HELD' : 'SHORT') + '</b></p>' + (note ? '<p class="c-note">' + note + '</p>' : '') +
      '<div class="c-go">' + (canLuck ? '<button type="button" data-go="luck">Reroll · LUCK ' + S.luck + (held.size ? ' · holding ' + held.size : '') + '</button>' : '') + '<button type="button" data-go="take">' + (ok ? 'Good.' : canLuck ? 'Take it.' : 'So be it.') + '</button></div>' +
      (canLuck ? '<small>Click a die to hold it through the reroll (one at most). A die with Gluttony cannot be held.</small>' : '') + '</div>';
  };
  draw();
  return new Promise((done) => {
    const close = (v) => { el.hidden = true; el.onclick = null; removeEventListener('keydown', keys); if (root?.hidden !== false) document.documentElement.classList.remove('talking'); done(v); };
    const keys = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); close(null); } else if ((e.key === 'r' || e.key === 'R') && canLuck) { e.preventDefault(); close([...held]); } };
    setTimeout(() => addEventListener('keydown', keys), 60);
    el.onclick = (e) => {
      const die = e.target.closest('.c-die'), go = e.target.closest('[data-go]');
      if (die && !die.disabled) { const i = +die.dataset.i; if (held.has(i)) held.delete(i); else { if (held.size >= maxHold) held.clear(); held.add(i); } sound.sfx('keep'); draw(); }
      else if (go) close(go.dataset.go === 'luck' ? [...held] : null);
    };
  });
}
// Everything gone: you are somewhere else, in front of what the school is a small part of.
// Beat it and your head comes back whole. Lose, and you wake at your desk like any other death.
let unmaking = false;
async function unmade() {
  if (S.sanity.some((d) => d.state !== 'lost') || unmaking) return false;
  // Not saved: if the page is reloaded in the middle of it, it is still waiting.
  unmaking = true;
  busy++;
  tape.reveal('bottom');
  await scene(outro.bottom);
  const met = S.flags.met ?? 0;
  S.flags.met = met + 1;
  keep();
  // It does not happen anywhere a body can already be hurt: you face it whole.
  const r = await battle(infiniteFoe(met), { infinite: true, met, hp: host.maxHP() });
  unmaking = false;
  if (r.won) {
    for (const d of S.sanity) { d.state = 'whole'; d.sin = null; d.dead = []; }
    keep();
    drawMind();
    sound.sfx('mindgain');
    tape.reveal('end');
    await scene(outro.back(S));
    toast('MIND · ALL FIVE DICE WHOLE', 'good');
    busy--;
    await host.commit?.();
    return false;
  }
  await scene(outro.dead(S));
  busy--;
  await rebirth();
  return true;
}
// Dying here does not take. You are face down at your desk, and it is earlier.
async function rebirth() {
  busy++;
  tape.rewind();
  sound.sfx('rewind');
  await wait(1100);
  const start = S.start;
  if (start) { S = { ...fresh(), ...JSON.parse(start) }; S.start = start; }
  S.flags.died = (S.flags.died ?? 0) + 1;
  // On the second night you may send different people the second time.
  if (S.night >= 2) { S.flags.left = false; S.flags.out = false; }
  S.flags.ended = null;
  S.flags.unmaking = false;
  keep();
  drawMind();
  for (const k of Object.keys(tape.state.lights)) delete tape.state.lights[k];
  busy--;
  await host.begin(wing());
}

// ---------------------------------------------------------------- the voices, tested
// A check rolls the die of whoever in the party has that voice (the better
// roll, if two do). Whatever you have done to that die is what you bring.
const levels = { easy: [1, 'Easy'], medium: [3, 'Medium'], hard: [4, 'Hard'] };
const pips = (x) => { const f = whole(x); return f.hit + f.guard + f.mend + f.daze + f.burn + f.thorn + f.expose + (f.encore ? 2 : 0); };
export async function check(skill, level, lines) {
  const dice = partyDice().filter((d) => d.id === skill), [need, word] = levels[level];
  if (!dice.length) return false;
  const rolls = dice.map((die) => die.faces[Math.floor(Math.random() * die.faces.length)]);
  const rolled = rolls.reduce((a, b) => (pips(b) > pips(a) ? b : a)), got = pips(rolled), ok = got >= need;
  const tag = word + ' ' + need + '+ · rolled ' + (isBlank(whole(rolled)) ? 'blank' : got) + ' · ' + (ok ? 'Success' : 'Failure');
  sound.sfx('roll');
  // One short of it, you can force the matter. It comes out of your head.
  if (!ok && got === need - 1 && steps() > 1) {
    const n = await show(skill, 'Almost. You could push.', { tag: word + ' ' + need + '+ · rolled ' + got, tagClass: 'no', choices: [{ label: 'Push it.', note: 'costs a step of MIND', avoid: true }, { label: 'Let it go.' }] });
    if (n === 0) { mind(-1, 'pushing'); sound.sfx('ok'); await show(skill, lines[0], { tag: word + ' · Pushed · Success', tagClass: 'ok' }); hide(); return true; }
  }
  sound.sfx(ok ? 'ok' : 'no');
  await show(skill, (ok ? lines[0] : lines[1]), { tag, tagClass: ok ? 'ok' : 'no' });
  hide();
  return ok;
}
// A dice check against the room itself (the team's Challenge Dice). Everybody
// rolls the die of what they are good at; anything bought from Goescia counts
// as rolled. options: [{ need: ['Fire', 'Heal'], label, run }], best last.
const kinds = (face) => knackKinds[face] ?? 'Mundane';
function meets(need, faces) {
  const pool = [...faces];
  const take = (fn) => { const i = pool.findIndex(fn); if (i < 0) return false; pool.splice(i, 1); return true; };
  const exact = need.filter((n) => !['Mundane', 'Arcane', 'Attribute'].includes(n)), loose = need.filter((n) => ['Mundane', 'Arcane', 'Attribute'].includes(n));
  return exact.every((n) => take((f) => f === n)) && loose.every((n) => take((f) => f && kinds(f) === n));
}
export async function challenge(title, text, options) {
  mount();
  const who = S.party.map((id) => ({ id, faces: [roster[id].knacks[0], roster[id].knacks[0], roster[id].knacks[1], roster[id].knacks[2], roster[id].knacks[3], null] }));
  const rollOne = (w) => w.faces[Math.floor(Math.random() * 6)];
  let rolled = who.map(rollOne);
  const all = () => [...rolled, ...S.utility];
  const best = () => options.reduce((b, o, i) => (meets(o.need, all()) ? i : b), 0);
  const frayed = steps() < SANITY;
  const needs = options.map((o) => (o.need.length ? o.need.map((n) => '[' + n + ']').join(' ') : '[None]') + ' → ' + o.label);
  if (text) await show('', text + '<br><small>' + (frayed ? 'You cannot hold the odds in your head right now.' : needs.join('<br>')) + '</small>');
  hide();
  sound.sfx('roll');
  if (!host.auto) for (;;) {
    const at = best(), top = at === options.length - 1, can = !top && S.luck > 0;
    const held = await checkWindow({
      title, why: 'Everybody rolls what they are good at.', ok: at > 0, total: options[at].label,
      dice: [...rolled.map((f, i) => ({ text: f ? f.toUpperCase() : '—', tag: roster[who[i].id].name, cls: 'word ' + (f ? kinds(f).toLowerCase() : 'zero'), hold: can })), ...S.utility.map((f) => ({ text: f.toUpperCase(), tag: 'bought', cls: 'word bought' }))],
      luck: can, maxHold: 1, note: frayed ? '' : needs.map((n, i) => (i === at ? '<b>' + n + '</b>' : n)).join('<br>'),
    });
    if (!held) break;
    S.luck--;
    rolled = rolled.map((f, i) => (held.includes(i) ? f : rollOne(who[i])));
    sound.sfx('roll');
    drawMind();
  }
  const at = best(), won = options[at];
  // Bought dice are used up by whatever they paid for.
  for (const n of won.need) { const i = S.utility.indexOf(n); if (i >= 0 && !rolled.includes(n)) S.utility.splice(i, 1); }
  sound.sfx(at > 0 ? 'ok' : 'no');
  keep();
  await won.run(api);
  return at;
}

// ---------------------------------------------------------------- gains
// A Spark: one face of one die, one better. You say which die; it picks the face.
export async function spark(from) {
  S.sparks = (S.sparks || 0) + 1;
  // The automatic player spends it at once, where it does the most good.
  if (host?.auto) {
    const dice = partyDice(), best = dice.map((d) => [d, dicebox.bestFace(d)]).filter(([, i]) => i >= 0).sort((a, b) => (value(whole(dicebox.raise(b[0].who, b[0].faces[b[1]]))) - value(whole(b[0].faces[b[1]]))) - (value(whole(dicebox.raise(a[0].who, a[0].faces[a[1]]))) - value(whole(a[0].faces[a[1]]))))[0];
    if (best) { best[0].faces[best[1]] = dicebox.raise(best[0].who, best[0].faces[best[1]]); S.sparks--; }
    keep();
    return;
  }
  keep();
  diceButton();
  sound.sfx('spark');
  const n = await ask('', '<b>A SPARK</b>' + (from ? ' · ' + from : '') + '<br>One face of one die gets better by 1. It keeps until you spend it.', [{ label: 'Open the dice.' }, { label: 'Later.', note: 'DICE, top right' }]);
  if (n === 0) await showDice();
}
// A new face for whoever in the party has that voice (or, by name, for that student).
export function give(to, faceSpec, name) {
  const id = roster[to] ? to : S.party.find((p) => roster[p].voice === to) ?? S.party[0];
  graft([dieOf(id)], roster[id].voice, special(faceSpec, name));
  keep();
  sound.sfx('good');
  toast(roster[id].name.toUpperCase() + ' learns ' + name, 'good');
}
export function perk(id, name) {
  if (S.perks.includes(id)) return;
  S.perks.push(id);
  keep();
  sound.sfx('good');
  toast(name, 'good');
}
// The dice menu: every die laid open. On the second night all six of you are in it.
const menuDice = () => (S.night >= 2 ? [...S.party, ...Object.keys(roster).filter((id) => !S.party.includes(id))] : S.party).map((id) => ({ ...dieOf(id), away: !S.party.includes(id) }));
function diceNotes() {
  return '<p><b>MIND</b> ' + S.sanity.map((d) => '<span class="sdn sd-' + d.state + '" title="' + esc(d.state === 'cracked' ? sins[d.sin].name + ': ' + sins[d.sin].text : d.state) + '">' + (d.state === 'lost' ? '—' : tiers[d.tier].map((v, k) => (d.dead.includes(k) ? '·' : v)).join('')) + (d.sin ? ' ' + esc(sins[d.sin].name) : '') + '</span>').join(' ') +
    ' &nbsp; <b>LUCK</b> ' + S.luck + (S.utility.length ? ' &nbsp; <b>BOUGHT</b> ' + S.utility.map((u) => '[' + esc(u) + ']').join(' ') : '') + '</p>' +
    '<p>' + (S.perks.length ? S.perks.map((p) => esc(perkNames[p] ?? p)).join(' · ') : 'Nothing borrowed yet.') + '</p>';
}
function diceButton() {
  const el = document.querySelector('#night-dice');
  if (!el) return;
  const n = S.sparks || 0;
  el.innerHTML = 'DICE' + (n ? ' <b>✦' + n + '</b>' : '');
  el.classList.toggle('ready', n > 0);
}
function showDice(opts) {
  mount();
  dicebox.setup({
    dice: menuDice, notes: diceNotes, sparks: () => S.sparks || 0, useSpark: () => { S.sparks = Math.max(0, (S.sparks || 0) - 1); }, bought: () => S.bought || 0, addBought: () => { S.bought = (S.bought || 0) + 1; },
    supplies: () => host.supplies(), spend: (n) => host.spend(n), rerolls: () => S.rerolls, addReroll: () => { S.rerolls++; }, keep, sfx: (n) => sound.sfx(n), closed: diceButton,
  });
  return dicebox.open(opts);
}

// Two people who have come to mean something to each other. It is worth a little guard whenever both are out there.
function bond(x, y, kind = 'close') {
  const id = [x, y].sort().join('+');
  S.bonds = { ...(S.bonds ?? {}), [id]: kind };
  keep();
  sound.sfx('good');
  toast(roster[x].name.toUpperCase() + ' + ' + roster[y].name.toUpperCase() + ' · ' + (bondNames[kind] ?? kind) + ' · +2 guard at the start of a fight, when both go', 'good');
}
const bondGuard = () => Object.keys(S.bonds ?? {}).filter((id) => id.split('+').every(here)).length * 2;
// The glances. Now and then, for less than a second, the room is the room it was at 7:52.
let nextSun = 0;
function glances() {
  const g = host?.game?.();
  if (titled || S.night !== 3 || !S.flags.left || busy || document.hidden || host.auto || tape.state.dayRoom || !g || g.fighting || g.run.status !== 'playing' || sunHeld(g.current)) return;
  const t = performance.now();
  if (!nextSun) nextSun = t + 9000;
  if (t < nextSun) return;
  nextSun = t + (24 + Math.random() * 30) * 1000;
  const sec = tape.sun();
  S.flags.suns = (S.flags.suns ?? 0) + 1;
  setTimeout(() => { if (busy) return; partyBark(barks3.sun); if (Math.random() < 0.3) sanity(3, 'the weather out there', { quick: true }); }, sec * 1000 + 350);
}

// ---------------------------------------------------------------- fights
export const foeFor = (room) => {
  const r = rooms()[room.id], foe = foes[r?.foe ?? (room.kind === 'boss' ? 'mammatus' : room.kind === 'elite' ? 'chaperone' : 'tv')];
  return r?.tune ? r.tune(S, foe) : foe;
};
export const foeModel = (roomId) => { const r = rooms()[roomId], f = foes[r?.foe ?? 'tv']; return { model: f.model, height: f.height, screen: f.screen, hide: !!r?.hideFoe?.(S), grow: f.grow }; };
// What the screen says when a fight stops. Nobody cheers in this one.
const stops = {
  won: ['IT STOPS MOVING.', 'THAT IS ALL OF IT.', 'IT IS ONLY FURNITURE NOW.', 'QUIET. KEEP WALKING.', 'IT FOLDS UP LIKE A CHAIR.', 'NOBODY SAYS ANYTHING FOR A MOMENT.', 'WHATEVER WAS WEARING IT HAS LEFT.'],
  lost: ['THE PICTURE GOES.', 'NOBODY IS HOLDING THE CAMERA.', 'THE TAPE RUNS ON WITHOUT YOU.'],
  practiceWon: ['CALLED OFF. NOBODY WON, EXACTLY.'], practiceLost: ['CALLED OFF. THEY THINK THEY WON.'],
  infiniteWon: ['IT BLINKS FIRST.'], infiniteLost: ['IT KEEPS LOOKING.'],
};
const blankArt = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
export async function battle(foe, opts = {}) {
  busy++;
  tape.state.dangerBase = 0.55;
  sound.music(foe.kind === 'boss' ? 'boss' : 'fight');
  sound.cry(foe.sound ?? foe.model);
  const sloth = S.flags.sloth ? 1 : 0;
  S.flags.sloth = false;
  const last = !!opts.infinite;
  const result = await fight({
    foe, art: last ? blankArt : './assets/isometric/tape/foes/' + foe.art + '.webp', hp: opts.hp ?? (opts.practice ? host.maxHP() : host.hp()), maxHP: host.maxHP(), dice: partyDice(),
    perks: opts.practice ? [] : S.perks, act: 0, rerolls: S.rerolls - sloth, practice: opts.practice, auto: host.auto || !!globalThis.__autoFight,
    guard: opts.practice || last ? 0 : bondGuard(),
    quiet: true, linger: last ? 2600 : 1500,
    banner: (won, practice) => pick(stops[(last ? 'infinite' : practice ? 'practice' : '') + (last || practice ? (won ? 'Won' : 'Lost') : won ? 'won' : 'lost')]),
    // The last one is staged differently: see tape-infinite.mjs.
    mode: last ? 'infinite' : '', opening: last ? 'look' : undefined,
    onOpen: last ? (el, s) => infinite.open(el, s, opts.met ?? 0) : foe.stage?.open,
    onDraw: last ? () => infinite.draw() : foe.stage?.draw,
    onClose: last ? () => infinite.close() : foe.stage?.close,
    // Some of what lives here does not only hurt the body.
    onTurn: (out) => {
      if (out.move?.dmg && !out.won) sound.strike(foe.sound ?? foe.model);
      if (last && (out.dealt >= 5 || out.taken >= 6)) infinite.clap(0.9);
      if (!last && !opts.practice && out.move?.mind && !out.won) sanity(3 + out.move.mind, foe.name, { quick: true });
      foe.stage?.turn?.(out, api);
    },
  });
  tape.state.dangerBase = 0;
  tape.state.growth = 0;
  // Some of them leave something behind in the room, and the room is still on screen.
  if (result.won && foe.after && !opts.practice) await foe.after(api);
  sound.music(theme());
  busy--;
  return result;
}
export async function afterFight(room, won) {
  if (!won) return;
  const r = rooms()[room.id];
  busy++;
  if (r?.won) await scene(typeof r.won === 'function' ? r.won(S, api) : r.won);
  if (room.kind === 'elite') await spark('It left this on the floor.');
  busy--;
  await unmade();
}
// The boss door (from the notes): it asks more of your head the less of the
// school you have seen. Every room explored takes one off the number.
export async function bossDoor() {
  const g = host.game(), seen = (g.w.visited?.length ?? Object.keys(S.seen).length), need = Math.max(2, 9 - seen);
  busy++;
  const n = await ask('', '<b>THE LAST DOOR.</b> It opens for anyone. It asks something of whoever opens it early.<br><small>SANITY CHECK ' + need + ' to go through whole. Each room you have explored (' + seen + ') has taken one off that number.</small>', [{ label: 'Go through.' }, { label: 'Not yet.' }]);
  let go = n === 0;
  if (go) await sanity(need, 'the last door');
  busy--;
  if (await unmade()) go = false;
  return go;
}

// ---------------------------------------------------------------- what stage and main ask of the night
export const roomName = (id, fallback) => rooms()[id]?.name ?? fallback;
tape.state.roomName = roomName;
export const watcher = (id) => !!rooms()[id]?.watcher;
export const hideParty = () => !!S.flags.cardUp;
// The third night: any room can show, for a moment, the evening that is still going on without you.
export const sunny = () => S.night === 3;
export const sunHeld = (id) => S.night === 3 && !!rooms()[id]?.lure && lit(id);
// Whether there is anything new left to hear from somebody standing here: what they have to say anywhere, and what being in this place has added.
const said = (p) => (p.main === false || !!S.done['talk' + S.night + '-' + p.id]) && (!p.say || !!S.done['talk' + S.night + '-' + p.id + '-' + p.key]);
export function figures(id) {
  const g = host.game(), r = rooms()[id];
  const list = (tape.state.dayRoom === id ? r?.before : r?.people) ?? [];
  return list.filter((p) => (!p.when || p.when(S, g)) && !(roster[p.id] && here(p.id) && tape.state.dayRoom !== id)).map((p) => ({
    id: p.id, model: p.model ?? cast[p.id]?.model ?? p.id, at: p.at, turn: p.turn, looks: p.looks ?? true, seated: p.seated, clip: p.clip, lift: p.lift, egg: p.egg, role: p.role,
    fallback: p.fallback ?? false, height: p.height ?? cast[p.id]?.height, screen: cast[p.id]?.screen, sun: p.sun, grow: p.grow, meal: p.meal,
    pin: p.talk === false ? null : 'cast-pin' + (said(p) ? ' spent' : ''), label: 'Talk to ' + (cast[p.id]?.name ?? ''), html: '…',
  }));
}
export function beats(id) {
  return (rooms()[id]?.beats ?? []).filter((b) => !S.done[b.id] && (!b.when || b.when(S, api)) && (b.needs !== 'dark' || !lit(id))).map((b) => ({ id: b.id, at: b.at, label: b.label, dark: b.needs === 'dark' }));
}
export const fakeDoor = true;
const theme = () => (tape.state.dayRoom ? 'day' : host?.game()?.current === 'lobby' && S.night >= 2 && !S.flags.left ? 'camp' : 'night');
const api = {
  get S() { return S; }, show, scene, ask, check, mind, sanity, challenge, luck, spark, give, perk, bark, toast, keep, lit, card,
  heal: (n) => { host.heal(n); sound.sfx('mend'); }, hurt: (n) => { host.setHP(Math.max(1, host.hp() - n)); sound.sfx('hurt'); }, supply: (n) => host.supply(n), supplies: () => host.supplies(), spend: (n) => host.spend(n),
  // A fight the script starts, not the room: what it does to you still counts.
  fight: async (id, opts = {}) => { const r = await battle(foes[id], opts); if (!opts.practice && S.flags.intro) host.setHP(Math.max(1, r.won ? r.hp : 1)); return r; },
  // The forge, going badly: somebody's best face comes out blank.
  ruin: () => { const id = pick(S.party), faces = S.dice[id], i = faces.reduce((b, x, k) => (value(whole(x)) > value(whole(faces[b])) ? k : b), 0); const was = faceText(faces[i]); faces[i] = blank(); keep(); toast(roster[id].name.toUpperCase() + ' loses ' + was, 'bad'); sound.sfx('no'); },
  reveal: (why) => tape.reveal(why), lightning: () => tape.lightning(), tear: (k) => tape.tear(k), wait,
  done: (id) => { S.done[id] = true; keep(); },
  here, voice: hasVoice, has: (knack) => S.utility.includes(knack) || S.party.some((p) => roster[p].knacks.includes(knack)),
  opt: (label, v, extra = {}) => ({ label, note: voices[v].name + (extra.note ? ' · ' + extra.note : ''), off: !hasVoice(v), ...extra }),
  buy: (knack) => { S.utility.push(knack); keep(); toast('[' + knack.toUpperCase() + '] · a die that always lands that way, once', 'good'); },
  mend: () => { const d = S.sanity.find((x) => x.state === 'cracked'); if (d) { d.state = 'whole'; d.sin = null; keep(); drawMind(); sound.sfx('mindgain'); } return !!d; },
  upgradeSanity: (why) => { const d = S.sanity.filter((x) => x.state !== 'lost').sort((a, b) => a.tier - b.tier)[0]; if (d && d.tier < 3) { d.tier++; keep(); drawMind(); sound.sfx('good'); toast('A SANITY DIE IS NOW TIER ' + d.tier + (why ? '  ·  ' + why : ''), 'good'); } },
  pose: (id, clip, sec) => tape.pose(id, clip, sec), sfx: (n, o) => sound.sfx(n, o), music: (m) => sound.music(m), cry: (id) => sound.cry(id),
  egg: (v) => { tape.egg(v); sound.place({ egg: v }); }, wave: () => { tape.wave(); sound.sfx('shock'); },
  turn: async () => { const sec = tape.turn(); S.flags.clock = tape.state.held; sound.music(null); await wait(sec * 1000 + 150); tape.settle(); sound.music('night'); await host.commit(); },
  redraw: () => host.commit(),
  // The third night. A glance of the ordinary evening; a light that is on or off because the story says so; two people who have each other's backs.
  sun: (pattern) => wait(tape.sun(pattern) * 1000 + 140),
  light: (id, on) => { tape.state.lights[id] = !!on; sound.sfx('switch'); document.documentElement.dataset.power = Object.values(tape.state.lights).some(Boolean) ? 'on' : 'off'; },
  bond, bonded: (x, y) => S.bonds?.[[x, y].sort().join('+')],
  grow: (v) => { tape.state.growth = v; }, clock: () => tape.clock(),
  together: (list) => list.find((p) => !S.done['pair3-' + p.id] && p.who.every((id) => here(id))),
  // The breakers: every room you know about comes up at once.
  power: () => { const g = host.game(); for (const id of Object.keys(g.school)) if (g.known(id)) tape.state.lights[id] = true; document.documentElement.dataset.power = 'on'; sound.sfx('switch'); },
};
async function run(fn) {
  if (busy) return;
  busy++;
  try { await fn(api); } finally { busy--; hide(); }
  keep();
  await host.commit();
  await unmade();
}
// Talking to somebody standing in the room.
export const talk = (id) => run(async () => {
  const key = 'talk' + S.night + '-' + id, p = cast[id], fn = S.night === 3 ? talk3[id] ?? p?.talk : S.night === 2 ? talk2[id] ?? p?.talk : p?.talk;
  // Somebody met away from Detention Hall says what they would have said there, if they have not yet; after that, what this place has put in their head.
  const g = host.game(), spot = (rooms()[g.current]?.people ?? []).find((x) => x.id === id && x.say && (!x.when || x.when(S, g)));
  if (spot && (spot.main === false || S.done[key] || !fn)) { const k = key + '-' + spot.key; await spot.say(api, !!S.done[k]); S.done[k] = true; return; }
  if (fn) await fn(api, S.done[key]);
  S.done[key] = true;
});
// Something in the room worth a look.
export function touch(id) {
  const room = host.game().current;
  if (id === 'fake-door') return run(async () => {
    await show('', 'A door. It has always been there, between the windows and the corner. You have walked past it for four years.');
    if (await sanity(4, 'the door that is not there')) await show('smarts', 'There is no door on this wall. There is paint. Somebody drew a door, in the dark, in a colour that only shows in the dark.');
    else await show('', 'It is locked. From the other side, something tries the handle too.');
  });
  const b = (rooms()[room]?.beats ?? []).find((x) => x.id === id);
  if (!b) return;
  return run(async () => {
    if (b.needs === 'light' && !lit(room)) { await show('', 'It is too dark to make that out. There is a switch on the wall. Whether you want the light on is a separate question.'); return; }
    await b.run(api);
  });
}

// ---------------------------------------------------------------- the title
// The school, adrift, and its name in the lettering off the prom posters. The
// lettering does not hold. Nothing is said until START.
let titled = !globalThis.__auto && !globalThis.__fast && !query.has('skiptitle'), titleEl = null, glitchTimer = 0;
const going = () => !!S.flags.intro || S.night > 1;
function retitle() {
  const b = titleEl?.querySelector('.tt-start');
  if (b) b.innerHTML = '<i>▶</i> ' + (going() ? 'CONTINUE · NIGHT ' + nightWord().toUpperCase() : 'START');
}
function showTitle() {
  tape.state.title = true;
  document.documentElement.classList.add('titled');
  const word = (w) => '<span class="tt-word" data-text="' + w + '">' + [...w].map((c) => '<b>' + c + '</b>').join('') + '</span>';
  titleEl = document.createElement('section');
  titleEl.id = 'tape-title';
  titleEl.innerHTML = '<h1 class="tt-logo" aria-label="Hell Prom">' + word('HELL') + word('PROM') + '</h1>' +
    '<div class="tt-menu"><button type="button" class="tt-start" hidden></button><p class="tt-wake">CLICK OR PRESS ANY KEY</p></div>' +
    '<small class="tt-foot">EXPERIMENT 2 · THREE TAPES · BEST WITH HEADPHONES</small>';
  document.body.append(titleEl);
  retitle();
  const start = titleEl.querySelector('.tt-start'), prompt = titleEl.querySelector('.tt-wake');
  const ready = () => { if (!start.hidden) return; start.hidden = false; prompt.hidden = true; };
  sound.music('title');
  // Sound needs a click or a key in most browsers. If it is already running, or switched off, go straight to START.
  if (!sound.on) ready(); else sound.wake().then((ok) => { if (ok) ready(); });
  const first = () => { removeEventListener('pointerup', first, true); removeEventListener('keyup', first, true); setTimeout(ready, 120); };
  addEventListener('pointerup', first, true);
  addEventListener('keyup', first, true);
  start.onclick = () => leaveTitle();
  titleEl.keys = (e) => { if (!start.hidden && (e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); leaveTitle(); } };
  addEventListener('keydown', titleEl.keys);
  glitchTimer = setTimeout(glitch, 2600);
}
// Every few seconds the lettering comes apart for a moment: colours slip, a band of it slides, a letter is something else.
function glitch() {
  const logo = titleEl?.querySelector('.tt-logo');
  if (!logo || !titled) return;
  // When the title is being filmed frame by frame its fits are placed by hand.
  if (globalThis.__glitchOff) { glitchTimer = setTimeout(glitch, 3000); return; }
  const letters = [...logo.querySelectorAll('b')], was = letters.map((b) => b.textContent), em = (v) => v.toFixed(3) + 'em';
  let n = 3 + Math.floor(Math.random() * 6);
  sound.sfx('crackle');
  const step = () => {
    for (const b of letters) { b.style.cssText = ''; }
    letters.forEach((b, i) => { b.textContent = was[i]; });
    if (n-- <= 0 || !titled) { logo.className = 'tt-logo'; logo.style.cssText = ''; glitchTimer = setTimeout(glitch, 2400 + Math.random() * 3400); return; }
    logo.className = 'tt-logo g' + (Math.random() < 0.2 ? ' neg' : '') + (Math.random() < 0.16 ? ' flat' : '');
    for (const [k, lo, hi] of [['--c1', 5, 45], ['--c3', 50, 80]]) { const a = lo + Math.random() * (hi - lo); logo.style.setProperty(k, a + '%'); logo.style.setProperty(k === '--c1' ? '--c2' : '--c4', 100 - a - 8 - Math.random() * 16 + '%'); }
    logo.style.setProperty('--s1', em((Math.random() - 0.5) * 0.5));
    logo.style.setProperty('--s2', em((Math.random() - 0.5) * 0.7));
    logo.style.setProperty('--split', em(0.03 + Math.random() * 0.07));
    for (const b of letters) if (Math.random() < 0.4) { b.style.setProperty('--dx', em((Math.random() - 0.5) * 0.16)); b.style.setProperty('--dy', em((Math.random() - 0.5) * 0.2)); b.style.setProperty('--sk', (Math.random() - 0.5) * 30 + 'deg'); }
    if (Math.random() < 0.3) { const i = Math.floor(Math.random() * letters.length); letters[i].textContent = pick(['▓', '▚', '#', '?', '■', was[(i + 4) % 8]]); }
    setTimeout(step, 45 + Math.random() * 70);
  };
  step();
}
let leaving = false;
async function leaveTitle() {
  if (!titled || leaving) return;
  leaving = true;
  clearTimeout(glitchTimer);
  removeEventListener('keydown', titleEl.keys);
  sound.sfx('eject');
  sound.music(null);
  tape.tear('loss');
  titleEl.classList.add('out');
  await new Promise((r) => setTimeout(r, 520));
  titled = false;
  tape.state.title = false;
  document.documentElement.classList.remove('titled');
  titleEl.remove();
  titleEl = null;
  // A new game begins as an ordinary evening; a game already going picks up where it was.
  if (S.night === 1 && !S.flags.intro) tape.begin('lobby');
  await host.fresh();
}

// ---------------------------------------------------------------- the nights themselves
export function setup(h) {
  host = h;
  mount();
  tape.state.night = { roomName, watcher, figures, beats, foeModel, party, hideParty, fakeDoor, sunny, sunHeld };
  tape.state.onFlip = (id, on) => { const f = rooms()[id]?.flip; if (f && !busy) run((a) => f(a, on)); };
  setInterval(glances, 1000);
  // The rare kind of lightning gets a word out of whoever saw it, and asks something of them.
  tape.state.onReveal = (why) => { if (why === 'storm' && !busy && S.flags.intro) { setTimeout(() => partyBark(barks.reveal), 500); sanity(4, 'what was standing in it', { quick: true }); } };
  if (['2', '3'].includes(query.get('night')) && S.night !== +query.get('night')) skipTo(+query.get('night'));
  if (titled) showTitle();
  else if (S.night === 1 && !S.flags.intro) tape.begin('lobby');
  if (S.flags.clock) tape.state.held = S.flags.clock;
  drawMind();
}
function skipTo(n) {
  S = fresh();
  S.night = n;
  S.flags.intro = true;
  S.flags.talia = true;
  S.perks = ['pep', 'nightlight'];
  S.sanity[0].tier = 2;
  // Opened straight at the third night: roughly what two nights leave you with.
  if (n === 3) { S.flags.water = true; S.flags.gym = true; S.perks.push('tripod'); S.sanity[1].tier = 2; S.sparks = 2; S.luck = 4; }
  const want = (query.get('party') ?? '').split(',').filter((id) => roster[id]);
  if (want.length === 3) { S.party = want; S.flags.picked = true; }
  snapshot();
}
export function newRun() {
  if (['2', '3'].includes(query.get('night'))) skipTo(+query.get('night'));
  else { S = fresh(); keep(); if (!titled) tape.begin('lobby'); }
  retitle();
  for (const k of Object.keys(tape.state.lights)) delete tape.state.lights[k];
  drawMind();
}
let lastRoom = null;
export async function after() {
  if (titled) { sound.music('title'); return; }
  if (busy) return;
  const g = host.game(), run_ = g.run;
  sound.music(theme());
  if (g.current !== lastRoom) { if (lastRoom && !tape.state.dayRoom) sound.sfx('door'); lastRoom = g.current; }
  if (run_.status !== 'playing') {
    if (S.flags.ended === run_.status) return;
    S.flags.ended = run_.status;
    keep();
    if (run_.status !== 'cleared') { busy++; await scene(outro.dead(S)); busy--; return rebirth(); }
    busy++;
    tape.reveal('end');
    await scene(S.night === 3 ? outro3.cleared(S, api) : S.night === 2 ? outro2.cleared(S, api) : outro.cleared(S));
    busy--;
    if (S.night < 3) {
      // The next night: the same room, the same people, a different school outside the door.
      S.night += 1; S.flags.ended = null; S.flags.at = null; S.flags.camp = false; S.flags.left = false; S.seen = {}; S.done = Object.fromEntries(Object.entries(S.done).filter(([k]) => !k.startsWith('talk')));
      api.upgradeSanity('you came back');
      S.luck = Math.max(S.luck, 3);
      snapshot();
      for (const k of Object.keys(tape.state.lights)) delete tape.state.lights[k];
      return host.begin(wing());
    }
    S.flags.over = true;
    keep();
    return host.commit();
  }
  if (!S.flags.intro) {
    busy++;
    await intro(api);
    S.flags.intro = true;
    S.seen.lobby = true;
    host.setHP(host.maxHP());
    busy--;
    snapshot();
    return host.commit();
  }
  if (S.night >= 2 && !S.flags.camp) {
    busy++;
    host.setHP(host.maxHP());
    await (S.night === 3 ? camp3 : camp)(api);
    S.flags.camp = true;
    S.seen.lobby = true;
    busy--;
    snapshot();
    return host.commit();
  }
  await arrive(g);
  await entrance(g);
}
// Leaving Detention Hall on the second night: say who is going.
export async function leave() {
  if (S.night < 2 || S.flags.left) return true;
  busy++;
  const ok = await choose();
  busy--;
  if (ok) { S.flags.left = true; snapshot(); sound.music('night'); await host.commit(); }
  return ok;
}
// Three of six. Who you send is what you can do.
function choose() {
  if (host.auto) { if (!S.flags.picked) { const want = (query.get('party') ?? '').split(',').filter((id) => roster[id]); if (want.length === 3) S.party = want; } return Promise.resolve(true); }
  let el = document.querySelector('#night-pick');
  if (!el) { el = document.createElement('section'); el.id = 'night-pick'; document.body.append(el); }
  el.hidden = false;
  document.documentElement.classList.add('talking');
  const going = new Set(S.party);
  const draw = () => {
    el.innerHTML = '<div class="pick"><h2>WHO GOES</h2><p>Three of you. The rest hold the room. Who you send decides which voices you hear, what you can roll, and who says what to whom out there.</p><div class="p-row">' +
      Object.entries(roster).map(([id, r]) => '<button type="button" class="p-one' + (going.has(id) ? ' in' : '') + '" data-id="' + id + '"><img alt="" src="' + face(id) + '"><b>' + r.name.toUpperCase() + '</b><i class="v-' + r.voice + '">' + voices[r.voice].name + '</i>' +
        '<span class="faces">' + S.dice[id].map((x) => '<span class="die k-' + (isBlank(whole(x)) ? 'blank' : 'on') + '" title="' + esc(faceText(x)) + '">' + faceHTML(x) + '</span>').join('') + '</span><small>' + r.knacks.map((k) => '[' + k + ']').join(' ') + '</small></button>').join('') +
      '</div><div class="c-go"><button type="button" data-go="stay">Not yet.</button><button type="button" data-go="go"' + (going.size === 3 ? '' : ' disabled') + '>' + (going.size === 3 ? 'Open the door.' : 'Pick three (' + going.size + ')') + '</button></div></div>';
  };
  draw();
  return new Promise((done) => {
    el.onclick = (e) => {
      const one = e.target.closest('.p-one'), go = e.target.closest('[data-go]');
      if (one) { const id = one.dataset.id; if (going.has(id)) going.delete(id); else if (going.size < 3) going.add(id); sound.sfx('keep'); draw(); }
      else if (go && !go.disabled) {
        el.hidden = true; el.onclick = null; document.documentElement.classList.remove('talking');
        if (go.dataset.go === 'go') { S.party = Object.keys(roster).filter((id) => going.has(id)); keep(); sound.sfx('door'); done(true); } else done(false);
      }
    };
  });
}
// Nobody stays where you left them: whoever has somewhere else to be goes there while your back is turned, never out of the room you are walking into.
function shuffle(id, g) {
  for (const m of S.night === 1 ? moves1 : S.night === 2 ? moves2 : []) if (!S.flags[m.flag] && id !== m.from && m.when(S, g)) S.flags[m.flag] = true;
}
// Walking into a room for the first time, and walking into any room in the dark.
async function arrive(g) {
  const id = g.current, r = rooms()[id], again = !!r?.replay?.(S) && !!S.seen[id] && S.flags.at === id;
  if (S.flags.at === id && !again) return;
  S.flags.at = id;
  shuffle(id, g);
  keep();
  busy++;
  if (r?.enter && (!S.seen[id] || r.replay?.(S))) { S.seen[id] = true; await scene(typeof r.enter === 'function' ? r.enter(S, api) : r.enter); }
  // The dark asks a small question of you every time.
  if (!lit(id) && id !== 'lobby' && Math.random() < 0.6) { if (!(await sanity(4, 'the dark in here', { quick: true }))) partyBark(barks.dark); }
  busy--;
  keep();
  await unmade();
}
// The choice a room offers at its door (the team's own rules), in this night's words.
async function entrance(g) {
  if (g.run.pending?.type !== 'entrance' || g.fighting || g.run.status !== 'playing') return;
  const options = g.choices().map((c, i) => ({ c, i })).filter(({ c }) => g.available(c) && !g.need(c));
  if (!options.length) return;
  const gain = (e = {}) => [e.heal && '+' + e.heal + ' HP', e.supplies && '+' + e.supplies + ' supplies', e.item && 'an item', e.scout && 'a look ahead', (e.reveal || e.adjacent) && 'the rooms next door'].filter(Boolean).join(' · ');
  busy++;
  const n = await ask('', rooms()[g.current]?.choice ?? 'There is something here to decide.', options.map(({ c }) => ({ label: c.label, note: gain(c.effects) })));
  busy--;
  await host.play({ type: 'resolve', choice: options[n].i });
}
export const nightWord = () => ['', 'one', 'two', 'three'][S.night] ?? '';
export const wingName = (fallback) => (S.night === 3 ? 'Front Office' : fallback);
globalThis.__night = { get titled() { return titled; }, leaveTitle, get S() { return S; }, mind, sanity, challenge, spark, check, talk, touch, bark, api, showDice, roster, rebirth, unmade, shuffle };
