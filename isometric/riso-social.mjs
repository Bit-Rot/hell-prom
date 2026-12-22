// Conversation scenes, relationships, the dice loadout, the dance and the
// yearbook for SCHOOL DRAFT 1. Who you know and how well carries over from
// one night to the next; the dice and anything you were given start again.
import { cast } from './riso-cast.mjs';
import { deep } from './riso-deep.mjs';
import { deepB } from './riso-deep-b.mjs';
import { deepC, later } from './riso-deep-c.mjs';
import { starterDice, graft, isBlank, special } from './riso-dice.mjs';
import { fight, faceHTML, faceText } from './riso-battle.mjs';
import { rng, shuffle, setGuests, setNights } from './riso-school.mjs';

const more = { ...deep, ...deepB, ...deepC };
const key = 'hell-prom.experiments.riso-1.social.v3';
const oldKey = 'hell-prom.experiments.riso-1.social.v2';
const freshRun = (seed = '') => ({ seed, dice: starterDice(), perks: [], gifts: [], met: {}, swag: {}, hello: {}, dance: null, over: false });
const fresh = () => ({ loops: 0, escapes: 0, bonds: {}, run: freshRun(), seenIntro: false });
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.run?.dice) return { ...fresh(), ...saved, run: { ...freshRun(), ...saved.run } };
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
  book.onclick = (e) => { if (e.target === book || e.target.closest('.close')) book.hidden = true; };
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
  root.querySelector('.social-hearts').textContent = who.romance && score != null ? '♥'.repeat(full) + '♡'.repeat(3 - full) : '';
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
export function setup(api) { host = api; mount(); }
export const busy = () => !!root && !root.hidden;

// You can carry three gifts a night. After that people keep theirs for you.
const pockets = 3;
function give(id) {
  const gift = cast[id].gift;
  if (!gift || state.run.gifts.includes(id) || state.run.gifts.length >= pockets) return null;
  state.run.gifts.push(id);
  if (gift.face) graft(state.run.dice, gift.die, { ...gift.face, from: id });
  if (gift.perk) state.run.perks.push(gift.perk);
  return gift.text;
}
function takeBack(id) {
  const gift = cast[id].gift;
  if (!gift || !state.run.gifts.includes(id)) return null;
  state.run.gifts = state.run.gifts.filter((g) => g !== id);
  if (gift.perk) state.run.perks = state.run.perks.filter((p) => p !== gift.perk);
  for (const die of state.run.dice) die.faces = die.faces.map((x) => (x.from === id ? special({}) : x));
  return gift.text.split(':')[0];
}

// Any fight in the game runs through here so perks apply everywhere.
export async function battle(foe, artFile, act) {
  const perks = state.run.perks;
  const hp = Math.min(host.maxHP(), host.hp() + (perks.includes('punch') ? 1 : 0));
  const result = await fight({ foe, art: artFile, hp, maxHP: host.maxHP(), dice: state.run.dice, perks, act, auto: host.auto, heat: state.escapes });
  if (result.won && perks.includes('gauze')) result.hp = Math.min(host.maxHP(), result.hp + 1);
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
      const target = want === 'warm' ? 2 : want === 'cold' ? -2 : 0;
      const at = Math.max(0, order.findIndex((i) => round.options[i].d === target));
      setTimeout(() => root.querySelectorAll('.social-options button')[at]?.click(), 20);
    }
    const o = round.options[order[await asked]];
    score += o.d;
    played++;
    if (o.d < 2) perfect = false;
    if (o.effect?.heal) host.heal(o.effect.heal);
    if (o.effect?.supplies) host.supply(o.effect.supplies);
    const gain = o.effect ? '  ·  ' + (o.effect.heal ? '+' + o.effect.heal + ' HP' : '+' + o.effect.supplies + ' supplies') : '';
    await show(id, o.mood, o.reply, ['Continue' + gain], hearts ? score : null);
    if (o.more) queue.unshift(o.more);
  }
  return { score, played, perfect };
}
async function brawl(id, name, blurb, scale = 1, act = host.act()) {
  stage(false);
  const who = cast[id];
  const foe = { name, blurb, ...who.foe, hp: Math.round(who.foe.hp * scale) };
  const result = await battle(foe, art(id, 'angry'), act);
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
    const { score, played, perfect } = await converse(id, intro, rounds, true);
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
        const full = perfect && who.gift && !state.run.gifts.includes(id) && state.run.gifts.length >= pockets;
        const gift = perfect ? give(id) : null;
        const mend = close === script?.second || close === script?.third || base ? 3 : 2;
        await show(id, mood, line, [(base ? 'It’s a date' : 'Stay a while') + '  ·  +' + mend + ' HP  ·  +2 supplies'], 6);
        host.heal(mend);
        host.supply(2);
        if (gift) await show(id, 'happy', 'Here. Take this. Don’t make it weird.', ['Gift  ·  ' + gift], 6);
        else if (full) await show(id, 'happy', 'I had something for you. Your hands are full. I’ll keep it. Ask me on a night you’re travelling lighter.', ['Three gifts is all you can carry'], 6);
      } else {
        await show(id, mood, line, [(base ? 'Friends' : 'Fair enough') + '  ·  +1 supply'], score);
        host.supply(1);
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
    await event('How tonight works', 'Rooms with something hostile in them are settled with dice: roll three, lock what you like, reroll twice, commit. People with a heart over their head can be talked to. Talk well and they may help. Talk badly and it’s dice again.',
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

// After each bell, the prom committee leaves a table of things nobody claimed.
const bump = (die, key, n) => (dice) => { for (const x of dice.find((d) => d.id === die).faces) if (x[key]) x[key] += n; };
const swap = (die, face) => (dice) => { graft(dice, die, face); };
const table = [
  { id: 'pencil', name: 'Sharpened pencil', text: 'Guts: every damage face hits 1 harder.', dice: bump('guts', 'hit', 1) },
  { id: 'pass', name: 'Laminated hall pass', text: 'Smarts: every guard face blocks 1 more.', dice: bump('smarts', 'guard', 1) },
  { id: 'mixtape', name: 'Mixtape (side B)', text: 'Charm: every heal face heals 1 more.', dice: bump('charm', 'mend', 1) },
  { id: 'spikes', name: 'Track spikes', text: 'Guts: your weakest face becomes 5 damage.', dice: swap('guts', special({ hit: 5 }, 'Spikes')) },
  { id: 'cards', name: 'Flash cards', text: 'Smarts: your weakest face becomes daze 4 and guard 2.', dice: swap('smarts', special({ daze: 4, guard: 2 }, 'Flash cards')) },
  { id: 'corsage', name: 'Spare corsage', text: 'Charm: your weakest face becomes 3 damage and heal 2.', dice: swap('charm', special({ hit: 3, mend: 2 }, 'Corsage')) },
  { id: 'punch', name: 'Thermos of punch', text: 'Heal 1 at the start of every fight.', perk: 'punch' },
  { id: 'letterman', name: 'Somebody’s letterman jacket', text: 'Start every fight with 2 guard.', perk: 'letterman' },
];
export async function swag(act) {
  if (state.run.swag[act] || !host) return;
  mount();
  const picks = shuffle(table.filter((t) => !t.perk || !state.run.perks.includes(t.perk)), rng(state.run.seed + '/swag/' + act)).slice(0, 3);
  stage(true);
  try {
    const want = globalThis.__pick;
    const asked = narrate('Lost property', 'The bell stops. On a folding table by the stairs, the prom committee has left the things nobody collected. A sign says TAKE ONE, in a hand that has written it a great many times.',
      picks.map((p) => p.name + '  ·  ' + p.text));
    if (want) setTimeout(() => root.querySelector('.social-options button')?.click(), 20);
    const pick = picks[await asked];
    if (pick.dice) pick.dice(state.run.dice);
    if (pick.perk) state.run.perks.push(pick.perk);
    state.run.swag[act] = pick.id;
    keep();
  } finally {
    stage(false);
  }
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
const perkText = { gauze: 'First Aid: heal 1 after every fight you win.', sparehand: 'Spare Hand: one extra reroll on the first turn.',
  nightlight: 'Night Light: start every fight with 2 guard.', pep: 'Pep Rally: first-turn hits deal 2 extra.', signed: 'Signed by Hue. Purely decorative.',
  backbeat: 'Backbeat: every third turn, your hits deal 3 extra.', deeproots: 'Deep Roots: the first hit you take each fight is reduced by 2.',
  punch: 'Thermos of punch: heal 1 at the start of every fight.', letterman: 'Letterman jacket: start every fight with 2 guard.',
  partner: 'Dance partner: your date adds 2 damage every turn.' };
export function yearbook() {
  mount();
  const met = Object.entries(cast).filter(([id]) => state.bonds[id]?.met);
  const unmet = Object.keys(cast).length - met.length;
  const run = state.run;
  book.innerHTML = '<div class="book"><button type="button" class="close" aria-label="Close yearbook">×</button>' +
    '<h2>Yearbook</h2><p class="book-sub">Class of ’96 · still enrolled · night ' + (state.loops + 1) + '</p>' +
    '<section class="book-dice"><h3>Your dice</h3><div class="book-row">' + run.dice.map((d) =>
      '<div class="book-die ' + d.id + '"><b>' + d.name + '</b><div class="faces">' + d.faces.map((x) =>
        '<span class="face' + (x.from ? ' gifted' : '') + (isBlank(x) ? ' empty' : '') + '" title="' + esc(faceText(x)) + '">' + faceHTML(x) + '</span>').join('') + '</div></div>').join('') + '</div>' +
    (run.perks.length ? '<ul class="perks">' + run.perks.map((p) => '<li>' + perkText[p] + '</li>').join('') + '</ul>' : '<p class="book-hint">No gifts yet. A perfect conversation can earn one. You can carry three, and they last one night.</p>') + '</section>' +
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
        (run.gifts.includes(id) ? '<p class="note gift"><b>Gift tonight:</b> ' + who.gift.text + '</p>' : '') + '</div></article>';
    }).join('') + '</div>' : '<p class="book-hint">Nobody yet. Look for the pink markers.</p>') +
    (unmet ? '<p class="book-hint">' + unmet + ' more ' + (unmet === 1 ? 'person' : 'people') + ' somewhere in the school. Nobody is in every wing.</p>' : '') + '</section></div>';
  book.hidden = false;
  book.querySelector('.close').focus();
}
// Play-test hook: set how well you know someone.
export function debugBond(id, patch) { Object.assign(bondOf(id), { met: true }, patch); keep(); }
