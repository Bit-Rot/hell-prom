// Conversation scenes, relationships, the dice loadout, the dance and the
// yearbook for SCHOOL DRAFT 1. Who you know and how well carries over from
// one night to the next; the dice and anything you were given start again.
import { cast } from './riso-cast.mjs';
import { deep } from './riso-deep.mjs';
import { deepB } from './riso-deep-b.mjs';
import { deepC, later } from './riso-deep-c.mjs';
import { starterDice, whole, blank, isBlank } from './riso-dice.mjs';
import { fight, faceHTML, faceText } from './riso-battle.mjs';
import * as dicebox from './riso-loadout.mjs';
import { burst, lift, faceTip, tipAttr, tips, icon } from './riso-ui.mjs';
import { offers, second, assists, sparring, tutor } from './riso-favours.mjs';
import { gambles, gambleIn, lean, remainsLook, bridge, often } from './riso-chance.mjs';
import { dressing } from './riso-props.mjs';
import { history as past } from './riso-history.mjs';
import { foes, foeFor, sharpen } from './riso-foes.mjs';
import { rng, shuffle, setGuests, setNights, setReturns, setLead, residents } from './riso-school.mjs';
import { finale, plans } from './riso-finale.mjs';
import { reunions, rivals, after } from './riso-returns.mjs';

const more = { ...deep, ...deepB, ...deepC };
const key = 'hell-prom.experiments.riso-1.social.v3';
const oldKey = 'hell-prom.experiments.riso-1.social.v2';
const freshRun = (seed = '') => ({ seed, dice: starterDice(), perks: [], gifts: [], took: {}, met: {}, swag: {}, hello: {}, helped: {}, luck: {}, sparks: 0, bought: 0, sharpened: false, dance: null, over: false, tried: {}, studied: {}, boon: null, echo: null, thorn: null, sore: {}, rivalled: {}, done: {}, curtain: false, every: 3 });
const fresh = () => ({ loops: 0, escapes: 0, bonds: {}, run: freshRun(), seenIntro: false, rerolls: 0 });
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.run?.dice) {
      const run = { ...freshRun(), ...saved.run };
      for (const die of run.dice) die.faces = die.faces.map(whole);
      // Two residents have left the school; nothing of theirs is kept.
      const bonds = Object.fromEntries(Object.entries(saved.bonds ?? {}).filter(([id]) => cast[id]));
      run.gifts = run.gifts.filter((id) => cast[id]);
      run.perks = run.perks.filter((p) => p !== 'signed');
      return { ...fresh(), ...saved, bonds, run };
    }
    // People met in the first published version keep their place.
    const old = JSON.parse(localStorage.getItem(oldKey));
    if (old?.bonds) {
      const state = fresh();
      for (const [id, b] of Object.entries(old.bonds)) {
        if (!cast[id]) continue;
        const done = b.state && b.state !== 'new';
        state.bonds[id] = { met: !!b.met, tier: done && b.state !== 'fought' ? 1 : 0, rapport: Math.max(0, b.score ?? 0), state: done ? b.state : 'friend', night: 0 };
      }
      state.seenIntro = !!old.seenIntro;
      return state;
    }
  } catch { /* start clean */ }
  return fresh();
}
let state = load();
const keep = () => localStorage.setItem(key, JSON.stringify(state));
const bondOf = (id) => (state.bonds[id] ??= { met: false, tier: 0, rapport: 0, state: 'friend', night: state.loops });
export const bond = (id) => (state.bonds[id]?.met ? state.bonds[id].state : 'new');
export const loadout = () => ({ dice: state.run.dice, perks: state.run.perks });
export const loops = () => state.loops;
// A new night: the dice reset, the people do not.
export function newRun(seed) {
  if (state.run.seed && state.run.seed !== seed) state.loops++;
  state.run = freshRun(seed);
  if (state.loops) callBack(seed);
  keep();
}
// How you stand with somebody you have already met.
const sour = (id) => { const b = state.bonds[id]; return !!b?.met && (b.state === 'fought' || b.rapport < 0); };
const fond = (id) => { const b = state.bonds[id]; return !!b?.met && b.state !== 'fought' && b.rapport >= 4; };
// From the second night on, the night decides at the doors who it is keeping
// two rooms for: somebody you were good to, and somebody you were not. With
// no grudges going, the second room goes to another friend. With no friends
// either, both rooms stay empty.
const doorstep = ['dru', 'cal'];
const atDoors = (id) => doorstep.includes(id) && !!state.loops && host?.act() === 0 && !state.bonds[id]?.reunited && fond(id);
function callBack(seed) {
  const r = rng(seed + '/returns');
  // Dru and Cal are at the front doors every night anyway, so they say their piece there.
  const ids = Object.keys(cast).filter((id) => cast[id].romance && reunions[id] && !doorstep.includes(id));
  // Somebody who has not had their say yet comes first, then whoever likes you most.
  const warm = shuffle(ids.filter((id) => fond(id) && state.bonds[id].turned !== state.loops - 1), r).sort((a, b) => (state.bonds[a].reunited ? 1 : 0) - (state.bonds[b].reunited ? 1 : 0) || state.bonds[b].rapport - state.bonds[a].rapport);
  const cold = shuffle(ids.filter(sour), r);
  state.run.sore = Object.fromEntries(Object.keys(cast).filter(sour).map((id) => [id, true]));
  state.run.echo = warm[0] ?? null;
  state.run.thorn = cold[0] ? { id: cold[0], as: 'rival' } : warm[1] ? { id: warm[1], as: 'echo' } : null;
}
setReturns(() => ({ echo: state.run.echo, thorn: state.run.thorn?.id ?? null }));
// Who goes on stage with you at the end: your date from the dance if you
// have one, otherwise whoever likes you most. Nobody, if nobody does.
const leadId = () => {
  const date = state.run.dance?.date;
  if (date && cast[date] && state.bonds[date]?.state !== 'fought') return date;
  return Object.keys(cast).filter((id) => cast[id].romance && finale[id] && fond(id)).sort((a, b) => state.bonds[b].rapport - state.bonds[a].rapport)[0] ?? null;
};
setLead(leadId);
// What a kept room is holding, until its scene has been played.
const kept = (spot) => (spot?.special && spot.special !== 'lead' && !state.run.done?.[spot.special] ? (spot.special === 'thorn' ? state.run.thorn?.as : 'echo') : null);
const rivalNow = (id) => !!(state.loops && rivals[id] && state.run.sore?.[id] && !state.run.rivalled?.[id] && sour(id));
bridge.pin = (id, spot) => (spot?.special === 'lead' ? 'echo' : rivalNow(id) ? 'rival' : (kept(spot) === 'echo' && fond(id)) || atDoors(id) ? 'echo' : null);
// Back to the first night: nobody has met you and nothing has happened.
export function forget() {
  state = fresh();
  keep();
}
const romance = () => Object.keys(cast).filter((id) => cast[id].romance);
const candidates = () => romance().filter((id) => state.bonds[id]?.met && state.bonds[id].state !== 'fought' && state.bonds[id].rapport >= 6)
  .sort((a, b) => state.bonds[b].rapport - state.bonds[a].rapport).slice(0, 3);
setNights(() => state.loops);
setGuests(() => romance().filter((id) => state.bonds[id]?.met && state.bonds[id].rapport >= 2).sort((a, b) => state.bonds[b].rapport - state.bonds[a].rapport));

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const rich = (s) => esc(s).replace(/\*(.+?)\*/g, '<em>$1</em>');
const self = { name: 'You', title: '', romance: false };
const who_ = (id) => (id === 'self' ? self : cast[id]);
const first = (id) => cast[id].name.split(' ')[0];
const art = (id, mood) => id === 'self' ? './assets/isometric/riso/manikin-bust.webp'
  : './assets/isometric/riso/cast/' + id + '-' + (cast[id].romance ? mood : 'neutral') + '.webp';

let root, book, host;
function mount() {
  if (root) return;
  root = document.createElement('section');
  root.id = 'social';
  root.hidden = true;
  root.setAttribute('aria-label', 'Conversation');
  root.innerHTML =
    '<div class="social-wash"></div><img class="social-portrait" alt="">' +
    '<div class="social-panel"><header><h2></h2><p class="social-title"></p><span class="social-hearts" aria-hidden="true"></span></header>' +
    '<p class="social-line" aria-live="polite"></p><div class="social-options" role="group" aria-label="Choose a reply"></div></div>';
  book = document.createElement('section');
  book.id = 'yearbook';
  book.hidden = true;
  book.setAttribute('aria-label', 'Yearbook');
  const open = document.createElement('button');
  open.type = 'button';
  open.id = 'yearbook-open';
  open.innerHTML = '<span aria-hidden="true">♥</span> Yearbook';
  open.onclick = () => yearbook();
  document.body.append(root, book, open);
  book.onclick = (e) => {
    if (e.target.closest('.book-open-dice')) { book.hidden = true; dicebox.open(); return; }
    if (e.target === book || e.target.closest('.close')) book.hidden = true;
  };
  addEventListener('keydown', (e) => { if (e.key === 'Escape') book.hidden = true; });
}

function show(id, mood, text, options, score) {
  const who = who_(id);
  const portrait = root.querySelector('.social-portrait');
  const next = art(id, mood);
  if (!portrait.src.endsWith(next.slice(1))) {
    portrait.classList.remove('pop');
    void portrait.offsetWidth;
    portrait.src = next;
    portrait.classList.add('pop');
  }
  portrait.alt = who.name + ', ' + mood;
  root.dataset.mood = mood;
  root.querySelector('h2').textContent = who.name;
  root.querySelector('.social-title').textContent = who.title;
  const full = Math.max(0, Math.min(3, Math.round((score ?? 0) / 2)));
  const meter = root.querySelector('.social-hearts');
  meter.textContent = who.romance && score != null ? '♥'.repeat(full) + '♡'.repeat(3 - full) : '';
  meter.dataset.tip = '<b class="tip-title">How it is going</b>Three hearts by the end and they warm to you. Once somebody really knows you, a warm ending comes with an offer: two things, and you take one. Go badly enough and it is dice.';
  root.querySelector('.social-line').innerHTML = rich(text);
  const box = root.querySelector('.social-options');
  box.replaceChildren();
  return new Promise((resolve) => {
    options.forEach((label, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = '<i>' + (i + 1) + '</i><span>' + rich(label) + '</span>';
      b.onclick = () => resolve(i);
      box.append(b);
    });
    box.querySelector('button')?.focus({ preventScroll: true });
  });
}
function reveal(id) {
  const who = cast[id];
  root.classList.add('reveal');
  const portrait = root.querySelector('.social-portrait');
  portrait.classList.remove('pop');
  void portrait.offsetWidth;
  portrait.src = './assets/isometric/riso/cast/' + id + '-full.webp';
  portrait.alt = who.name + ', full figure';
  portrait.classList.add('pop');
  root.dataset.mood = 'neutral';
  root.querySelector('h2').textContent = who.name;
  root.querySelector('.social-title').textContent = who.title;
  root.querySelector('.social-hearts').textContent = '';
  root.querySelector('.social-line').innerHTML = rich(who.bio.split('. ')[0] + '.');
  const box = root.querySelector('.social-options');
  box.replaceChildren();
  return new Promise((resolve) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = '<i>1</i><span>Say hello</span>';
    b.onclick = () => { root.classList.remove('reveal'); resolve(); };
    box.append(b);
    b.focus({ preventScroll: true });
  });
}
const stage = (on) => {
  root.hidden = !on;
  if (!on) root.classList.remove('reveal');
  document.documentElement.classList.toggle('talking', on);
};
const narrate = (title, text, options) => { self.title = title; return show('self', 'neutral', text, options); };

// host: { hp(), maxHP(), setHP(n), heal(n), supply(n), act(), commit(), auto } from main.mjs
export function setup(api) {
  host = api;
  mount();
  dicebox.setup({ run: () => state.run, supplies: () => host.supplies(), spend: (n) => host.spend(n), save: () => { keep(); host.commit(); },
    rerolls: () => state.rerolls || 0, addReroll: () => { state.rerolls = (state.rerolls || 0) + 1; keep(); } });
}
// A Spark is a +1 for any face. Sparks last the night.
function spark(n = 1) {
  state.run.sparks = (state.run.sparks || 0) + n;
  keep();
  dicebox.badge();
  const at = document.querySelector('#dice-open');
  if (at && !at.offsetParent) return;
  burst(at, 'sparks', 12, { spread: 110 });
  lift(at, '+' + n + ' Spark' + (n === 1 ? '' : 's'), 'gold');
}
// Friends who will step into a fight: close to you, not yet called tonight.
const helpers = (not) => romance().filter((id) => id !== not && assists[id] && state.bonds[id]?.met && state.bonds[id].state !== 'fought' && state.bonds[id].rapport >= 4 &&
  state.bonds[id].turned !== state.loops && !state.run.helped[id]).sort((a, b) => state.bonds[b].rapport - state.bonds[a].rapport).slice(0, 3)
  .map((id) => ({ id, name: cast[id].name, art: art(id, 'happy'), move: assists[id] }));
export const busy = () => (!!root && !root.hidden) || dicebox.showing();

// You can carry three gifts a night. After that people keep theirs for you.
// Everybody who gives holds out two things, and you take one.
const pockets = 3;
const giftable = (id) => cast[id].gift && !state.run.gifts.includes(id) && state.run.gifts.length < pockets;
async function give(id) {
  const who = cast[id], choices = [who.gift, second[id]].filter(Boolean);
  const want = globalThis.__pick;
  const asked = show(id, 'happy', offers[id] ?? 'Here. Take one. Don’t make it weird.', choices.map((g) => g.text), 6);
  if (want) setTimeout(() => root.querySelector('.social-options button')?.click(), 20);
  const at = await asked, gift = choices[at];
  state.run.gifts.push(id);
  state.run.took[id] = at;
  if (gift.perk) state.run.perks.push(gift.perk);
  if (gift.spark) spark(gift.spark);
  if (gift.rapport) bondOf(id).rapport += gift.rapport;
  keep();
  if (gift.face) {
    stage(false);
    await dicebox.open({ banner: { art: art(id, 'happy'), text: '<b>' + first(id) + '</b> gives you ' + rich(gift.text) },
      place: { face: { ...gift.face, from: id }, die: gift.die, title: gift.face.name } });
    stage(true);
  }
  burst(root.querySelector('.social-portrait'), 'hearts', 14, { spread: 260, size: 1.4, up: true });
  return gift;
}
function takeBack(id) {
  const gift = [cast[id].gift, second[id]][state.run.took?.[id] ?? 0] ?? cast[id].gift;
  if (!gift || !state.run.gifts.includes(id)) return null;
  state.run.gifts = state.run.gifts.filter((g) => g !== id);
  if (gift.perk) state.run.perks = state.run.perks.filter((p) => p !== gift.perk);
  for (const die of state.run.dice) die.faces = die.faces.map((x) => (x.from === id ? (x.was ? whole(x.was) : blank()) : x));
  return gift.text.split(':')[0];
}
// Three gifts is still all you can carry, but you may hand one back to make
// room. A gift that was a Spark is already spent, so it stays on the count.
const heldGift = (id) => [cast[id]?.gift, second[id]][state.run.took?.[id] ?? 0] ?? cast[id]?.gift;
async function swap(id) {
  const back = state.run.gifts.filter((g) => heldGift(g) && !heldGift(g).spark);
  const want = globalThis.__pick;
  if (!back.length) {
    await show(id, 'happy', 'I had something for you. Your hands are full. I’ll keep it. Ask me on a night you’re travelling lighter.', ['Three gifts is all you can carry'], 6);
    return null;
  }
  const asked = narrate('Your hands are full', first(id) + ' is holding something out. You are already carrying three gifts, and three is all anybody carries in here. Hand one back to take this, or keep what you have.',
    [...back.map((g) => 'Hand back ' + first(g) + '’s ' + heldGift(g).text.split(':')[0]), 'Keep what I have']);
  if (want) setTimeout(() => root.querySelectorAll('.social-options button')[back.length]?.click(), 20);
  const at = await asked;
  if (at >= back.length) return null;
  takeBack(back[at]);
  keep();
  return give(id);
}

// Any fight in the game runs through here so perks and friends apply everywhere.
// opts: { kind, not, coach, practice }
export async function battle(foe, artFile, act, opts = {}) {
  const perks = state.run.perks;
  const hp = opts.practice ? host.maxHP() : Math.min(host.maxHP(), host.hp() + (perks.includes('punch') ? 1 : 0));
  const boon = opts.practice ? null : state.run.boon;
  if (boon) { state.run.boon = null; keep(); }
  // From the second night on, some of the things in the rooms have a trick of their own.
  if (opts.id && !opts.practice && state.loops) foe = sharpen(foe, state.loops);
  // The last fight is fought as a pair, if there is anybody to fight it with.
  const with_ = opts.id === 'alma' ? leadId() : null;
  const duet = with_ ? { id: with_, every: state.run.every || 3, face: (m) => art(with_, m), say: finale[with_].fight } : null;
  const result = await fight({ foe, art: artFile, hp, duet, maxHP: host.maxHP(), dice: state.run.dice, perks: opts.practice ? [] : perks, act, auto: host.auto, heat: opts.practice ? 0 : state.escapes,
    rerolls: (state.rerolls || 0) + (boon?.rerolls ?? 0), guard: boon?.guard ?? 0, known: !!(opts.id && state.run.studied[opts.id]), practice: opts.practice,
    first: opts.first, helpers: opts.practice ? [] : duet ? [{ id: with_, name: cast[with_].name, art: art(with_, 'happy'), move: assists[with_] }] : opts.id === 'alma' ? [] : helpers(opts.not), onAssist: (id) => { state.run.helped[id] = true; keep(); }, coach: opts.coach, practice: opts.practice });
  if (result.won && perks.includes('gauze') && !opts.practice) result.hp = Math.min(host.maxHP(), result.hp + 1);
  if (host.auto) (globalThis.__log ??= []).push([act, foe.name, hp, result.hp, result.won ? 'won' : 'lost', result.helped ?? '', result.turns]);
  // The nastier rooms shed a Spark when they go down.
  if (result.won && opts.kind === 'elite') setTimeout(() => spark(1), 600);
  return result;
}

// One exchange: an optional opener, then rounds. A reply can open a follow-up
// round. Replies are shown in a different order every night.
async function converse(id, intro, rounds, hearts) {
  let score = 0, played = 0, perfect = true;
  if (intro) await show(id, intro[0], intro[1], ['…'], hearts ? 0 : null);
  const queue = [...rounds];
  while (queue.length) {
    const round = queue.shift();
    const order = shuffle(round.options.map((_, i) => i), rng([state.run.seed, state.loops, id, round.prompt.length, played].join('/')));
    const want = globalThis.__pick;
    const asked = show(id, round.mood, round.prompt, order.map((i) => round.options[i].say), hearts ? score : null);
    if (want) {
      // Play-test hook: answer warmly, coldly or flatly without reading.
      const dice = Math.random();
      const target = want === 'warm' ? 2 : want === 'cold' ? -2 : want === 'mixed' ? (dice < 0.55 ? 2 : dice < 0.87 ? 0 : -2) : 0;
      const at = Math.max(0, order.findIndex((i) => round.options[i].d === target));
      setTimeout(() => root.querySelectorAll('.social-options button')[at]?.click(), 20);
    }
    const o = round.options[order[await asked]];
    score += o.d;
    played++;
    if (o.d < 2) perfect = false;
    // A reply that lands shows it: hearts off the portrait, or a cold little drizzle.
    const face = root.querySelector('.social-portrait'), r = face.getBoundingClientRect();
    const at = { x: r.left + r.width * 0.5, y: r.top + r.height * 0.3 };
    if (hearts && o.d > 0) { burst(at, 'hearts', 9, { spread: 200, size: 1.3, up: true }); lift(root.querySelector('.social-hearts'), '+♥', 'pink'); }
    else if (hearts && o.d < 0) { burst(at, 'tears', 7, { spread: 150, lift: -90, size: 1.1 }); face.classList.remove('flinch'); void face.offsetWidth; face.classList.add('flinch'); }
    if (o.effect?.heal) host.heal(o.effect.heal);
    if (o.effect?.supplies) host.supply(o.effect.supplies);
    const gain = o.effect ? '  ·  ' + (o.effect.heal ? '+' + o.effect.heal + ' HP' : '+' + o.effect.supplies + ' supplies') : '';
    await show(id, o.mood, o.reply, ['Continue' + gain], hearts ? score : null);
    if (o.more) queue.unshift(o.more);
  }
  return { score, played, perfect };
}
const coachFor = (id, mood) => (id === 'dru' ? { face: (m) => art('dru', m), say: tutor[mood] } : null);
async function brawl(id, name, blurb, scale = 1, act = host.act(), grudge = false) {
  stage(false);
  const who = cast[id], script = grudge ? rivals[id] : null;
  // Somebody with a grudge, or a broken heart, fights with one more move
  // than usual and has things to say while they do it.
  const moves = script?.trick ? [who.foe.moves[0], ...script.trick, ...who.foe.moves.slice(1)] : who.foe.moves;
  const foe = { name, blurb, ...who.foe, moves, hp: Math.round(who.foe.hp * scale) };
  const coach = script?.barks ? { face: (m) => art(id, m), say: script.barks, sometimes: 0.55 } : coachFor(id, 'hurt');
  const result = await battle(foe, art(id, 'angry'), act, { not: id, coach, first: grudge ? 0 : null });
  host.setHP(Math.max(1, result.hp));
  stage(true);
  return result;
}
const settle = (b) => { b.state = b.rapport >= 4 ? 'date' : 'friend'; };
const turned = {
  lash: ['sulk', 'I’m not doing last night again. I’m not. Say something before I change my mind.'],
  quiet: ['sulk', '…hello. I’m all right about last night. I’ve decided to be all right about it.'],
  cold: ['neutral', 'Oh. It’s you. I’ve refiled you. You may work your way back up.'],
};

export async function talk(id) {
  const who = cast[id];
  if (!who || !host) return;
  mount();
  stage(true);
  const b = bondOf(id);
  const here = host.act() + ':' + id;
  const spot = residents(host.game())[id];
  try {
    // Somebody you fell out with on an earlier night has not let it go.
    if (rivalNow(id)) { await rival(id, spot); return; }
    if (state.run.met[here]) {
      const [mood, line] = who.again?.[b.state] ?? ['neutral', 'Go on. Prom won’t survive itself.'];
      await show(id, mood, line, [b.state === 'fought' ? 'Give them room' : who.romance ? 'See you at the dance' : 'Thanks']);
      return;
    }
    // A kept room: they came to find you, and have more to say than usual.
    const reunion = (kept(spot) === 'echo' || atDoors(id)) && fond(id) && reunions[id] ? reunions[id] : null;
    if (kept(spot)) { state.run.done[spot.special] = true; keep(); }
    state.run.met[here] = true;
    const firstTime = !b.met;
    // If the last conversation went nowhere, or ended in dice and has been
    // patched up since, they say so before anything else.
    const recall = !firstTime && who.romance && after[id] && (b.last === 'cool' || b.last === 'fight') ? after[id][b.last === 'fight' ? 'sour' : 'cool'] : null;
    // People remember you from other nights, and say so once.
    if (!firstTime && b.night !== state.loops) {
      const line = b.turned === state.loops - 1 ? turned[more[id]?.temper] : b.chose === state.loops - 1 ? ['happy', 'You came back. You said you would. People say a great many things at a dance.'] : more[id]?.loop;
      const say = b.turned === state.loops - 1 ? line : reunion && !b.reunited ? reunion.hail : recall ?? line;
      if (say) await show(id, say[0], say[1], ['…'], null);
    } else if (reunion && !b.reunited) await show(id, reunion.hail[0], reunion.hail[1], ['…'], null);
    else if (recall && b.state !== 'fought') await show(id, recall[0], recall[1], ['…'], null);
    b.night = state.loops;
    // Fall out with somebody and that is how it stays tonight. Tomorrow they
    // will have had time to decide what to do about you.
    if (!firstTime && b.state === 'fought') {
      const [mood, line] = who.again.fought;
      await show(id, mood, line, ['Give them room']);
      keep();
      return;
    }
    b.met = true;
    keep();
    if (!who.romance) {
      // The three seniors: a first chat, then one more each later visit.
      const extra = later[id] ?? [];
      const rounds = firstTime ? who.rounds : [extra[Math.min(extra.length - 1, Math.max(0, b.tier - 1))]].filter(Boolean);
      if (firstTime) await reveal(id);
      await converse(id, firstTime ? who.intro : null, rounds.length ? rounds : who.rounds, false);
      b.tier++;
      keep();
      await host.commit();
      return;
    }
    // Which conversation this is: the first, the second, the third, or a
    // short catch-up drawn from everything they have already said.
    const script = more[id];
    let intro, rounds, close;
    // Nobody says their first conversation twice, however it ended.
    if (!firstTime && b.tier === 0) b.tier = 1;
    const caught = !firstTime && !(b.tier === 1 && script) && !(b.tier === 2 && script);
    if (firstTime || b.tier === 0) {
      if (firstTime) await reveal(id);
      [intro, rounds] = [who.intro, who.rounds];
      close = { warm: who.endings.date, cool: who.endings.friend };
    } else if (b.tier === 1 && script) {
      [intro, rounds, close] = [script.second.intro, script.second.rounds, script.second];
    } else if (b.tier === 2 && script) {
      [intro, rounds, close] = [script.third.intro, script.third.rounds, script.third];
    } else {
      // They have told you everything once. From here it is a catch-up:
      // whatever is new between them and somebody else, and how you two stand.
      rounds = [];
      close = { warm: who.again.date, cool: who.again.friend };
    }
    // Dru runs the sign-in desk, and offers everybody a practice bout first.
    if (id === 'dru') {
      const lead = intro ?? ['neutral', 'Back at my desk. The snakes had a vote on whether you’d come by tonight. It was close.'];
      const want = globalThis.__pick;
      const asked = show(id, lead[0], lead[1], firstTime
        ? ['Show me how the dice work. Go easy on me.', 'I’ll manage the dice. Let’s just talk.']
        : ['Spar with me first. A practice bout.', 'Just talk.'], 0);
      if (want) setTimeout(() => root.querySelectorAll('.social-options button')[1]?.click(), 20);
      intro = null;
      if ((await asked) === 0) {
        await show(id, 'happy', firstTime
          ? 'Oh, I *like* you. Come round this side of the desk. I’ll talk you through it, and I’ll be gentle. The snakes make no such promise.'
          : 'Any excuse. Desk’s clear. Same rules as ever: nothing leaves a mark.', ['Square up'], 0);
        stage(false);
        const bout = await battle(sparring, art(id, 'neutral'), 0, { practice: true, coach: coachFor(id, b.state === 'fought' ? 'hurt' : 'flirt') });
        stage(true);
        await show(id, 'happy', bout.won
          ? 'Beaten at my own desk. *Stacey, stop clapping.* So you can handle yourself. Good. This school is going to ask you to. Now. Where were we?'
          : 'Don’t pout. I’ve had thirty years of practice and nine snakes of backup. You’ll get there, and I’ll enjoy watching. Now. Where were we?', ['Talk'], 0);
      }
    }
    // Now and then, once they know you, they bring up somebody else you have met.
    const base = firstTime || b.tier === 0;
    // In a kept room they bring up everybody, and then the thing they came to say.
    const tales = base ? [] : (past[id] ?? []).filter((t) => state.bonds[t.about]?.met && !b.heard?.[t.about] &&
      (reunion || caught || globalThis.__tale || rng(state.run.seed + '/tale/' + id + '/' + t.about + '/' + state.loops)() < 0.5)).slice(0, reunion ? 2 : 1);
    const own = reunion && !b.reunited && !base ? [reunion.round] : [];
    rounds = [...rounds, ...tales.map((t) => t.round), ...own];
    const { score, played } = await converse(id, intro, rounds, true);
    if (played >= rounds.length) {
      for (const t of tales) b.heard = { ...b.heard, [t.about]: true };
      if (own.length) b.reunited = true;
    }
    const end = !played ? (b.rapport >= 4 ? 'warm' : 'cool') : score <= -2 ? 'fight' : (base ? score >= 4 : score >= played * 2 - 2 && score > 0) ? 'warm' : 'cool';
    b.last = end;
    b.rapport = Math.max(-6, Math.min(24, b.rapport + score));
    if (end === 'fight') {
      const [mood, line] = who.endings.fight;
      await show(id, mood, line, ['Fight!'], score);
      const result = await brawl(id, who.name, 'You said the wrong thing. Several times.');
      if (result.won) host.supply(2);
      b.state = 'fought';
      // That conversation is spent, however it went.
      b.tier = Math.min(3, b.tier + 1);
      await show(id, 'sulk', result.won ? 'Ow. Fine. You win. Go away. …Not far.' : 'That’s what I thought. Somebody get this one to the nurse.',
        [result.won ? 'Walk it off  ·  +2 supplies' : 'Limp away  ·  1 HP']);
    } else {
      b.tier = Math.min(3, b.tier + 1);
      settle(b);
      const [mood, line] = close[end];
      if (end === 'warm') {
        // A gift takes a warm ending and real rapport: a flawless first
        // talk, or somebody who already knows you from other nights.
        const close_ = b.rapport >= 6 && who.gift && !state.run.gifts.includes(id);
        const mend = close === script?.second || close === script?.third || base ? 2 : 1;
        const steps = b.rapport >= 4 && assists[id] && !state.run.helped[id];
        burst(root.querySelector('.social-portrait'), 'hearts', 10, { spread: 220, size: 1.3, up: true });
        await show(id, mood, line, [(base ? 'It’s a date' : 'Stay a while') + '  ·  +' + mend + ' HP  ·  +2 supplies' + (steps ? '  ·  will step into a fight for you' : '')], 6);
        host.heal(mend);
        host.supply(2);
        if (close_ && giftable(id)) await give(id);
        else if (close_) await swap(id);
      } else {
        await show(id, mood, line, [(base ? 'Friends' : 'Fair enough') + '  ·  +1 supply'], score);
        host.supply(1);
      }
      // However it went, short of a fight, Dru sharpens one face a night.
      if (id === 'dru' && !state.run.sharpened) {
        state.run.sharpened = true;
        const want = globalThis.__pick;
        const asked = show(id, end === 'warm' ? 'happy' : 'neutral', end === 'warm'
          ? 'Before you go. Give me one of those dice. I’ve been sharpening pencils for thirty years, I can put an edge on a face. Pick which. Brenda says pick well.'
          : 'Hold on. House rule: nobody leaves my desk under-equipped. Give me a die. I’ll put an edge on one face. Pick which.', ['Take the Spark  ·  +1 to any face of any die'], end === 'warm' ? 6 : score);
        if (want) setTimeout(() => root.querySelector('.social-options button')?.click(), 20);
        await asked;
        spark(1);
        stage(false);
        await dicebox.open({ banner: { art: art(id, 'happy'), text: '<b>Dru</b> “Open one up and pick a face. I’ll sharpen it.”' } });
        stage(true);
      }
    }
    keep();
    await host.commit();
  } finally {
    stage(false);
  }
}

// A rival: somebody you fell out with on an earlier night. Some nights there
// is a way back in, and it is one of the replies. Otherwise it is dice.
async function rival(id, spot) {
  const who = cast[id], script = rivals[id], b = bondOf(id), here = host.act() + ':' + id;
  state.run.rivalled[id] = true;
  state.run.met[here] = true;
  if (spot?.special) state.run.done[spot.special] = true;
  b.met = true;
  b.night = state.loops;
  keep();
  const want = globalThis.__pick;
  const ask = (p, i = 0) => { if (want) setTimeout(() => root.querySelectorAll('.social-options button')[i]?.click(), 20); return p; };
  const r = rng([state.run.seed, 'rival', id].join('/'));
  const open = r() < (script.kind === 'crush' ? 0.6 : 0.35) || !!globalThis.__mend;
  const also = (script.also ?? []).find((x) => (x.when === 'fought' ? state.bonds[x.id]?.met && state.bonds[x.id].state === 'fought' : fond(x.id)));
  const replies = shuffle([...(open ? ['mend'] : []), 'flat', 'bad'], r);
  const auto = Math.max(0, replies.indexOf(want === 'cold' ? 'bad' : want === 'warm' && open ? 'mend' : 'flat'));
  const took = replies[await ask(show(id, script.hail[0], script.hail[1] + (also ? ' ' + also.line : ''), replies.map((k) => script[k].say)), auto)];
  const [mood, line] = script[took].reply;
  if (took === 'mend') {
    b.state = 'friend';
    b.rapport = Math.max(1, b.rapport + 3);
    b.mended = (b.mended || 0) + 1;
    delete state.run.met[here];
    burst(root.querySelector('.social-portrait'), 'hearts', 8, { spread: 200, size: 1.2, up: true });
    await ask(show(id, mood, line, ['Start again  ·  +2 supplies']));
    host.supply(2);
  } else {
    await ask(show(id, mood, line, ['Fight!']));
    const result = await brawl(id, first(id) + ', with a grudge', script.kind === 'crush' ? 'This is about last time. It is mostly about last time.' : 'They have been looking forward to this.', took === 'bad' ? 1.75 : 1.5, host.act(), true);
    const end = result.won ? script.win : script.lose;
    if (result.won && script.kind === 'crush') {
      // They only ever wanted you to turn up.
      b.state = 'friend';
      b.rapport = Math.max(0, b.rapport + 1);
      host.supply(3);
      await ask(show(id, end[0], end[1], ['Truce  ·  +3 supplies']));
    } else if (result.won) {
      b.rapport = Math.max(-6, Math.min(b.rapport, -1));
      b.beaten = (b.beaten || 0) + 1;
      host.supply(3);
      await ask(show(id, end[0], end[1], ['Leave it there  ·  +3 supplies  ·  +1 Spark']));
      spark(1);
    } else {
      b.rapport = Math.max(-6, b.rapport - 1);
      await ask(show(id, end[0], end[1], ['Limp away  ·  1 HP']));
    }
  }
  keep();
  await host.commit();
}
// The rival in the greenhouse does not wait to be spoken to.
export async function confront(room) {
  if (!host || !state.loops || state.run.done?.thorn || state.run.thorn?.as !== 'rival' || busy()) return;
  const g = host.game();
  if (g.run.pending || g.fighting || g.run.status !== 'playing' || g.layouts[g.w.layout]?.finale || g.layouts[g.w.layout]?.encore) return;
  const id = state.run.thorn.id, spot = residents(g)[id];
  if (spot?.special !== 'thorn' || spot.room !== room || !rivalNow(id)) return;
  await talk(id);
}

// The auditorium floor, the first time you walk out onto it: everybody who
// likes you is there, and one of them is waiting by the stage.
export async function curtain(room) {
  if (!host || state.run.curtain || room !== 'house' || busy()) return;
  const g = host.game();
  if (!g.layouts[g.w.layout]?.encore || g.run.pending || g.fighting || g.run.status !== 'playing') return;
  state.run.curtain = true;
  keep();
  const want = globalThis.__pick;
  const ask = (p, i = 0) => { if (want) setTimeout(() => root.querySelectorAll('.social-options button')[i]?.click(), 20); return p; };
  const id = leadId();
  mount();
  stage(true);
  try {
    await ask(narrate('The Auditorium', 'Thirty years of prom courts have been announced from that stage, and not one of them crowned. The Class of ’96 is still dancing. ' + (id ? 'Everybody who has decided they like you is on the floor, pretending not to watch the curtain.' : 'Nobody on the floor turns round.') + ' Behind the curtain, something very large is clearing its throat.',
      [id ? 'Look for a familiar face' : 'Look for a familiar face. There isn’t one.']));
    if (!id) {
      await ask(narrate('The Auditorium', 'Nobody is waiting by the stage. You came the whole way through tonight without letting anybody in, and the school has noticed. You are going up there on your own.', ['Go up alone  ·  +4 HP']));
      host.heal(4);
    } else {
      const lines = finale[id];
      const at = await ask(show(id, lines.ready[0], lines.ready[1], plans.map((p) => p.say + '  ·  ' + p.gain), 6));
      const plan = plans[at] ?? plans[0];
      if (plan.boon) state.run.boon = { rerolls: (state.run.boon?.rerolls ?? 0) + (plan.boon.rerolls ?? 0), guard: (state.run.boon?.guard ?? 0) + (plan.boon.guard ?? 0) };
      if (plan.every) state.run.every = plan.every;
      burst(root.querySelector('.social-portrait'), 'hearts', 12, { spread: 240, size: 1.3, up: true });
      await ask(show(id, lines.go[0], lines.go[1], ['Take their hand  ·  +8 HP'], 6));
      host.heal(8);
      if (plan.spark) spark(plan.spark);
      const b = bondOf(id);
      b.staged = (b.staged || 0) + 1;
    }
    keep();
    await host.commit();
  } finally {
    stage(false);
  }
}

// Narrated room events and notices, spoken to the player.
export async function event(room, text, options) {
  mount();
  stage(true);
  try {
    return await narrate(room, text, options);
  } finally {
    stage(false);
  }
}
export async function welcome(wing) {
  const act = host.act();
  if (!state.seenIntro) {
    state.seenIntro = true;
    state.run.hello[0] = true;
    keep();
    await event('Enrolment', 'On the day of the big dance, the school was swallowed whole by forces the district has classified as “supernatural, pending review.” That was in 1996. The dance is still going.',
      ['Find a date, or at least survive']);
    await event('A word from the prom committee', 'The committee wishes every student a magical evening. Fall in love if you can. Do not get eaten if you can help it.',
      ['Go in']);
    return;
  }
  if (state.run.hello[act]) return;
  state.run.hello[act] = true;
  keep();
  if (act === 0) {
    await event('Night ' + (state.loops + 1), 'You are at the front doors with a form in your hand. It is already signed. The West Wing is where it always is. Everything past the bell tower has been put somewhere else, and the people in it have not forgotten you.',
      ['Go in']);
    if (state.escapes) await event('Night ' + (state.loops + 1), 'You have walked out of here ' + (state.escapes === 1 ? 'once' : state.escapes + ' times') + '. The building has noticed. Everything in it with teeth is a little surer of itself tonight.', ['Understood']);
  } else if (wing?.encore) {
    await event('The Stage Door', 'The mirror ball is down, and the fire doors have not opened. Down the corridor, behind a door marked STAGE, somebody has started the school song. It has a great many verses. Nobody you have met tonight has ever heard the end of it.', ['Go and hear the end of it']);
  } else if (wing?.finale) {
    await event(wing.name, 'Past the last bell there is only the gym. You can hear a slow song through the doors. It has been the same slow song for some time.', ['Go in']);
  } else if (wing?.generated) {
    await event(wing.name, act === 1
      ? 'The bell tower lets you through, and the school on the other side is not the one on the fire-exit map. The corridors were laid out tonight. Some of the people standing in them were not.'
      : 'Another wing that was not here an hour ago. The lockers are numbered in an order somebody made up. You are starting to recognise the handwriting.', ['Keep going']);
  }
}

// After each bell, the prom committee leaves a table of things nobody
// claimed, and the bell itself gives up a Spark.
const table = [
  { id: 'glitter', name: 'Glitter pen', text: '2 more Sparks, for any faces you like.', sparks: 2 },
  { id: 'pencil', name: 'Sharpened pencil', text: 'Every blank face on your dice becomes a 2.', dice: (dice) => { for (const die of dice) die.faces = die.faces.map((x) => (isBlank(x) ? whole({ [{ guts: 'hit', smarts: 'guard', charm: 'mend' }[die.id]]: 2, up: 1 }) : x)); },
    ok: (run) => run.dice.some((die) => die.faces.some(isBlank)) },
  { id: 'cash', name: 'Petty cash tin', text: '8 supplies, to spend on your dice.', supplies: 8 },
  { id: 'firstaid', name: 'Nurse’s tin', text: 'Heal 10 now.', heal: 10 },
  { id: 'punch', name: 'Thermos of punch', text: 'Heal 1 at the start of every fight.', perk: 'punch' },
  { id: 'letterman', name: 'Somebody’s letterman jacket', text: 'Start every fight with 2 guard.', perk: 'letterman' },
  { id: 'mixtape', name: 'Mixtape (side B)', text: 'One extra reroll in every fight.', perk: 'mixtape' },
];
export async function swag(act) {
  if (state.run.swag[act] || !host) return;
  mount();
  const picks = shuffle(table.filter((t) => (!t.perk || !state.run.perks.includes(t.perk)) && (!t.ok || t.ok(state.run))), rng(state.run.seed + '/swag/' + act)).slice(0, 3);
  stage(true);
  try {
    const want = globalThis.__pick;
    const ask = (p) => { if (want) setTimeout(() => root.querySelector('.social-options button')?.click(), 20); return p; };
    await ask(act >= 4
      ? narrate('The mirror ball', 'The mirror ball comes down in one piece and does not break. One facet has come loose. It is warm, and it is the kind of thing that ends up on a die.', ['Pick it up  ·  +1 Spark'])
      : narrate('The bell', 'The bell stops. Something small and bright drops out of it and rolls to your shoe, the way a sequin comes off a dress.', ['Pick it up  ·  +1 Spark']));
    spark(1);
    const pick = picks[await ask(narrate('Lost property', 'On a folding table by the stairs, the prom committee has left the things nobody collected. A sign says TAKE ONE, in a hand that has written it a great many times.',
      picks.map((p) => p.name + '  ·  ' + p.text)))];
    if (pick.dice) pick.dice(state.run.dice);
    if (pick.perk) state.run.perks.push(pick.perk);
    if (pick.sparks) spark(pick.sparks);
    if (pick.supplies) host.supply(pick.supplies);
    if (pick.heal) host.heal(pick.heal);
    state.run.swag[act] = pick.id;
    keep();
    if (state.run.sparks) { stage(false); await dicebox.open({ banner: { art: './assets/isometric/riso/manikin-bust.webp', text: 'You have <b>' + state.run.sparks + (state.run.sparks === 1 ? ' Spark' : ' Sparks') + '</b>. This is a good moment to spend ' + (state.run.sparks === 1 ? 'it' : 'them') + '.' } }); stage(true); }
    await host.commit();
  } finally {
    stage(false);
  }
}
// Trying your luck. The odds are never shown; the player is told when
// somebody who likes them has tipped things their way, or the reverse.
function settle_(fx) {
  const got = [];
  if (fx.supplies > 0) { host.supply(fx.supplies); got.push('+' + fx.supplies + ' supplies'); }
  if (fx.supplies < 0) { const n = Math.min(host.supplies(), -fx.supplies); host.spend(n); got.push(n ? '−' + n + ' supplies' : 'nothing left to take'); }
  if (fx.hp) { const n = Math.min(fx.hp, host.hp() - 1); host.setHP(host.hp() - n); got.push('−' + n + ' HP'); }
  if (fx.heal) { host.heal(fx.heal); got.push('+' + fx.heal + ' HP'); }
  if (fx.spark) got.push('+' + fx.spark + ' Spark');
  if (fx.boon) {
    state.run.boon = { rerolls: (state.run.boon?.rerolls ?? 0) + (fx.boon.rerolls ?? 0), guard: (state.run.boon?.guard ?? 0) + (fx.boon.guard ?? 0) };
    got.push(fx.boon.rerolls ? '+' + fx.boon.rerolls + ' reroll in your next fight' : 'start your next fight with ' + fx.boon.guard + ' guard');
  }
  if (fx.study) {
    const id = fx.study === 'boss' ? foeFor({ kind: 'boss' }, '', host.act()) : fx.study;
    state.run.studied[id] = true;
    got.push(foes[id].name + ' hits 1 softer tonight and cannot hide its moves');
  }
  keep();
  return got.join('  ·  ');
}
// A bad turn of luck lands like a hit: your own outline on a burst, the cost
// in large type, held for two frames, then a shake.
async function jolt(text) {
  if (globalThis.__fast || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let el = root.querySelector('.social-impact');
  if (!el) {
    el = document.createElement('div');
    el.className = 'social-impact';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<i class="burst"></i><img alt=""><b></b>';
    root.append(el);
  }
  el.querySelector('img').src = root.querySelector('.social-portrait').src;
  el.querySelector('b').textContent = text;
  const hold = (ms) => new Promise((r) => setTimeout(r, ms));
  root.classList.add('impact', 'impact-a');
  await hold(110);
  root.classList.replace('impact-a', 'impact-b');
  await hold(110);
  root.classList.replace('impact-b', 'impact-a');
  await hold(70);
  root.classList.remove('impact', 'impact-a');
  root.classList.add('jolted');
  await hold(360);
  root.classList.remove('jolted');
}
async function tryLuck(g, title, look, studyId) {
  const edge = lean(g, state.bonds);
  const want = globalThis.__pick;
  const ask = (p, i = 0) => { if (want) setTimeout(() => root.querySelectorAll('.social-options button')[i]?.click(), 20); return p; };
  const pick = await ask(narrate(title, look + (edge.line ? ' *' + (edge.good ? '♥ ' : '') + edge.line + (edge.good ? ' You like your chances.' : ' You do not love your chances.') + '*' : ''), [g.verb, 'Leave it']));
  if (pick !== 0) return null;
  const won = Math.random() < edge.chance;
  const fx = won ? { ...g.win, ...(studyId ? { study: studyId } : {}) } : Array.isArray(g.lose) ? g.lose[Math.floor(Math.random() * g.lose.length)] : g.lose;
  const face = root.querySelector('.social-portrait');
  const got = settle_(fx);
  if (won) burst(face, 'sparks', 14, { spread: 240, size: 1.3 });
  else {
    // It went badly: two frozen frames with what it cost you, then the flinch.
    await jolt(/^nothing/.test(got) ? 'Pockets empty' : got.split('  ·  ')[0]);
    face.classList.remove('flinch'); void face.offsetWidth; face.classList.add('flinch');
    burst(face, 'tears', 6, { spread: 140, lift: -80 });
  }
  await ask(narrate(title, fx.text + (won && edge.good ? ' *' + first(edge.who) + ' was right.*' : ''), [(won ? 'It paid off' : 'It did not') + '  ·  ' + got]));
  if (fx.spark) spark(fx.spark);
  (globalThis.__luck ??= []).push([title, won, edge.chance]);
  return won;
}
bridge.at = (room) => (host && !state.run.tried[host.act() + ':' + room] ? gambleIn(state.run.seed, host.act(), room, dressing[room] ?? []) : null);
export async function gamble(room) {
  const name = bridge.at(room);
  if (!name || busy()) return;
  mount();
  stage(true);
  try {
    const out = await tryLuck(gambles[name], gambles[name].title, gambles[name].look);
    if (out != null) { state.run.tried[host.act() + ':' + room] = true; keep(); }
    await host.commit();
  } finally {
    stage(false);
  }
}
// After a fight: a look at what is left. Succeed and that kind of thing is
// known to you for the rest of the night.
export async function remains(id) {
  const k = host ? host.act() + ':remains:' + id : '';
  if (!host || !foes[id] || state.run.studied[id] || state.run.tried[k] || busy()) return;
  // Most of what you beat leaves nothing worth a look.
  if (!globalThis.__remains && rng(state.run.seed + '/remains/' + k)() > often.remains) return;
  mount();
  stage(true);
  try {
    // One look per kind of thing per wing: pass or botch it, and the next one of those is left alone.
    const out = await tryLuck(gambles.remains, 'What’s left', remainsLook(foes[id].name, state.run.seed + host.act()), id);
    if (!out) { state.run.tried[k] = true; keep(); }
    await host.commit();
  } finally {
    stage(false);
  }
}
// Now and then a room has a Spark in it. About one room in six, fixed for the night.
export async function luck(room) {
  const k = host.act() + ':' + room;
  if (state.run.luck[k] != null || !host) return;
  state.run.luck[k] = rng(state.run.seed + '/luck/' + k)() < 0.17 ? 1 : 0;
  keep();
  if (!state.run.luck[k]) return;
  const lines = ['Taped under the lid there is one sequin. It is warm. It is the kind of thing that ends up on a die.',
    'Something glints at the back. A single star off somebody’s dress, still catching a light that is not on.',
    'In the bottom of it, under thirty years of dust: a bright fleck of glitter that has not dimmed at all.'];
  const want = globalThis.__pick;
  const asked = event('A lucky find', lines[Math.floor(rng(k)() * lines.length)], ['Pocket it  ·  +1 Spark']);
  if (want) setTimeout(() => root.querySelector('.social-options button')?.click(), 20);
  await asked;
  spark(1);
}

// The gym. Up to three people you are close to are waiting; you dance with
// one, and you tell one of the others yourself.
export const danced = () => !!state.run.dance;
export async function dance() {
  if (state.run.dance || !host) return;
  mount();
  stage(true);
  const auto = !!globalThis.__pick;
  const ask = (p) => { if (auto) setTimeout(() => root.querySelector('.social-options button')?.click(), 20); return p; };
  try {
    await ask(narrate('The Big Dance', 'Thirty years of the same streamers. The mirror ball turns. Everyone you have met, tonight and every other tonight, is here, and for one bar of the song they are all looking at the door you came in by.', ['Walk in']));
    const list = candidates();
    const result = { date: null, told: null };
    if (!list.length) {
      await ask(narrate('The Big Dance', 'Nobody crosses the floor. You have been friendly, and careful, and nobody in this gym thinks the next song is theirs. The mirror ball turns anyway. It has noticed you standing alone under it.', ['Dance by yourself']));
    } else {
      const names = list.map(first);
      const text = list.length === 1
        ? names[0] + ' is standing at the edge of the floor, not looking at you with great concentration. There is one next song.'
        : names.slice(0, -1).join(', ') + ' and ' + names.at(-1) + ' are standing at the edge of the floor. Each of them has decided, separately, that the next song is yours. There is one next song.';
      const pick = await ask(narrate('The Big Dance', text, [...names.map((n) => 'Ask ' + n + ' to dance'), ...(list.length === 1 ? ['Dance by yourself'] : [])]));
      const date = list[pick] ?? null;
      const rest = list.filter((id) => id !== date);
      if (date) {
        result.date = date;
        const d = bondOf(date);
        d.rapport = Math.min(24, d.rapport + 3);
        d.state = 'date';
        d.chose = state.loops;
        d.chosen = (d.chosen || 0) + 1;
        const [mood, line] = more[date].dance.yes;
        await ask(show(date, mood, line, ['Take the floor  ·  +6 HP'], 6));
        host.heal(6);
        state.run.perks.push('partner');
        state.run.partner = date;
      }
      // Somebody has to be told.
      let told = rest[0];
      if (rest.length === 2) {
        const which = await ask(narrate('The Big Dance', first(rest[0]) + ' and ' + first(rest[1]) + ' both saw that. There is time to cross the floor to one of them before the song starts. The other will hear it from the punch bowl.',
          rest.map((id) => 'Tell ' + first(id) + ' yourself')));
        told = rest[which];
        const other = rest[1 - which];
        const o = bondOf(other);
        o.rapport = Math.max(-6, o.rapport - 2);
        settle(o);
        await ask(narrate('The Big Dance', more[other].dance.aside, ['…']));
      }
      if (told) {
        result.told = told;
        const t = bondOf(told);
        const temper = more[told].temper;
        const [mood, line] = more[told].dance.no;
        t.rapport = Math.max(-6, t.rapport - 5);
        t.turned = state.loops;
        t.rejected = (t.rejected || 0) + 1;
        settle(t);
        if (temper === 'lash') {
          await ask(show(told, mood, line, ['Brace yourself']));
          const fought = await brawl(told, 'Heartbroken ' + first(told), 'You did this. You get to stand here for it.', 1.5, 2, true);
          await ask(show(told, 'sulk', fought.won ? 'Go on. Go and dance. I’ll be over here, not watching. I’ll be very good at it.' : 'There. Now we’re both having a bad night. Go and dance.', [fought.won ? 'Go' : 'Go  ·  1 HP']));
        } else if (temper === 'quiet') {
          await ask(show(told, mood, line, ['Take it  ·  +5 HP']));
          host.heal(5);
        } else {
          const lost = takeBack(told);
          await ask(show(told, mood, line, [lost ? 'Hand it back  ·  lose ' + lost : 'Nod']));
        }
      }
    }
    state.run.dance = result;
    keep();
    await ask(narrate('The Big Dance', (result.date ? 'The song starts. ' + first(result.date) + ' is better at this than either of you expected. ' : 'The song starts. ') +
      'Halfway through the first chorus the mirror ball stops turning. One tile slides aside, then a dozen, and something that has watched thirty years of this dance looks down to see who changed the ending.', ['Look up']));
    await host.commit();
  } finally {
    stage(false);
  }
}
// The end of a night, either way.
export async function epilogue() {
  if (state.run.over || !host) return;
  state.run.over = true;
  state.escapes = (state.escapes || 0) + 1;
  keep();
  const auto = !!globalThis.__pick;
  const ask = (p) => { if (auto) setTimeout(() => root.querySelector('.social-options button')?.click(), 20); return p; };
  mount();
  stage(true);
  try {
    await ask(narrate('Midnight', 'Alma Mater comes down the way a curtain does: slowly, and then all at once. The song stops halfway through a verse. Somewhere above the auditorium, a bell that has been about to ring for thirty years rings, once. The fire doors at the back of the house swing open on a car park, a streetlight and a night that is going somewhere.', ['Walk to the doors']));
    const date = leadId();
    await ask(narrate('Midnight', 'Everyone follows you as far as the threshold. Nobody steps over it. They stop a pace short, all of them, the way you stop at the edge of a pool. A few of them try. It is like watching people lean on glass.', ['Turn round']));
    if (date) {
      const [mood, line] = more[date].dance.farewell;
      await ask(show(date, mood, line, ['Step outside'], 6));
    } else await ask(narrate('Midnight', 'Somebody at the back says, not unkindly, “Same time tomorrow?” Nobody laughs. It was not a joke.', ['Step outside']));
    await ask(narrate('Outside', 'The doors close behind you. The building shifts its weight, like somebody turning over in their sleep, and when you look back the windows are in different places. In your pocket there is an enrolment form. It is already signed. It is dated tomorrow, which is to say tonight.', ['Enrol again']));
  } finally {
    stage(false);
  }
}
export async function wake() {
  if (state.run.over || !host) return;
  state.run.over = true;
  keep();
  await event('Lights out', 'You come round on the front steps with a form in your hand. It is already signed. Through the doors, the hallway is not where you left it. Somebody in there is going to remember tonight, and it is going to be awkward.', ['Sit up']);
}

const status = { friend: 'Friend', date: 'Sweet on you', fought: 'On the outs', rival: 'Rival' };
const perkText = { gauze: 'First Aid: heal 1 after every fight you win.', sparehand: 'Spare Hand: one extra reroll in every fight.',
  nightlight: 'Night Light: start every fight with 2 guard.', pep: 'Pep Rally: first-turn hits deal 2 extra.',
  backbeat: 'Backbeat: every third turn, your hits deal 3 extra.', deeproots: 'Deep Roots: the first hit you take each fight is reduced by 2.',
  punch: 'Thermos of punch: heal 1 at the start of every fight.', letterman: 'Letterman jacket: start every fight with 2 guard.',
  partner: 'Dance partner: your date adds 2 damage every turn.', mixtape: 'Mixtape (side B): one extra reroll in every fight.' };
export const openDice = () => dicebox.open();
export const price = () => dicebox.prices.up(state.run.bought || 0);
export function yearbook() {
  mount();
  const met = Object.entries(cast).filter(([id]) => state.bonds[id]?.met);
  const unmet = Object.keys(cast).length - met.length;
  const run = state.run;
  book.innerHTML = '<div class="book"><button type="button" class="close" aria-label="Close yearbook">×</button>' +
    '<h2>Yearbook</h2><p class="book-sub">Class of ’96 · still enrolled · night ' + (state.loops + 1) + '</p>' +
    '<section class="book-dice"><h3>Tonight</h3><div class="book-row">' + run.dice.map((d) =>
      '<div class="book-die ' + d.id + '"><b>' + d.name + '</b><div class="faces">' + d.faces.map((x) =>
        '<span class="face k-' + (isBlank(x) ? 'blank' : 'x') + (x.from ? ' gifted' : '') + (isBlank(x) ? ' empty' : '') + '" tabindex="0"' + tipAttr(faceTip(x)) + ' aria-label="' + esc(faceText(x)) + '">' + faceHTML(x) + '</span>').join('') + '</div></div>').join('') + '</div>' +
    '<p class="book-hint"><button type="button" class="book-open-dice">' + icon('spark') + 'Open the dice screen</button> ' + (run.sparks ? 'You have ' + run.sparks + (run.sparks === 1 ? ' Spark' : ' Sparks') + ' to spend. ' : '') + 'Sparks and gifts last one night. People last longer.</p>' +
    (run.perks.length ? '<ul class="perks">' + run.perks.map((p) => '<li>' + perkText[p] + '</li>').join('') + '</ul>' : '') + '</section>' +
    '<section><h3>People you’ve met</h3>' + (met.length ? '<div class="book-grid">' + met.map(([id, who]) => {
      const b = state.bonds[id];
      const hearts = who.romance ? Math.max(0, Math.min(5, Math.round(b.rapport / 3.5))) : 0;
      const label = !who.romance ? 'Senior' : run.dance?.date === id ? 'Your date tonight' : b.turned === state.loops ? 'Turned down tonight' : status[b.state === 'fought' && state.loops && state.run.sore?.[id] ? 'rival' : b.state];
      const history = [b.chosen && 'danced with you ' + (b.chosen === 1 ? 'once' : b.chosen + ' times'), b.rejected && 'turned down ' + (b.rejected === 1 ? 'once' : b.rejected + ' times')].filter(Boolean).join(' · ');
      return '<article class="book-card ' + b.state + '"><img src="' + art(id, b.state === 'fought' ? 'sulk' : b.state === 'date' ? 'happy' : 'neutral') + '" alt="">' +
        '<div><h4>' + who.name + '</h4><p class="role">' + who.title + '</p>' +
        '<p class="status"><span>' + label + '</span>' + (who.romance ? ' <i>' + '♥'.repeat(hearts) + '♡'.repeat(5 - hearts) + '</i>' : '') + '</p>' +
        (who.romance ? '<p class="talks" title="Conversations had, of three">' + ['First talk', 'Second talk', 'Third talk'].map((t, i) => '<span class="' + (b.tier > i ? 'had' : '') + '">' + t + '</span>').join('') + '</p>' : '') +
        '<p>' + who.bio + '</p>' +
        (who.romance && b.tier > 0 ? '<p class="note"><b>Warms to:</b> ' + who.likes + '<br><b>Bristles at:</b> ' + who.dislikes + '</p>' : '') +
        (who.romance && b.tier > 2 ? '<p class="note stuck"><b>Cannot leave.</b> ' + first(id) + ' has told you so.</p>' : '') +
        (history ? '<p class="note">Has ' + history + '.</p>' : '') +
        (past[id] ?? []).filter((t) => b.heard?.[t.about]).map((t) => '<p class="note tale"><b>History:</b> ' + t.tag + '.</p>').join('') +
        (who.romance && assists[id] && b.rapport >= 4 && b.state !== 'fought' ? '<p class="note help"><b>Will step in' + (run.helped[id] ? ' (already has tonight)' : '') + ':</b> ' + assists[id].name + '. ' + assists[id].text + '</p>' : '') +
        (run.gifts.includes(id) ? '<p class="note gift"><b>Gift tonight:</b> ' + ([who.gift, second[id]][run.took?.[id] ?? 0] ?? who.gift).text + '</p>' : '') + '</div></article>';
    }).join('') + '</div>' : '<p class="book-hint">Nobody yet. Look for the pink markers.</p>') +
    (unmet ? '<p class="book-hint">' + unmet + ' more ' + (unmet === 1 ? 'person' : 'people') + ' somewhere in the school. Nobody is in every wing.</p>' : '') + '</section></div>';
  book.hidden = false;
  book.querySelector('.close').focus();
}
// Play-test hook: set how well you know someone.
export function debugBond(id, patch) { Object.assign(bondOf(id), { met: true }, patch); keep(); }
export function debugRun(patch) { Object.assign(state.run, patch); keep(); return state.run; }
export async function debugSwap(id) { mount(); stage(true); try { return await swap(id); } finally { stage(false); } }
