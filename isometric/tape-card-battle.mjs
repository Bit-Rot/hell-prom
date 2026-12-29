// Chris Mechanic Experiment 1: the fight, played with a small deck.
// Same screen as the dice fight above the line (the creature, its card, what
// it means to do next); below it, a hand of five, three students who may each
// act one card, and the Row, where the cards you did not act buy a new one.
import * as C from './tape-cards.mjs';
import { rupture } from './tape-rupture.mjs';
import { icon } from './tape-icons.mjs';
import { tells } from './riso-foes.mjs';
import { tipAttr, esc, burst, lift, setupTips } from './riso-ui.mjs';

let root;
function mount() {
  if (root) return;
  setupTips();
  root = document.createElement('section');
  root.id = 'battle';
  root.className = 'cards';
  root.hidden = true;
  root.setAttribute('aria-label', 'Card fight');
  root.innerHTML =
    '<div class="battle-wash"></div>' +
    '<div class="battle-foe"><div class="battle-coach" hidden><p></p></div><img alt=""><img class="foe-also" alt="" hidden><div class="foe-card"><h2></h2><p class="foe-blurb"></p>' +
    '<div class="bar foe-bar"><i></i><u class="mark" hidden></u><span></span></div><div class="bar foe-guard" hidden><i></i><span></span></div><div class="chips foe-chips"></div><p class="foe-intent" aria-live="polite"></p><p class="foe-then"></p></div></div>' +
    '<div class="battle-you"><div class="you-top"><div class="bar you-bar"><i></i><span></span></div><div class="bar mind-bar" tabindex="0"><i></i><span></span></div><div class="chips you-chips"></div><div class="seats" role="group" aria-label="Who has acted"></div></div>' +
    '<div class="row-wrap"><div class="row-head"><b>THE ROW</b><span class="nerve" aria-live="polite"></span><small></small><button type="button" class="rerow"></button></div><div class="row" role="group" aria-label="The Row: cards you can buy with Nerve"></div></div>' +
    '<div class="hand" role="group" aria-label="Your hand"></div>' +
    '<p class="battle-log" aria-live="polite"></p>' +
    '<div class="battle-actions"><button type="button" class="piles"></button><button type="button" class="reroll"></button><button type="button" class="commit"></button></div>' +
    '<div class="pile-view" hidden></div></div>' +
    '<div class="battle-impact" aria-hidden="true"><i class="burst"></i><img alt=""><b></b></div>' +
    '<div class="battle-left" hidden aria-live="assertive"></div>' +
    '<div class="battle-teach" hidden role="note" aria-live="polite"><b></b><p></p><small></small><div class="teach-foot"><span class="teach-dots"></span><button type="button" class="teach-ok">OK</button><button type="button" class="teach-skip">no more tips</button></div><i class="teach-arrow"></i></div>' +
    '<div class="battle-rewind" aria-hidden="true"><b>◀◀ REWIND</b></div>' +
    '<div class="battle-sun" aria-hidden="true"></div>' +
    '<div class="battle-banner" hidden></div>';
  document.body.append(root);
}
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, still() || globalThis.__fast ? 0 : ms));

// Landing a hit: two frozen frames, a shake that scales with the damage, a number.
async function strike(hit, blocked) {
  const heavy = hit >= 7;
  const number = root.querySelector('.battle-impact b');
  number.textContent = hit ? '−' + hit : blocked ? 'BLOCKED' : '';
  root.style.setProperty('--amp', Math.min(34, 8 + hit * 2.6) + 'px');
  root.style.setProperty('--tilt', (hit % 2 ? -1 : 1) * Math.min(7, 2 + hit / 2) + 'deg');
  if (hit >= 3 && !still() && !globalThis.__fast) {
    root.classList.add('impact', 'impact-a');
    await wait(heavy ? 90 : 60);
    root.classList.replace('impact-a', 'impact-b');
    await wait(heavy ? 90 : 50);
    root.classList.remove('impact', 'impact-a', 'impact-b');
  }
  if (hit || blocked) {
    root.classList.add(hit ? 'strike' : 'clang', 'pop');
    const foe = root.querySelector('.battle-foe img');
    if (hit) burst(foe, 'dots', Math.min(20, 5 + hit * 2), { spread: 150 + hit * 8, size: 1.1 });
    await wait(hit ? (heavy ? 420 : 260) : 220);
    root.classList.remove('strike', 'clang', 'pop');
  }
}
async function ouch(taken) {
  root.style.setProperty('--amp', Math.min(26, 6 + taken * 2) + 'px');
  if (!still() && !globalThis.__fast) { root.classList.add('ouch-frame'); await wait(taken >= 6 ? 90 : 60); root.classList.remove('ouch-frame'); }
  root.classList.add('ouch');
  lift(root.querySelector('.you-bar'), '−' + taken, 'pink');
  await wait(340);
  root.classList.remove('ouch');
}

// spec: { foe, art, hp, maxHP, party, deck, names: { id: name }, face(id), practice, auto, guard, sting, deals, shortFirst,
//   luck(), useLuck(), sfx(name), banner(won, practice), linger, mode, opening, onOpen, onDraw, onClose, onTurn(out, s),
//   fx(kind): 'aligned' (hit hard: for a few frames everything is fine) | 'deep' (a card from further down: for a few frames it is worse),
//   benign: what it is called when everything is fine, unease: 0..1, how often the screen slips }
// Resolves to { won, hp, turns, bought: [{ inst, slot }], left: [inst], gone: [inst] }.
export async function fight(spec) {
  const { controls } = spec;
  if (controls?.autoWin) return { won: true, hp: spec.hp, turns: 0 };
  mount();
  const s = C.newFight({ noRow: spec.noRow, foe: spec.foe, hp: spec.hp, maxHP: spec.maxHP, party: spec.party, deck: spec.deck, guard: spec.guard, practice: spec.practice, deals: spec.deals, first: spec.first, shortFirst: spec.shortFirst, sting: spec.sting, mind: spec.mind, mindMax: spec.mindMax, room: spec.room, nerve: spec.nerve, haunts: spec.haunts, stall: spec.stall, double: spec.double, gift: spec.gift, rounds: spec.rounds });
  // Read the live setting even if it changes during this fight.
  s.preventHpLoss = () => !!controls?.god;
  const plain = (name) => String(name).replace(/\s*\(SANITY \d+\)/, '');
  globalThis.__cardFight = s;
  const $ = (q) => root.querySelector(q), sfx = (n) => spec.sfx?.(n), name = (id) => (spec.names?.[id] ?? C.owners[id]?.name ?? '').toUpperCase();
  root.hidden = false;
  root.dataset.mode = spec.mode ?? '';
  spec.onOpen?.(root, s);
  root.classList.toggle('practice', !!spec.practice);
  document.documentElement.classList.add('talking');
  $('.battle-banner').hidden = true;
  $('.battle-left').hidden = true;
  $('.pile-view').hidden = true;
  $('.battle-foe img').src = spec.art;
  $('.battle-foe img').classList.remove('down');
  // Two of them: the second stands a little behind the first and keeps her own time.
  { const also = $('.battle-foe .foe-also'); also.hidden = !spec.art2; also.classList.remove('down'); if (spec.art2) also.src = spec.art2; }
  $('.battle-impact img').src = spec.art;
  $('.battle-foe img').alt = spec.foe.name;
  $('h2').textContent = spec.foe.name;
  $('.foe-blurb').textContent = spec.foe.blurb ?? '';
  let luckUsed = false, freshFrom = 0, said = spec.opening ?? (s.opening ? 'You start with ' + s.opening + ' guard.' : spec.practice ? 'A hallway fight. Nothing here leaves a mark. Gold cards are Nerve: play them first.' : spec.teachRow ? 'New: the Row. Nerve buys the cards on it, and what you buy is yours.' : 'Gold cards are Nerve. Nerve acts cards and buys them. Right-click any card to look at it properly.');
  const log = (text) => { said = text; $('.battle-log').textContent = text; };
  const TAKE_KEY = 'hell-prom.experiments.cards-2.told-take'; let toldTake = false;

  const chip = (cls, label, n, tip) => '<span class="chip tchip ' + cls + '" tabindex="0"' + tipAttr(tip) + '><i>' + label + '</i><b>' + n + '</b></span>';
  const why = (c) => (c.why === 'nerve' ? 'NEEDS ' + c.need + ' NERVE' : c.why === 'acted' ? name(c.who === 'any' ? '' : c.who) + (c.who === 'any' ? 'NOBODY IS FREE' : ' HAS ACTED') : c.why === 'benched' ? name(c.who) + (s.seats[c.who]?.frozen ? ' CANNOT' : ' SITS OUT') : c.why === 'away' ? 'NOT HERE' : '');
  const draw = () => {
    const move = C.intent(s), veiled = C.hidden(s), n = s.foe.moves.length, nerve = s.nerve;
    $('.foe-bar i').style.width = (100 * s.foeHP) / s.foeMax + '%';
    $('.foe-bar span').textContent = s.foeHP + ' / ' + s.foeMax;
    $('.you-bar i').style.width = (100 * s.hp) / s.maxHP + '%';
    $('.you-bar span').textContent = 'BODY  ' + s.hp + ' / ' + s.maxHP;
    const mb = $('.mind-bar');
    mb.hidden = s.mind == null;
    if (s.mind != null) {
      mb.querySelector('i').style.width = (100 * s.mind) / s.mindMax + '%';
      mb.querySelector('span').textContent = 'SANITY  ' + s.mind + ' / ' + s.mindMax;
      mb.classList.toggle('low', s.mind <= 3);
      mb.dataset.tip = '<b class="tip-title">Sanity ' + s.mind + ' of ' + s.mindMax + '</b>Some of what it does takes a point; so does some of what it has left in your deck. A few cards give it back. With none left, what would have cost you sanity costs you ' + C.tune.mindOverflow + ' health instead, and when the fight is over something comes to look at you.';
    }
    // Its guard is a bar of its own under its health, and a shield on the picture.
    { const gb = $('.foe-guard'); gb.hidden = !s.foeGuard; gb.querySelector('i').style.width = Math.min(100, (100 * s.foeGuard) / Math.max(6, s.foeMax * 0.5)) + '%'; gb.querySelector('span').textContent = '◈ GUARD ' + s.foeGuard + ' · your hits come off this first'; $('.battle-foe').classList.toggle('guarded', s.foeGuard > 0); $('.battle-foe').dataset.guard = s.foeGuard || ''; }
    $('.foe-chips').innerHTML = (s.burn ? chip('burn', 'BURN', s.burn, '<b class="tip-title">Burning ' + s.burn + '</b>At the end of each turn it takes this much, then one less.') : '') +
      (s.exposed ? chip('expose', 'OPEN', '+' + s.exposed, '<b class="tip-title">Wide open</b>Every hit this turn lands ' + s.exposed + ' harder.') : '') +
      (s.veil > 0 ? chip('veil', '?', s.veil, '<b class="tip-title">It is not saying</b>Do ' + s.veil + ' more damage and you will see what it is planning again.') : '');
    $('.you-chips').innerHTML = (C.stallRisk(s) > 0 ? chip('ache', 'DRAGGING ON', Math.round(C.stallRisk(s) * 100) + '%', '<b class="tip-title">This has gone on too long</b>Each turn from here there is a growing chance that something gets into your hand, and what does is yours to keep. End it.') : '') + (s.guard ? chip('guard', 'GUARD', s.guard, '<b class="tip-title">Guard ' + s.guard + '</b>Comes off its next hit. Gone at the end of the turn.') : '') +
      (s.steady ? chip('guard', 'STEADY', '', '<b class="tip-title">Steady</b>The next thing that would cost you sanity this turn does not.') : '') +
      (s.weaken ? chip('weaken', 'ITS HIT', '−' + s.weaken, '<b class="tip-title">Off balance</b>Its next hit is ' + s.weaken + ' softer.') : '') +
      (s.boost ? chip('boost', 'NEXT CARD', '+' + s.boost, '<b class="tip-title">Set up</b>The next card acted does ' + s.boost + ' more.') : '') +
      (s.twice ? chip('boost', 'NEXT CARD', '×2', '<b class="tip-title">Checked twice</b>The next card acted happens twice.') : '') +
      (s.echo ? chip('boost', 'NEXT CARD', '+½', '<b class="tip-title">Encore</b>The next card acted happens once in full, then its numbers happen again at half strength.') : '') +
      (s.exposeNext ? chip('expose', 'NEXT TURN', '+' + s.exposeNext, '<b class="tip-title">Found the edge</b>Next turn, every hit lands ' + s.exposeNext + ' harder.') : '') +
      (s.ache ? chip('ache', 'ACHE', s.ache, '<b class="tip-title">Aching ' + s.ache + '</b>At the end of the turn you take ' + s.ache + ', straight past guard, then one less. Healing eases it.') : '');
    const markEl = $('.foe-bar .mark');
    markEl.hidden = !(s.hideAbove > 0 && s.foeHP > s.hideAbove);
    markEl.style.left = (100 * s.hideAbove) / s.foeMax + '%';
    const box = $('.foe-intent');
    box.classList.toggle('veiled', veiled);
    root.classList.toggle('unreal', C.blind(s));
    if (veiled) {
      box.classList.remove('telling');
      box.innerHTML = C.blind(s) ? '<b>Next: <span class="qqq">' + scramble('it does not matter') + '</span></b> None of this is real. You cannot read it while you are holding that.'
        : '<b>Next: <span class="qqq">?&thinsp;?&thinsp;?</span></b> ' + (s.veil > 0 ? 'Deal <b>' + s.veil + '</b> more damage to see it.' : 'Get its health down to the notch to see it.');
      $('.foe-then').textContent = 'Then: who can say';
    } else {
      const does = [move.dmg && icon('hit') + 'Hit <b>' + move.dmg + '</b>', move.guard && icon('guard') + 'Guard <b>' + move.guard + '</b>', move.heal && icon('mend') + 'Mend <b>' + move.heal + '</b>', move.charge && icon('charge') + 'winds up <b>+' + move.charge + '</b>',
        move.mind && s.mind != null && icon('sanity') + 'Sanity <b>−1</b>', move.dot && '<span' + tipAttr('<b class="tip-title">' + C.KW.ache[0] + '</b>' + C.KW.ache[1]) + '>' + icon('ache') + 'Ache <b>+' + C.acheOf(move) + '</b></span>', move.jam && icon('bench') + 'one of you sits out next turn', move.freeze && s.haunts && '<span class="leaves">' + icon('bench') + esc(name(s.haunts)) + ' will not be able to act next turn</span>', move.snag && icon('nexthand') + 'Next hand <b>−' + move.snag + '</b>', move.veil && icon('veil') + 'hides what comes after',
        move.take && '<span class="leaves takes"' + tipAttr('<b class="tip-title">It destroys a card</b>' + (move.from === 'deck' ? 'One card, at random, from your draw pile or your discards. Nothing you do with your hand stops it.' : 'One card, at random, from whatever is still in your hand when the turn ends. A card you have acted by then is safe.') + ' It never destroys a bad card, and it will not destroy your last ' + C.tune.takeFloor + '.<small class="tip-kw"><b>' + C.KW.destroy[0] + '</b> ' + C.KW.destroy[1] + '</small>') + '>' + icon('destroy') + 'Destroys <b>' + move.take + '</b> ' + (move.take === 1 ? 'card' : 'cards') + (move.from === 'deck' ? ' in your deck' : ' in your hand') + (s.ward ? ' (protected)' : '') + '</span>',
        s.deals && !s.dealtOut && s.at % n === s.deals[0] && '<span class="leaves">' + icon('bad') + 'adds a bad card to your deck</span>'].filter(Boolean).map((x) => '<span class="do">' + x + '</span>').join(' · ') || 'waits';
      box.innerHTML = '<b>Next: ' + esc(plain(move.name)) + '</b> ' + does + (s.also ? '<small class="also"' + tipAttr('<b class="tip-title">A second thing</b>' + s.also.tip) + '>And it also ' + esc(s.also.name) + '.</small>' : '') + (move.tell && tells[move.tell] ? '<small class="tell">' + icon('swing') + 'It is winding up. Guard, or put it off balance.</small>' : move.big ? '<small class="tell">This is the big one.</small>' : '');
      box.classList.toggle('telling', !!(move.tell || move.big));
      box.classList.toggle('taking', !!move.take);
      if (move.take && !toldTake && !spec.auto) { toldTake = true; try { if (!localStorage.getItem(TAKE_KEY)) { localStorage.setItem(TAKE_KEY, '1'); log(move.from === 'deck' ? 'NEW: this one DESTROYS a card in your deck. Destroyed cards do not come back. Nothing in your hand stops it; a card with Protect does.' : 'NEW: this one DESTROYS a card in your hand when the turn ends. Destroyed cards do not come back. What you act first is safe.'); } } catch {} }
      const later = n > 1 ? [1, 2].filter((k) => k < n).map((k) => { const m = s.foe.moves[(s.at + k) % n]; return esc(plain(m.name)) + (m.dmg ? ' ' + (m.dmg + s.bonus) : '') + (m.take ? ' (destroys a card)' : ''); }) : [];
      $('.foe-then').textContent = later.length && !move.veil ? 'Then: ' + later.join(' · ') : move.veil ? 'Then: who can say' : '';
    }
    box.dataset.tip = '<b class="tip-title">What it does next</b>This happens when you end the turn. Guard comes off it; so does anything that puts it off balance.';
    // Who has had their go.
    $('.seats').innerHTML = (spec.slots ?? s.party).map((id) => {
      if (!s.party.includes(id)) return '<span class="seat s-empty" aria-hidden="true"></span>';
      const seat = s.seats[id], again = !seat.benched && seat.acted >= 1 && (seat.acted < seat.allow || (s.bonusActs > 0 && s.bonusBy !== id && !s.extraUsed));
      const state = seat.benched ? 'out' : again ? 'again' : seat.acted ? 'done' : 'ready';
      return '<span class="seat s-' + state + (seat.frozen ? ' frozen' : '') + '" style="--who:' + C.owners[id].colour + '" tabindex="0"' +
        tipAttr('<b class="tip-title">' + esc(spec.names?.[id] ?? C.owners[id].name) + '</b>' + { out: seat.frozen ? esc(spec.frozenTip ?? 'It means too much. Cannot act a card this turn.') : 'Shaken. Sits this turn out and cannot act a card.', again: 'Has acted, and may act once more.', done: 'Has acted this turn.', ready: 'May act one card this turn: one of their own, or one that is anybody’s.' }[state]) +
        '>' + (spec.face ? '<img alt="" src="' + spec.face(id) + '">' : '') + '<b>' + esc(name(id)) + '</b><i>' + { out: seat.frozen ? 'CANNOT' : 'SITS OUT', again: 'AGAIN', done: 'ACTED', ready: 'READY' }[state] + '</i></span>';
    }).join('');
    // The Row.
    $('.nerve').innerHTML = 'NERVE <b>' + nerve + '</b>';
    $('.nerve').dataset.tip = '<b class="tip-title">Nerve ' + nerve + '</b>One pool. Resource cards (the gold ones) fill it. Acting a card spends it, and so does buying one from the Row. What you do not spend carries over to your next turn.';
    $('.row-head small').textContent = spec.practice && !spec.keeps ? 'buy with Nerve, any time in your turn · nothing bought here is kept' : s.room <= 0 ? 'the deck is full: ' + C.tune.cap + ' chosen cards. Destroy a card to make room' : 'buy with Nerve, any time in your turn. What you buy is yours' + (s.room <= 5 ? ' · room for ' + s.room + ' more' : '');
    root.classList.toggle('no-row', !!spec.noRow);
    $('.row').innerHTML = spec.noRow ? '' : s.row.map((slot, k) => {
      if (!slot.id) return '<span class="tcard gap" aria-hidden="true"></span>';
      const p = C.buyPrice(s, slot), inst = { id: slot.id, up: 0 }, d = C.cards[slot.id];
      return C.cardHTML(inst, { cls: 'mini' + (newOnRow.has(k) ? ' fresh' : '') + (p <= nerve && (s.room > 0 || spec.practice) && !s.pendingTear ? ' afford' : ' dear'), price: p,
        attrs: 'data-row="' + k + '"' + tipAttr(tipFor(inst) + '<i class="tip-foot">' + (slot.slot === 'found' ? d.clear ? 'A clear head. ' : d.risk ? 'From further down. ' : 'Lying about in here. ' : 'Something ' + esc(spec.names?.[slot.slot] ?? '') + ' finds in themselves. ') + p + ' Nerve to buy' + (d.res ? '.' : ', and ' + (d.cost ? d.cost + ' each time it is acted.' : 'free to act.')) + ' It goes to your discard and is yours from then on.</i>') });
    }).join('');
    newOnRow.clear();
    { const lk = spec.luck?.() ?? 0, rb = $('.rerow'); rb.innerHTML = 'LUCK <b>' + lk + '</b> <small>new row</small> <kbd>R</kbd>'; rb.disabled = !lk || !s.row.some((r) => r.id); rb.dataset.tip = '<b class="tip-title">A different Row</b>Spend one Luck and everything on the Row is swapped for something else. One card on the Row changes by itself at the end of every turn.'; }
    // The hand.
    const tearing = s.pendingTear > 0;
    root.classList.toggle('tearing', tearing);
    $('.hand').innerHTML = s.hand.map((inst, i) => {
      const c = C.can(s, i), d = C.defOf(inst), reason = c.ok || tearing ? '' : why(c);
      return C.cardHTML(inst, { cls: (tearing ? 'pick' : c.ok ? 'ready' : 'stuck') + (i >= freshFrom ? ' dealt' : '') + (c.ok && !c.res && c.cost === 0 && d.cost ? ' spotted' : ''), boost: c.ok && !c.res ? s.boost : 0,
        by: d.who === 'any' && !d.res && !d.cant && c.by ? (spec.names?.[c.by] ?? c.by) : null,
        attrs: 'data-i="' + i + '"' + (reason ? ' data-why="' + reason + '"' : '') + tipAttr(tipFor(inst) + '<i class="tip-foot">' + (tearing ? 'Click to Destroy it. It does not come back.' : d.cant ? 'It cannot be acted. It sits in your hand.' : d.res ? 'A resource card. Free to play, and it uses nobody’s turn.' : (c.by ? esc(spec.names?.[c.by] ?? c.by) + ' acts it. ' : '') + (d.cost ? 'Costs ' + d.cost + ' Nerve.' : 'Free.') + (reason ? ' ' + reason[0] + reason.slice(1).toLowerCase() + '.' : '')) + '</i>'), style: '--n:' + (i >= freshFrom ? i - freshFrom : i) });
    }).join('');
    freshFrom = Infinity;
    $('.battle-log').textContent = said;
    $('.piles').innerHTML = 'DECK <b>' + s.pile.length + '</b> · DISCARD <b>' + (s.discard.length + s.played.length) + '</b>' + (C.staticCount(s) ? ' · STATIC <b>' + C.staticCount(s) + '</b>' : '');
    $('.piles').dataset.tip = '<b class="tip-title">Your deck</b>When the deck runs out the tape rewinds: the discard is shuffled and becomes the deck. The first rewind in a fight is free. Every one after it adds a card of Static until the fight is over.<i class="tip-foot">Click to see what is where.</i>';
    const luck = spec.luck?.() ?? 0;
    $('.reroll').innerHTML = 'LUCK <b>' + luck + '</b> <small>new hand</small> <kbd>L</kbd>';
    $('.reroll').disabled = !luck || luckUsed || !s.hand.length;
    $('.reroll').dataset.tip = '<b class="tip-title">Luck</b>Spend one Luck to Discard this hand and Draw the same number again. Once a turn. It is the same Luck the rooms ask for.';
    const anyReady = s.hand.some((_, i) => C.can(s, i).ok);
    $('.commit').innerHTML = tearing ? 'CHOOSE A CARD TO DESTROY' : 'END TURN <kbd>Enter</kbd>' + (nerve ? '<small>' + nerve + ' Nerve carries over</small>' : '');
    $('.commit').classList.toggle('go', !anyReady && !tearing);
    spec.onDraw?.(s, root);
    placeTip();
    // Cards slide in when they are dealt: point again once they have landed.
    if (teach.on) { clearTimeout(teach.t1); clearTimeout(teach.t2); teach.t1 = setTimeout(placeTip, 380); teach.t2 = setTimeout(placeTip, 800); }
  };
  // ---- the first fight explains itself: one small pop-up at a time, pointing at the thing, gone as soon as you do it
  const tips = [
    { key: 'gold', at: () => root.querySelector('.hand .tcard.res.ready') ?? root.querySelector('.hand .tcard.res'), title: 'GOLD CARDS GIVE NERVE', text: 'Click one. It is free.' },
    { key: 'act', at: () => [...root.querySelectorAll('.hand .tcard.ready')].find((el) => !el.classList.contains('res')), title: 'CLICK A CARD TO USE IT', text: 'Its cost in Nerve is in the corner.' },
    { key: 'team', at: () => $('.seats'), title: 'YOUR TEAM', text: 'Each of you can use one card a turn. Some cards belong to one person: the name is on the card.', ok: true },
    { key: 'next', at: () => $('.foe-intent'), side: 'left', title: 'WHAT THEY WILL DO NEXT', text: 'You can always see their next move. Guard against it, or hit first.', ok: true },
    { key: 'row', at: () => root.querySelector('.row .tcard.afford') ?? root.querySelector('.row .tcard:not(.gap)'), title: 'THIS IS THE ROW', text: 'Nerve also buys cards. A card you buy goes into your deck and stays there: it is yours from now on.', note: 'Its price to buy and its cost to act are both on it.', ok: true },
    { key: 'save', at: () => $('.nerve'), title: 'NERVE YOU DO NOT SPEND IS KEPT', text: 'It is still yours next turn, so you can save up for something on the Row.', ok: true },
    { key: 'end', at: () => $('.commit'), title: 'END TURN WHEN YOU ARE DONE', text: 'Then they take their move.' },
  // The first fight teaches acting and Nerve and has no Row. The second fight opens the Row and teaches only that.
  ].filter((t) => (spec.teachRow ? ['row', 'save'].includes(t.key) : !['row', 'save'].includes(t.key) || !spec.noRow));
  const teach = { on: (!!spec.teach || !!spec.teachRow) && !spec.auto, done: new Set(), target: null };
  const taught = (key) => { if (!teach.on || teach.done.has(key)) return; teach.done.add(key); placeTip(); };
  const placeTip = () => {
    const box = $('.battle-teach');
    teach.target?.classList.remove('teach-target');
    teach.target = null;
    // The first thing not yet done that is actually on the screen to point at.
    const k = teach.on && !busyTeach() ? tips.findIndex((t) => !teach.done.has(t.key) && t.at()) : -1, tip = tips[k], el = tip?.at();
    teach.showing = tip?.key ?? null;
    if (!tip || !el) { box.hidden = true; return; }
    box.querySelector('b').textContent = tip.title;
    box.querySelector('p').textContent = tip.text;
    box.querySelector('small').textContent = tip.note ?? '';
    box.querySelector('small').hidden = !tip.note;
    box.querySelector('.teach-ok').hidden = !tip.ok;
    box.querySelector('.teach-dots').innerHTML = tips.map((_, n) => '<i class="' + (n === k ? 'on' : n < k ? 'was' : '') + '"></i>').join('');
    box.hidden = false;
    // Above the thing it is about, arrow down, kept on the screen.
    const r = el.getBoundingClientRect(), R = root.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight;
    const arrow = box.querySelector('.teach-arrow');
    box.classList.toggle('side-left', tip.side === 'left');
    if (tip.side === 'left') {
      // Beside it, arrow pointing right.
      const cy = r.top + r.height / 2 - R.top, top = Math.max(8, Math.min(R.height - h - 8, cy - h / 2));
      box.style.left = Math.max(8, r.left - R.left - w - 16) + 'px';
      box.style.top = top + 'px';
      arrow.style.left = '';
      arrow.style.top = Math.max(14, Math.min(h - 14, cy - top)) + 'px';
    } else {
      const cx = r.left + r.width / 2 - R.left, left = Math.max(8, Math.min(R.width - w - 8, cx - w / 2));
      box.style.left = left + 'px';
      box.style.top = Math.max(8, r.top - R.top - h - 14) + 'px';
      arrow.style.top = '';
      arrow.style.left = Math.max(14, Math.min(w - 14, cx - left)) + 'px';
    }
    el.classList.add('teach-target');
    teach.target = el;
  };
  const busyTeach = () => !$('.battle-left').hidden || !!s.pendingTear || root.classList.contains('ending') || root.classList.contains('foe-turn');
  root.querySelector('.teach-ok').onclick = (e) => { e.stopPropagation(); if (teach.showing) taught(teach.showing); };
  root.querySelector('.teach-skip').onclick = (e) => { e.stopPropagation(); teach.on = false; placeTip(); };
  const onResize = () => placeTip();
  addEventListener('resize', onResize);
  const newOnRow = new Set();
  const tipFor = (inst) => { const d = C.defOf(inst), up = inst.up || 0; return '<b class="tip-title">' + esc(d.name) + (up ? ' ' + '✦'.repeat(up) : '') + '</b>' + C.actText(inst) + (C.keywordLines(inst).length ? '<small class="tip-kw">' + C.keywordLines(inst).join('<br>') + '</small>' : '') +
    C.refsOf(inst).map((ref) => { const r = C.defOf(ref); return '<span class="tip-ref"><span class="tip-ref-art" style="background-image:url(' + C.artOf(r) + ')"></span><span><b>' + esc(r.name) + '</b>' + (C.isBad(ref) ? ' <i>a bad card</i>' : '') + '<br>' + C.actText(ref) + '</span></span>'; }).join(''); };
  const scramble = (text) => text.replace(/[a-z]/gi, (ch) => (Math.random() < 0.45 ? '▓░#%?/0x'[Math.floor(Math.random() * 8)] : ch));
  // Hit hard enough, and for a few frames everything lines up: an ordinary room, an ordinary thing in it, nothing wrong at all.
  const aligned = async () => {
    if (still() || root.dataset.mode === 'infinite') return;
    const h2 = $('h2'), box = $('.foe-intent'), was = [h2.textContent, box.innerHTML];
    h2.textContent = spec.benign ?? 'NOTHING. AN EMPTY ROOM.';
    box.innerHTML = '<b>Next: nothing.</b> It is a nice evening.';
    root.classList.add('aligned');
    spec.fx?.('aligned');
    await new Promise((r) => setTimeout(r, globalThis.__fast ? 0 : 270));
    root.classList.remove('aligned');
    h2.textContent = was[0]; box.innerHTML = was[1];
  };
  // A card from further down: for a few frames the thing in front of you is what it really is.
  const deeper = async () => {
    if (still()) return;
    const h2 = $('h2'), was = h2.textContent;
    h2.textContent = scramble(was);
    root.classList.add('deeper');
    spec.fx?.('deep');
    await new Promise((r) => setTimeout(r, globalThis.__fast ? 0 : 300));
    root.classList.remove('deeper');
    h2.textContent = was;
  };
  const showPiles = () => {
    const el = $('.pile-view');
    if (!el.hidden) { el.hidden = true; return; }
    // Whole cards, one of each, with how many: you can hover them here as you can in your hand.
    const list = (cards) => { const by = new Map(); for (const inst of cards) { const d = C.defOf(inst), k = d.name + '|' + (inst.up || 0); if (by.has(k)) by.get(k).n++; else by.set(k, { inst, n: 1, name: d.name }); }
      return [...by.values()].sort((x, y) => x.name.localeCompare(y.name)).map((v) => '<li>' + C.cardHTML(v.inst, { cls: 'mini', attrs: tipAttr(tipFor(v.inst)) }) + (v.n > 1 ? '<b class="pv-n">×' + v.n + '</b>' : '') + '</li>').join('') || '<li class="none">nothing</li>'; };
    el.innerHTML = '<div><b>DECK · ' + s.pile.length + '</b><small>in no particular order</small><ul>' + list(s.pile) + '</ul></div><div><b>DISCARD · ' + (s.discard.length + s.played.length) + '</b><small>comes back at the next rewind</small><ul>' + list([...s.discard, ...s.played]) + '</ul></div>' +
      (s.aside.length ? '<div><b>SET ASIDE · ' + s.aside.length + '</b><small>back when the fight is over</small><ul>' + list(s.aside) + '</ul></div>' : '');
    el.hidden = false;
  };
  const leftWith = async (inst, title) => {
    const box = $('.battle-left');
    box.innerHTML = '<p>' + title + '</p>' + C.cardHTML(inst, { cls: 'big', say: true }) + '<small>It is in your deck now, and it will still be there tomorrow. ' + C.tune.removeCost + ' Sparks Destroy it. A clear head on the Row will deal with it too.</small>';
    box.hidden = false;
    await wait(spec.auto ? 300 : 2600);
    box.hidden = true;
  };
  // Something of yours that it has taken. It does not come back.
  const takenFrom = async (inst, from) => {
    const box = $('.battle-left'), bait = C.defOf(inst).bait;
    box.innerHTML = '<p>' + (bait ? 'IT DESTROYS THE BAIT' : 'IT DESTROYS SOMETHING OF YOURS') + '</p>' + C.cardHTML(inst, { cls: 'big taken', say: true }) + '<small>' + (bait ? 'That is what Bait is for. Everything else is where you left it.' : 'Destroyed: it is out of your deck and it does not come back. ' + (from === 'deck' ? 'It came out of your deck, where nothing in your hand could have stopped it.' : 'It chose from what was still in your hand. A card you act before the turn ends is safe.')) + '</small>';
    box.classList.add('took');
    box.hidden = false;
    await wait(spec.auto ? 300 : 2400);
    box.hidden = true;
    box.classList.remove('took');
  };
  const rewindFx = async () => {
    sfx('rewind');
    root.classList.add('rewinding');
    await wait(520);
    root.classList.remove('rewinding');
  };
  draw();
  globalThis.__cardDraw = draw;
  if (s.rewound) await rewindFx();

  return new Promise((done) => {
    let busy = false;
    const finish = async (won) => {
      busy = true;
      if (controls) controls.win = null;
      if (won && !spec.practice && !still() && !globalThis.__fast) {
        root.style.setProperty('--tilt', '-6deg');
        root.classList.add('impact', 'impact-a'); await wait(130);
        root.classList.replace('impact-a', 'impact-b'); await wait(110);
        root.classList.remove('impact', 'impact-b');
        for (const el of root.querySelectorAll('.battle-foe > img')) el.classList.add('down');
      }
      const banner = $('.battle-banner');
      banner.textContent = spec.banner?.(won, !!spec.practice) ?? (won ? 'IT STOPS MOVING.' : 'THE PICTURE GOES.');
      banner.dataset.result = won || spec.practice ? 'won' : 'lost';
      banner.hidden = false;
      delete banner.dataset.hold;
      if (spec.hold && !spec.auto) {
        // This one stays until somebody says so: a click anywhere, or Enter. (A moment first, so the key that ended the turn does not also dismiss it.)
        await wait(700);
        banner.dataset.hold = '1';
        await new Promise((go) => {
          const off = () => { root.removeEventListener('click', onClick, true); removeEventListener('keydown', onKey, true); go(); };
          const onClick = (e) => { e.stopPropagation(); e.preventDefault(); off(); };
          const onKey = (e) => { if (e.repeat || !['Enter', ' ', 'Spacebar'].includes(e.key)) return; e.stopPropagation(); e.preventDefault(); off(); };
          root.addEventListener('click', onClick, true);
          addEventListener('keydown', onKey, true);
        });
        delete banner.dataset.hold;
      } else await wait(spec.linger ?? 1500);
      spec.onClose?.(root, won);
      root.dataset.mode = '';
      root.hidden = true;
      $('.battle-left').hidden = true;
      document.documentElement.classList.remove('talking');
      root.onclick = null; clearInterval(slipTimer);
      removeEventListener('keydown', keys);
      removeEventListener('resize', onResize);
      const sp = C.spoils(s);
      done({ won, hp: s.hp, mind: s.mind, helped: null, turns: s.turn + 1, bought: spec.practice && !spec.keeps ? [] : sp.bought.filter((b) => !sp.gone.includes(b.inst)), left: spec.practice ? [] : sp.left.filter((x) => !sp.gone.includes(x)), gone: spec.practice ? [] : sp.gone, taken: spec.practice ? [] : sp.taken });
    };
    const ready = () => {
      busy = false;
      if (controls?.autoWin) finish(true);
      else if (spec.auto) step();
    };
    const play = async (i) => {
      const inst = s.hand[i], d = C.defOf(inst), el = root.querySelector('.hand .tcard[data-i="' + i + '"]');
      // Something is being torn out: the card you click is the one that goes.
      if (s.pendingTear) {
        const t = C.tear(s, i);
        sfx('tear');
        el?.classList.add('torn');
        busy = true;
        await rupture(root, { strength: 0.55, at: el, sfx });
        log(d.name.toUpperCase() + ' is Destroyed.' + (t?.paid?.gain ? ' Nerve +' + t.paid.gain + '.' : '') + (t?.paid?.stun ? ' It takes it from his hand, and this turn it does nothing else.' : '') + (s.pendingTear ? ' One more.' : ''));
        lift($('.piles'), 'DESTROYED', 'gold');
        await wait(120);
        draw();
        ready();
        return t;
      }
      const c = C.can(s, i);
      if (!c.ok) {
        sfx('no');
        el?.classList.remove('nope'); void el?.offsetWidth; el?.classList.add('nope');
        log(c.why === 'cant' ? d.name.toUpperCase() + ' cannot be played. It sits there until something deals with it.' : c.why === 'nerve' ? d.name.toUpperCase() + ' costs ' + c.need + ' Nerve. You have ' + s.nerve + '. Play a resource card, or wait a turn: Nerve carries over.' : why(c) + '.');
        return;
      }
      busy = true;
      $('.pile-view').hidden = true;
      taught(c.res ? 'gold' : 'act');
      if (!c.res) teach.done.add('gold');
      el?.classList.add(c.res ? 'cashed' : 'played');
      sfx(c.res ? 'keep' : 'land');
      await wait(c.res ? 150 : 210);
      const hpWas = s.hp, out = C.act(s, i), fx = C.eff(inst).fx;
      const parts = [];
      if (out.gained) parts.push('+' + out.gained + ' Nerve');
      if (out.spentAll != null) parts.push('all ' + out.spentAll + ' Nerve into it');
      if (out.dealt || out.blocked) parts.push(out.dealt + (out.blocked ? ' (' + out.blocked + ' on its guard)' : '') + (out.twice ? ', twice over' : out.echo ? ', the second time at half' : ''));
      if (out.guard) parts.push('guard ' + out.guard);
      if (out.healed) parts.push('mend ' + out.healed);
      if (out.weakened > 0) parts.push('Daze ' + out.weakened);
      if (out.weakened < 0) parts.push('its next hit +' + -out.weakened);
      if (out.calmed) parts.push('Sanity +' + out.calmed);
      if (out.mindLost) parts.push('Sanity −' + out.mindLost);
      if (out.mindHurt) parts.push('no Sanity left to pay with: ' + out.mindHurt + ' health instead');
      if (fx.burn) parts.push('Burn ' + fx.burn);
      if (out.drew) parts.push('draw ' + out.drew);
      if (out.recoil) parts.push('it costs you ' + out.recoil);
      if (fx.benchSelf && out.by) parts.push(name(out.by) + ' sits out next turn');
      if (out.banished) parts.push(C.defOf(out.banished).name + ' Set aside');
      if (out.banishedAll?.length) parts.push(out.banishedAll.map((x) => C.defOf(x).name).join(' and ') + ' Set aside');
      else if (out.banishedAll) parts.push('there was nothing to Set aside');
      if (out.took) parts.push(C.defOf(out.took).name + ' is added to your deck');
      if (out.gone) parts.push('Destroyed after use');
      if (out.warding) parts.push(fx.ward > 1 ? 'Protect all' : 'Protect 1');
      if (out.rehanded != null) parts.push('hand Discarded, a new one drawn');
      if (out.reclaimed) parts.push(out.reclaimed.map((x) => C.defOf(x).name).join(' and ') + ' returns to your hand');
      else if (fx.reclaim) parts.push('nothing has been Destroyed, so nothing returns');
      if (fx.buyToHand) parts.push('the next card you buy comes straight to your hand');
      if (out.tearing) parts.push('now choose a card in your hand to Destroy');
      freshFrom = out.drew > 0 ? s.hand.length - out.drew : Infinity;
      log((c.res ? '' : name(out.by) + ' · ') + d.name.toUpperCase() + (parts.length ? ': ' + parts.join(', ') + '.' : '.'));
      draw();
      if (out.gained || out.paid || out.spentAll != null) { const n = $('.nerve'); n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump'); }
      if (d.deep) await deeper();
      if (out.dealt || out.blocked) await strike(out.dealt, out.blocked);
      if (out.banishedAll?.length || out.banished) { sfx('mindgain'); lift($('.piles'), 'SET ASIDE', 'gold'); }
      if (out.took && !out.won) { sfx('mindloss'); await leftWith(out.took, 'YOU BROUGHT SOMETHING BACK WITH YOU'); }
      if (out.guard) { sfx('guard'); lift($('.you-bar'), '+' + out.guard + ' GUARD', 'teal'); }
      if (out.healed) { sfx('mend'); burst($('.you-bar'), 'hearts', 6, { up: true, spread: 80 }); lift($('.you-bar'), '+' + out.healed, 'teal'); }
      if (out.weakened > 0) { sfx('daze'); lift($('.foe-intent'), '−' + out.weakened, 'gold'); }
      if (out.calmed) { sfx('mindgain'); lift($('.mind-bar'), '+' + out.calmed, 'violet'); }
      if (out.mindLost) { sfx('mindloss'); lift($('.mind-bar'), '−' + out.mindLost, 'pink'); root.classList.add('mind-hit'); setTimeout(() => root.classList.remove('mind-hit'), 320); }
      if (fx.burn) burst($('.battle-foe img'), 'burn', 10, { up: true });
      if (out.drew) sfx('blip');
      if (out.recoil || s.hp < hpWas) lift($('.you-bar'), '−' + (hpWas - s.hp), 'pink');
      if (s.rewound) { s.rewound = false; await rewindFx(); }
      if (out.won) return finish(true);
      if (!(out.dealt || out.blocked) && !c.res) await wait(140);
      ready();
    };
    // Buy from the Row, now, out of the same Nerve.
    const buyNow = async (k) => {
      if (spec.noRow) return;
      const slot = s.row[k], el = root.querySelector('.row .tcard[data-row="' + k + '"]'), p = C.buyPrice(s, slot);
      const nope = (text) => { sfx('no'); el?.classList.remove('nope'); void el?.offsetWidth; el?.classList.add('nope'); log(text); };
      if (s.pendingTear) return nope('First choose a card in your hand to Destroy.');
      if (s.over) return;
      if (s.room <= 0 && (!spec.practice || spec.keeps)) return nope('The deck is full: ' + C.tune.cap + ' chosen cards. Destroy a card and there is room.');
      if (p > s.nerve) return nope(C.cards[slot.id].name.toUpperCase() + ' costs ' + p + ' Nerve to buy. You have ' + s.nerve + '. What you do not spend carries over.');
      busy = true;
      const out = C.buy(s, k);
      taught('row');
      sfx('crate');
      el?.classList.add('bought');
      log('Bought: ' + C.cards[out.inst.id].name.toUpperCase() + (out.price ? ', for ' + out.price : ', for nothing') + (out.toHand ? '. It is in your hand, and it is yours.' : '. It is in your discard, and it is yours.'));
      await wait(380);
      draw();
      const n = $('.nerve'); n.classList.remove('bump'); void n.offsetWidth; n.classList.add('bump');
      ready();
    };
    const end = async () => {
      // A card that Destroys has to destroy something. (Only an empty hand lets it go.)
      if (s.pendingTear && s.hand.length) { sfx('no'); log('Choose a card in your hand to Destroy. It has to be one of them.'); const c = $('.commit'); c.classList.remove('nope'); void c.offsetWidth; c.classList.add('nope'); return; }
      if (s.pendingTear) { C.tear(s, -1); draw(); if (spec.auto) step(); return; }
      busy = true;
      $('.pile-view').hidden = true;
      // Ending a turn settles every tip: the lesson is over once somebody has got through a turn by themselves.
      if (teach.on) { for (const t of tips) teach.done.add(t.key); placeTip(); }
      const out = C.endTurn(s);
      luckUsed = false;
      const parts = [];
      root.classList.add('ending');
      if (out.mindLost) { sfx('mindloss'); lift($('.mind-bar'), '−' + out.mindLost, 'pink'); parts.push('what is still in your hand: Sanity −' + out.mindLost); }
      if (out.keptHurt) { parts.push('what is still in your hand: you take ' + out.keptHurt); await ouch(out.keptHurt); }
      if (out.burned) {
        parts.push('Burn: it takes ' + out.burned);
        burst($('.battle-foe img'), 'burn', 10, { up: true, spread: 120 });
        lift($('.foe-bar'), '−' + out.burned, 'violet');
        root.classList.add('singe'); await wait(260); root.classList.remove('singe');
      }
      if (out.move && !out.won) {
        root.classList.add('foe-turn');
        await wait(180);
        parts.push(out.move.dmg ? plain(out.move.name) + ': you take ' + out.taken + (out.move.dmg - out.taken > 0 ? ' (' + (out.move.dmg - out.taken) + ' stopped)' : '') : plain(out.move.name));
        if (out.taken >= 6 && !out.lost) await aligned();
        if (out.taken) await ouch(out.taken);
        else if (out.move.dmg) { sfx('guard'); burst($('.you-bar'), 'dots', 8, { spread: 80 }); lift($('.you-bar'), 'BLOCKED', 'teal'); await wait(240); }
        else await wait(260);
        if (out.thorned) { parts.push('it catches ' + out.thorned + ' on the way in'); lift($('.foe-bar'), '−' + out.thorned, 'green'); }
        root.classList.remove('foe-turn');
      }
      if (out.stunned) { parts.push('it takes what was held out to it and does nothing else'); await wait(260); }
      if (out.warded) { parts.push('it reaches for a card and the card is Protected'); sfx('guard'); lift($('.piles'), 'PROTECTED', 'teal'); await rupture(root, { strength: 0.3, at: $('.piles'), sfx }); }
      if (out.tookNothing && !out.lostCards) parts.push('it reaches for a card and finds nothing it can Destroy');
      if (out.lostCards) parts.push('it Destroys ' + out.lostCards.map((x) => C.defOf(x).name.toUpperCase()).join(' and '));
      if (out.trapped) { parts.push('the string goes tight and it takes ' + out.trapped); lift($('.foe-bar'), '−' + out.trapped, 'green'); }
      if (out.moveMind) { sfx('mindloss'); lift($('.mind-bar'), '−' + out.moveMind, 'pink'); parts.push('Sanity −' + out.moveMind); root.classList.add('mind-hit'); setTimeout(() => root.classList.remove('mind-hit'), 320); }
      if (out.moveSteadied) parts.push('it goes for your Sanity and you hold steady');
      if (out.mindHurt) parts.push('no Sanity left to take: ' + out.mindHurt + ' health instead');
      spec.onTurn?.(out, s);
      if (out.ached) { parts.push('Ache: you take ' + out.ached); lift($('.you-bar'), '−' + out.ached, 'violet'); }
      if (out.aching) parts.push('Ache ' + out.aching);
      if (out.benched) { parts.push(name(out.benched) + ' is shaken and sits out next turn'); }
      if (out.frozen) { parts.push(spec.frozen ?? name(out.frozen) + ' cannot move'); sfx('no'); }
      if (out.also) parts.push('it also ' + out.also.name);
      if (out.snagged) parts.push('next hand −' + out.snagged);
      if (out.veiled) parts.push('you can no longer see what it is planning');
      if (out.revealed) parts.push('you can see what it is up to again');
      log(parts.map((x) => x[0].toUpperCase() + x.slice(1)).join('. ') + (parts.length ? '.' : 'Nothing happens. It is worse.'));
      root.classList.remove('ending');
      if (out.lostCards && !out.lost) for (const inst of out.lostCards) { sfx('tear'); lift($('.piles'), 'DESTROYED', 'pink'); const went = rupture(root, { strength: 1, at: out.move?.from === 'deck' ? $('.piles') : $('.hand'), sfx }); spec.fx?.('destroyed'); await went; await takenFrom(inst, out.move?.from); }
      if (out.won || out.lost) { draw(); return finish(out.won); }
      if (out.rotated) newOnRow.add(out.rotated.k);
      // Broken up after so many rounds, whoever is ahead.
      if (out.called || (spec.rounds && s.turn >= spec.rounds)) { draw(); return finish(false); }
      // Some of them leave something with you.
      if (out.stalled) {
        sfx('mindloss');
        log(parts.map((x) => x[0].toUpperCase() + x.slice(1)).join('. ') + '. This has gone on too long: ' + C.defOf(out.stalled).name.toUpperCase() + ' is in your hand.');
        await leftWith(out.stalled, 'THIS HAS GONE ON TOO LONG');
      }
      if (out.left) {
        sfx('mindloss');
        log(parts.map((x) => x[0].toUpperCase() + x.slice(1)).join('. ') + '. ' + C.defOf(out.left).name.toUpperCase() + ' is in your deck now.');
        await leftWith(out.left, 'IT LEAVES SOMETHING WITH YOU');
      }
      freshFrom = 0;
      draw();
      sfx('chalk');
      if (out.rewound) await rewindFx();
      ready();
    };
    const luck = async () => {
      if (!(spec.luck?.() > 0) || luckUsed || busy) return;
      busy = true;
      spec.useLuck?.();
      luckUsed = true;
      sfx('roll');
      root.querySelectorAll('.hand .tcard').forEach((el) => el.classList.add('played'));
      await wait(220);
      const re = C.redraw(s);
      freshFrom = 0;
      log('Luck. A different five.');
      draw();
      if (re) await rewindFx();
      ready();
    };
    const newRow = async () => {
      if (!(spec.luck?.() > 0) || busy || s.over || !s.row.some((r) => r.id)) return;
      busy = true;
      spec.useLuck?.();
      sfx('roll');
      root.querySelectorAll('.row .tcard:not(.gap)').forEach((el) => el.classList.add('bought'));
      await wait(240);
      for (const c of C.rerow(s)) newOnRow.add(c.k);
      log('Luck. A different Row.');
      draw();
      ready();
    };
    // In the fights that earn it, now and then, the screen is not quite where it was. Sparingly: this is The End's trick, lent out.
    const slipTimer = setInterval(() => {
      if (root.hidden) return clearInterval(slipTimer);
      const unease = Math.min(0.9, (spec.unease ?? 0) + (C.blind(s) ? 0.45 : 0));
      if (busy || still() || globalThis.__fast || root.dataset.mode === 'infinite' || Math.random() > unease * 0.5) return;
      const h2 = $('h2'), then = $('.foe-then'), was = [h2.textContent, then.textContent];
      h2.textContent = scramble(was[0]); then.textContent = scramble(was[1]);
      root.querySelectorAll('.hand .tcard, .row .tcard').forEach((el) => { el.style.setProperty('--sx', ((Math.random() - 0.5) * 26).toFixed(0) + 'px'); el.style.setProperty('--sy', ((Math.random() - 0.5) * 18).toFixed(0) + 'px'); el.style.setProperty('--sr', ((Math.random() - 0.5) * 9).toFixed(1) + 'deg'); });
      root.classList.add('slip');
      setTimeout(() => { root.classList.remove('slip'); if ($('h2').textContent !== spec.foe.name && root.dataset.mode !== 'infinite' && !root.classList.contains('aligned') && !root.classList.contains('deeper')) { $('h2').textContent = was[0]; } $('.foe-then').textContent = was[1]; }, 240 + Math.random() * 200);
    }, 2300);
    // The automatic player (tests, and anyone who would rather watch).
    const step = async () => {
      await wait(120);
      const m = C.autoMove(s);
      if (m.tear != null) { if (m.tear < 0) { C.tear(s, -1); draw(); return step(); } return play(m.tear); }
      if (m.buy != null) return buyNow(m.buy);
      if (m.end) end(); else play(m.act);
    };
    // 1 to 9 act a card (Shift throws it); L is Luck; Enter ends the turn.
    const keys = (e) => {
      if (root.hidden) return removeEventListener('keydown', keys);
      if (busy || e.metaKey || e.ctrlKey || e.altKey) return;
      const digit = /^Digit([1-9])$/.exec(e.code);
      if (digit) { e.preventDefault(); if (s.hand[digit[1] - 1]) play(digit[1] - 1); }
      else if (e.key.toLowerCase() === 'l') { e.preventDefault(); luck(); }
      else if (e.key.toLowerCase() === 'r' && !spec.noRow) { e.preventDefault(); newRow(); }
      else if (e.key === 'Enter' && !e.target.closest?.('button')) { e.preventDefault(); end(); }
      else if (e.key === 'Escape') $('.pile-view').hidden = true;
    };
    addEventListener('keydown', keys);
    root.onclick = (e) => {
      if (busy) return;
      const card = e.target.closest('.hand .tcard');
      if (card) return play(+card.dataset.i);
      const slot = e.target.closest('.row .tcard[data-row]');
      if (slot) return buyNow(+slot.dataset.row);
      if (e.target.closest('.piles')) return showPiles();
      if (e.target.closest('.reroll')) return luck();
      if (e.target.closest('.rerow')) return newRow();
      if (e.target.closest('.commit')) return end();
      if (!e.target.closest('.pile-view')) $('.pile-view').hidden = true;
    };
    if (controls) controls.win = () => { if (!busy) finish(true); };
    ready();
  });
}
