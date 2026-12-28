// Chris Aesthetic Experiment 2: the dice menu. Every die laid open as a net
// of its six faces (top, left, centre, right, below, bottom), so you can see
// what each of you can roll, and raise or change a face.
//
// It is Experiment 1's unfolding dice screen rebuilt for this version: same
// rules for a Spark (+1 to a face, three times at most), supplies buy a +1 or
// turn a face plain, and a reroll can be bought for good.
import { whole, isBlank, isRare, kindOf, canUpgrade, upgraded, remade, hit, guard, mend, value, baseRerolls } from './riso-dice.mjs';
import { faceHTML, faceText, faceTip, esc } from './riso-ui.mjs';
import { bias, biasWord } from './tape-dice-data.mjs';

const cells = ['top', 'left', 'centre', 'right', 'below', 'bottom'];
export const prices = { up: (bought) => 5 + 3 * bought, change: 3, reroll: 18, rerollCap: 3 };
const make = { hit, guard, mend };
const plainNames = { hit: 'Hit', guard: 'Guard', mend: 'Mend' };

// A blank becomes a 2 of whatever that student leans toward; anything else gains 1.
export function raise(who, face) {
  const x = whole(face);
  if (isBlank(x)) return { ...make[bias[who] ?? 'hit'](2), up: 1 };
  return upgraded({ id: who }, x);
}
// Where a Spark does the most good on one die (for the automatic player, and as the dotted hint).
export function bestFace(die) {
  let best = -1, gain = 0;
  die.faces.forEach((x, i) => { if (!canUpgrade(whole(x))) return; const g = value(whole(raise(die.who, x))) - value(whole(x)); if (g > gain) { gain = g; best = i; } });
  return best;
}

let host, root, view = null, closed = null;
const $ = (q) => root.querySelector(q);

function netHTML(die, big, sel) {
  const cell = (i) => {
    const x = whole(die.faces[i]);
    const cls = 'tf c-' + cells[i] + ' k-' + kindOf(x) + (x.up ? ' raised' : '') + (isRare(x) ? ' rare' : '') + (isBlank(x) ? ' empty' : '') + (sel === i ? ' sel' : '');
    return big
      ? '<button type="button" class="' + cls + '" data-f="' + i + '" style="--n:' + i + '" aria-label="' + esc(cells[i] + ' face: ' + faceText(x)) + '">' + faceHTML(x) + '</button>'
      : '<span class="' + cls + '">' + faceHTML(x) + '</span>';
  };
  return '<div class="net' + (big ? ' big' : '') + '">' + [0, 1, 2, 3, 4, 5].map(cell).join('') + '</div>';
}

function mount() {
  if (root) return;
  root = document.createElement('dialog');
  root.id = 'tape-dice';
  root.hidden = true;
  root.setAttribute('aria-label', host.deck ? 'Deck and inventory' : 'Dice and inventory');
  root.innerHTML = '<div class="td-sheet"><header><div role="tablist" aria-label="Menu">' +
    '<button type="button" role="tab" id="td-dice-tab" aria-controls="td-dice">DICE</button>' +
    '<button type="button" role="tab" id="td-inventory-tab" aria-controls="td-inventory">INVENTORY</button></div>' +
    '<p class="td-sub"></p><div class="td-purse"></div><button type="button" class="td-close" aria-label="Close">CLOSE · ESC</button></header>' +
    '<div role="tabpanel" id="td-dice" aria-labelledby="td-dice-tab">' +
    '<div class="td-tray" role="group" aria-label="Choose a die to lay open"></div>' +
    '<div class="td-table"><div class="td-mat"></div><aside class="td-inspect" aria-live="polite"></aside></div>' +
    '<footer class="td-foot"></footer></div>' +
    '<div role="tabpanel" id="td-inventory" aria-labelledby="td-inventory-tab" class="td-table">' +
    '<div class="td-mat"><div class="td-grid" role="group" aria-label="Permanent items and unlocks"></div></div>' +
    '<aside class="td-inspect td-description" aria-label="Item description" aria-live="polite"></aside></div></div>';
  if (host.deck) {
    const tab = $('#td-dice-tab'), panel = $('#td-dice');
    tab.textContent = 'DECK';
    panel.id = 'tape-deck';
    tab.setAttribute('aria-controls', panel.id);
    host.deck.mount(panel);
  }
  document.body.append(root);
  new ResizeObserver(([entry]) => fitInventory(entry.target, entry.contentRect.height)).observe($('.td-grid'));
  root.addEventListener('click', click);
  root.addEventListener('cancel', e => { e.preventDefault(); close(); });
  $('[role="tablist"]').addEventListener('keydown', e => {
    const tabs = e.currentTarget;
    let next;
    if (e.key === 'ArrowRight') next = e.target.nextElementSibling ?? tabs.firstElementChild;
    else if (e.key === 'ArrowLeft') next = e.target.previousElementSibling ?? tabs.lastElementChild;
    else if (e.key === 'Home') next = tabs.firstElementChild;
    else if (e.key === 'End') next = tabs.lastElementChild;
    else return;
    e.preventDefault();
    selectTab(next);
  });
}

function selectTab(tab) {
  for (const button of root.querySelectorAll('[role="tab"]')) {
    button.setAttribute('aria-selected', button === tab);
    button.tabIndex = button === tab ? 0 : -1;
    $('#' + button.getAttribute('aria-controls')).hidden = button !== tab;
  }
  $('.td-sub').hidden = $('.td-purse').hidden = !!host.deck || $('#td-dice').hidden;
  tab.focus();
}

const emptySlot = '<span class="tf empty" aria-hidden="true"></span>';

// Fill the available height with whole rows. Resizing only touches the trailing
// blanks so an item keeps its focus and selection even when its description opens.
function fitInventory(grid, height) {
  if (!height || !view) return;
  const size = grid.firstElementChild.getBoundingClientRect().height;
  const gap = parseFloat(getComputedStyle(grid).rowGap);
  const rows = Math.floor((height + gap) / (size + gap));
  const count = 4 * Math.max(1, rows, Math.ceil(view.items.length / 4));
  while (grid.childElementCount > count) grid.lastElementChild.remove();
  grid.insertAdjacentHTML('beforeend', emptySlot.repeat(count - grid.childElementCount));
}

export function refreshInventory() {
  if (!view) return;
  const items = host.inventory();
  if (view.items && items.length === view.items.length && items.every((item, i) => item === view.items[i])) return;
  const grid = $('.td-grid');
  const selected = view.items?.[grid.querySelector('.sel')?.dataset.item];
  view.items = items;
  grid.innerHTML = items.map((item, i) =>
    '<button type="button" class="tf" data-item="' + i + '" aria-pressed="false" aria-label="' + esc(item.name) + '">' +
    '<img class="ico" alt="" src="' + esc(item.icon) + '"></button>').join('') || emptySlot;
  $('.td-description').replaceChildren();
  const index = items.indexOf(selected);
  if (index >= 0) selectItem(grid.children[index]);
  fitInventory(grid, grid.clientHeight);
}

export function setup(h) { host = h; }
export const showing = () => !!view;

function purse() {
  const sparks = host.sparks(), have = host.supplies(), n = baseRerolls + host.rerolls();
  $('.td-purse').innerHTML = '<span class="' + (sparks ? 'has' : '') + '">SPARKS <b>' + sparks + '</b></span><span>SUPPLIES <b>' + have + '</b></span><span>REROLLS A FIGHT <b>' + n + '</b></span>';
}
function tray() {
  const dice = host.dice();
  $('.td-tray').innerHTML = dice.map((die, d) =>
    '<button type="button" class="td-die v-' + die.id + (view.die === d ? ' on' : '') + (die.away ? ' away' : '') + '" data-d="' + d + '" aria-pressed="' + (view.die === d) + '">' +
    netHTML(die, false) + '<b>' + esc(die.name.toUpperCase()) + '</b><small>' + biasWord[bias[die.who]] + '</small>' + (die.away ? '<i>CAMP</i>' : '') + '</button>').join('');
}
function mat(animate) {
  const box = $('#td-dice .td-mat');
  if (view.die == null) { box.innerHTML = '<p class="td-empty">PICK A DIE.<br>IT OPENS ALONG THE FOLDS.</p>'; return; }
  const die = host.dice()[view.die];
  box.innerHTML = netHTML(die, true, view.face) + '<p class="td-legend">TOP · LEFT · CENTRE · RIGHT · BELOW · BOTTOM<br>A fight rolls one face from each of the three of you.</p>';
  const net = box.firstChild;
  if (animate && !globalThis.__fast && !matchMedia('(prefers-reduced-motion: reduce)').matches) { void net.offsetWidth; requestAnimationFrame(() => requestAnimationFrame(() => net.classList.add('open'))); }
  else net.classList.add('open', 'snap');
}
function inspect() {
  const box = $('#td-dice .td-inspect');
  if (view.die == null || view.face == null) {
    box.innerHTML = '<h3>HOW THIS WORKS</h3><p>Each of you is one die with six faces. Each die leans one way and can still do a little of the rest. One face is blank.</p>' +
      '<p><b class="y">A SPARK</b> adds 1 to any face, three times at most. A blank becomes a 2.</p><p><b class="y">SUPPLIES</b> buy a +1 as well, or turn a face you never want into a plain 2.</p><p>Choose a die, then a face.</p>';
    return;
  }
  const die = host.dice()[view.die], x = whole(die.faces[view.face]);
  const can = canUpgrade(x), next = whole(raise(die.who, x)), cost = prices.up(host.bought()), have = host.supplies(), sparks = host.sparks();
  const swap = '<div class="td-swap"><span class="tf k-' + kindOf(x) + (isBlank(x) ? ' empty' : '') + '">' + faceHTML(x) + '</span><b>→</b><span class="tf raised k-' + kindOf(next) + '">' + faceHTML(next) + '</span></div>';
  box.innerHTML = '<h3>' + esc(die.name.toUpperCase()) + ' · ' + cells[view.face].toUpperCase() + '</h3><p class="td-tip">' + faceTip(x) + '</p>' +
    (can ? swap +
      '<button type="button" class="td-act go" data-act="spark"' + (sparks ? '' : ' disabled') + '>+1 · ' + (sparks ? 'SPEND A SPARK' : 'NO SPARKS') + '</button>' +
      '<button type="button" class="td-act" data-act="buy"' + (have >= cost ? '' : ' disabled') + '>+1 · ' + cost + ' SUPPLIES' + (have >= cost ? '' : ' (YOU HAVE ' + have + ')') + '</button>'
      : '<p>This face has been raised as far as it goes.</p>') +
    '<div class="td-remake"><p>MAKE IT PLAIN · ' + prices.change + ' SUPPLIES</p>' + Object.keys(make).map((k) =>
      '<button type="button" class="td-act tiny" data-act="remake" data-kind="' + k + '"' + (have >= prices.change && !(kindOf(x) === k && x[k] === 2 && !x.name) ? '' : ' disabled') + ' aria-label="Turn this face into ' + plainNames[k] + ' 2"><span class="tf k-' + k + '">' + faceHTML(make[k](2)) + '</span></button>').join('') + '</div>';
}
function foot() {
  const full = host.rerolls() >= prices.rerollCap, have = host.supplies();
  $('.td-foot').innerHTML = '<div class="td-notes">' + host.notes() + '</div>' +
    '<button type="button" class="td-act td-reroll"' + (full || have < prices.reroll ? ' disabled' : '') + '>' + (full ? 'NO MORE REROLLS FOR SALE' : '+1 REROLL, FOR GOOD · ' + prices.reroll + ' SUPPLIES') + '</button>';
}
export function refreshPurse() {
  if (!view) return;
  if (host.deck) return host.deck.draw();
  purse();
  inspect();
  foot();
}
function draw(animate) { purse(); tray(); mat(animate); inspect(); foot(); }

function pop(i) {
  const el = root.querySelector('.net.big .tf[data-f="' + i + '"]');
  if (!el) return;
  el.classList.remove('pop');
  void el.offsetWidth;
  el.classList.add('pop');
}
function selectItem(slot) {
  for (const button of root.querySelectorAll('[data-item]')) {
    button.classList.toggle('sel', button === slot);
    button.setAttribute('aria-pressed', button === slot);
  }
  const item = view.items[slot.dataset.item];
  $('.td-description').innerHTML = '<h3>' + esc(item.name.toUpperCase()) + '</h3><p>' + esc(item.description) + '</p>' +
    (item.model ? '<button type="button" class="td-act go" data-inspect="' + slot.dataset.item + '">INSPECT</button>' : '');
}

function click(e) {
  if (e.target === root || e.target.closest('.td-close')) return close();
  const tab = e.target.closest('[role="tab"]');
  if (tab) return selectTab(tab);
  const slot = e.target.closest('[data-item]');
  if (slot) {
    selectItem(slot);
    host.sfx('keep');
    return;
  }
  const inspectItem = e.target.closest('[data-inspect]');
  if (inspectItem) return host.inspect(view.items[inspectItem.dataset.inspect]);
  if (e.target.closest('.td-reroll')) {
    if (host.rerolls() >= prices.rerollCap || host.supplies() < prices.reroll) return;
    host.spend(prices.reroll); host.addReroll(); host.keep(); host.sfx('good'); draw(false);
    return;
  }
  const die = e.target.closest('.td-die');
  if (die) { view.die = +die.dataset.d; view.face = null; host.sfx('land'); draw(true); return; }
  const face = e.target.closest('.net.big .tf');
  if (face) { view.face = +face.dataset.f; host.sfx('keep'); mat(false); inspect(); return; }
  const act = e.target.closest('.td-act');
  if (!act || act.disabled || view.die == null || view.face == null) return;
  const d = host.dice()[view.die], i = view.face;
  if (act.dataset.act === 'spark' && host.sparks() > 0) { host.useSpark(); d.faces[i] = raise(d.who, d.faces[i]); host.sfx('spark'); }
  else if (act.dataset.act === 'buy' && host.supplies() >= prices.up(host.bought())) { host.spend(prices.up(host.bought())); host.addBought(); d.faces[i] = raise(d.who, d.faces[i]); host.sfx('spark'); }
  else if (act.dataset.act === 'remake' && host.supplies() >= prices.change) { host.spend(prices.change); d.faces[i] = remade(act.dataset.kind); host.sfx('land'); }
  else return;
  host.keep();
  draw(false);
  pop(i);
}

// opts.die: a student id to open on. Resolves when closed.
export function open(opts = {}) {
  mount();
  if (view) close();
  const dice = host.deck ? [] : host.dice();
  const at = opts.die ? dice.findIndex((d) => d.who === opts.die) : 0;
  view = { die: Math.max(0, at), face: null };
  $('.td-sub').textContent = dice.length > 3 ? 'Six of you. Three go out at a time.' : '';
  root.hidden = false;
  document.documentElement.classList.add('dicing');
  host.sfx('blip');
  root.showModal();
  selectTab($(opts.tab === 'inventory' ? '#td-inventory-tab' : '#td-dice-tab'));
  refreshInventory();
  if (host.deck) host.deck.draw();
  else draw(true);
  return new Promise((resolve) => { closed = resolve; });
}
export function close() {
  if (!view) return;
  view = null;
  root.close();
  root.hidden = true;
  document.documentElement.classList.remove('dicing');
  const done = closed;
  closed = null;
  host.closed?.();
  done?.();
}
