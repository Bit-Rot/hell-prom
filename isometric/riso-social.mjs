// Conversation scenes, relationships, dice loadout and the yearbook for
// SCHOOL DRAFT 1. State lives beside the expedition save and resets with it.
import { cast } from './riso-cast.mjs';
import { starterDice, graft, isBlank } from './riso-dice.mjs';
import { fight, faceHTML, faceText } from './riso-battle.mjs';

const key = 'hell-prom.experiments.riso-1.social.v2';
const fresh = () => ({ bonds: {}, dice: starterDice(), perks: [], gifts: [], seenIntro: false });
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    return saved?.dice ? { ...fresh(), ...saved } : fresh();
  } catch { return fresh(); }
}
let state = load();
const keep = () => localStorage.setItem(key, JSON.stringify(state));
export const bond = (id) => state.bonds[id]?.state || 'new';
export const loadout = () => ({ dice: state.dice, perks: state.perks });
export function reset() { state = fresh(); keep(); }

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const rich = (s) => esc(s).replace(/\*(.+?)\*/g, '<em>$1</em>');
const self = { name: 'You', title: '', romance: false };
const who_ = (id) => (id === 'self' ? self : cast[id]);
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

// host: { hp(), maxHP(), setHP(n), heal(n), supply(n), act(), commit(), auto } from main.mjs
export function setup(api) { host = api; mount(); }

function give(id) {
  const gift = cast[id].gift;
  if (!gift || state.gifts.includes(id)) return null;
  state.gifts.push(id);
  if (gift.face) graft(state.dice, gift.die, { ...gift.face, from: id });
  if (gift.perk) state.perks.push(gift.perk);
  return gift.text;
}

// Any fight in the game runs through here so perks apply everywhere.
export async function battle(foe, artFile, act) {
  const result = await fight({ foe, art: artFile, hp: host.hp(), maxHP: host.maxHP(), dice: state.dice, perks: state.perks, act, auto: host.auto });
  if (result.won && state.perks.includes('gauze')) result.hp = Math.min(host.maxHP(), result.hp + 2);
  return result;
}

export async function talk(id) {
  const who = cast[id];
  if (!who || !host) return;
  mount();
  stage(true);
  const now = bond(id);
  try {
    if (now !== 'new') {
      const [mood, line] = who.again?.[now] ?? ['neutral', 'Go on. Prom won’t survive itself.'];
      if (now === 'fought') {
        const pick = await show(id, mood, line, ['I’m sorry. Can we start over?', 'Leave it.']);
        if (pick === 0) {
          state.bonds[id] = { state: 'new', met: true };
          keep();
          await show(id, 'neutral', '…Fine. From the top. Pretend you just walked in.', ['Walk in again']);
        }
      } else await show(id, mood, line, [who.romance ? 'See you at the dance' : 'Thanks']);
      return;
    }
    state.bonds[id] = { state: 'new', met: true };
    keep();
    let score = 0;
    // First meeting: the whole figure, then the close-up for the conversation.
    await reveal(id);
    await show(id, who.intro[0], who.intro[1], ['…'], who.romance ? 0 : null);
    for (const round of who.rounds) {
      const pick = await show(id, round.mood, round.prompt, round.options.map((o) => o.say), who.romance ? score : null);
      const o = round.options[pick];
      score += o.d;
      if (o.effect?.heal) host.heal(o.effect.heal);
      if (o.effect?.supplies) host.supply(o.effect.supplies);
      const gain = o.effect ? '  ·  ' + (o.effect.heal ? '+' + o.effect.heal + ' HP' : '+' + o.effect.supplies + ' supplies') : '';
      await show(id, o.mood, o.reply, ['Continue' + gain], who.romance ? score : null);
    }
    if (!who.romance) state.bonds[id] = { state: 'friend', met: true };
    else {
      const end = score >= 4 ? 'date' : score <= -2 ? 'fight' : 'friend';
      const [mood, line] = who.endings[end];
      if (end === 'fight') {
        await show(id, mood, line, ['Fight!'], score);
        stage(false);
        const foe = { name: who.name, blurb: 'You said the wrong thing. Several times.', ...who.foe };
        const result = await battle(foe, art(id, 'angry'), host.act());
        host.setHP(Math.max(1, result.hp));
        if (result.won) host.supply(2);
        state.bonds[id] = { state: 'fought', met: true, score };
        stage(true);
        await show(id, 'sulk', result.won ? 'Ow. Fine. You win. Go away. …Not far.' : 'That’s what I thought. Somebody get this one to the nurse.',
          [result.won ? 'Walk it off  ·  +2 supplies' : 'Limp away  ·  1 HP']);
      } else if (end === 'date') {
        const perfect = score >= 6;
        const gift = perfect ? give(id) : null;
        await show(id, mood, line, ['It’s a date  ·  +4 HP  ·  +2 supplies'], 6);
        host.heal(4);
        host.supply(2);
        state.bonds[id] = { state: 'date', met: true, score, gift: !!gift };
        if (gift) await show(id, 'happy', 'Here. Take this. Don’t make it weird.', ['Gift  ·  ' + gift], 6);
      } else {
        await show(id, mood, line, ['Friends  ·  +1 supply'], score);
        host.supply(1);
        state.bonds[id] = { state: 'friend', met: true, score };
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
  self.title = room;
  stage(true);
  try {
    return await show('self', 'neutral', text, options);
  } finally {
    stage(false);
  }
}
export async function welcome() {
  if (state.seenIntro) return;
  state.seenIntro = true;
  keep();
  await event('Enrolment', 'On the day of the big dance, the school was swallowed whole by forces the district has classified as “supernatural, pending review.” That was in 1996. The dance is still going. You signed one form at the door, and you are now a senior.',
    ['Find a date, or at least survive']);
  await event('How tonight works', 'Rooms with something hostile in them are settled with dice: roll three, lock what you like, reroll twice, commit. People with a heart over their head can be talked to. Talk well and they may help. Talk badly and it’s dice again.',
    ['Got it']);
}

const status = { new: 'Just met', friend: 'Friend', date: 'Prom date', fought: 'On the outs' };
export function yearbook() {
  mount();
  const met = Object.entries(cast).filter(([id]) => state.bonds[id]?.met);
  const unmet = Object.keys(cast).length - met.length;
  const perkText = { gauze: 'First Aid: heal 2 after every fight you win.', sparehand: 'Spare Hand: one extra reroll on the first turn.',
    nightlight: 'Night Light: start every fight with 3 guard.', pep: 'Pep Rally: first-turn hits deal 2 extra.', signed: 'Signed by Hue. Purely decorative.' };
  book.innerHTML = '<div class="book"><button type="button" class="close" aria-label="Close yearbook">×</button>' +
    '<h2>Yearbook</h2><p class="book-sub">Class of ’96 · still enrolled</p>' +
    '<section class="book-dice"><h3>Your dice</h3><div class="book-row">' + state.dice.map((d) =>
      '<div class="book-die ' + d.id + '"><b>' + d.name + '</b><div class="faces">' + d.faces.map((x) =>
        '<span class="face' + (x.from ? ' gifted' : '') + (isBlank(x) ? ' empty' : '') + '" title="' + esc(faceText(x)) + '">' + faceHTML(x) + '</span>').join('') + '</div></div>').join('') + '</div>' +
    (state.perks.length ? '<ul class="perks">' + state.perks.map((p) => '<li>' + perkText[p] + '</li>').join('') + '</ul>' : '<p class="book-hint">No gifts yet. A perfect conversation can earn one.</p>') + '</section>' +
    '<section><h3>People you’ve met</h3>' + (met.length ? '<div class="book-grid">' + met.map(([id, who]) => {
      const b = state.bonds[id];
      const hearts = who.romance ? Math.max(0, Math.min(3, Math.round((b.score ?? 0) / 2))) : 0;
      return '<article class="book-card ' + b.state + '"><img src="' + art(id, b.state === 'fought' ? 'sulk' : b.state === 'date' ? 'happy' : 'neutral') + '" alt="">' +
        '<div><h4>' + who.name + '</h4><p class="role">' + who.title + '</p>' +
        '<p class="status"><span>' + status[b.state] + '</span>' + (who.romance ? ' <i>' + '♥'.repeat(hearts) + '♡'.repeat(3 - hearts) + '</i>' : '') + '</p>' +
        '<p>' + who.bio + '</p>' +
        (who.romance && b.state !== 'new' ? '<p class="note"><b>Warms to:</b> ' + who.likes + '<br><b>Bristles at:</b> ' + who.dislikes + '</p>' : '') +
        (b.gift ? '<p class="note gift"><b>Gift:</b> ' + who.gift.text + '</p>' : '') + '</div></article>';
    }).join('') + '</div>' : '<p class="book-hint">Nobody yet. Look for the pink markers.</p>') +
    (unmet ? '<p class="book-hint">' + unmet + ' more ' + (unmet === 1 ? 'person' : 'people') + ' somewhere in the school.</p>' : '') + '</section></div>';
  book.hidden = false;
  book.querySelector('.close').focus();
}
