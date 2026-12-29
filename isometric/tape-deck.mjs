// Chris Mechanic Experiment 1: the deck, laid out on the desk. Whose cards are
// whose, what a Spark can do to one of them, and the two small screens where
// a card is offered to you: after a moment with somebody, and after a fight.
import * as C from './tape-cards.mjs';
import { esc } from './riso-ui.mjs';

let host, root, sel = null, sure = false;
const $ = (q) => root.querySelector(q);

export function mount(panel) {
  root = panel;
  root.setAttribute('aria-label', 'The deck');
  root.innerHTML = '<div class="dk-sheet"><header><p class="dk-sub"></p><div class="dk-purse"></div></header>' +
    '<div class="dk-table"><div class="dk-groups"></div><aside class="dk-inspect" aria-live="polite"></aside></div>' +
    '<footer class="dk-foot"></footer></div>';
  root.addEventListener('click', click);
}
export function setup(h) {
  host = h;
  sel = null;
  sure = false;
}

const find = () => { if (!sel) return null; const g = host.groups().find((x) => x.id === sel[0]); return g && g.cards[sel[1]] ? { g, inst: g.cards[sel[1]], i: sel[1] } : null; };
const canRemove = (g) => g.id === 'shared' || g.cards.length > C.tune.minOwn;
export function draw() {
  const groups = host.groups(), sparks = host.sparks(), going = groups.filter((g) => !g.away).reduce((n, g) => n + g.cards.length, 0);
  const [have, cap] = host.count?.() ?? [0, 0];
  $('.dk-sub').textContent = going + ' cards go out of the door with you. A hand is ' + C.tune.hand + '.' + (cap ? ' ' + have + ' of ' + cap + ' chosen cards among all of you.' : '');
  $('.dk-purse').innerHTML = (host.demo?.() ? '<button type="button" class="dk-demo">DEMO · ALL CARDS</button> ' : '') + '<b class="dk-sparks' + (sparks ? ' have' : '') + '">✦ ' + sparks + '</b> ' + (sparks === 1 ? 'SPARK' : 'SPARKS');
  $('.dk-groups').innerHTML = groups.map((g) =>
    '<section class="dk-group' + (g.away ? ' away' : '') + '" style="--who:' + (C.owners[g.id]?.colour ?? '#e9e0c9') + '"><h3>' + (g.face ? '<img alt="" src="' + g.face + '">' : '') + esc(g.name.toUpperCase()) + ' <small>' + g.cards.length + (g.away ? ' · staying behind' : '') + '</small></h3><div class="dk-cards">' +
    (g.cards.map((inst, i) => C.cardHTML(inst, { cls: 'mini' + (sel && sel[0] === g.id && sel[1] === i ? ' marked' : ''), attrs: 'data-g="' + g.id + '" data-c="' + i + '"' })).join('') || '<p class="dk-none">Nothing yet.</p>') + '</div></section>').join('');
  const at = find(), box = $('.dk-inspect');
  if (!at) {
    box.innerHTML = '<p class="dk-hint"><b>Pick a card.</b> Right-click one to look at it properly.</p><p>A <b>Spark</b> sharpens one card: its main number goes up by 1. The first time costs 1, the second 2, the third 3.</p><p><b>' + C.tune.removeCost + ' Sparks</b> Destroy a card: it is out of the deck and does not come back. So do a few cards on the Row.</p>' +
      '<p>Gold cards are <b>resources</b>: played, they turn into Nerve. Every other card belongs to somebody, costs Nerve to act, and only goes out of the door when its owner does. The cards at the bottom are everybody’s.</p>';
  } else {
    const { g, inst } = at, d = C.defOf(inst), cost = C.upCost(inst), can = C.canUp(inst), next = { ...inst, up: (inst.up || 0) + 1 };
    const noUp = !can ? (C.isBad(inst) ? 'There is no making this better.' : 'As sharp as it gets.') : sparks < cost ? 'Needs ' + cost + (cost === 1 ? ' Spark.' : ' Sparks.') : '';
    const noOut = !canRemove(g) ? g.name + ' has to keep at least ' + C.tune.minOwn + '.' : sparks < C.tune.removeCost ? 'Needs ' + C.tune.removeCost + ' Sparks.' : '';
    box.innerHTML = C.cardHTML(inst, { cls: 'big', say: true }) +
      '<p class="dk-kept">' + (d.res ? 'A resource card: free to play, and it uses nobody’s turn.' : d.cant ? 'It cannot be played.' : 'Acted by <b>' + esc(C.owners[d.who]?.name ?? '') + '</b>, for <b>' + (d.cost ?? 0) + '</b> Nerve.') + '</p>' +
      '<button type="button" class="dk-up"' + (noUp ? ' disabled' : '') + '>SHARPEN <b>✦' + cost + '</b>' + (can ? '<small>' + C.actText(next).replace(/<[^>]+>/g, '') + '</small>' : '') + (noUp ? '<small class="no">' + noUp + '</small>' : '') + '</button>' +
      '<button type="button" class="dk-out' + (sure ? ' sure' : '') + '"' + (noOut ? ' disabled' : '') + '>' + (sure ? 'DESTROY IT. SURE?' : 'DESTROY') + ' <b>✦' + C.tune.removeCost + '</b>' + (noOut ? '<small class="no">' + noOut + '</small>' : '<small>It does not come back.</small>') + '</button>';
  }
  $('.dk-foot').innerHTML = host.notes?.() ?? '';
}
function click(e) {
  // Demo mode: every card there is, to put in the deck or take out.
  if (e.target.closest('.dk-demo')) { const d = host.demo?.(); if (d) gallery(d.lead, d.face, d).then(() => { sel = null; draw(); }); return; }
  const card = e.target.closest('.dk-groups .tcard');
  if (card) { sel = [card.dataset.g, +card.dataset.c]; sure = false; host.sfx?.('keep'); return draw(); }
  const at = find();
  if (!at) return;
  if (e.target.closest('.dk-up')) {
    const cost = C.upCost(at.inst);
    if (!C.canUp(at.inst) || host.sparks() < cost) return host.sfx?.('no');
    host.useSparks(cost);
    at.inst.up = (at.inst.up || 0) + 1;
    host.keep(); host.sfx?.('spark');
    sure = false;
    draw();
    const el = $('.dk-inspect .tcard'); el?.classList.add('flash');
  } else if (e.target.closest('.dk-out')) {
    if (!canRemove(at.g) || host.sparks() < C.tune.removeCost) return host.sfx?.('no');
    if (!sure) { sure = true; host.sfx?.('keep'); return draw(); }
    host.useSparks(C.tune.removeCost);
    at.g.cards.splice(at.i, 1);
    host.keep(); host.sfx?.('tear');
    sel = null; sure = false;
    draw();
  }
}
// The automatic player spends Sparks where they do the most: the dearest card that can still be sharpened.
export function autoSpend(list, sparks) {
  for (let guard = 0; guard < 20; guard++) {
    const c = list.filter((x) => C.canUp(x) && C.mainOf(C.defOf(x)) && C.upCost(x) <= sparks).sort((a, b) => (a.up || 0) - (b.up || 0) || (C.defOf(b).price ?? 3) - (C.defOf(a).price ?? 3))[0];
    if (!c) break;
    sparks -= C.upCost(c);
    c.up = (c.up || 0) + 1;
  }
  return sparks;
}

// ---------------------------------------------------------------- being offered a card
let offer;
// opts: { title, sub, cards: [inst], notes: [string], none, sfx, auto } → index chosen, or -1.
export function pick(opts) {
  if (!offer) {
    offer = document.createElement('section');
    offer.id = 'tape-pick';
    offer.hidden = true;
    offer.setAttribute('role', 'dialog');
    document.body.append(offer);
  }
  if (opts.auto) return Promise.resolve(opts.cards.length ? 0 : -1);
  offer.innerHTML = '<div class="pk-sheet"><h2>' + esc(opts.title) + '</h2><p class="pk-sub">' + (opts.sub ?? '') + '</p><div class="pk-cards">' +
    opts.cards.map((inst, i) => '<div class="pk-slot" style="--n:' + i + '">' + C.cardHTML(inst, { cls: 'big', say: true, key: i + 1, attrs: 'data-p="' + i + '"' }) + (opts.notes?.[i] ? '<small>' + esc(opts.notes[i]) + '</small>' : '') + '</div>').join('') +
    '</div><button type="button" class="pk-none" data-p="-1">' + esc(opts.none ?? 'Take nothing.') + ' <kbd>0</kbd></button></div>';
  offer.hidden = false;
  document.documentElement.classList.add('decking');
  opts.sfx?.('reveal');
  return new Promise((done) => {
    const finish = (n) => { offer.hidden = true; offer.onclick = null; removeEventListener('keydown', keys, true); document.documentElement.classList.remove('decking'); opts.sfx?.(n < 0 ? 'next' : 'good'); done(n); };
    const keys = (e) => { const n = +e.key; if (e.key === '0' || (n >= 1 && n <= opts.cards.length)) { e.preventDefault(); e.stopPropagation(); finish(n - 1); } else if (['Enter', ' ', 'Escape'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); } };
    setTimeout(() => addEventListener('keydown', keys, true), 250);
    offer.onclick = (e) => { const b = e.target.closest('[data-p]'); if (b) finish(+b.dataset.p); };
  });
}

// The catalogue follows the authored lists, even for starters that anyone can play.
// Preview instances never come from the current deck.
function galleryGroups(who) {
  const groups = [['starter', 'Starters', C.starters[who]]];
  if (who === 'shared') {
    const byKind = (...kinds) => Object.keys(C.cards).filter(id => kinds.includes(C.cards[id].kind));
    groups.push(
      ['pool', 'Card pool', [...C.pools.found, ...C.pools.clear, ...C.pools.kept, ...C.pools.deep]],
      ['thing', 'Gifts', byKind('thing')],
      ['bad', 'Bad cards', byKind('bad', 'temp')],
    );
  } else {
    groups.push(['pool', 'Card pool', C.pools[who]], ['prize', 'Prizes', C.prizes[who]]);
  }
  return groups;
}

// `edit` (Demo mode only): { cards, keep, sfx }. A click puts one of that card in the deck; its minus takes one out.
export function gallery(lead, face, edit = null) {
  const dialog = document.querySelector('#card-gallery');
  const form = dialog.querySelector('form');
  const list = dialog.querySelector('#gallery-cards');
  const cast = Object.keys(C.starters);
  const name = id => id === 'all' ? 'All' : id === 'shared' ? 'Shared' : C.owners[id].name;
  const colour = id => C.owners[id]?.colour ?? 'var(--ink)';
  form.reset();
  form.querySelector('.gallery-cast').innerHTML = ['all', ...cast].map(id =>
    '<label style="--who:' + colour(id) + '"><input type="radio" name="character" value="' + id + '"' +
    (id === lead ? ' checked' : '') + '><span>' +
    (C.owners[id] ? '<img alt="" src="' + face(id) + '">' : '') + name(id) + '</span></label>'
  ).join('');

  const have = (who, id) => (edit?.cards[who] ?? []).filter((x) => x.id === id).length;
  const total = () => Object.values(edit?.cards ?? {}).reduce((n, list) => n + list.length, 0);
  dialog.classList.toggle('editing', !!edit);
  dialog.querySelector('#gallery-title').textContent = edit ? 'Demo · build the deck' : 'Card Gallery';
  function draw() {
    const { character, source, upgrades } = form.elements;
    const groups = [];
    let count = 0;
    for (const who of cast) {
      if (character.value !== 'all' && character.value !== who) continue;
      for (const [key, title, cards] of galleryGroups(who)) {
        if (source.value !== 'all' && source.value !== key) continue;
        const ids = [...new Set(cards)].sort((a, b) => C.cards[a].name.localeCompare(C.cards[b].name));
        count += ids.length;
        groups.push('<section style="--who:' + colour(who) + '"><h3>' + name(who) + ' · ' + title +
          ' <small>' + ids.length + '</small></h3><div class="gallery-grid">' +
          ids.map(id => {
            const card = C.cardHTML({ id, up: upgrades.checked && C.canUp({ id }) ? 1 : 0 }, { full: true });
            if (!edit) return card;
            const n = have(who, id);
            return '<div class="gallery-slot' + (n ? ' in' : '') + '" data-who="' + who + '" data-id="' + id + '">' + card +
              '<span class="gallery-in">' + (n ? 'IN DECK ×' + n : 'click to add') + '</span><button type="button" class="gallery-less" aria-label="Take one out"' + (n ? '' : ' hidden') + '>−</button></div>';
          }).join('') +
          '</div></section>');
      }
    }
    list.innerHTML = groups.join('');
    dialog.querySelector('#gallery-count').textContent = count + (count === 1 ? ' card' : ' cards') + (edit ? ' · ' + total() + ' in your deck · click a card to add it, − to take one out, right-click to read it' : '');
  }
  form.onchange = event => {
    draw();
    if (event.target.type === 'radio') list.scrollTop = 0;
  };
  // Escape dismisses the gallery without cancelling a pending scout.
  dialog.onkeydown = event => { if (event.key === 'Escape') event.stopPropagation(); };
  dialog.onclick = event => {
    if (event.target === dialog) return dialog.close();
    const slot = edit && event.target.closest('.gallery-slot');
    if (slot) {
      // Demo mode: the card goes into (or comes out of) the list it is shown under.
      const { who, id } = slot.dataset, list = (edit.cards[who] ??= []), less = !!event.target.closest('.gallery-less');
      if (less) { const at = list.map((x) => x.id).lastIndexOf(id); if (at < 0) return; list.splice(at, 1); edit.sfx?.('tear'); }
      else if (event.target.closest('.tcard')) { list.push({ id, up: form.elements.upgrades.checked && C.canUp({ id }) ? 1 : 0 }); edit.sfx?.('keep'); }
      else return;
      edit.keep?.();
      const n = have(who, id);
      slot.classList.toggle('in', n > 0);
      slot.querySelector('.gallery-in').textContent = n ? 'IN DECK ×' + n : 'click to add';
      slot.querySelector('.gallery-less').hidden = !n;
      const out = dialog.querySelector('#gallery-count'); out.textContent = out.textContent.replace(/· \d+ in your deck/, '· ' + total() + ' in your deck');
      return;
    }
    const card = event.target.closest('.tcard');
    if (card) examine(fromEl(card));
  };
  draw();
  dialog.showModal();
  form.querySelector('[name=character]:checked').focus({ preventScroll: true });
  list.scrollTop = 0;
  return new Promise(resolve => {
    dialog.onclose = () => {
      list.replaceChildren();
      resolve();
    };
  });
}

// ---------------------------------------------------------------- looking at one properly
// Any card, anywhere: right-click it (or press E with the pointer on it) and it is held up to the light.
let lookEl, hovered = null;
export function examine(inst) {
  if (!lookEl) {
    lookEl = document.createElement('dialog');
    lookEl.id = 'tape-look';
    lookEl.setAttribute('aria-labelledby', 'look-title');
    document.body.append(lookEl);
    lookEl.addEventListener('click', () => { lookEl.close(); });
  }
  const d = C.defOf(inst), e = C.eff(inst), up = inst.up || 0, bad = C.isBad(inst);
  const kind = bad ? (d.kind === 'temp' ? 'Worn tape' : 'A bad card: something it left with you') : d.kind === 'starter' ? 'Something you walked in with' : d.kind === 'thing' ? 'Something somebody handed you' : d.kind === 'prize' ? 'Something you came away with' : d.kind === 'story' ? 'Something that happened between you' : d.clear ? 'A clear head' : d.risk ? 'From further down' : d.found ? 'Something lying about' : 'Something ' + (C.owners[d.who]?.name ?? 'they') + ' found in ' + (d.who === 'any' ? 'themselves' : 'themself');
  lookEl.className = (bad ? 'bad ' : '') + (d.mind ? 'mind ' : '') + (d.deep ? 'deep ' : '') + (d.art?.startsWith('cast:') ? 'face ' : '');
  lookEl.style.setProperty('--who', bad ? '#ff2238' : C.owners[d.who]?.colour ?? '#e9e0c9');
  lookEl.innerHTML = '<div class="lk-sheet"><div class="lk-art" style="background-image:url(' + C.artOf(d) + ')"></div><div class="lk-text">' +
    '<p class="lk-kind">' + esc(kind) + '</p><h2 id="look-title">' + esc(d.name) + (up ? ' <i>' + '✦'.repeat(up) + '</i>' : '') + '</h2>' +
    '<p class="lk-act">' + C.actText(inst) + '</p>' +
    '<p class="lk-keep">' + (d.res ? 'A resource card. Free to play; it uses nobody’s turn.' : d.cant ? 'It cannot be played.' : (d.who === 'any' ? 'Anybody can act it.' : 'Only <b>' + esc(C.owners[d.who]?.name ?? '') + '</b> can act it.') + ' It costs <b>' + e.cost + '</b> Nerve each time.') + (C.cards[inst.id]?.price ? ' On the Row it is ' + C.cards[inst.id].price + ' to buy.' : '') + (C.canUp(inst) ? ' A Spark would sharpen it (' + C.upCost(inst) + ').' : '') + '</p>' +
    '<blockquote>' + esc(d.say ?? '') + '</blockquote>' +
    '<dl>' + C.glossary(inst).map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>').join('') + '</dl>' +
    '<p class="lk-close">CLICK, OR ESC, TO PUT IT DOWN</p></div></div>';
  lookEl.showModal();
  lookEl.scrollTop = 0;
  host?.sfx?.('reveal');
}
const fromEl = (el) => { try { return JSON.parse(el.dataset.look); } catch { return null; } };
if (globalThis.document) {
  document.addEventListener('contextmenu', (e) => { const card = e.target.closest?.('.tcard[data-look]'); if (!card) return; e.preventDefault(); const inst = fromEl(card); if (inst) examine(inst); });
  document.addEventListener('pointerover', (e) => { hovered = e.target.closest?.('.tcard[data-look]') ?? null; });
  addEventListener('keydown', (e) => {
    if (lookEl?.open && ['Escape', 'e', 'E', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); lookEl.close(); return; }
    if ((e.key === 'e' || e.key === 'E') && hovered?.isConnected && !e.metaKey && !e.ctrlKey) { const inst = fromEl(hovered); if (inst) { e.preventDefault(); e.stopImmediatePropagation(); examine(inst); } }
  }, true);
}
