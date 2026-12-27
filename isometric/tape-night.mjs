// Chris Aesthetic Experiment 2: the nights. Who is in which room, what they
// say, what the rooms cost you, and the voices that comment on all of it. The
// rules of the school and of the fights are the team's and Experiment 1's;
// this file is the nights laid over them, plus two things from the team's
// 12/24 design notes: Sanity Dice (MIND) and dice checks against the rooms.
import { lobbyLayout, floorLayout, syncExploration } from './tape-layout.mjs';
import { permanentItems, greetings, lobbyRooms, returnScene, meeting, fatalPlayback } from './tape-lobby.mjs';
import * as tape from './tape.mjs';
import { sound } from './tape-sound.mjs';
import { fight } from './riso-battle.mjs';
import { hit, guard, mend, daze, blank, special, whole, upgraded, graft, canUpgrade, value, isBlank } from './riso-dice.mjs';
import { faceHTML, faceText, esc } from './riso-ui.mjs';
import { starter, bias } from './tape-dice-data.mjs';
import { recordings } from './tape-recordings.mjs';
import { inspectItem } from './tape-inspect.mjs';
import * as dicebox from './tape-dice.mjs';
import * as infinite from './tape-infinite.mjs';
import { foe as infiniteFoe } from './tape-infinite-data.mjs';
import { rooms as rooms1, foes, cast, voices, barks, intro, outro, perkNames, moods, sins, knackKinds, moves as moves1 } from './tape-script.mjs';
import { rooms as rooms2, camp, pairs, outro2, talk2, moves as moves2 } from './tape-script-2.mjs';
import { rooms as rooms3, camp3, outro3, talk3, barks3, bondNames } from './tape-script-3.mjs';

// Chris Mechanic Experiment 1 is this same night with the dice fight taken out and a small deck put in.
// Everything it changes is behind CARDS, and it keeps its own save.
const CARDS = globalThis.document?.documentElement.dataset.mech === 'cards';
const cardset = CARDS ? await import('./tape-cards.mjs') : null;
const cardFight = CARDS ? (await import('./tape-card-battle.mjs')).fight : null;
const deckbox = CARDS ? await import('./tape-deck.mjs') : null;
// What is only in a room while the light is off, and the creatures some of it turns out to be.
const darkset = CARDS ? await import('./tape-dark.mjs') : null;
if (darkset) Object.assign(foes, darkset.foes);
// The continuous run has its own save slot. Leave the original tapes intact.
const KEY = CARDS ? 'hell-prom.experiments.cards-1.night' : 'hell-prom.experiments.tape-4.night';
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
const floorId = () => crypto.randomUUID?.() ?? Date.now() + '/' + Math.random();
const fresh = () => ({
  night: 1, party: ['sofia', 'mirlande', 'hunter'], perks: [], rerolls: 0, luck: 3, utility: [], flags: {}, seen: {}, done: {},
  dice: Object.fromEntries(Object.entries(roster).map(([id, r]) => [id, r.faces()])),
  sanity: Array.from({ length: SANITY }, () => ({ tier: 1, state: 'whole', sin: null, dead: [] })),
  start: null,
  ...(CARDS ? { cards: cardset.starterCards() } : {
    inLobby: true, hub: { returns: 0, lights: {}, inventory: [] }, floorId: floorId(),
  }),
});
let S = fresh();
try { const saved = JSON.parse(localStorage.getItem(KEY)); if (saved?.sanity && saved?.dice?.sofia) S = { ...fresh(), ...saved }; } catch {}
// An Encore kept from before it was halved still says "twice" in the save: make it the new one.
const reEncore = () => { for (const list of Object.values(S.cards ?? {})) for (const inst of list) if (inst.own?.name === 'Encore' && inst.own.fx?.twice) { delete inst.own.fx.twice; inst.own.fx.echo = true; } };
if (CARDS) reEncore();
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
const snapshot = () => { if (!CARDS) return keep(); S.start = null; S.start = JSON.stringify(S); keep(); };

let host, root, meter, busy = 0;
export const party = () => S.party;
export const state = () => S;
export const isBusy = () => busy > 0;
export const finished = () => !!S.flags.over;
// The first room on each floor is still called 'lobby' in Expedition.
// It is distinct from the real detention room upstairs.
const entries = [null, rooms1, rooms2, rooms3].map((floor, i) => floor && ({
  ...floor,
  lobby: {
    ...floor.lobby, name: 'Lower Landing',
    people: floor.lobby.people.filter(p => i === 1 ? p.key === 'back' || p.id === 'talia' : i === 3 && p.sun === 'day'),
    enter: [
      null,
      [['', 'The steps end at a window. High above the school, the bell tower is pulling the clouds in like thread. Somewhere in this wing, somebody calls for help.']],
      [['', 'The second night. Hornet maroon lockers. The Field House was across the parking lot. Down here, the swimming pool drains into the ceiling.'], ['guts', 'Water. And the gym. We need to see what happened at prom.']],
      [['', 'The third night. A carpet runner, college pamphlets, an A/V cart. On the monitor, nine students sit in detention. The clock is stopped.'], ['smarts', 'The front office. Katz kept a ledger of everything he confiscated. Including the egg.']],
    ][i],
  },
}));
const detention = {
  ...lobbyRooms,
  lobby: { ...rooms1.lobby, beats: [], people: rooms2.lobby.people },
};
const rooms = () => CARDS ? [null, rooms1, rooms2, rooms3][S.night]
  : S.inLobby ? (S.flags.intro ? detention : rooms1) : entries[S.night];
export const rememberRooms = map => syncExploration(map, S.hub);
export const layouts = () => S.inLobby ? lobbyLayout(S.hub.returns > 0) : floorLayout(wing());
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
  const controls = document.createElement('div');
  controls.id = 'night-controls';
  hud.append(controls);
  const dice = document.createElement('button');
  dice.id = 'night-dice';
  dice.type = 'button';
  dice.innerHTML = CARDS ? 'DECK' : 'DICE';
  dice.onclick = () => { if (!busy) showDice(); };
  controls.append(dice);
  if (!CARDS) {
    const inventory = document.createElement('button');
    inventory.id = 'night-inventory';
    inventory.type = 'button';
    inventory.textContent = 'INVENTORY';
    inventory.onclick = () => { if (!busy) showDice({ tab: 'inventory' }); };
    controls.append(inventory);
  }
  const snd = document.createElement('button');
  snd.id = 'night-sound';
  snd.type = 'button';
  const label = () => { snd.textContent = sound.on ? 'SOUND ON' : 'SOUND OFF'; };
  snd.onclick = () => { sound.toggle(); label(); };
  label();
  controls.append(snd);
  if (CARDS) {
    const keys = document.createElement('div');
    keys.id = 'night-keys';
    keys.textContent = 'WASD · ARROWS  WALK     E  USE';
    hud.append(keys);
  }
  const card = document.createElement('div');
  card.id = 'night-card';
  card.hidden = true;
  document.body.append(card);
  // Past halfway you cannot tell how bad it is: the meter stops agreeing with itself.
  setInterval(drawMind, 420);
  drawMind();
}
const steps = () => S.sanity.reduce((n, d) => n + (d.state === 'whole' ? 2 : d.state === 'cracked' ? 1 : 0), 0);
// ---------------------------------------------------------------- what you are out here for (the card version)
// One line at the bottom of the screen: what the party is looking for, from what has happened so far. A second, smaller line if something is running out.
function mission() {
  const g = host?.game();
  if (!CARDS || !g || titled || !S.flags.intro || tape.state.dayRoom || g.run?.status !== 'playing' || g.fighting) return ['', ''];
  const hp = host.hp(), need = hp <= 10 ? 'YOU ARE HURT. FIND SOMEWHERE TO REST.' : steps() <= 3 ? 'YOUR HEAD IS GOING. LOOK AFTER IT.' : '';
  if (S.night >= 2 && g.current === 'lobby' && !S.flags.left) return ['DECIDE WHO GOES OUT TONIGHT', 'talk to whoever is here first; three of you leave by the door'];
  const name = (id) => (rooms()[id]?.name ?? id).toUpperCase();
  if (S.night === 1) return [S.flags.talia ? 'FIND THE WAY UP TO THE ' + name('bell') : 'FIND ANYONE WHO IS LEFT', need || (S.flags.talia ? 'the weather is coming from up there' : 'and the way up to the ' + name('bell').toLowerCase())];
  if (S.night === 2) return [!S.flags.water ? 'FIND WATER' : !g.w?.cleared?.includes('gym') ? 'FIND OUT WHAT HAPPENED IN THE GYM' : 'FIND THE WAY OUT: THE ' + name('bell'), need || (!S.flags.water ? 'the pool is somewhere in the Field House' : '')];
  if (S.night === 3) return [!S.flags.ledger ? "FIND MR. KATZ'S LEDGER" : (S.flags.office ?? 0) < 1 ? "FIND THE VICE PRINCIPAL'S OFFICE" : 'GET OUT OF THE OFFICE', need || (!S.flags.ledger ? 'whose egg was it, and who has Mirlande been counting' : '')];
  return ['', ''];
}
// A little less to find in the card version: of every three supplies a room would have given, one is not there.
function trimSupplies() {
  const g = host?.game?.(), proto = g && Object.getPrototypeOf(g);
  if (!proto?.supply || proto.supply.trimmed) return;
  const supply = proto.supply;
  proto.supply = function (n) { return supply.call(this, n > 0 ? n - Math.floor(n / 3) : n); };
  proto.supply.trimmed = true;
  // No shortcuts in this version: a passage that has to be unbolted or drained is simply a wall.
  // And on the first night the Nurse's Office gives less away: nothing at the door but supplies, and the cabinet is the night's own (see the cabinet in tape-script).
  const available = proto.available;
  proto.available = function (o) {
    if (o.effects?.shortcut) return false;
    if (S.night === 1 && this.current === 'nurse' && ['Treat the party', 'Take a first-aid kit'].includes(o.label)) return false;
    return available.call(this, o);
  };
}
// Scouting is the eye beside your health. The first time you are given one, say what it is for.
let scoutsSeen = null;
function watchScouts() {
  const g = host?.game?.(), n = g?.w?.charges;
  if (n == null || g.s.knowledge !== 'scouting') return;
  if (scoutsSeen != null && n > scoutsSeen && !busy) toast('SCOUT +' + (n - scoutsSeen) + ' · you have ' + n + ' · top left: click SCOUT, then a door, and you see into that room before you go in', 'good');
  scoutsSeen = n;
}
let missionEl = null;
function drawMission() {
  if (!CARDS) return;
  trimSupplies();
  watchScouts();
  if (!missionEl) { missionEl = document.createElement('div'); missionEl.id = 'mission'; missionEl.setAttribute('aria-live', 'polite'); document.body.append(missionEl); }
  const [what, sub] = mission();
  const html = what ? '<b>' + what + '</b>' + (sub ? '<small>' + sub + '</small>' : '') : '';
  if (missionEl.dataset.now !== html) { missionEl.dataset.now = html; missionEl.innerHTML = html; missionEl.hidden = !what; if (what) { missionEl.classList.remove('new'); void missionEl.offsetWidth; missionEl.classList.add('new'); } }
}
function drawMind() {
  diceButton();
  drawMission();
  if (!meter) return;
  const total = SANITY * 2, now = steps(), frayed = now < total / 2;
  if (CARDS) {
    // One bar of ten. Below half you can no longer quite read it.
    meter.classList.toggle('fray', frayed);
    meter.classList.toggle('gone', now <= 2);
    const shown = frayed && Math.random() < 0.3 ? Math.max(0, Math.min(total, now + pick([-2, -1, 1, 2]))) : now;
    meter.innerHTML = '<b>SANITY</b><span class="ticks" title="Sanity: ' + now + ' of ' + total + '">' + Array.from({ length: total }, (_, k) => '<i class="' + (k < shown ? '' : 'off') + '"></i>').join('') + '</span><em>' + (frayed ? pick(['?', '??', 'OK', 'FINE', '—', 'NO SIGNAL']) : now + '/' + total) + '</em><b class="luck">LUCK ' + (frayed && Math.random() < 0.3 ? '?' : S.luck) + '</b>';
    tape.state.mind = Math.max(0, Math.min(0.9, ((total - now) / total) * 0.95));
    const low = !!host?.game?.() && host.game().run.status === 'playing' && host.hp() <= 8 && !tape.state.dayRoom && !titled;
    document.documentElement.classList.toggle('low-hp', low);
    if (low && ++beat % 3 === 0 && !document.hidden) sound.sfx('heart');
    return;
  }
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
  if (CARDS) {
    // A card somebody has just offered you is settled before anybody says anything else.
    if (offersDue()) return offers().then(() => show(who, text, options));
    text = cardWords(text);
    // A line that the card version has nothing to say in place of is skipped, not shown empty.
    if (text === '' && !options?.choices) return Promise.resolve(0);
    if (options?.choices) options = { ...options, choices: options.choices.map((c) => ({ ...c, label: cardWords(c.label), note: c.note && cardWords(c.note) })) };
  }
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
  opts.classList.toggle('scrollable', options?.cancel != null);
  if (options?.cancel != null) opts.firstElementChild.focus();
  root.querySelector('.n-hint').hidden = !!options?.choices;
  if (!host?.auto) { if (voice || person) { sound.duck(true); sound.talk(id, text); } else sound.sfx('next'); }
  return new Promise((done) => {
    const finish = (v) => { clearTimeout(timer); root.onclick = null; removeEventListener('keydown', keys); sound.hush(); sound.duck(false); if (options?.choices) sound.sfx('choose'); done(v); };
    const keys = (e) => {
      if (options?.cancel != null) {
        if (e.key === 'Escape') { e.preventDefault(); return finish(options.cancel); }
        const buttons = [...opts.children], i = buttons.indexOf(document.activeElement);
        const next = { ArrowUp: i - 1, ArrowDown: i + 1, Home: 0, End: buttons.length - 1 }[e.key];
        if (next != null) {
          e.preventDefault();
          return buttons[(next + buttons.length) % buttons.length].focus();
        }
      }
      if (options?.choices) { const n = +e.key - 1; if (n >= 0 && n < options.choices.length && !options.choices[n].off) { e.preventDefault(); finish(n); } }
      else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); finish(0); }
    };
    // A beat, so the key that opened the box does not also close it.
    const timer = setTimeout(() => addEventListener('keydown', keys), options?.cancel != null ? 0 : 60);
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
export function mind(delta, why, quiet = false) {
  if (!delta) return;
  const before = steps();
  if (CARDS) {
    // The same ten steps, kept as a bar: no sins, no dice. (Stored in the old shape so the rest of the night can read it.)
    for (let n = Math.abs(delta); n > 0; n--) {
      if (delta < 0) { const d = S.sanity.find((x) => x.state === 'whole') ?? S.sanity.find((x) => x.state === 'cracked'); if (!d) break; d.state = d.state === 'whole' ? 'cracked' : 'lost'; d.sin = null; }
      else { const d = S.sanity.find((x) => x.state === 'cracked') ?? S.sanity.find((x) => x.state === 'lost'); if (!d) break; d.state = d.state === 'lost' ? 'cracked' : 'whole'; d.sin = null; }
    }
    const got = steps() - before;
    if (!got) return;
    if (!quiet) { toast('SANITY ' + (got > 0 ? '+' : '−') + Math.abs(got) + '  ·  ' + steps() + ' of ' + SANITY * 2 + (why ? '  ·  ' + why : ''), got > 0 ? 'good' : 'bad'); sound.sfx(got > 0 ? 'mindgain' : 'mindloss'); if (got < 0) tape.tear('hit'); }
    keep();
    drawMind();
    if (got < 0 && !quiet) tape.look();
    return;
  }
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
    if (r.sin === 'sloth') { S.flags.sloth = true; said.push(CARDS ? 'SLOTH one card short, first hand of the next fight' : 'SLOTH −1 reroll next fight'); }
  }
  return said;
}
// A sanity check: meet the number with what your head has left, or lose a step of it.
// quick: no window, for the middle of a fight or anything that should not stop you.
export async function sanity(need, why, { quick = false, cost = 1 } = {}) {
  mount();
  if (!S.sanity.some((d) => d.state !== 'lost')) return false;
  if (CARDS) {
    // No dice: a flat chance that it gets in. Luck, if you have any, can be spent to keep it out.
    let ok = Math.random() >= cardset.tune.sanityRisk;
    if (!ok && S.luck > 0 && !quick && !host.auto) {
      const n = await ask('', '<b>SANITY CHECK.</b> ' + (why ? 'It is ' + why + '. ' : '') + 'It is getting in.', [{ label: 'Spend 1 LUCK. Nothing gets in.', note: 'LUCK ' + S.luck + ' → ' + (S.luck - 1) }, { label: 'Let it in.', note: 'SANITY −' + cost }]);
      if (n === 0) { S.luck--; ok = true; }
    }
    if (ok) { if (!host.auto) toast('SANITY CHECK · held' + (why ? '  ·  ' + why : ''), 'good'); sound.sfx('ok'); }
    else { mind(-cost, why); if (Math.random() < cardset.tune.checkLeaves) leaveBad('IT GOT IN, AND IT LEFT SOMETHING'); }
    keep();
    drawMind();
    return ok;
  }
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
  if (S.inLobby || S.sanity.some((d) => d.state !== 'lost') || unmaking) return false;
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
    toast(CARDS ? 'SANITY · ALL OF IT BACK' : 'MIND · ALL FIVE DICE WHOLE', 'good');
    busy--;
    await host.commit?.();
    return false;
  }
  if (CARDS) await scene(outro.dead(S));
  busy--;
  await rebirth();
  return true;
}
// Dying here does not take. You are face down at your desk, and it is earlier.
async function rebirth(won = false) {
  if (!CARDS) return returnToLobby(won);
  busy++;
  tape.rewind();
  sound.sfx('rewind');
  await wait(1100);
  const start = S.start;
  if (start) { S = { ...fresh(), ...JSON.parse(start) }; S.start = start; if (CARDS) reEncore(); }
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
  // The card version: you come round as you were when this night began, not mended. (Never below a floor, or one bad night could not be got out of.)
  if (CARDS && S.hpCarry != null) { host.setHP(Math.max(cardset.tune.rebirthFloor, S.hpCarry)); keep(); drawMind(); await host.commit(); }
}

// ---------------------------------------------------------------- the voices, tested
// A check rolls the die of whoever in the party has that voice (the better
// roll, if two do). Whatever you have done to that die is what you bring.
const levels = { easy: [1, 'Easy'], medium: [3, 'Medium'], hard: [4, 'Hard'] };
const pips = (x) => { const f = whole(x); return f.hit + f.guard + f.mend + f.daze + f.burn + f.thorn + f.expose + (f.encore ? 2 : 0); };
export async function check(skill, level, lines, opts = {}) {
  const dice = partyDice().filter((d) => d.id === skill), [need, word] = levels[level];
  if (!dice.length) return false;
  if (CARDS) {
    // No dice. Sometimes it simply works. When it does not, a thing can be forced, and that comes out of your head.
    // A person cannot be forced (opts.with): said wrong, it stays said, and the script says what that costs.
    let ok = Math.random() < (cardset.tune[opts.with ? 'checkPassPerson' : 'checkPass'][level] ?? 0.65), pushed = false;
    if (globalThis.__checkFails) ok = false;
    if (!ok && steps() > 1 && !opts.with) {
      const n = await show(skill, 'Not like that. You could push.', { tag: word, tagClass: 'no', choices: [{ label: 'Push it.', note: 'SANITY −1', avoid: steps() <= 4 }, { label: 'Let it go.' }] });
      if (n === 0) { mind(-1, 'pushing'); ok = pushed = true; }
    }
    sound.sfx(ok ? 'ok' : 'no');
    await show(skill, ok ? lines[0] : lines[1], { tag: word + ' · ' + (pushed ? 'Pushed · Success' : ok ? 'Success' : 'Failure'), tagClass: ok ? 'ok' : 'no' });
    hide();
    // A thing that went wrong can stay with you. (People have their own ways of doing that: see fallout.)
    if (!ok && !opts.with && Math.random() < cardset.tune.checkLeaves) leaveBad('THAT WENT WRONG, AND IT STAYED WITH YOU');
    // Getting through to somebody is worth something.
    if (ok && opts.with) prize('person', skill);
    return ok;
  }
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
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
// What each knack is, said of a person, and what it means that nobody has it.
const knackDoes = { Mundane: 'is good with their hands', Arcane: 'knows the kind of thing you are not supposed to know', Attribute: 'has what it takes', Fire: 'can get a fire going', Heal: 'can patch people up', Hammer: 'has swung a hammer before', Pick: 'can get into things', Rope: 'can climb', Boot: 'can kick it in', Sneak: 'has light hands', Ear: 'hears what others miss', Eye: 'sees what others miss', Mask: 'can keep a straight face',
  Charisma: 'can talk anybody into it', Dexterity: 'has the hands for it', Strength: 'is strong enough', Intelligence: 'can work it out', Wisdom: 'knows better, and does it right', Constitution: 'can take whatever it does back',
  Demonic: 'knows a word for this that nobody taught him', Angelic: 'knows the right thing to say over it', Divination: 'saw this coming', Illusion: 'can make it look done', Enchantment: 'can ask it nicely, in a way that works' };
const knackLacks = { Fire: 'knows how to get a fire going', Heal: 'knows how to patch anybody up', Hammer: 'has ever swung a hammer', Pick: 'can get a lock open', Rope: 'can climb', Boot: 'can kick it in', Sneak: 'has light enough hands', Ear: 'has the ear for it', Eye: 'has the eye for it',
  Mundane: 'else is any good with their hands', Arcane: 'knows the kind of thing you are not supposed to know', Attribute: 'else has what it takes' };
function meets(need, faces) {
  const pool = [...faces];
  const take = (fn) => { const i = pool.findIndex(fn); if (i < 0) return false; pool.splice(i, 1); return true; };
  const exact = need.filter((n) => !['Mundane', 'Arcane', 'Attribute'].includes(n)), loose = need.filter((n) => ['Mundane', 'Arcane', 'Attribute'].includes(n));
  return exact.every((n) => take((f) => f === n)) && loose.every((n) => take((f) => f && kinds(f) === n));
}
export async function challenge(title, text, options) {
  mount();
  if (CARDS) {
    // No dice and no tags. Each thing that could be done here is a choice, and it says in plain words who among you can do it.
    // If nobody can do one part of it, it can still be tried: an even chance, and a point of sanity if it goes wrong.
    const have = (n) => S.utility.includes(n) ? 'what you bought' : null;
    const whoCan = (need) => {
      // One student per part of the job; nobody does two parts. Exact knacks first, then "anybody handy", "anybody who knows things", "anybody at all".
      const free = [...S.party], got = [], lacking = [];
      const exact = need.filter((n) => !['Mundane', 'Arcane', 'Attribute'].includes(n)), loose = need.filter((n) => ['Mundane', 'Arcane', 'Attribute'].includes(n));
      for (const n of [...exact, ...loose]) {
        const fits = (id) => roster[id].knacks.some((k) => (exact.includes(n) ? k === n : kinds(k) === n));
        const k = free.findIndex(fits);
        if (k >= 0) { const id = free.splice(k, 1)[0]; got.push([id, n, n]); }
        else if (have(n)) got.push([null, n, n]);
        else lacking.push(n);
      }
      return { got, lacking };
    };
    const said = (list) => list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list.at(-1);
    const can = (id, knack) => roster[id].name + ' ' + (knackDoes[knack] ?? 'can manage it');
    const tiers = options.map((o, k) => ({ o, k, ...whoCan(o.need) })).filter((t) => t.k > 0);
    // Only what is worth choosing between: the best thing you can certainly do, and the best thing above it that is one knack short.
    const sure = tiers.filter((t) => !t.lacking.length).at(-1), reach = tiers.filter((t) => t.lacking.length === 1 && (!sure || t.k > sure.k)).at(-1);
    const choices = [reach, sure].filter(Boolean).map((t) => (t.lacking.length
      ? { t, label: cap(t.o.label) + '.', note: 'Nobody here ' + (knackLacks[t.lacking[0]] ?? 'can do all of it') + '. Try anyway: an even chance · SANITY −1 if it goes wrong', avoid: true }
      : { t, label: cap(t.o.label) + '.', note: said(t.got.filter(([id]) => id).map(([id, , knack]) => can(id, knack))) + '. This will work.' }));
    const line = (text ? text + '<br>' : '') + '<small>' + esc(title) + (choices.length ? '' : ' · nobody here has the knack for any of it') + '</small>';
    let at = 0;
    if (choices.length) {
      const n = await ask('', line, [...choices, { label: 'Leave it alone.' }]);
      if (n >= choices.length) { keep(); return -1; }
      const tried = choices[n];
      if (!tried.t.lacking.length || Math.random() < cardset.tune.tryAnyway) at = tried.t.k;
      else { mind(-1, 'it went wrong'); at = 0; }
    } else {
      const n = await ask('', line, [{ label: 'Try anyway.', note: 'It will go the way it goes when nobody knows how.', avoid: true }, { label: 'Leave it alone.' }]);
      if (n === 1) { keep(); return -1; }
    }
    const won = options[at];
    for (const n of won.need) { const i = S.utility.indexOf(n); if (i >= 0 && !S.party.some((id) => roster[id].knacks.includes(n))) S.utility.splice(i, 1); }
    sound.sfx(at > 0 ? 'ok' : 'no');
    keep();
    await won.run(api);
    return at;
  }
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
  if (CARDS) {
    if (host?.auto) { S.sparks = deckbox.autoSpend(cardset.deckFor(S.cards, S.party), S.sparks); keep(); return; }
    keep();
    diceButton();
    sound.sfx('spark');
    const n = await ask('', '<b>A SPARK</b>' + (from ? ' · ' + from : '') + '<br>It sharpens one card (1 Spark the first time, then 2, then 3), or ' + cardset.tune.removeCost + ' of them tear a card out of the deck for good. It keeps until you spend it.', [{ label: 'Open the deck.' }, { label: 'Later.', note: 'DECK, top right' }]);
    if (n === 0) await showDice();
    return;
  }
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
  if (CARDS) { offered.push({ who: id, face: faceSpec, name }); return; }
  graft([dieOf(id)], roster[id].voice, special(faceSpec, name));
  keep();
  sound.sfx('good');
  toast(roster[id].name.toUpperCase() + ' learns ' + name, 'good');
}
export function perk(id, name) {
  if (S.perks.includes(id)) return;
  S.perks.push(id);
  if (CARDS && cardset.cards[id]) {
    S.cards.shared.push({ id, up: 0 });
    keep();
    sound.sfx('good');
    toast(cardset.cards[id].name.toUpperCase() + ' · goes in the deck · ' + cardset.actText({ id, up: 0 }).replace(/<[^>]+>/g, ''), 'good');
    return;
  }
  keep();
  sound.sfx('good');
  toast(name, 'good');
}
// ---- the deck (Chris Mechanic Experiment 1)
export async function openGallery() {
  // Pause the dark room timer and storm checks while browsing.
  busy++;
  try {
    await deckbox.gallery(S.party[0], face);
  } finally {
    busy--;
  }
}

// Something somebody said that is worth keeping: it is offered beside two things from the Row, and you take one or none.
const offered = [];
const offersDue = () => offered.length > 0 && !offering;
let offering = false;
async function offers() {
  if (offering) return;
  offering = true;
  while (offered.length) {
    const o = offered.shift();
    if (!o.forced && chosen() >= cardset.tune.cap) { toast('THE DECK IS FULL · ' + cardset.tune.cap + ' chosen cards · nothing more can be carried until something goes', 'bad'); continue; }
    // Something that went wrong between you and somebody. This one is not offered.
    if (o.forced) {
      await deckbox.pick({ title: o.title ?? 'WHAT THAT LEFT WITH YOU', sub: 'This one is not a choice. It goes in the deck and it stays there until something tears it out.', cards: [o.forced], none: 'Carry it.', sfx: (k) => sound.sfx(k), auto: host?.auto });
      S.cards.shared.push(o.forced);
      sound.sfx('no');
      keep();
      continue;
    }
    // Something you said or did to somebody: it is one card, and it is that card. You carry it or you do not.
    if (o.fixed) {
      const n = await deckbox.pick({ title: o.title ?? 'WHAT THAT LEFT WITH YOU', sub: 'How you left a mark on each other. It goes in the deck, where anybody can act it.', cards: [o.fixed], none: 'Do not carry it.', sfx: (k) => sound.sfx(k), auto: host?.auto });
      if (n >= 0) S.cards.shared.push(o.fixed);
      keep();
      continue;
    }
    if (o.prize) {
      const n = await deckbox.pick({ title: o.title, sub: o.sub, cards: o.prize.map((x) => x[1]), notes: o.prize.map((x) => roster[x[0]].name + '’s.'), none: 'Take nothing. Keep the deck small.', sfx: (k) => sound.sfx(k), auto: host?.auto });
      if (n >= 0) { S.cards[o.prize[n][0]].push(o.prize[n][1]); toast(roster[o.prize[n][0]].name.toUpperCase() + ' keeps ' + cardset.defOf(o.prize[n][1]).name, 'good'); }
      keep();
      continue;
    }
    const story = cardset.storyCard(o.name, o.who, o.face);
    const own = cardset.pools[o.who].filter((id) => !S.cards[o.who].some((x) => x.id === id));
    const other = S.party.filter((p) => p !== o.who).flatMap((p) => cardset.pools[p].map((id) => [p, id])).filter(([p, id]) => !S.cards[p].some((x) => x.id === id));
    const a = own.length ? pick(own) : null, b = other.length ? pick(other) : null;
    const list = [[o.who, story, 'What ' + (cast[o.who]?.name ?? roster[o.who].name).split(' ')[0] + ' takes from this.'], a && [o.who, { id: a, up: 0 }, 'Or what it reminds them of.'], b && [b[0], { id: b[1], up: 0 }, 'Or it gives ' + roster[b[0]].name + ' an idea.']].filter(Boolean);
    const n = await deckbox.pick({ title: 'SOMETHING TO KEEP', sub: 'One of these goes into the deck for good. Or none of them does.', cards: list.map((x) => x[1]), notes: list.map((x) => x[2]), none: 'Take nothing. Keep the deck small.', sfx: (k) => sound.sfx(k), auto: host?.auto });
    if (n >= 0) { S.cards[list[n][0]].push(list[n][1]); toast(roster[list[n][0]].name.toUpperCase() + ' keeps ' + cardset.defOf(list[n][1]).name, 'good'); }
    keep();
  }
  offering = false;
}
// A card that is won: after a boss, one from each of the three of you to choose between; after getting through to somebody, one or two.
function prize(from, voice) {
  if (!CARDS) return;
  const owned = (id) => Object.values(S.cards).some((list) => list.some((x) => x.id === id));
  const next = (p) => cardset.prizes[p].find((id) => !owned(id));
  let who = S.party.filter(next);
  if (from === 'person') { const mine = who.filter((p) => roster[p].voice === voice), rest = who.filter((p) => roster[p].voice !== voice).sort(() => Math.random() - 0.5); who = [...mine, ...rest].slice(0, 2); }
  if (!who.length) return;
  offered.push({ prize: who.map((p) => [p, { id: next(p), up: 0 }]), title: from === 'boss' ? 'WHAT YOU CAME AWAY WITH' : 'WHAT GETTING THROUGH TO SOMEBODY LEFT YOU', sub: from === 'boss' ? 'Something that big does not go down without one of you finding out what they are made of. <b>One</b> of these goes into the deck for good.' : 'It went well, and that does something to a person. <b>One</b> of these goes into the deck for good.' });
}
// After a fight: of what you bought with your Nerve in there, one card stays.
async function keepOne(bought) {
  if (!bought.length) return;
  const n = bought.length === 1 && host?.auto ? 0 : await deckbox.pick({
    title: bought.length === 1 ? 'YOU THOUGHT OF THIS IN THERE' : 'WHAT YOU THOUGHT OF IN THERE', sub: bought.length === 1 ? 'Keep it, and it is in the deck from now on. Or let it go.' : 'It was a lot to think of at once. <b>One</b> of them stays with you. The rest you will not remember by morning.',
    cards: bought.map((b) => b.inst), notes: bought.map((b) => (b.slot === 'found' ? 'Everybody’s.' : roster[b.slot].name + '’s.')), none: 'Let it all go.', sfx: (k) => sound.sfx(k), auto: host?.auto });
  if (n >= 0) { const b = bought[n]; S.cards[b.slot === 'found' ? 'shared' : b.slot].push({ id: b.inst.id, up: 0 }); }
  keep();
}
// What each of them is, for the few frames in which nothing is wrong.
const benign = { charity: 'CHARITY AND WENDY, BY THE LOCKERS', katzthing: 'MR. KATZ, TAKING ATTENDANCE', 'stuffhead-tv': 'A TELEVISION ON A CART', mirrorball: 'A MIRROR BALL, SLOWLY', megaphone: 'THE HALL MONITOR', projector: 'AN OVERHEAD PROJECTOR', chaperone: 'A CHAPERONE WITH A LADLE', mammatus: 'WEATHER',
  physed: 'A GYM TEACHER', pictureday: 'THE SCHOOL PHOTOGRAPHER', lifeguard: 'A LIFEGUARD CHAIR', mvp: 'A TROPHY IN A CASE', concessions: 'THE SNACK BAR', promqueen: 'THE PROM QUEEN, WAVING', usher: 'AN USHER WITH A TORCH', hold: 'A TELEPHONE, RINGING', tardy: 'THE CLOCK ABOVE THE DOOR', substitute: 'A SUBSTITUTE TEACHER', principal: 'VICE PRINCIPAL KATZ' };
const cardGroups = () => [...(S.night >= 2 ? [...S.party, ...Object.keys(roster).filter((id) => !S.party.includes(id))] : S.party).map((id) => ({ id, name: roster[id].name, face: face(id), away: !S.party.includes(id), cards: S.cards[id] })),
  { id: 'shared', name: 'Everybody’s', cards: S.cards.shared }];
// The same few lines of the script talk about dice. Here they talk about cards.
const wordsFor = [
  // The hallway fight explains itself with pop-ups now, so the paragraph that used to come before it is not said at all.
  [/<b>THREE DICE\.<\/b>[^]*?leaves a mark\./, ''],
  ['Keep the guard die when it is winding up.', 'Hold a guard card back for when it is winding up.'],
  ['Each is one die and one voice', 'Each brings their own cards and one voice'],
  ['a die goes in: better, or cursed', 'something goes in: better, or cursed'],
  ['What comes out of the fire is still a face of a die, but it has been thought about by something, and it comes out blank.', 'What comes out of the fire is not what went in. It has been thought about by something, and it comes home in your pocket.'],
  ['Forged: one die, twice better', 'Forged: two Sparks'],
  ['GUTS learns Barbed Wire', 'a card to choose: Barbed Wire'],
  [/<b>MIND\.<\/b> Top left: five Sanity Dice\.[^]*?nobody is holding the camera\./, '<b>SANITY.</b> Top left: ten points of it, beside your health. Some rooms will try to take one, and some things in fights will. When a thing does not go your way you can push it, and that costs one too. A few cards give it back. Lose all ten, and nobody can help you.'],
  ['Take the sin off a cracked die.', 'Something for your nerves.'],
  ['CHARM learns Hex: a slow burn', 'a card to choose: Hex, a slow burn'],
  ['mends MIND, and one Sanity Die gets better for good', 'MIND +5'],
  ['Take the sin off something.', 'Something for your nerves.'],
  ['mends a cracked Sanity Die', 'MIND +2'],
  ['A die that only lands one way.', 'A knack, good for one use.'],
  ['3 supplies · pick a face, use it once in a dice check', '3 supplies · pick one; the next room that asks for it gets it'],
  ['One face, six times over!', 'One knack, guaranteed!'],
  ['The last of the dice goes.', 'The last of it goes.'],
  [/SANITY CHECK \d+/, 'SANITY CHECK'],
  ['mends three steps of MIND', 'MIND +3'],
  ['costs a step of MIND', 'MIND −1'],
  [/<b>DICE CHECKS\.<\/b>[^]*?once\./, '<b>KNACKS.</b> Some things in the rooms need somebody who can do them: light a fire, open a crate, climb a rope. The choice tells you who among the three of you can. If nobody can, you may try anyway: an even chance, and a point of sanity if it goes wrong.'],
  ['when a room asks for a roll', 'when a room asks something of you'],

  ['Five. It is always five dice. I hate that it is dice.', 'Ten. It is always out of ten. I hate that it is a whole number.'],
  ["It's dice. Five of them. Small numbers. And when one of them breaks it doesn't just break, it picks up a... habit. Mine kept costing me things. I called it Greed, as a joke, and then it answered to it.", "It's a count. Ten, and it only goes down in ones. And when one goes, it doesn't just go: something comes in where it was. A thought that isn't mine. I gave the first one a name, as a joke, and then it answered to it."],
  ['Hold one, throw the rest: the expected value is better than it has any right to be.', 'Spend the cheap thing first and keep the dear thing back: the expected value is better than it has any right to be.'],
  [/Sanity Dic?e/g, 'sanity'], [/\bdice check/g, 'check'], [/\bdice\b/gi, 'cards'],
  // Last of all: in this version the bar is called what it is.
  [/\bMIND\b/g, 'SANITY'],
  ['LUCK rerolls a dice check. You have three.', 'LUCK is three second chances. Spend one when a room is getting into your head and it does not; spend one in a fight to throw your hand away and draw another.'],
];
const cardWords = (text) => (typeof text === 'string' ? wordsFor.reduce((t, [a, b]) => t.replace(a, b), text) : text);
// The dice menu: every die laid open. On the second night all six of you are in it.
const menuDice = () => (S.night >= 2 ? [...S.party, ...Object.keys(roster).filter((id) => !S.party.includes(id))] : S.party).map((id) => ({ ...dieOf(id), away: !S.party.includes(id) }));
const chosen = () => Object.values(S.cards).flat().filter((x) => !cardset.isBad(x)).length;
function diceNotes() {
  if (CARDS) return '<p><b>SANITY</b> ' + steps() + ' of ' + SANITY * 2 + ' &nbsp; <b>LUCK</b> ' + S.luck + ' &nbsp; <b>CHOSEN CARDS</b> ' + chosen() + ' of ' + cardset.tune.cap + (S.utility.length ? ' &nbsp; <b>BOUGHT</b> ' + S.utility.map((u) => '[' + esc(u) + ']').join(' ') : '') + '</p><p>What the school has left with you does not count toward the ' + cardset.tune.cap + '. It does not need the room.</p>';
  return '<p><b>MIND</b> ' + S.sanity.map((d) => '<span class="sdn sd-' + d.state + '" title="' + esc(d.state === 'cracked' ? sins[d.sin].name + ': ' + sins[d.sin].text : d.state) + '">' + (d.state === 'lost' ? '—' : tiers[d.tier].map((v, k) => (d.dead.includes(k) ? '·' : v)).join('')) + (d.sin ? ' ' + esc(sins[d.sin].name) : '') + '</span>').join(' ') +
    ' &nbsp; <b>LUCK</b> ' + S.luck + (S.utility.length ? ' &nbsp; <b>BOUGHT</b> ' + S.utility.map((u) => '[' + esc(u) + ']').join(' ') : '') + '</p>' +
    (CARDS ? '' : '<p>' + (S.perks.length ? S.perks.map((p) => esc(perkNames[p] ?? p)).join(' · ') : 'Nothing borrowed yet.') + '</p>');
}
function diceButton() {
  const el = document.querySelector('#night-dice');
  if (!el) return;
  const n = S.sparks || 0;
  el.innerHTML = (CARDS ? 'DECK' : 'DICE') + (n ? ' <b>✦' + n + '</b>' : '');
  el.classList.toggle('ready', n > 0);
}
export function refreshResources() {
  keep();
  diceButton();
  dicebox.refreshPurse();
  dicebox.refreshInventory();
}
function showDice(opts) {
  mount();
  if (CARDS) {
    deckbox.setup({ groups: cardGroups, count: () => [chosen(), cardset.tune.cap], sparks: () => S.sparks || 0, useSparks: (n) => { S.sparks = Math.max(0, (S.sparks || 0) - n); }, notes: diceNotes, keep, sfx: (n) => sound.sfx(n), closed: diceButton });
    return deckbox.open(opts);
  }
  dicebox.setup({
    inspect: inspectItem,
    inventory: () => permanentItems.filter(item => S.hub.inventory.includes(item.id)),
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
  if (host?.crossing?.active || tape.state.crossing) return;
  const g = host?.game?.();
  if (titled || S.night !== 3 || !S.flags.left || busy || document.hidden || host.auto || tape.state.dayRoom || !g || g.fighting || g.run.status !== 'playing' || sunHeld(g.current)) return;
  const t = performance.now();
  if (!nextSun) nextSun = t + 9000;
  if (t < nextSun) return;
  nextSun = t + (24 + Math.random() * 30) * 1000;
  const sec = tape.sun();
  S.flags.suns = (S.flags.suns ?? 0) + 1;
  setTimeout(() => { if (busy || S.night !== 3 || host.crossing?.active || tape.state.crossing) return; partyBark(barks3.sun); if (Math.random() < 0.3) sanity(3, 'the weather out there', { quick: true }); }, sec * 1000 + 350);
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
  practiceCalled: ['A STERN VOICE CRIES OUT. NOBODY WINS THIS TIME.'],
  infiniteWon: ['IT BLINKS FIRST.'], infiniteLost: ['IT KEEPS LOOKING.'],
};
const blankArt = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
export async function battle(foe, opts = {}) {
  busy++;
  tape.state.dangerBase = 0.55;
  sound.music(foe.kind === 'boss' ? 'boss' : 'fight');
  sound.cry(foe.sound ?? foe.model);
  const sloth = S.flags.sloth ? 1 : 0, rattled = CARDS && !opts.practice && !!S.flags.rattled;
  S.flags.sloth = false;
  if (rattled) S.flags.rattled = false;
  const last = !!opts.infinite;
  // Something an imaginary door gave you is spent on the next real fight.
  const gift = CARDS && !opts.practice && !last && S.flags.gift ? S.flags.gift : null;
  if (gift) { S.flags.gift = null; toast('What the door gave you goes in with you.', 'good'); }
  if (CARDS) await offers();
  const result = CARDS ? await cardFight({
    foe, art: last ? blankArt : './assets/isometric/tape/foes/' + foe.art + '.webp', hp: opts.hp ?? (opts.practice ? host.maxHP() : host.hp()), maxHP: host.maxHP(),
    // Somebody who is not in this one (opts.party) leaves an empty seat, and their cards stay out of it, except the ones anybody can act.
    party: opts.party ?? S.party, slots: S.party, rounds: opts.rounds, teach: !!opts.teach, hold: !!opts.hold, keeps: !!opts.keeps, art2: foe.also ? './assets/isometric/tape/foes/' + foe.also + '.webp' : null,
    deck: opts.party ? [...cardset.deckFor(S.cards, opts.party), ...S.party.filter((id) => !opts.party.includes(id)).flatMap((id) => (S.cards[id] ?? []).filter((inst) => cardset.defOf(inst).who === 'any'))] : cardset.deckFor(S.cards, S.party),
    names: Object.fromEntries(S.party.map((id) => [id, roster[id].name])), face: (id) => face(id),
    practice: opts.practice, auto: host.auto || !!globalThis.__autoFight, guard: (opts.practice || last ? 0 : bondGuard()) + (gift?.guard ?? 0), shortFirst: !!sloth, nerve: rattled ? 0 : undefined,
    haunts: foe.haunts, frozen: foe.frozen, frozenTip: foe.frozenTip,
    stall: !opts.practice && !last && !!S.flags.intro, double: foe.kind === 'boss' && !opts.practice && !last && !!S.flags.intro, gift,
    mind: opts.practice || last ? null : steps(), mindMax: SANITY * 2, room: opts.practice ? 99 : Math.max(0, cardset.tune.cap - chosen()),
    deals: opts.practice || last ? null : cardset.dealsFor(foe), luck: () => S.luck, useLuck: () => { S.luck = Math.max(0, S.luck - 1); keep(); drawMind(); },
    sfx: (n) => sound.sfx(n), linger: last ? 2600 : 1500,
    // Hit hard, the tape shows a few frames of the evening that is still going on without you; a card from further down brings the storm in.
    fx: (kind) => { if (kind === 'aligned') { tape.sun('1101'); sound.sfx('sun'); } else if (kind === 'deep') { tape.lightning(); sound.sfx('shock'); } },
    benign: benign[foe.art] ?? darkset?.benign[foe.art], unease: opts.practice ? 0 : foe.kind === 'boss' ? 0.55 : foe.kind === 'elite' ? 0.3 : 0,
    banner: (won, practice) => (won && !practice && !last && foe.gone) || (practice && pick(stops.practiceCalled)) || pick(stops[(last ? 'infinite' : practice ? 'practice' : '') + (last || practice ? (won ? 'Won' : 'Lost') : won ? 'won' : 'lost')]),
    mode: last ? 'infinite' : '', opening: last ? 'look' : undefined,
    onOpen: last ? (el, s) => infinite.open(el, s, opts.met ?? 0) : foe.stage?.open,
    onDraw: last ? () => infinite.draw() : foe.stage?.draw,
    onClose: last ? () => infinite.close() : foe.stage?.close,
    onTurn: (out) => {
      if (out.move?.dmg && !out.won) sound.strike(foe.sound ?? foe.model);
      if (last && (out.dealt >= 5 || out.taken >= 6)) infinite.clap(0.9);
      foe.stage?.turn?.(out, api);
    },
  }) : await fight({
    controls: host.controls,
    foe, art: last ? blankArt : './assets/isometric/tape/foes/' + foe.art + '.webp', hp: opts.hp ?? (opts.practice ? host.maxHP() : host.hp()), maxHP: host.maxHP(), dice: partyDice(),
    perks: opts.practice ? [] : S.perks, act: 0, rerolls: S.rerolls - sloth, practice: opts.practice, auto: host.auto || !!globalThis.__autoFight,
    guard: opts.practice || last ? 0 : bondGuard(),
    quiet: true, linger: last ? 2600 : 1500,
    banner: (won, practice) => (won && !practice && !last && foe.gone) || pick(stops[(last ? 'infinite' : practice ? 'practice' : '') + (last || practice ? (won ? 'Won' : 'Lost') : won ? 'won' : 'lost')]),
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
  tape.state.meal = 0;
  // A practice fight that says so lets you keep what you bought in it, however it ended.
  if (CARDS && opts.practice && opts.keeps && (result.bought ?? []).length) {
    for (const b of result.bought) S.cards[b.slot === 'found' ? 'shared' : b.slot].push({ id: b.inst.id, up: 0 });
    keep();
    if (!host.auto) toast('KEPT · ' + result.bought.map((b) => cardset.cards[b.inst.id].name).join(' · ') + ' · in your deck from now on', 'good');
  }
  if (CARDS && !opts.practice) {
    // What it put in your pockets stays there. What was used up is gone. Of what you bought, one card stays.
    for (const inst of result.left ?? []) S.cards.shared.push({ id: inst.id, up: 0 });
    for (const inst of result.gone ?? []) for (const list of Object.values(S.cards)) { const k = list.indexOf(inst); if (k >= 0) list.splice(k, 1); }
    // Everything you bought in there is yours now. Whatever it did to your head, it did.
    if (result.won) for (const b of result.bought ?? []) S.cards[b.slot === 'found' ? 'shared' : b.slot].push({ id: b.inst.id, up: 0 });
    if (result.mind != null && !last) mind(result.mind - steps(), foe.name, true);
    keep();
    drawMind();
    if (result.won && (result.bought ?? []).length && !host.auto) toast('KEPT · ' + result.bought.map((b) => cardset.cards[b.inst.id].name).join(' · '), 'good');
    if (result.won && foe.kind === 'boss' && !opts.practice && !last && S.flags.intro) prize('boss');
  }
  // Some of them leave something behind in the room, and the room is still on screen.
  if (result.won && foe.after && !opts.practice) await foe.after(api);
  sound.music(theme());
  busy--;
  return result;
}
export async function afterFight(room, won) {
  if (!won) return;
  if (!CARDS && room.kind === 'boss') return; // after() owns the boss scene and sanity check.
  const r = rooms()[room.id];
  busy++;
  if (r?.won) await scene(typeof r.won === 'function' ? r.won(S, api) : r.won);
  if (room.kind === 'elite') await spark('It left this on the floor.');
  if (CARDS) await offers();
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
const said = (p) => S.inLobby ? S.done['home-' + p.id] : (p.main === false || !!S.done['talk' + S.night + '-' + p.id]) && (!p.say || !!S.done['talk' + S.night + '-' + p.id + '-' + p.key]);
// Something that went wrong outside a fight leaves a card in the deck: one of the ones that can be acted away.
const strays = ['pinkslip', 'lethargy', 'popquiz', 'holdmusic'];
function leaveBad(title) {
  offered.push({ forced: { id: pick(strays), up: 0 }, title });
  if (!busy) run(async () => {});
}
// ---------------------------------------------------------------- what the dark has in it (the card version)
const shadesIn = (id) => (!darkset || tape.state.dayRoom || !S.flags.intro ? [] : (darkset.shades[S.night] ?? []).filter((x) => x.room === id && !S.done['shade-' + x.key] && (!x.when || x.when(S))));
const shadeFigures = (id) => shadesIn(id).flatMap((x) => (typeof x.models === 'function' ? x.models(S) : x.models).map((f, i) => ({
  id: 'shade:' + x.key, model: f.model, at: f.at, turn: f.turn, looks: f.looks ?? false, role: 'shade', clip: 'idle', fallback: false, height: f.height, glow: i === 0,
  pin: i === 0 && !lit(id) ? 'beat-pin dark-only shade-pin' : null, label: x.label, html: '<i></i>',
})));
// The first time you are in the dark with it.
async function shadeSeen(id) {
  for (const x of shadesIn(id)) {
    if (lit(id) || S.seen['shade-' + x.key]) continue;
    S.seen['shade-' + x.key] = true;
    tape.tear('glitch');
    await x.see(api);
    hide();
  }
}
// The light comes on while you are standing in the room.
async function shadeLit(id) {
  for (const x of shadesIn(id)) {
    S.done['shade-' + x.key] = true;
    keep();
    await host.commit();
    // Lit before anybody had looked: there is only the length of one flicker to see it in.
    if (!S.seen['shade-' + x.key] && !x.fights) { await show('', 'As the tube catches, for the length of one flicker, there is something else in the room. Then there is the room.'); await sanity(4, 'one flicker', { quick: true }); continue; }
    await x.light(api);
    hide();
  }
}
export function figures(id) {
  const g = host.game(), r = rooms()[id];
  const list = (tape.state.dayRoom === id ? r?.before : r?.people) ?? [];
  return [...shadeFigures(id), ...list.filter((p) => (!p.when || p.when(S, g)) && !(roster[p.id] && here(p.id) && tape.state.dayRoom !== id)).map((p) => ({
    id: p.id, model: p.model ?? cast[p.id]?.model ?? p.id, at: p.at, turn: p.turn, looks: p.looks ?? true, seated: p.seated, clip: p.clip, lift: p.lift, egg: p.egg, role: p.role,
    fallback: p.fallback ?? false, height: p.height ?? cast[p.id]?.height, screen: cast[p.id]?.screen, sun: p.sun, grow: p.grow, meal: p.meal,
    pin: p.talk === false ? null : 'cast-pin' + (said(p) ? ' spent' : ''), label: 'Talk to ' + (cast[p.id]?.name ?? ''), html: '…',
  }))];
}
export function beats(id) {
  if (!CARDS && (id === 'stairs' || id === 'landing')) {
    const list = [{ id: 'descend', at: [0.32, -0.75, 1.35], label: S.inLobby ? 'Start run' : 'Descend to Night ' + (S.night + 1), icon: 'stairs' }];
    if (id === 'landing') list.push({ id: 'vending', at: [-0.55, -0.76, 1.8], label: 'Restore full HP', icon: 'heal' });
    return list;
  }
  return (rooms()[id]?.beats ?? [])
    .filter(b => !S.done[b.id] && (!b.item || !S.hub.inventory.includes(b.item.id)) &&
      (!b.when || b.when(S, api)) && (b.needs !== 'dark' || !lit(id)))
    .map(b => ({ id: b.id, at: b.at, label: b.label, icon: b.icon, dark: b.needs === 'dark' }));
}
export const fakeDoor = true;
function theme() {
  if (tape.state.dayRoom) return 'day';
  if (S.inLobby || (host?.game()?.current === 'lobby' && S.night >= 2 && !S.flags.left)) return 'camp';
  return 'night';
}
const api = {
  get S() { return S; }, show, scene, ask, check, mind, sanity, challenge, luck, spark, give, perk, bark, toast, keep, lit, card,
  heal: (n) => { host.heal(n); sound.sfx('mend'); }, hurt: (n) => { host.setHP(Math.max(1, host.hp() - n)); sound.sfx('hurt'); }, supply: (n) => host.supply(n), supplies: () => host.supplies(), spend: (n) => host.spend(n),
  // A fight the script starts, not the room: what it does to you still counts.
  fight: async (id, opts = {}) => { if (CARDS) hide(); const r = await battle(foes[id], opts); if (!opts.practice && S.flags.intro) host.setHP(Math.max(1, r.won ? r.hp : 1)); return r; },
  // The forge, going badly: somebody's best face comes out blank.
  // A conversation that leaves a mark (the card version only; the scripts call it as a.keepsake?.()).
  keepsake: CARDS ? (def) => { const { title, ...own } = def; offered.push({ fixed: { own: { kind: 'story', mind: true, ...own }, up: 0 }, title }); } : undefined,
  // A conversation that went wrong (the card version only; scripts call it as a.fallout?.()).
  // card: a bad card of its own, or id: one of the school's; rattled / short: the next fight starts worse; luck: lost.
  cards: CARDS,
  // Something to carry (the team's items: 'aid' is a first-aid kit). It shows beside the supplies, top left.
  item: (key, n = 1) => { const g = host.game(); g.run.inventory[key] = (g.run.inventory[key] || 0) + n; host.commit?.(); },
  // Who in the party has a given voice, by name: for telling the player who a card is for.
  whose: (voice) => roster[S.party.find((p) => roster[p].voice === voice) ?? S.party[0]].name,
  // A comfort that can never fill the bar on its own: it stops one short of whole.
  soothe: (n, why) => { const room = SANITY * 2 - 1 - steps(); if (room > 0) mind(Math.min(n, room), why); else toast('It helps. You were already about as well as this place allows.', 'good'); },
  fallout: CARDS ? ({ card, id, title, rattled, short, luck: lost, why }) => {
    if (card || id) offered.push({ forced: card ? { own: { kind: 'bad', who: 'any', fx: {}, cost: 0, mind: true, ...card }, up: 0 } : { id, up: 0 }, title });
    if (rattled) { S.flags.rattled = true; toast((why ?? 'RATTLED') + ' · no Nerve at the start of the next fight', 'bad'); }
    if (short) { S.flags.sloth = true; toast((why ?? 'OFF BALANCE') + ' · the first hand of the next fight is a card short', 'bad'); }
    if (lost) { S.luck = Math.max(0, S.luck - lost); toast((why ?? 'THAT WAS LUCK') + ' · LUCK −' + lost, 'bad'); drawMind(); }
    sound.sfx('no');
    keep();
  } : undefined,
  ruin: () => {
    if (CARDS) { S.cards.shared.push({ id: 'dread', up: 0 }); keep(); toast('IT FOLLOWED YOU · goes in the deck', 'bad'); sound.sfx('no'); return; }
    const id = pick(S.party), faces = S.dice[id], i = faces.reduce((b, x, k) => (value(whole(x)) > value(whole(faces[b])) ? k : b), 0); const was = faceText(faces[i]); faces[i] = blank(); keep(); toast(roster[id].name.toUpperCase() + ' loses ' + was, 'bad'); sound.sfx('no');
  },
  reveal: (why) => tape.reveal(why), lightning: () => tape.lightning(), tear: (k) => tape.tear(k), wait,
  done: (id) => { S.done[id] = true; keep(); },
  here, voice: hasVoice, has: (knack) => S.utility.includes(knack) || S.party.some((p) => roster[p].knacks.includes(knack)),
  opt: (label, v, extra = {}) => ({ label, note: voices[v].name + (extra.note ? ' · ' + extra.note : ''), off: !hasVoice(v), ...extra }),
  buy: (knack) => { S.utility.push(knack); keep(); toast('[' + knack.toUpperCase() + '] · ' + (CARDS ? 'yours once, in a room that asks for it' : 'a die that always lands that way, once'), 'good'); },
  mend: () => { if (CARDS) { const was = steps(); mind(2, 'something for your nerves'); return steps() > was; } const d = S.sanity.find((x) => x.state === 'cracked'); if (d) { d.state = 'whole'; d.sin = null; keep(); drawMind(); sound.sfx('mindgain'); } return !!d; },
  upgradeSanity: (why) => { if (CARDS) return mind(2, why); const d = S.sanity.filter((x) => x.state !== 'lost').sort((a, b) => a.tier - b.tier)[0]; if (d && d.tier < 3) { d.tier++; keep(); drawMind(); sound.sfx('good'); toast('A SANITY DIE IS NOW TIER ' + d.tier + (why ? '  ·  ' + why : ''), 'good'); } },
  pose: (id, clip, sec) => tape.pose(id, clip, sec), sfx: (n, o) => sound.sfx(n, o), music: (m) => sound.music(m), cry: (id) => sound.cry(id),
  egg: (v) => { tape.egg(v); sound.place({ egg: v }); }, wave: () => { tape.wave(); sound.sfx('shock'); },
  turn: async () => { const sec = tape.turn(); S.flags.clock = tape.state.held; sound.music(null); await wait(sec * 1000 + 150); tape.settle(); sound.music('night'); await host.commit(); },
  redraw: () => host.commit(),
  // The third night. A glance of the ordinary evening; a light that is on or off because the story says so; two people who have each other's backs.
  sun: (pattern) => wait(tape.sun(pattern) * 1000 + 140),
  light: (id, on) => { tape.state.lights[id] = !!on; sound.sfx('switch'); document.documentElement.dataset.power = Object.values(tape.state.lights).some(Boolean) ? 'on' : 'off'; },
  bond, bonded: (x, y) => S.bonds?.[[x, y].sort().join('+')],
  grow: (v) => { tape.state.growth = v; }, eat: (v) => { tape.state.meal = v; }, clock: () => tape.clock(),
  together: (list) => list.find((p) => !S.done['pair3-' + p.id] && p.who.every((id) => here(id))),
  // The breakers: every room you know about comes up at once.
  power: () => { const g = host.game(); for (const id of Object.keys(g.school)) if (g.known(id)) tape.state.lights[id] = true; document.documentElement.dataset.power = 'on'; sound.sfx('switch'); },
};
async function run(fn) {
  if (busy) return;
  busy++;
  try { await fn(api); if (CARDS) { hide(); await offers(); } } finally { busy--; hide(); }
  keep();
  await host.commit();
  await unmade();
}
// Talking to somebody standing in the room.
export const talk = (id) => run(async () => {
  if (S.inLobby) {
    const key = 'home-' + id;
    const fn = S.hub.returns > 1 ? talk3[id] : S.hub.returns ? talk2[id] : null;
    if (!fn && greetings[id]) await show(id, greetings[id]);
    else await (fn ?? cast[id]?.talk)?.(api, S.done[key]);
    S.done[key] = true;
    return;
  }
  if (!CARDS && !S.flags.double && greetings[id]) {
    S.flags.double = true;
    await show('', 'You left ' + cast[id].name + ' in detention. On the camcorder’s little screen, the desk upstairs is still occupied. You lower the camera. Here they are again.');
  }
  const key = 'talk' + S.night + '-' + id, p = cast[id], fn = S.night === 3 ? talk3[id] ?? p?.talk : S.night === 2 ? talk2[id] ?? p?.talk : p?.talk;
  // Somebody met away from Detention Hall says what they would have said there, if they have not yet; after that, what this place has put in their head.
  const g = host.game(), spot = (rooms()[g.current]?.people ?? []).find((x) => x.id === id && x.say && (!x.when || x.when(S, g)));
  if (spot && (spot.main === false || S.done[key] || !fn)) { const k = key + '-' + spot.key; await spot.say(api, !!S.done[k]); S.done[k] = true; return; }
  if (fn) await fn(api, S.done[key]);
  S.done[key] = true;
});
// The monitor only reads the save. In particular, don't commit and rebuild the
// room on exit as we would after picking something up.
async function television() {
  if (busy) return;
  busy++;
  const focus = document.activeElement;
  tape.state.keys = {};
  try {
    const tapes = permanentItems.filter(item => S.hub.inventory.includes(item.id) && recordings.has(item.recording));
    if (!tapes.length) {
      await show('', 'The screen hisses with static. Beneath it sits a VHS player with a narrow black slot. Somebody’s scratched <b>PLAY</b> into the plastic above the button.');
      return;
    }
    const choices = tapes.map(item => ({ label: esc(item.name) }));
    choices.push({ label: 'Cancel' });
    const index = await show('', 'Insert VHS tape', { tag: 'VHS player', choices, cancel: tapes.length });
    hide();
    if (tapes[index]) await tape.playRecording(recordings.get(tapes[index].recording));
  } finally {
    hide();
    busy--;
    focus?.focus({ preventScroll: true });
  }
}

// Something in the room worth a look.
export function touch(id) {
  const room = host.game().current;
  if (!CARDS && id === 'descend' && (room === 'stairs' || room === 'landing')) return descend();
  if (!CARDS && id === 'vending' && room === 'landing') return run(async () => {
    api.heal(host.maxHP());
    toast('FULL HP', 'good');
  });
  if (id === 'fake-door' && CARDS) return run(async () => {
    S.seen['door-' + room] = true;
    await show('', 'A door. It has always been there, between the windows and the corner. You have walked past it for four years.');
    if (Math.random() >= cardset.tune.doorOpens) {
      await show('', 'It is locked. From the other side, something tries the handle too. It is more patient about it than you are.');
      mind(-1, 'the door that is not there');
      await show('smarts', 'There is no door on this wall. There is paint. Somebody drew a door, in the dark, in a colour that only shows in the dark.');
      return;
    }
    sound.sfx('ok');
    const gift = pick([
      { nerve: 4, say: 'It opens. Behind it is the main hallway on a Friday in May, for exactly as long as it takes to breathe in once. You breathe in.', toast: 'NERVE +4 at the start of the next fight' },
      { guard: 8, say: 'It opens. Behind it is a coat cupboard, and in it your coat from second grade, the one with your name in the collar. It fits.', toast: 'GUARD 8 at the start of the next fight' },
      { hand: 1, boost: 3, say: 'It opens. Behind it is the room you are standing in, a few seconds from now. You watch what you are about to do, and how it goes.', toast: 'Next fight: one more card in the first hand, and your first card does 3 more' },
    ]);
    await show('', gift.say);
    await show('', 'Then it is a wall again. You are still holding what you took out of it.');
    S.flags.gift = { nerve: gift.nerve, guard: gift.guard, hand: gift.hand, boost: gift.boost };
    toast('THE DOOR OPENED · ' + gift.toast, 'good');
    keep();
  });
  if (id === 'fake-door') return run(async () => {
    await show('', 'A door. It has always been there, between the windows and the corner. You have walked past it for four years.');
    if (await sanity(4, 'the door that is not there')) await show('smarts', 'There is no door on this wall. There is paint. Somebody drew a door, in the dark, in a colour that only shows in the dark.');
    else await show('', 'It is locked. From the other side, something tries the handle too.');
  });
  if (id.startsWith('shade:')) {
    const x = shadesIn(room).find((y) => 'shade:' + y.key === id);
    if (!x || lit(room)) return;
    // A closer look is had once. After that it only lets you stand there.
    if (S.seen['looked-' + x.key]) return run(() => show('', x.again ?? 'You have been as close to it as you are going to get. It lets you stand there.'));
    // (A look that comes back false was not taken: you may change your mind.)
    return run(async (a) => { if ((await x.look(a)) !== false) { S.seen['looked-' + x.key] = true; keep(); } });
  }
  const b = (rooms()[room]?.beats ?? []).find((x) => x.id === id);
  if (!b) return;
  if (b.television) return television();
  return run(async () => {
    if (b.item) {
      if (S.hub.inventory.includes(b.item.id)) return;
      S.hub.inventory.push(b.item.id);
      keep(); // A reload during the reveal must not award the item twice.
      if (!host.auto) await inspectItem(b.item, { pickup: true });
      return;
    }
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
  if (b) b.innerHTML = '<i>▶</i> ' + (going() ? S.inLobby ? 'CONTINUE · DETENTION' : 'CONTINUE · NIGHT ' + nightWord().toUpperCase() : 'START');
}
function showTitle() {
  tape.state.title = true;
  document.documentElement.classList.add('titled');
  const word = (w) => '<span class="tt-word" data-text="' + w + '">' + [...w].map((c) => '<b>' + c + '</b>').join('') + '</span>';
  titleEl = document.createElement('section');
  titleEl.id = 'tape-title';
  titleEl.innerHTML = '<h1 class="tt-logo" aria-label="Hell Prom">' + word('HELL') + word('PROM') + '</h1>' +
    '<div class="tt-menu"><button type="button" class="tt-start" hidden></button><p class="tt-wake">CLICK OR PRESS ANY KEY</p></div>' +
    '<small class="tt-foot">EXPERIMENT 2 · THREE TAPES · BEST WITH HEADPHONES</small>' +
    // The card version says which copy this is, so a browser showing an old one can be told at a glance.
    (CARDS && cardset?.build ? '<small class="tt-build">MECHANICAL EXPERIMENT 1 (DECKBUILDER) · BUILD ' + cardset.build + '</small>' : '');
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
export async function leaveTitle() {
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
  // The session checkpoint and the live script must describe the same floor
  // even if a reload interrupted a rewind or descent between storage writes.
  if (!CARDS && h.saved?.floorId !== S.floorId) S = h.saved ?? fresh();
  if (!CARDS) {
    S.hub.inventory ??= [];
    // A room move can reach the expedition checkpoint before the dialogue save.
    S.hub.explored = h.saved?.hub?.explored ?? S.hub.explored ?? {};
  }
  if (S.inLobby) {
    Object.assign(tape.state.lights, S.hub.lights);
    document.documentElement.dataset.power = Object.values(S.hub.lights).some(Boolean) ? 'on' : 'off';
  }
  mount();
  // In the card version a room's imaginary door is tried once.
  tape.state.night = { controls: h.controls, roomName, watcher, figures, beats, foeModel, party, hideParty, get fakeDoor() { return CARDS ? !S.seen['door-' + host.game()?.current] : !S.inLobby && host.game()?.current !== 'landing'; }, sunny, sunHeld };

  tape.state.onFlip = (id, on) => {
    const f = rooms()[id]?.flip, mine = id === host.game()?.current && shadesIn(id).length;
    if (busy) return;
    if (S.inLobby) {
      S.hub.lights[id] = on;
      keep();
      return;
    }
    if (f) return run((a) => f(a, on));
    // Something was in here with the light off. Either it goes, or it was waiting for exactly this.
    if (mine) return run(() => (on ? shadeLit(id) : shadeSeen(id)));
    if (CARDS) host.commit();
  };
  if (CARDS) setInterval(lingering, 1000);
  setInterval(glances, 1000);
  // The rare kind of lightning gets a word out of whoever saw it, and asks something of them.
  tape.state.onReveal = (why) => { if (why === 'storm' && !host.crossing?.active && !tape.state.crossing && !busy && !S.inLobby && S.flags.intro) { setTimeout(() => partyBark(barks.reveal), 500); sanity(4, 'what was standing in it', { quick: true }); } };
  if ((CARDS || !h.saved) && ['2', '3'].includes(query.get('night')) && S.night !== +query.get('night')) skipTo(+query.get('night'));
  if (titled) showTitle();
  else if (S.night === 1 && !S.flags.intro) tape.begin('lobby');
  if (S.flags.clock) tape.state.held = S.flags.clock;
  drawMind();
}
function skipTo(n) {
  S = fresh();
  S.night = n;
  if (!CARDS) { S.inLobby = false; S.flags.left = true; }
  S.flags.intro = true;
  S.flags.talia = true;
  S.perks = ['pep', 'nightlight'];
  S.sanity[0].tier = 2;
  // Opened straight at the third night: roughly what two nights leave you with.
  if (n === 3) { S.flags.water = true; S.flags.gym = true; S.perks.push('tripod'); S.sanity[1].tier = 2; S.sparks = 2; S.luck = 4; }
  // And roughly the deck: the two things borrowed, something bought for each of the first three, something left in a pocket.
  if (CARDS) {
    S.cards.shared.push({ id: 'pep', up: 0 }, { id: 'nightlight', up: 0 }, { id: 'mop', up: 0 }, { id: 'pinkslip', up: 0 });
    S.cards.hunter.push({ id: 'crowbar', up: 0 }); S.cards.mirlande.push({ id: 'seatingchart', up: 0 }); S.cards.sofia.push({ id: 'firstaid', up: 0 });
    S.sparks = n === 3 ? 3 : 1;
    if (n === 3) { S.cards.shared.push({ id: 'tripod', up: 0 }, { id: 'dread', up: 0 }); S.cards.shaun.push({ id: 'rally', up: 0 }); S.cards.nidal.push({ id: 'hypothesis', up: 0 }); S.cards.caleb.push({ id: 'lullaby', up: 0 }); S.cards.hunter[0].up = 1; S.cards.sofia[1].up = 1; }
  }
  const want = (query.get('party') ?? '').split(',').filter((id) => roster[id]);
  if (want.length === 3) { S.party = want; S.flags.picked = true; }
  snapshot();
}
export function newRun() {
  if (['2', '3'].includes(query.get('night'))) skipTo(+query.get('night'));
  else { S = fresh(); keep(); }
  if (CARDS) {
    tape.state.lights = {};
    drawMind();
  } else clearStage();
  if (!titled && !S.flags.intro) tape.begin('lobby');
  retitle();
}
function clearStage() {
  tape.settle();
  Object.assign(tape.state, {
    lights: S.inLobby ? { ...S.hub.lights } : {}, poses: {}, keys: {}, spots: null,
    sunHold: false, sunAt: -99, growth: 0, meal: 0, egg: 0, eggAt: null,
  });
  document.documentElement.dataset.power = Object.values(tape.state.lights).some(Boolean) ? 'on' : 'off';
  drawMind();
}

async function descend() {
  if (busy) return;
  busy++;
  try {
    const start = S.inLobby;
    if (start && S.hub.returns && !(await choose())) return;
    if (!start) {
      S.night++;
      api.upgradeSanity('the next night');
      S.luck = Math.max(S.luck, 3);
    }
    S.inLobby = false;
    S.floorId = floorId();
    S.flags.left = true;
    S.flags.at = null;
    S.seen = {};
    clearStage();
    sound.sfx('door');
    await host.begin(wing(), true);
    keep();
  } finally { busy--; }
  await after();
}

async function returnToLobby(won) {
  busy++;
  try {
    if (won) {
      tape.reveal('end');
      await scene(outro3.cleared(S, api));
      await scene(fatalPlayback);
      host.setHP(0);
      tape.tear('loss');
    }
    await scene(outro.dead(S).slice(0, 2));
    tape.rewind();
    sound.sfx('rewind');
    await wait(1100);
    const { hub, flags, party } = S;
    hub.returns++;
    S = fresh();
    S.hub = hub;
    S.flags = { intro: true, katzDown: true, clock: flags.clock, died: hub.returns, at: 'lobby' };
    S.seen = { lobby: true, stairs: true };
    S.homecoming = { won, party, water: !!flags.water };
    clearStage();
    await host.begin('west');
    keep();
  } finally { busy--; }
  await after();
}

// The same detention checkpoint is used whether the opening was played or skipped.
export function completeIntro() {
  Object.assign(S.flags, { intro: true, cardUp: false, turned: true, katzDown: true, at: 'lobby' });
  S.flags.clock ??= tape.state.held;
  S.seen.lobby = true;
  host.setHP(host.maxHP());
  snapshot();
}

let lastRoom = null;
export async function after() {
  if (titled) { sound.music('title'); return; }
  if (busy) return;
  const g = host.game(), run_ = g.run;
  sound.music(theme());
  if (host.crossing?.active && run_.status === 'playing') return;
  if (g.current !== lastRoom) { if (lastRoom && !tape.state.dayRoom) sound.sfx('door'); lastRoom = g.current; }
  if (run_.status !== 'playing') {
    if (!CARDS) return rebirth(run_.status === 'cleared');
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
      // In the card version nothing is given back at the end of a night: health and sanity carry over as they stand.
      S.hpCarry = host.hp();
      S.luck = Math.max(S.luck, 3);
      snapshot();
      for (const k of Object.keys(tape.state.lights)) delete tape.state.lights[k];
      await host.begin(wing());
      host.setHP(Math.max(1, S.hpCarry));
      keep();
      drawMind();
      return host.commit();
    }
    S.flags.over = true;
    keep();
    return host.commit();
  }
  if (!S.flags.intro) {
    busy++;
    await intro(api);
    completeIntro();
    busy--;
    return host.commit();
  }
  if (S.inLobby) {
    if (S.homecoming) {
      const { won, party, water } = S.homecoming, count = S.hub.returns;
      busy++;
      try {
        await scene(outro.dead({ flags: { died: count - 1 } }).slice(2));
        await scene(returnScene(count, won, party));
        await scene(meeting(count, water, tape.clock()));
        delete S.homecoming;
        keep();
      } finally { busy--; }
    }
    return arrive(g);
  }
  if (!CARDS && g.w.cleared.includes('bell') && !S.done['boss-' + S.night]) {
    busy++;
    try {
      tape.reveal('end');
      await scene((S.night === 1 ? outro : outro2).cleared(S, api));
      S.done['boss-' + S.night] = true;
      keep();
    } finally { busy--; }
    if (await unmade()) return;
  }
  if (CARDS && S.night >= 2 && !S.flags.camp) {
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
  if (host.game() === g) await entrance(g);
}
// Leaving Detention Hall on the second night: say who is going.
export async function leave() {
  if (!CARDS || S.night < 2 || S.flags.left) return true;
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
    el.innerHTML = '<div class="pick"><h2>WHO GOES</h2><p>Three of you. The rest hold the room. Who you send decides which voices you hear, ' + (CARDS ? 'whose cards are in the deck' : 'what you can roll') + ', and who says what to whom out there.</p><div class="p-row">' +
      Object.entries(roster).map(([id, r]) => '<button type="button" class="p-one' + (going.has(id) ? ' in' : '') + '" data-id="' + id + '"><img alt="" src="' + face(id) + '"><b>' + r.name.toUpperCase() + '</b><i class="v-' + r.voice + '">' + voices[r.voice].name + '</i>' +
        (CARDS ? '<span class="brings">' + S.cards[id].map((x) => '<span class="' + (cardset.isBad(x) || cardset.defOf(x).bag ? 'bag' : '') + '" title="' + esc(cardset.actText(x).replace(/<[^>]+>/g, '')) + '">' + esc(cardset.defOf(x).name) + (x.up ? ' ' + '✦'.repeat(x.up) : '') + '</span>').join('') + '</span>'
          : '<span class="faces">' + S.dice[id].map((x) => '<span class="die k-' + (isBlank(whole(x)) ? 'blank' : 'on') + '" title="' + esc(faceText(x)) + '">' + faceHTML(x) + '</span>').join('') + '</span>') + '<small>' + r.knacks.map((k) => '[' + k + ']').join(' ') + '</small></button>').join('') +
      '</div><div class="c-go"><button type="button" data-go="stay">Not yet.</button><button type="button" data-go="go"' + (going.size === 3 ? '' : ' disabled') + '>' + (going.size === 3 ? (CARDS ? 'Open the door.' : 'Start run') : 'Pick three (' + going.size + ')') + '</button></div></div>';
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
// Standing about in a dark room is asked about too (the card version): every so often, and oftener with company. Three times a room at most.
let stayed = 0, asked = 0;
function lingering() {
  const g = host?.game();
  if (!g || busy || g.fighting || g.run?.status !== 'playing' || tape.state.dayRoom || !S.flags.intro || g.current === 'lobby' || lit(g.current) || document.hidden) { return; }
  const every = cardset.tune.darkEvery;
  if (++stayed < every) return;
  stayed = 0;
  if (asked >= cardset.tune.darkAsks || Math.random() >= (shadesIn(g.current).length ? cardset.tune.darkRiskWatched : cardset.tune.darkRisk)) return;
  asked++;
  sanity(4, shadesIn(g.current).length ? 'not being alone in here' : 'how long you have been in the dark', { quick: true }).then((ok) => { if (!ok) partyBark(barks.dark); });
}
// Walking into a room for the first time, and walking into any room in the dark.
async function arrive(g) {
  const id = g.current, r = rooms()[id], again = !!r?.replay?.(S) && !!S.seen[id] && S.flags.at === id;
  if (S.flags.at === id && !again) return;
  S.flags.at = id;
  if (!S.inLobby) shuffle(id, g);
  keep();
  busy++;
  if (r?.enter && (!S.seen[id] || r.replay?.(S))) { S.seen[id] = true; await scene(typeof r.enter === 'function' ? r.enter(S, api) : r.enter); }
  // The dark asks a small question of you every time.
  if (!g.encounter.fixed && !lit(id) && id !== 'lobby' && Math.random() < 0.6) { if (!(await sanity(4, 'the dark in here', { quick: true }))) partyBark(barks.dark); }
  if (CARDS) { stayed = 0; asked = 0; await shadeSeen(id); }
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
  let n = 0;
  if (CARDS && options.length === 1) { await show('', (rooms()[g.current]?.choice ?? 'There is one thing here worth having.') + '<br><small>' + esc(options[0].c.label) + ' · ' + gain(options[0].c.effects) + '</small>'); hide(); }
  else n = await ask('', rooms()[g.current]?.choice ?? 'There is something here to decide.', options.map(({ c }) => ({ label: c.label, note: gain(c.effects) })));
  busy--;
  await host.play({ type: 'resolve', choice: options[n].i });
}
export const nightWord = () => ['', 'one', 'two', 'three'][S.night] ?? '';
export const wingName = (fallback) => (S.night === 3 ? 'Front Office' : fallback);
globalThis.__night = { after, isBusy, darkset, get titled() { return titled; }, leaveTitle, get S() { return S; }, mind, sanity, challenge, spark, check, talk, touch, bark, api, showDice, roster, rebirth, unmade, shuffle };
