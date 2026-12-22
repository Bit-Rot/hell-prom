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
import { rng, shuffle, setGuests, setNights } from './riso-school.mjs';

const more = { ...deep, ...deepB, ...deepC };
const key = 'hell-prom.experiments.riso-1.social.v3';
const oldKey = 'hell-prom.experiments.riso-1.social.v2';
const freshRun = (seed = '') => ({ seed, dice: starterDice(), perks: [], gifts: [], took: {}, met: {}, swag: {}, hello: {}, helped: {}, luck: {}, sparks: 0, bought: 0, sharpened: false, dance: null, over: false });
const fresh = () => ({ loops: 0, escapes: 0, bonds: {}, run: freshRun(), seenIntro: false, rerolls: 0 });
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.run?.dice) {
      const run = { ...freshRun(), ...saved.run };
      for (const die of run.dice) die.faces = die.faces.map(whole);
      return { ...fresh(), ...saved, run };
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
  keep();
}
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
  for (const die of state.run.dice) die.faces = die.faces.map((x) => (x.from === id ? blank() : x));
  return gift.text.split(':')[0];
}

// Any fight in the game runs through here so perks and friends apply everywhere.
// opts: { kind, not, coach, practice }
export async function battle(foe, artFile, act, opts = {}) {
  const perks = state.run.perks;
  const hp = opts.practice ? host.maxHP() : Math.min(host.maxHP(), host.hp() + (perks.includes('punch') ? 1 : 0));
  const result = await fight({ foe, art: artFile, hp, maxHP: host.maxHP(), dice: state.run.dice, perks: opts.practice ? [] : perks, act, auto: host.auto, heat: opts.practice ? 0 : state.escapes, rerolls: state.rerolls || 0,
    helpers: opts.practice ? [] : helpers(opts.not), onAssist: (id) => { state.run.helped[id] = true; keep(); }, coach: opts.coach, practice: opts.practice });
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
async function brawl(id, name, blurb, scale = 1, act = host.act()) {
  stage(false);
  const who = cast[id];
  const foe = { name, blurb, ...who.foe, hp: Math.round(who.foe.hp * scale) };
  const result = await battle(foe, art(id, 'angry'), act, { not: id, coach: coachFor(id, 'hurt') });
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
  try {
    if (state.run.met[here]) {
      const [mood, line] = who.again?.[b.state] ?? ['neutral', 'Go on. Prom won’t survive itself.'];
      if (b.state === 'fought') {
        const pick = await show(id, mood, line, ['I’m sorry. Can we start over?', 'Leave it.']);
        if (pick === 0) {
          b.state = 'friend';
          delete state.run.met[here];
          keep();
          await show(id, 'neutral', '…Fine. From the top. Pretend you just walked in.', ['Walk in again']);
        }
      } else await show(id, mood, line, [who.romance ? 'See you at the dance' : 'Thanks']);
      return;
    }
    state.run.met[here] = true;
    const firstTime = !b.met;
    // People remember you from other nights, and say so once.
    if (!firstTime && b.night !== state.loops) {
      const line = b.turned === state.loops - 1 ? turned[more[id]?.temper] : b.chose === state.loops - 1 ? ['happy', 'You came back. You said you would. People say a great many things at a dance.'] : more[id]?.loop;
      if (line) await show(id, line[0], line[1], ['…'], null);
    }
    b.night = state.loops;
    if (!firstTime && b.state === 'fought') {
      const [mood, line] = who.again.fought;
      const pick = await show(id, mood, line, ['I’m sorry. Can we start over?', 'Leave it.']);
      if (pick === 1) { keep(); return; }
      b.state = 'friend';
      await show(id, 'neutral', '…Fine. From the top.', ['Start over']);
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
    if (firstTime || b.tier === 0) {
      if (firstTime) await reveal(id);
      [intro, rounds] = [who.intro, who.rounds];
      close = { warm: who.endings.date, cool: who.endings.friend };
    } else if (b.tier === 1 && script) {
      [intro, rounds, close] = [script.second.intro, script.second.rounds, script.second];
    } else if (b.tier === 2 && script) {
      [intro, rounds, close] = [script.third.intro, script.third.rounds, script.third];
    } else {
      const pool = [...who.rounds, ...(script ? [...script.second.rounds, ...script.third.rounds] : [])].map((r) => ({ ...r, options: r.options.map((o) => ({ ...o, more: null })) }));
      rounds = shuffle(pool, rng([state.run.seed, id, host.act()].join('/'))).slice(0, 2);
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
    const { score, played } = await converse(id, intro, rounds, true);
    const base = firstTime || b.tier === 0;
    const end = score <= -2 ? 'fight' : (base ? score >= 4 : score >= played * 2 - 2 && score > 0) ? 'warm' : 'cool';
    b.rapport = Math.max(-6, Math.min(24, b.rapport + score));
    if (end === 'fight') {
      const [mood, line] = who.endings.fight;
      await show(id, mood, line, ['Fight!'], score);
      const result = await brawl(id, who.name, 'You said the wrong thing. Several times.');
      if (result.won) host.supply(2);
      b.state = 'fought';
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
        else if (close_) await show(id, 'happy', 'I had something for you. Your hands are full. I’ll keep it. Ask me on a night you’re travelling lighter.', ['Three gifts is all you can carry'], 6);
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
    await event('Enrolment', 'On the day of the big dance, the school was swallowed whole by forces the district has classified as “supernatural, pending review.” That was in 1996. The dance is still going. You signed one form at the door, and you are now a senior.',
      ['Find a date, or at least survive']);
    await event('How tonight works', 'Rooms with something hostile in them are settled with dice: roll three, lock what you like, reroll what you don’t, commit. You get five rerolls a fight, so spend them like they’re yours. The *Dice* button shows what you are carrying. People with a heart over their head can be talked to. Talk well and they may improve your dice, or step into a fight for you. Talk badly and it’s dice again. The photographer at the sign-in desk gives lessons.',
      ['Got it']);
    return;
  }
  if (state.run.hello[act]) return;
  state.run.hello[act] = true;
  keep();
  if (act === 0) {
    await event('Night ' + (state.loops + 1), 'You are at the front doors with a form in your hand. It is already signed. The West Wing is where it always is. Everything past the bell tower has been put somewhere else, and the people in it have not forgotten you.',
      ['Go in']);
    if (state.escapes) await event('Night ' + (state.loops + 1), 'You have walked out of here ' + (state.escapes === 1 ? 'once' : state.escapes + ' times') + '. The building has noticed. Everything in it with teeth is a little surer of itself tonight.', ['Understood']);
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
    await ask(narrate('The bell', 'The bell stops. Something small and bright drops out of it and rolls to your shoe, the way a sequin comes off a dress.', ['Pick it up  ·  +1 Spark']));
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
          const fought = await brawl(told, 'Heartbroken ' + first(told), 'You did this. You get to stand here for it.', 1.25, 2);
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
    await ask(narrate('Midnight', 'The mirror ball goes dark. Somewhere above the gym, a bell that has been about to ring for thirty years rings, once. The fire doors at the far end swing open on a car park, a streetlight and a night that is going somewhere.', ['Walk to the doors']));
    const date = state.run.dance?.date;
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

const status = { friend: 'Friend', date: 'Sweet on you', fought: 'On the outs' };
const perkText = { gauze: 'First Aid: heal 1 after every fight you win.', sparehand: 'Spare Hand: one extra reroll in every fight.',
  nightlight: 'Night Light: start every fight with 2 guard.', pep: 'Pep Rally: first-turn hits deal 2 extra.', signed: 'Signed by Hue. Purely decorative.',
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
      const label = !who.romance ? 'Senior' : run.dance?.date === id ? 'Your date tonight' : b.turned === state.loops ? 'Turned down tonight' : status[b.state];
      const history = [b.chosen && 'danced with you ' + (b.chosen === 1 ? 'once' : b.chosen + ' times'), b.rejected && 'turned down ' + (b.rejected === 1 ? 'once' : b.rejected + ' times')].filter(Boolean).join(' · ');
      return '<article class="book-card ' + b.state + '"><img src="' + art(id, b.state === 'fought' ? 'sulk' : b.state === 'date' ? 'happy' : 'neutral') + '" alt="">' +
        '<div><h4>' + who.name + '</h4><p class="role">' + who.title + '</p>' +
        '<p class="status"><span>' + label + '</span>' + (who.romance ? ' <i>' + '♥'.repeat(hearts) + '♡'.repeat(5 - hearts) + '</i>' : '') + '</p>' +
        (who.romance ? '<p class="talks" title="Conversations had, of three">' + ['First talk', 'Second talk', 'Third talk'].map((t, i) => '<span class="' + (b.tier > i ? 'had' : '') + '">' + t + '</span>').join('') + '</p>' : '') +
        '<p>' + who.bio + '</p>' +
        (who.romance && b.tier > 0 ? '<p class="note"><b>Warms to:</b> ' + who.likes + '<br><b>Bristles at:</b> ' + who.dislikes + '</p>' : '') +
        (who.romance && b.tier > 2 ? '<p class="note stuck"><b>Cannot leave.</b> ' + first(id) + ' has told you so.</p>' : '') +
        (history ? '<p class="note">Has ' + history + '.</p>' : '') +
        (who.romance && assists[id] && b.rapport >= 4 && b.state !== 'fought' ? '<p class="note help"><b>Will step in' + (run.helped[id] ? ' (already has tonight)' : '') + ':</b> ' + assists[id].name + '. ' + assists[id].text + '</p>' : '') +
        (run.gifts.includes(id) ? '<p class="note gift"><b>Gift tonight:</b> ' + ([who.gift, second[id]][run.took?.[id] ?? 0] ?? who.gift).text + '</p>' : '') + '</div></article>';
    }).join('') + '</div>' : '<p class="book-hint">Nobody yet. Look for the pink markers.</p>') +
    (unmet ? '<p class="book-hint">' + unmet + ' more ' + (unmet === 1 ? 'person' : 'people') + ' somewhere in the school. Nobody is in every wing.</p>' : '') + '</section></div>';
  book.hidden = false;
  book.querySelector('.close').focus();
}
// Play-test hook: set how well you know someone.
export function debugBond(id, patch) { Object.assign(bondOf(id), { met: true }, patch); keep(); }
