// Shared look-and-feel for SCHOOL DRAFT 1: how a die face is drawn and
// described, the hover notes, and the small prom-night effects.
import { isBlank, whole, primary, canUpgrade, maxUp } from './riso-dice.mjs';

const taped = globalThis.document?.documentElement.dataset.look === 'tape';
const dir = taped ? './assets/isometric/tape/dice/' : './assets/isometric/riso/dice/';
export const icon = (k, cls = '') => '<img class="ico ' + cls + '" src="' + dir + k + '.webp" alt="" draggable="false">';
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// The pictures on a face, in the order they resolve.
export function parts(face) {
  const x = whole(face), out = [];
  if (x.encore) out.push(['encore', x.encore > 1 ? '+' + (x.encore - 1) : '×2']);
  if (x.hit) out.push([x.pierce ? 'pierce' : 'hit', x.hit]);
  for (const k of ['guard', 'mend', 'daze', 'burn', 'thorn', 'expose']) if (x[k]) out.push([k, x[k]]);
  return out;
}
export function faceHTML(face) {
  const x = whole(face);
  if (isBlank(x)) return '<span class="pips n0"><span class="pip blank">—</span></span>';
  const list = parts(x);
  return '<span class="pips n' + list.length + '">' + list.map(([k, n]) => '<span class="pip ' + k + '">' + icon(k) + '<b>' + n + '</b></span>').join('') + '</span>' +
    (x.name ? '<small>' + esc(x.name) + '</small>' : '') + (x.up ? '<i class="ups" aria-hidden="true">' + '✦'.repeat(x.up) + '</i>' : '') +
    (x.self ? '<i class="cost" aria-hidden="true">−' + x.self + '</i>' : '');
}
const words = { hit: 'damage', pierce: 'damage through guard', guard: 'guard', mend: 'heal', daze: 'daze', burn: 'slow burn', thorn: 'thorns', expose: 'swoon' };
export function faceText(face) {
  const x = whole(face);
  if (isBlank(x)) return 'Blank';
  return (x.name ? x.name + ': ' : '') + parts(x).map(([k, n]) => (k === 'encore' ? 'plays your best other die again' + (x.encore > 1 ? ' with ' + n : '') : n + ' ' + words[k])).join(', ') +
    (x.self ? ', costs you ' + x.self + ' HP' : '');
}

// Hover notes. Written by somebody on the prom committee with a clipboard.
const titles = { hit: 'Swipe', pierce: 'Heartbreaker', guard: 'Guard', mend: 'Mend', daze: 'Daze', burn: 'Slow Burn', thorn: 'Thorns', expose: 'Swoon', encore: 'Encore', blank: 'Blank' };
const notes = {
  hit: (n) => 'Deal <b>' + n + '</b> damage. Lipstick first, then the sword. Their guard soaks it up before their health does.',
  pierce: (n) => 'Deal <b>' + n + '</b> damage straight through guard. No armour has ever helped with this.',
  guard: (n) => 'Block <b>' + n + '</b> of whatever is coming at you this turn. It does not keep. The chaperones clear it away afterwards.',
  mend: (n) => 'Get <b>' + n + '</b> health back. The heart is on fire and wrapped in thorns and is, on balance, fine.',
  daze: (n) => 'Take <b>' + n + '</b> off their next attack. They saw something sparkly.',
  burn: (n) => 'They take <b>' + n + '</b> at the end of this turn, then one less each turn until it goes out. Ignores guard, and burns stack. Some feelings take a while.',
  thorn: (n) => 'If they attack you this turn, they take <b>' + n + '</b> for their trouble. Corsages have pins for a reason.',
  expose: (n) => 'Next turn, every one of your damage faces hits <b>' + n + '</b> harder. They are still thinking about it.',
  encore: (n) => 'Plays your best other die a second time this turn' + (n === '×2' ? '' : ', with <b>' + n + '</b> on top') + '. Does nothing alone, like most people at a dance.',
};
// Experiment 2 keeps the rules and changes the voice: no prom committee here,
// only what GUTS, SMARTS and CHARM would say about each face.
if (taped) {
  Object.assign(titles, { hit: 'Swing', pierce: 'Where It Is Thin', guard: 'Brace', mend: 'Patch Up', daze: 'Distract', burn: 'Hex', thorn: 'Barbed', expose: 'Read It', encore: 'Again' });
  Object.assign(words, { expose: 'opening' });
  Object.assign(notes, {
    hit: (n) => 'Deal <b>' + n + '</b> damage. GUTS has one idea and this is it. Their guard soaks it up before their health does.',
    pierce: (n) => 'Deal <b>' + n + '</b> damage straight through guard. You found the place where it is thinnest.',
    guard: (n) => 'Block <b>' + n + '</b> of whatever is coming at you this turn. It does not keep. Nothing in this building keeps.',
    mend: (n) => 'Get <b>' + n + '</b> health back. Athletic tape, a juice box, somebody saying your name like it still means you.',
    daze: (n) => 'Take <b>' + n + '</b> off their next attack. You gave it something else to look at.',
    burn: (n) => 'They take <b>' + n + '</b> at the end of this turn, then one less each turn until it goes out. Ignores guard, and it stacks. Spite keeps.',
    thorn: (n) => 'If they attack you this turn, they take <b>' + n + '</b> for it.',
    expose: (n) => 'Next turn, every one of your damage faces hits <b>' + n + '</b> harder. You have seen how it is put together.',
    encore: (n) => 'Plays your best other die a second time this turn' + (n === '×2' ? '' : ', with <b>' + n + '</b> on top') + '. Does nothing on its own.',
  });
}
export const noteFor = (k, n) => '<b class="tip-title">' + icon(k) + titles[k] + (k === 'encore' ? '' : ' ' + n) + '</b>' + notes[k](n);
export function faceTip(face, die) {
  const x = whole(face);
  if (isBlank(x)) return '<b class="tip-title">Blank</b>' + (taped ? 'Nothing. You froze. A Spark turns it into a 2.' : 'Nothing happens. Everybody has had a date like this. A Spark turns it into a 2.');
  const list = parts(x);
  const head = x.name ? '<b class="tip-title">' + icon(list[0][0]) + esc(x.name) + '</b>' : '';
  const body = list.map(([k, n]) => (x.name ? '<span class="tip-row">' + icon(k) + '<span>' + notes[k](n) + '</span></span>' : noteFor(k, n))).join('');
  const who = x.from ? '<i class="tip-foot">A gift. It lasts the night.</i>' : '';
  const ups = x.up ? '<i class="tip-foot">Raised ' + (x.up === 1 ? 'once' : x.up === 2 ? 'twice' : 'three times') + (canUpgrade(x) ? '' : '. That is as far as it goes') + '.</i>' : '';
  const cost = x.self ? '<span class="tip-row"><span>Costs you <b>' + x.self + '</b> health. Worth it, according to the person who gave it to you.</span></span>' : '';
  return head + body + cost + who + ups + (die ? '<i class="tip-foot">' + die.name + ' die</i>' : '');
}
export const tips = {
  ...{},
  spark: '<b class="tip-title">' + icon('spark') + 'Spark</b>Adds 1 to any one face of any die, up to ' + maxUp + ' times a face. ' + (taped ? 'Found in vents, bought over counters, left on the floor by things that have come apart.' : 'Earned from people who like you, bells you have silenced, and the occasional miracle. Sparks last the night.'),
  supplies: '<b class="tip-title">' + icon('ticket') + 'Supplies</b>Whatever you have pocketed tonight. The dice screen takes them in trade: a few for a +1, fewer to turn a face into something plainer.',
  reroll: '<b class="tip-title">' + icon('ball') + 'Reroll</b>Throws every die you have not locked. You get five for the whole fight, not five a turn, and they do not come back. More can be bought on the dice screen, at a price that will make you think about it.',
  foeVeil: (n) => '<b class="tip-title">Hidden ' + n + '</b>You cannot see its next move. Do <b>' + n + '</b> more damage and you can.',
  commit: '<b class="tip-title">Commit</b>Plays the three faces showing, in one go. Then it is their turn. Nobody will tell you how it comes out beforehand.' + (taped ? '' : ' That is what the dance is for.'),
  lock: 'Click a die to lock it. Locked dice sit out the next reroll.',
  foeGuard: (n) => '<b class="tip-title">' + icon('guard') + 'Their guard ' + n + '</b>Your damage chews through this first. ' + (taped ? 'Some faces go around it.' : 'Heartbreakers and slow burns go around it.'),
  foeBurn: (n) => '<b class="tip-title">' + icon('burn') + 'Smouldering ' + n + '</b>Takes <b>' + n + '</b> at the end of your turn, then one less each turn after.',
  foeSwoon: (n) => '<b class="tip-title">' + icon('expose') + (taped ? 'Read ' : 'Swooning ') + n + '</b>Each of your damage faces hits <b>' + n + '</b> harder this turn.',
  banked: (g, d) => '<b class="tip-title">Cover</b>A friend left you ' + [g && g + ' guard', d && d + ' daze'].filter(Boolean).join(' and ') + ' for this turn.',
};

// One floating note for anything carrying data-tip.
let note;
function place(el) {
  const html = el.dataset.tip;
  if (!html) return hide();
  note.innerHTML = html;
  note.hidden = false;
  const r = el.getBoundingClientRect(), w = note.offsetWidth, h = note.offsetHeight;
  const x = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2));
  const above = r.top - h - 12;
  note.style.left = x + 'px';
  note.style.top = (above > 8 ? above : Math.min(innerHeight - h - 8, r.bottom + 12)) + 'px';
  note.dataset.side = above > 8 ? 'above' : 'below';
}
const hide = () => { if (note) note.hidden = true; };
export function setupTips() {
  if (note) return;
  note = document.createElement('div');
  note.id = 'riso-tip';
  note.hidden = true;
  note.setAttribute('role', 'tooltip');
  document.body.append(note);
  const over = (e) => { const el = e.target.closest?.('[data-tip]'); if (el) place(el); else hide(); };
  document.addEventListener('pointerover', over);
  document.addEventListener('focusin', over);
  document.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') hide(); });
  document.addEventListener('focusout', hide);
  document.addEventListener('click', hide, true);
  addEventListener('scroll', hide, true);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
}
export const tipAttr = (html) => ' data-tip="' + esc(html) + '"';

// Small effects: hearts, sparks, confetti and halftone dots, thrown from a
// point on screen. All of it is skipped for people who ask for less motion.
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let layer;
const glyphs = { hearts: ['♥'], sparks: ['✦', '✧', '✦'], confetti: [''], dots: [''], thorns: ['✶'], zap: ['ϟ'], tears: ['♡'], burn: ['▲'] };
const inks = { hearts: ['#e64166', '#f7b7c2'], sparks: ['#f1b337', '#f9e3b5'], confetti: ['#e64166', '#f1b337', '#0f9088', '#56255a', '#67a57a', '#e77e3b'],
  dots: ['#e64166', '#f1b337', '#0f9088'], thorns: ['#3f7460', '#67a57a'], zap: ['#e77e3b', '#f1b337'], tears: ['#a9d8cf', '#56255a'], burn: ['#e77e3b', '#56255a'] };
function centre(at) {
  if (at?.getBoundingClientRect) { const r = at.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }
  return [at?.x ?? innerWidth / 2, at?.y ?? innerHeight / 2];
}
export function burst(at, kind = 'sparks', count = 12, opts = {}) {
  if (still() || globalThis.__fast) return;
  layer ??= document.body.appendChild(Object.assign(document.createElement('div'), { id: 'riso-fx' }));
  const [x, y] = centre(at);
  const spread = opts.spread ?? 150, lift = opts.lift ?? 40;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('i');
    const a = (opts.up ? -Math.PI / 2 + (Math.random() - 0.5) * 1.5 : Math.random() * Math.PI * 2), d = spread * (0.35 + Math.random() * 0.65);
    p.className = 'fx ' + kind;
    p.textContent = glyphs[kind][i % glyphs[kind].length];
    p.style.cssText = 'left:' + x + 'px;top:' + y + 'px;--dx:' + Math.cos(a) * d + 'px;--dy:' + (Math.sin(a) * d - lift) + 'px;--rot:' + (Math.random() * 540 - 270) + 'deg;' +
      '--ink:' + inks[kind][i % inks[kind].length] + ';--size:' + (opts.size ?? 1) * (0.7 + Math.random() * 0.8) + ';animation-duration:' + (opts.ms ?? 700) * (0.7 + Math.random() * 0.6) + 'ms;animation-delay:' + Math.random() * (opts.stagger ?? 60) + 'ms';
    p.onanimationend = () => p.remove();
    layer.append(p);
  }
}
// Confetti from the rafters.
export function rain(kind = 'confetti', count = 46) {
  if (still() || globalThis.__fast) return;
  layer ??= document.body.appendChild(Object.assign(document.createElement('div'), { id: 'riso-fx' }));
  for (let i = 0; i < count; i++) {
    const p = document.createElement('i');
    p.className = 'fx fall ' + kind;
    p.textContent = glyphs[kind][i % glyphs[kind].length];
    p.style.cssText = 'left:' + Math.random() * 100 + 'vw;top:-4vh;--dx:' + (Math.random() * 160 - 80) + 'px;--dy:' + (60 + Math.random() * 50) + 'vh;--rot:' + (Math.random() * 900 - 450) + 'deg;' +
      '--ink:' + inks[kind][i % inks[kind].length] + ';--size:' + (0.7 + Math.random() * 0.9) + ';animation-duration:' + (1100 + Math.random() * 900) + 'ms;animation-delay:' + Math.random() * 500 + 'ms';
    p.onanimationend = () => p.remove();
    layer.append(p);
  }
}
// A word that lifts off something and fades: “+1 ✦”, “−4”.
export function lift(at, text, cls = '') {
  if (globalThis.__fast) return;
  layer ??= document.body.appendChild(Object.assign(document.createElement('div'), { id: 'riso-fx' }));
  const [x, y] = centre(at);
  const p = document.createElement('b');
  p.className = 'fx-word ' + cls;
  p.textContent = text;
  p.style.cssText = 'left:' + x + 'px;top:' + y + 'px';
  p.onanimationend = () => p.remove();
  layer.append(p);
  if (still()) setTimeout(() => p.remove(), 900);
}
export { primary };
