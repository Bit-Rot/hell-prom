// The dice screen for SCHOOL DRAFT 1. Three dice on a cutting mat; click one
// and it unfolds into its six faces. Sparks and supplies are spent here, and
// a face somebody gives you is put where you choose.
import { whole, isBlank, isRare, kindOf, canUpgrade, upgraded, remade, plain, weakest, bestUpgrade, baseRerolls } from './riso-dice.mjs';
import { faceHTML, faceText, faceTip, tips, tipAttr, icon, esc, burst, lift, setupTips } from './riso-ui.mjs';

// net cell for face 0..5: top, left, centre, right, below, bottom.
const cells = ['top', 'left', 'centre', 'right', 'below', 'bottom'];
// A reroll for keeps costs about half of what a thorough night turns up.
export const prices = { up: (bought) => 6 + 4 * bought, change: 4, reroll: 80, rerollCap: 3 };
const plainNames = { hit: 'Swipe', guard: 'Guard', mend: 'Mend', daze: 'Daze' };

let api, root, button, view = null;
const run = () => api.run();
const $ = (q) => root.querySelector(q);

function cubeHTML(die, big, marks = {}) {
  const cell = (i) => {
    const x = whole(die.faces[i]);
    const cls = 'cf ' + cells[i] + ' k-' + kindOf(x) + (x.up ? ' raised' : '') + (isRare(x) ? ' rare' : '') + (isBlank(x) ? ' empty' : '') +
      (marks.sel === i ? ' sel' : '') + (marks.hint === i ? ' hint' : '');
    return big
      ? '<button type="button" class="' + cls + '" data-f="' + i + '" aria-label="' + esc(cells[i] + ' face: ' + faceText(x)) + '"' + tipAttr(faceTip(x)) + '>' + faceHTML(x) + '</button>'
      : '<span class="' + cls + '">' + faceHTML(x) + '</span>';
  };
  return '<div class="cube ' + die.id + (big ? ' big' : '') + '">' + cell(2) + cell(0) + cell(1) + cell(3) +
    '<div class="hinge">' + cell(4) + '<div class="hinge2">' + cell(5) + '</div></div>' +
    (big ? '<i class="reg r1"></i><i class="reg r2"></i><i class="reg r3"></i><i class="reg r4"></i><i class="fold f1"></i><i class="fold f2"></i>' : '') + '</div>';
}

function mount() {
  if (root) return;
  setupTips();
  root = document.createElement('section');
  root.id = 'loadout';
  root.hidden = true;
  root.setAttribute('aria-label', 'Your dice');
  root.innerHTML = '<div class="lo-sheet"><button type="button" class="close" aria-label="Close the dice screen">×</button>' +
    '<header><div><h2>Your dice</h2><p class="lo-sub"></p></div><div class="lo-purse"></div></header>' +
    '<div class="lo-banner" hidden><img alt=""><p></p></div>' +
    '<div class="lo-table"><div class="lo-tray" role="group" aria-label="Choose a die to unfold"></div><div class="lo-mat"><div class="lo-net"></div></div><aside class="lo-inspect" aria-live="polite"></aside></div>' +
    '<footer class="lo-key"><span><i class="key plain"></i>Plain face</span><span><i class="key raised"></i>Raised with a Spark <b>✦</b></span><span><i class="key rare"></i>Rare: only people give these</span><button type="button" class="lo-buy-reroll"></button><button type="button" class="lo-done">Done</button></footer></div>';
  button = document.createElement('button');
  button.type = 'button';
  button.id = 'dice-open';
  button.onclick = () => open();
  button.dataset.tip = '<b class="tip-title">Your dice</b>Three dice, six faces each. Open them up, see what is on them, and spend Sparks and supplies making them better.';
  document.body.append(root, button);
  root.addEventListener('click', click);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && view && !view.place) close(); });
  badge();
}
export function badge() {
  if (!button) return;
  const n = run().sparks || 0;
  button.innerHTML = '<span class="mini" aria-hidden="true"><i></i><i></i><i></i></span> Dice' + (n ? ' <b class="count">' + icon('spark') + n + '</b>' : '');
  button.classList.toggle('ready', n > 0);
  button.setAttribute('aria-label', 'Your dice' + (n ? ', ' + n + (n === 1 ? ' Spark' : ' Sparks') + ' to spend' : ''));
}
export function setup(host) { api = host; mount(); }
export const showing = () => !!view;

function purse() {
  const r = run();
  $('.lo-purse').innerHTML =
    '<span class="coin sparks' + (r.sparks ? ' has' : '') + '"' + tipAttr(tips.spark) + ' tabindex="0">' + icon('spark') + '<b>' + (r.sparks || 0) + '</b> ' + (r.sparks === 1 ? 'Spark' : 'Sparks') + '</span>' +
    '<span class="coin"' + tipAttr(tips.supplies) + ' tabindex="0">' + icon('ticket') + '<b>' + api.supplies() + '</b> supplies</span>' +
    '<span class="coin"' + tipAttr(tips.reroll) + ' tabindex="0">' + icon('ball') + '<b>' + (baseRerolls + api.rerolls()) + '</b> rerolls a fight</span>';
  const buy = $('.lo-buy-reroll'), full = api.rerolls() >= prices.rerollCap, have = api.supplies();
  buy.innerHTML = icon('ball') + (full ? 'No more rerolls for sale' : '+1 reroll, for good · ' + prices.reroll + ' supplies');
  buy.disabled = full || have < prices.reroll;
  buy.dataset.tip = '<b class="tip-title">' + icon('ball') + 'A reroll, for good</b>One more reroll in every fight, tonight and every night after. It costs about half of everything a careful student finds in a night, so it is that or a good many +1s. ' +
    (full ? 'The committee has sold you all it is willing to.' : have < prices.reroll ? 'You have <b>' + have + '</b> of the <b>' + prices.reroll + '</b>.' : 'You can afford it. Whether you should is your business.');
}
function tray() {
  $('.lo-tray').innerHTML = run().dice.map((die, d) =>
    '<button type="button" class="lo-die ' + die.id + (view.die === d ? ' on' : '') + '" data-d="' + d + '" aria-pressed="' + (view.die === d) + '" aria-label="' + die.name + ' die' + (view.die === d ? ', unfolded' : ', click to unfold') + '">' +
    cubeHTML(die, false) + '<em>' + die.name + '</em></button>').join('');
}
function net(animate) {
  const box = $('.lo-net');
  if (view.die == null) {
    box.innerHTML = '<p class="lo-empty">Pick a die.<br>It opens along the dotted lines.</p>';
    return;
  }
  const die = run().dice[view.die];
  box.innerHTML = cubeHTML(die, true, { sel: view.face, hint: view.place && view.face == null ? weakest(die) : null });
  const cube = box.firstChild;
  if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    void cube.offsetWidth;
    requestAnimationFrame(() => requestAnimationFrame(() => cube.classList.add('open')));
  } else cube.classList.add('open', 'snap');
}
function inspect() {
  const box = $('.lo-inspect'), r = run();
  if (view.die == null || view.face == null) {
    box.innerHTML = view.place
      ? '<h3>' + esc(view.place.title) + '</h3><div class="lo-offer"><span class="cf rare k-' + kindOf(view.place.face) + '">' + faceHTML(view.place.face) + '</span></div><p class="lo-tip">' + faceTip(view.place.face) + '</p>' +
        '<p class="lo-hint">Open a die and choose the face it replaces. The dotted one is the weakest.</p>'
      : '<h3>How this works</h3><p class="lo-hint">Each die has six faces. A fight rolls one face from each.</p>' +
        '<p class="lo-hint">' + icon('spark') + ' A <b>Spark</b> adds 1 to any face. People give them out, and so do bells and the nastier rooms.</p>' +
        '<p class="lo-hint">' + icon('ticket') + ' <b>Supplies</b> buy a +1, or turn a face you never want into a plain one.</p>' +
        '<p class="lo-hint">' + icon('encore') + ' <b>Rare faces</b> only come from people who like you.</p>';
    return;
  }
  const die = r.dice[view.die], x = whole(die.faces[view.face]);
  const head = '<h3>' + die.name + ' · ' + cells[view.face] + ' face</h3><p class="lo-tip">' + faceTip(x) + '</p>';
  if (view.place) {
    box.innerHTML = '<h3>' + esc(view.place.title) + '</h3><div class="lo-swap"><span class="cf k-' + kindOf(x) + (isBlank(x) ? ' empty' : '') + '">' + faceHTML(x) + '</span><b>→</b><span class="cf rare k-' + kindOf(view.place.face) + '">' + faceHTML(view.place.face) + '</span></div>' +
      '<p class="lo-tip">' + faceTip(view.place.face) + '</p>' +
      '<button type="button" class="act go" data-act="place">Put it here' + (isBlank(x) ? '' : ' · replaces ' + esc(faceText(x))) + '</button>';
    return;
  }
  const can = canUpgrade(x), next = upgraded(die, x), cost = prices.up(r.bought || 0), have = api.supplies();
  const to = '<span class="lo-swap small"><span class="cf k-' + kindOf(x) + (isBlank(x) ? ' empty' : '') + '">' + faceHTML(x) + '</span><b>→</b><span class="cf raised k-' + kindOf(next) + '">' + faceHTML(next) + '</span></span>';
  box.innerHTML = head + (can
    ? to + '<button type="button" class="act go" data-act="spark"' + (r.sparks ? '' : ' disabled') + '>' + icon('spark') + (r.sparks ? '+1 · spend a Spark' : '+1 · no Sparks yet') + '</button>' +
      '<button type="button" class="act" data-act="buy"' + (have >= cost ? '' : ' disabled') + '>' + icon('ticket') + '+1 · ' + cost + ' supplies' + (have >= cost ? '' : ' (you have ' + have + ')') + '</button>'
    : '<p class="lo-hint">This face has been raised as far as it goes.</p>') +
    '<div class="lo-remake"><p>Make it plain · ' + prices.change + ' supplies</p>' + plain.map((k) =>
      '<button type="button" class="act tiny" data-act="remake" data-kind="' + k + '"' + (have >= prices.change && !(kindOf(x) === k && x[k] === 2 && !x.name) ? '' : ' disabled') + ' aria-label="Turn this face into ' + plainNames[k] + ' 2">' + icon(k) + '2</button>').join('') + '</div>' +
    (x.from ? '<p class="lo-hint">This one was a gift. Replacing it is allowed. They will not find out. Probably.</p>' : '');
}
function draw(animate) { purse(); tray(); net(animate); inspect(); badge(); }

function sparkle(i) {
  const el = root.querySelector('.cube.big .cf[data-f="' + i + '"]');
  if (!el) return;
  el.classList.add('pop');
  burst(el, 'sparks', 14, { spread: 90 });
  lift(el, '+1', 'gold');
}
function click(e) {
  if (e.target === root || e.target.closest('.close, .lo-done')) { if (!view.place) close(); return; }
  if (e.target.closest('.lo-buy-reroll') && !view.place && api.rerolls() < prices.rerollCap && api.supplies() >= prices.reroll) {
    api.spend(prices.reroll);
    api.addReroll();
    api.save();
    draw(false);
    burst($('.lo-purse'), 'sparks', 16, { spread: 120 });
    lift($('.lo-purse'), '+1 reroll', 'teal');
    return;
  }
  const die = e.target.closest('.lo-die');
  if (die) { view.die = +die.dataset.d; view.face = null; draw(true); return; }
  const face = e.target.closest('.cube.big .cf');
  if (face) { view.face = +face.dataset.f; net(false); inspect(); return; }
  const act = e.target.closest('.act');
  if (!act || act.disabled) return;
  const r = run(), d = r.dice[view.die], i = view.face;
  if (act.dataset.act === 'place') {
    d.faces[i] = { ...whole(view.place.face), was: bare(d.faces[i]) };
    const done = view.place.done;
    view.place = null;
    api.save();
    draw(false);
    sparkle(i);
    setTimeout(() => { close(); done?.(); }, globalThis.__fast ? 0 : 850);
    return;
  }
  if (act.dataset.act === 'spark' && r.sparks > 0) { r.sparks--; d.faces[i] = upgraded(d, whole(d.faces[i])); }
  else if (act.dataset.act === 'buy' && api.supplies() >= prices.up(r.bought || 0)) { api.spend(prices.up(r.bought || 0)); r.bought = (r.bought || 0) + 1; d.faces[i] = upgraded(d, whole(d.faces[i])); }
  else if (act.dataset.act === 'remake' && api.supplies() >= prices.change) { api.spend(prices.change); d.faces[i] = remade(act.dataset.kind); }
  else return;
  api.save();
  draw(false);
  sparkle(i);
}

// opts: { banner: { art, text }, place: { face, die, title } }. Resolves when closed.
let closed;
// A gifted face remembers the face it covered, so handing the gift back uncovers it.
const bare = ({ was, ...face }) => face;
export function open(opts = {}) {
  mount();
  const r = run();
  // Play-test hook: no screen, the plain policy decides.
  if (globalThis.__pick) {
    if (opts.place) { const die = r.dice.find((x) => x.id === opts.place.die) ?? r.dice[0]; const at = weakest(die); die.faces[at] = { ...whole(opts.place.face), was: bare(die.faces[at]) }; }
    for (let best; r.sparks > 0 && (best = bestUpgrade(r.dice)); r.sparks--) r.dice[best.d].faces[best.i] = upgraded(r.dice[best.d], whole(r.dice[best.d].faces[best.i]));
    for (let best; api.supplies() >= prices.up(r.bought || 0) && (best = bestUpgrade(r.dice));) { api.spend(prices.up(r.bought || 0)); r.bought = (r.bought || 0) + 1; r.dice[best.d].faces[best.i] = upgraded(r.dice[best.d], whole(r.dice[best.d].faces[best.i])); }
    api.save();
    badge();
    return Promise.resolve();
  }
  if (view) close();
  const at = opts.place ? Math.max(0, r.dice.findIndex((x) => x.id === opts.place.die)) : null;
  view = { die: at, face: null, place: opts.place ? { ...opts.place } : null };
  root.classList.toggle('placing', !!opts.place);
  $('.lo-sub').textContent = opts.place ? 'Somebody has given you something. Choose where it goes.' : 'Three dice. Click one and it opens along the folds.';
  const banner = $('.lo-banner');
  banner.hidden = !opts.banner;
  if (opts.banner) { banner.querySelector('img').src = opts.banner.art; banner.querySelector('p').innerHTML = opts.banner.text; }
  root.hidden = false;
  document.documentElement.classList.add('dicing');
  draw(true);
  $('.close').hidden = !!opts.place;
  (root.querySelector('.lo-die.on') ?? root.querySelector('.lo-die'))?.focus({ preventScroll: true });
  return new Promise((resolve) => { closed = resolve; });
}
export function close() {
  if (!view) return;
  view = null;
  root.hidden = true;
  document.documentElement.classList.remove('dicing');
  badge();
  const done = closed;
  closed = null;
  done?.();
}
