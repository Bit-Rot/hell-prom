// Dice battle overlay for SCHOOL DRAFT 1. Roll three dice, lock what you
// like, reroll the rest twice, then commit against the foe's shown move. A
// friend can step in once a fight, and whoever you are fighting may have
// something to say about how it is going.
import { newFight, intent, resolve, assist, roll, plan, hidden, whole, kindOf, isRare, isBlank, blank } from './riso-dice.mjs';
import { tells } from './riso-foes.mjs';
import { faceHTML, faceText, faceTip, tips, tipAttr, icon, esc, burst, rain, lift, setupTips } from './riso-ui.mjs';

export { faceHTML, faceText };

let root;
function mount() {
  if (root) return;
  setupTips();
  root = document.createElement('section');
  root.id = 'battle';
  root.hidden = true;
  root.setAttribute('aria-label', 'Dice battle');
  root.innerHTML =
    '<div class="battle-wash"></div>' +
    '<div class="battle-foe"><div class="battle-coach" hidden aria-live="polite"><p></p></div><img alt=""><div class="foe-card"><h2></h2><p class="foe-blurb"></p>' +
    '<div class="bar foe-bar"><i></i><u class="mark" hidden></u><span></span></div><div class="chips foe-chips"></div><p class="foe-intent" aria-live="polite"></p><p class="foe-then"></p></div></div>' +
    '<div class="battle-you"><div class="you-top"><div class="bar you-bar"><i></i><span></span></div><div class="chips you-chips"></div></div>' +
    '<div class="dice" role="group" aria-label="Your dice. Select a die to lock or unlock it."></div>' +
    '<p class="battle-log" aria-live="polite"></p>' +
    '<div class="battle-actions"><div class="helpers" role="group" aria-label="Friends who will step in"></div><button type="button" class="reroll"></button><button type="button" class="commit">Commit <kbd>Enter</kbd></button></div></div>' +
    '<div class="battle-impact" aria-hidden="true"><i class="burst"></i><img alt=""><b></b></div>' +
    '<div class="battle-cutin" hidden aria-hidden="true"><i class="band"></i><i class="band two"></i><img alt=""><div class="cut-text"><b></b><span></span><em></em></div></div>' +
    '<div class="battle-partner" hidden aria-live="polite"><img alt=""><p></p></div>' +
    '<div class="battle-banner" hidden></div>';
  document.body.append(root);
}
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, still() || globalThis.__fast ? 0 : ms));

// Landing a hit: two frozen impact frames (the foe as a flat silhouette on a
// burst), then a shake that scales with the damage, and a number that pops.
async function strike(hit, blocked) {
  const heavy = hit >= 8;
  const number = root.querySelector('.battle-impact b');
  number.textContent = hit ? '−' + hit : blocked ? 'Blocked' : '';
  root.style.setProperty('--amp', Math.min(34, 8 + hit * 2.6) + 'px');
  root.style.setProperty('--tilt', (hit % 2 ? -1 : 1) * Math.min(7, 2 + hit / 2) + 'deg');
  if (hit && !still() && !globalThis.__fast) {
    root.classList.add('impact', 'impact-a');
    await wait(heavy ? 95 : 70);
    root.classList.replace('impact-a', 'impact-b');
    await wait(heavy ? 95 : 60);
    if (heavy) { root.classList.replace('impact-b', 'impact-a'); await wait(55); }
    root.classList.remove('impact', 'impact-a', 'impact-b');
  }
  if (hit || blocked) {
    root.classList.add(hit ? 'strike' : 'clang', 'pop');
    const foe = root.querySelector('.battle-foe img');
    if (hit) { burst(foe, 'dots', Math.min(22, 6 + hit * 2), { spread: 170 + hit * 8, size: 1.1 }); if (heavy) burst(foe, 'sparks', 10, { spread: 240 }); }
    await wait(hit ? (heavy ? 520 : 400) : 300);
    root.classList.remove('strike', 'clang', 'pop');
  } else await wait(160);
}
// Being hit: one frozen frame of your own, then the shake.
async function ouch(taken) {
  root.style.setProperty('--amp', Math.min(26, 6 + taken * 2) + 'px');
  if (!still() && !globalThis.__fast) { root.classList.add('ouch-frame'); await wait(taken >= 6 ? 90 : 60); root.classList.remove('ouch-frame'); }
  root.classList.add('ouch');
  lift(root.querySelector('.you-bar'), '−' + taken, 'pink');
  await wait(340);
  root.classList.remove('ouch');
}

// spec: { foe, art, hp, maxHP, dice, perks, act, auto, heat,
//   helpers: [{ id, name, art, move: { name, line, text, fx } }], onAssist(id),
//   coach: { face(mood), say: { key: [[mood, line], …] } }, practice }
// Resolves to { won, hp, helped }.
export async function fight(spec) {
  const { controls } = spec;
  if (controls?.autoWin) return { won: true, hp: spec.hp, helped: null, turns: 0 };
  mount();
  const s = newFight(spec.foe, spec.hp, spec.maxHP, spec.dice, spec.perks, spec.act, Math.random, spec.heat ?? 0, { rerolls: spec.rerolls ?? 0, guard: spec.guard ?? 0, known: spec.known, practice: spec.practice });
  if (spec.practice) s.at = 0;
  else if (spec.first != null) s.at = spec.first;
  const $ = (q) => root.querySelector(q);
  root.hidden = false;
  // A caller can ask for its own staging of one fight (Experiment 2's last one), and watch each redraw.
  root.dataset.mode = spec.mode ?? '';
  spec.onOpen?.(root, s);
  root.classList.toggle('practice', !!spec.practice);
  root.classList.toggle('coached', !!spec.coach);
  document.documentElement.classList.add('talking');
  $('.battle-banner').hidden = true;
  $('.battle-cutin').hidden = true;
  $('.battle-foe img').src = spec.art;
  $('.battle-foe img').classList.remove('down');
  $('.battle-impact img').src = spec.art;
  $('.battle-foe img').alt = spec.foe.name;
  $('h2').textContent = spec.foe.name;
  $('.foe-blurb').textContent = spec.foe.blurb ?? '';
  $('.battle-log').textContent = spec.opening ? spec.opening : s.known ? 'You have seen how these come apart.' : s.opening ? 'You start with ' + s.opening + ' guard.' : spec.practice ? 'A friendly bout. Nothing here leaves a mark.' : 'Roll for it.';
  let shown, locked, used = 0, helped = null, helpers = (spec.helpers ?? []).slice(0, 3);
  // A duet: one person on stage with you, who steps in again every few
  // turns and has things to say from your side of the screen.
  const duet = spec.duet ?? null;
  let duetAt = 0, duetCalls = 0, pushed = false, sayTimer = 0;
  const partner = (key) => {
    const line = duet?.say?.[key];
    const el = $('.battle-partner');
    if (!line) return;
    el.querySelector('img').src = duet.face(line[0]);
    el.querySelector('p').innerHTML = esc(line[1]).replace(/\*(.+?)\*/g, '<em>$1</em>');
    el.dataset.mood = line[0];
    el.hidden = false;
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
    clearTimeout(sayTimer);
    sayTimer = setTimeout(() => { el.hidden = true; }, 4200);
  };
  $('.battle-partner').hidden = true;

  // Whoever you are fighting can talk you through it, kindly or otherwise.
  const said = {};
  const coach = (key, always = false) => {
    const lines = spec.coach?.say[key];
    if (!lines) return false;
    // A rival only speaks up now and then; a tutor never stops.
    if (!always && spec.coach.sometimes != null && Math.random() > spec.coach.sometimes) return false;
    const [mood, line] = lines[(said[key] = (said[key] ?? -1) + 1) % lines.length];
    const el = $('.battle-coach');
    el.hidden = false;
    el.firstChild.innerHTML = esc(line).replace(/\*(.+?)\*/g, '<em>$1</em>');
    // Every line gets its own cut of bubble: a mood, a shape, a tilt.
    el.dataset.mood = mood;
    el.dataset.cut = (said.n = ((said.n ?? -1) + 1) % 3);
    el.style.setProperty('--lean', (said.n % 2 ? 1 : -1) * (1.2 + (line.length % 5) * 0.5) + 'deg');
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
    if (mood === 'angry') burst(el, 'zap', 5, { spread: 150, size: 1.2 });
    else if (mood === 'happy') burst(el, 'hearts', 4, { spread: 130, up: true });
    const face = spec.coach.face(mood);
    if (!$('.battle-foe img').src.endsWith(face.slice(1))) { $('.battle-foe img').src = face; $('.battle-impact img').src = face; }
    return true;
  };
  const once = (key) => !(key in said) && !!spec.coach?.say[key] && coach(key);
  $('.battle-coach').hidden = true;

  const chip = (k, n, tip) => '<span class="chip ' + k + '" tabindex="0"' + tipAttr(tip) + '>' + icon(k) + '<b>' + n + '</b></span>';
  const strip = (die, at) => '<span class="tip-faces">' + die.faces.map((x) => '<span class="cf k-' + kindOf(whole(x)) + (x === at ? ' now' : '') + '">' + faceHTML(x) + '</span>').join('') + '</span>';
  const draw = () => {
    const move = intent(s);
    $('.foe-bar i').style.width = (100 * s.foeHP) / s.foeMax + '%';
    $('.foe-bar span').textContent = s.foeHP + ' / ' + s.foeMax;
    $('.you-bar i').style.width = (100 * s.hp) / s.maxHP + '%';
    $('.you-bar span').textContent = 'You  ' + s.hp + ' / ' + s.maxHP;
    $('.foe-chips').innerHTML = (s.foeGuard ? chip('guard', s.foeGuard, tips.foeGuard(s.foeGuard)) : '') + (s.burn ? chip('burn', s.burn, tips.foeBurn(s.burn)) : '') + (s.exposed ? chip('expose', s.exposed, tips.foeSwoon(s.exposed)) : '') +
      (s.known ? '<span class="chip known" tabindex="0"' + tipAttr('<b class="tip-title">Studied</b>You took a close look at one of these tonight. It hits 1 softer, and it cannot hide what it is about to do.') + '><i>✓</i><b>Studied</b></span>' : '') +
      (s.veil > 0 ? '<span class="chip veil" tabindex="0"' + tipAttr(tips.foeVeil(s.veil)) + '><i>?</i><b>' + s.veil + '</b></span>' : '');
    $('.you-chips').innerHTML = (s.ache ? '<span class="chip ache" tabindex="0"' + tipAttr('<b class="tip-title">Aching ' + s.ache + '</b>Something it did is still working on you. At the end of the turn you take <b>' + s.ache + '</b>, straight past guard, and then it fades by 1. Every point you heal takes a point off it first. It will not finish you off on its own.') + '><i>♥</i><b>' + s.ache + '</b></span>' : '') + (s.bank.guard || s.bank.daze ? chip('guard', '+' + (s.bank.guard + s.bank.daze), tips.banked(s.bank.guard, s.bank.daze)) : '') +
      (s.turn === 0 && s.opening ? chip('guard', '+' + s.opening, '<b class="tip-title">Head start</b>Something you are carrying gives you ' + s.opening + ' guard on the first turn.') : '');
    const mark = $('.foe-bar .mark');
    mark.hidden = !(s.hideAbove > 0 && s.foeHP > s.hideAbove);
    mark.style.left = (100 * s.hideAbove) / s.foeMax + '%';
    const box = $('.foe-intent'), n = s.foe.moves.length;
    box.classList.toggle('veiled', hidden(s));
    if (hidden(s)) box.classList.remove('telling');
    if (hidden(s)) {
      // It is not saying. You go on what it has done so far.
      const how = s.veil > 0 ? 'Deal <b>' + s.veil + '</b> more damage to see it.' : 'Get its health down to the notch to see it.';
      box.innerHTML = '<b>Next: <span class="qqq">?&thinsp;?&thinsp;?</span></b> ' + how;
      box.dataset.tip = '<b class="tip-title">It is not saying</b>' + (s.veil > 0
        ? 'Something is in the way. Do <b>' + s.veil + '</b> more damage, by any means, and you will see what it is planning again.'
        : 'It keeps its plans to itself until you have got through the first stretch of its health, down to the notch on the bar.') +
        ' Until then, guard for the worst or gamble on the best. The committee does not issue refunds.';
      $('.foe-then').textContent = 'Then: who can say';
    } else {
      const does = [move.dmg && '<b>' + move.dmg + '</b> damage', move.guard && 'gains <b>' + move.guard + '</b> guard', move.heal && 'heals <b>' + move.heal + '</b>', move.charge && 'winds up <b>+' + move.charge + '</b>', move.veil && !s.known && 'hides what comes after', move.pierce && 'goes <b>through guard</b>', move.snag && 'takes <b>' + move.snag + '</b> of your rerolls', move.dot && 'leaves an <b>ache of ' + move.dot + '</b>', move.jam && '<b>locks one of your dice</b> next turn'].filter(Boolean).join(', ');
      box.innerHTML = '<b>Next: ' + esc(move.name) + '</b> ' + does + (move.tell && tells[move.tell] ? '<small class="tell">' + esc(tells[move.tell]) + '</small>' : move.big ? '<small class="tell">This is the big one.</small>' : '');
      box.classList.toggle('telling', !!(move.tell || move.big));
      box.dataset.tip = '<b class="tip-title">What it does next</b>This happens right after your dice. Guard and daze take the sting out of it' + (move.charge ? ', and winding up makes its next attack worse' : '') + (move.veil && !s.known ? '. After this one you will not be shown its next move until you have hurt it enough' : '') + (move.pierce ? '. This one goes straight through guard; only a daze softens it' : '') + (move.snag ? '. It also takes a reroll off you for the rest of the fight' : '') + '.';
      const later = n > 1 ? [1, 2].filter((k) => k < n).map((k) => { const m = s.foe.moves[(s.at + k) % n]; return esc(m.name) + (m.dmg ? ' ' + (m.dmg + s.bonus) : ''); }) : [];
      $('.foe-then').textContent = later.length && !move.veil ? 'Then: ' + later.join(' · ') : move.veil ? 'Then: who can say' : '';
    }
    $('.dice').innerHTML = s.dice.map((d, i) => {
      const x = whole(shown[i]);
      if (i === s.jam) return '<button type="button" class="die ' + d.id + ' jammed empty" data-i="' + i + '" disabled aria-label="' + d.name + ' die: sitting this turn out"' +
        tipAttr('<b class="tip-title">Sitting this one out</b>Something has hold of your ' + d.name + ' die. It does nothing this turn and cannot be rerolled. You get it back next turn.') + '><span class="face k-blank"><b class="lock">✕</b></span><em>' + d.name + '</em></button>';
      return '<button type="button" class="die ' + d.id + (locked[i] ? ' locked' : '') + (isRare(x) ? ' rare' : '') + (isBlank(x) ? ' empty' : '') + '" data-i="' + i + '" aria-pressed="' + locked[i] + '" aria-label="' + d.name + ' die: ' + esc(faceText(x)) + (locked[i] ? ', locked' : '') + '"' +
        tipAttr(faceTip(x) + '<i class="tip-foot">All six faces of ' + d.name + ':</i>' + strip(d, shown[i])) + '>' +
        '<span class="face k-' + kindOf(x) + '">' + faceHTML(x) + '</span><em>' + d.name + ' <kbd>' + (i + 1) + '</kbd></em></button>';
    }).join('');
    $('.reroll').innerHTML = icon('ball') + 'Reroll <b>' + s.rerolls + '</b> <small>left this fight</small> <kbd>R</kbd>';
    $('.reroll').classList.toggle('low', s.rerolls <= 1);
    $('.reroll').disabled = !s.rerolls || locked.every((k, i) => k || i === s.jam);
    $('.reroll').dataset.tip = tips.reroll;
    $('.commit').dataset.tip = tips.commit;
    if (duet) {
      const h = helpers.find((x) => x.id === duet.id), wait_ = Math.max(0, duetAt - s.turn);
      $('.helpers').innerHTML = !h ? '' : '<button type="button" class="helper duet" data-id="' + h.id + '"' + (wait_ ? ' disabled' : '') + ' aria-label="' + (wait_ ? esc(h.name) + ' is catching their breath: ' + wait_ + (wait_ === 1 ? ' turn' : ' turns') : 'Call ' + esc(h.name) + ': ' + esc(h.move.name) + '. ' + esc(h.move.text)) + '"' +
        tipAttr('<b class="tip-title">' + esc(h.name) + ' · ' + esc(h.move.name) + '</b>' + esc(h.move.text) + '<i class="tip-foot">They are up here with you. They can step in again every ' + duet.every + ' turns, and it does not use up yours.</i>') + '>' +
        '<img src="' + h.art + '" alt=""><span>' + (wait_ ? esc(h.name.split(' ')[0]) + ' · back in ' + wait_ : 'Call ' + esc(h.name.split(' ')[0])) + '</span></button>';
    } else
    $('.helpers').innerHTML = helped ? '' : helpers.map((h) =>
      '<button type="button" class="helper" data-id="' + h.id + '" aria-label="Call ' + esc(h.name) + ': ' + esc(h.move.name) + '. ' + esc(h.move.text) + '"' +
      tipAttr('<b class="tip-title">' + esc(h.name) + ' · ' + esc(h.move.name) + '</b>' + esc(h.move.text) + '<i class="tip-foot">One friend a fight. Each friend steps in once a night, and it does not use up your turn.</i>') + '>' +
      '<img src="' + h.art + '" alt=""><span>Call ' + esc(h.name.split(' ')[0]) + '</span></button>').join('');
    spec.onDraw?.(s, root);
  };
  const tumble = async (which) => {
    for (let n = 0; n < 5; n++) {
      which.forEach((i) => { shown[i] = s.dice[i].faces[roll(s.dice[i])]; });
      draw();
      root.querySelectorAll('.die').forEach((el, i) => which.includes(i) && el.classList.add('rolling'));
      await wait(70);
    }
    draw();
    root.querySelectorAll('.die').forEach((el, i) => which.includes(i) && el.classList.add('landed'));
  };
  const startTurn = async () => {
    shown = s.dice.map((d, i) => (i === s.jam ? blank() : d.faces[0]));
    locked = s.dice.map(() => false);
    used = 0;
    await tumble([0, 1, 2].filter((i) => i !== s.jam));
  };
  coach('start', true);
  if (duet) setTimeout(() => partner('start'), still() ? 0 : 900);
  await startTurn();
  if (spec.coach) setTimeout(() => !said.locked && once('rolled'), still() ? 0 : 1700);
  return new Promise((done) => {
    let busy = false;
    const finish = async (won, instant = false) => {
      busy = true;
      removeEventListener('keydown', keys);
      if (controls) controls.win = null;
      if (!instant) await celebrate(won);
      clearTimeout(sayTimer);
      $('.battle-partner').hidden = true;
      spec.onClose?.(root, won);
      root.dataset.mode = '';
      root.hidden = true;
      document.documentElement.classList.remove('talking');
      root.onclick = null;
      done({ won, hp: s.hp, helped, turns: s.turn + (instant ? 0 : 1) });
    };
    const celebrate = async (won) => {
      coach(won ? 'win' : 'lose', true);
      if (won) partner('win');
      // The last hit of a real fight gets one long frame to itself.
      if (won && !spec.practice && !still() && !globalThis.__fast) {
        root.style.setProperty('--tilt', '-6deg');
        root.classList.add('impact', 'impact-a'); await wait(130);
        root.classList.replace('impact-a', 'impact-b'); await wait(110);
        root.classList.remove('impact', 'impact-b');
        $('.battle-foe > img').classList.add('down');
      }
      const banner = $('.battle-banner');
      banner.textContent = spec.banner?.(won, !!spec.practice) ?? (spec.practice ? (won ? 'Bout to you!' : 'Bout to her') : won ? 'They’re down!' : 'Knocked out');
      banner.dataset.result = won ? 'won' : 'lost';
      banner.hidden = false;
      if (won && !spec.quiet) rain('confetti', spec.practice ? 28 : 46);
      await wait(spec.linger ?? (spec.coach || (duet && won) ? 2100 : 950));
    };
    // A friend steps in: the screen is theirs for a second.
    const call = async (h) => {
      busy = true;
      const again = duet && h.id === duet.id;
      if (again) { duetAt = s.turn + duet.every; duetCalls++; } else { helped = h.id; spec.onAssist?.(h.id); }
      const cut = $('.battle-cutin');
      // One frozen frame first, so the entrance lands.
      if (!still() && !globalThis.__fast) { root.classList.add('impact', 'impact-b'); await wait(80); root.classList.remove('impact', 'impact-b'); }
      cut.querySelector('img').src = h.art;
      cut.querySelector('b').textContent = h.name.split(' ')[0];
      cut.querySelector('span').textContent = h.move.name;
      cut.querySelector('em').textContent = h.move.line;
      cut.hidden = false;
      cut.classList.remove('go');
      void cut.offsetWidth;
      cut.classList.add('go');
      burst({ x: innerWidth * 0.7, y: innerHeight * 0.45 }, 'hearts', 16, { spread: 320, size: 1.5, ms: 1100 });
      await wait(again && duetCalls > 1 ? 700 : 1250);
      cut.hidden = true;
      const out = assist(s, h.move.fx);
      draw();
      if (out.dealt || out.blocked) await strike(out.dealt, out.blocked);
      if (out.healed) { burst($('.you-bar'), 'hearts', 10, { up: true }); lift($('.you-bar'), '+' + out.healed, 'teal'); }
      if (h.move.fx.burn) burst($('.battle-foe img'), 'burn', 10, { up: true });
      if (out.revealed) { burst($('.foe-intent'), 'sparks', 12, { spread: 150 }); lift($('.foe-intent'), 'Seen!', 'gold'); }
      $('.battle-log').textContent = h.name.split(' ')[0] + ' steps in: ' + h.move.text;
      draw();
      if (controls?.autoWin) return finish(true, true);
      if (out.won) return finish(true);
      busy = false;
    };
    const commit = async () => {
      busy = true;
      const before = { guard: s.foeGuard };
      const out = resolve(s, shown, { preventHpLoss: controls?.god });
      const parts = [];
      if (out.dealt || out.blocked) parts.push('You hit for ' + out.dealt + (out.blocked ? ' (' + out.blocked + ' on guard)' : ''));
      if (out.echoed) lift(root.querySelector('.die .k-encore') ?? $('.dice'), 'Encore!', 'green');
      if (out.healed) { parts.push('heal ' + out.healed); burst($('.you-bar'), 'hearts', 8, { up: true, spread: 90 }); lift($('.you-bar'), '+' + out.healed, 'teal'); }
      if (out.recoil) parts.push('it costs you ' + out.recoil);
      draw();
      await strike(out.dealt, out.blocked);
      if (out.burned) {
        parts.push('the burn takes ' + out.burned);
        burst($('.battle-foe img'), 'burn', 10, { up: true, spread: 120 });
        lift($('.foe-bar'), '−' + out.burned, 'violet');
        root.classList.add('singe'); await wait(260); root.classList.remove('singe');
      }
      if (!out.won && !out.lost) {
        parts.push(out.move.dmg ? out.move.name + (document.documentElement.dataset.look === 'tape' ? ': you take ' : ' hits you for ') + out.taken + (out.move.dmg - out.taken ? ' (' + (out.move.dmg - out.taken) + ' stopped)' : '') : (document.documentElement.dataset.look === 'tape' ? out.move.name : spec.foe.name + ' uses ' + out.move.name));
        if (out.taken) await ouch(out.taken);
        else if (out.move.dmg) { burst($('.you-bar'), 'dots', 8, { spread: 80 }); lift($('.you-bar'), 'Blocked', 'teal'); await wait(220); }
        if (out.thorned) { parts.push('thorns give ' + out.thorned + ' back'); burst($('.battle-foe img'), 'thorns', 8, { spread: 140 }); lift($('.foe-bar'), '−' + out.thorned, 'green'); }
      }
      if (out.eased) parts.push('healing eases the ache by ' + out.eased);
      spec.onTurn?.(out, s);
      if (out.ached) { parts.push('the ache takes ' + out.ached); lift($('.you-bar'), '−' + out.ached, 'violet'); }
      if (out.aching) { parts.push('it leaves an ache of ' + out.aching); burst($('.you-bar'), 'tears', 6, { spread: 110 }); }
      if (out.jammed != null) { parts.push('your ' + s.dice[out.jammed].name + ' die sits the next turn out'); lift($('.dice'), 'Locked!', 'pink'); }
      if (out.snagged) { parts.push('it takes ' + out.snagged + ' of your rerolls'); lift($('.reroll'), '−' + out.snagged, 'pink'); }
      if (out.move.part && duet && !out.won && !out.lost) {
        duetAt = Math.max(duetAt, s.turn + out.move.part);
        parts.push(helpers.find((x) => x.id === duet.id)?.name.split(' ')[0] + ' is danced away for ' + out.move.part + ' turns');
        lift($('.helpers'), 'Cut in!', 'pink');
      }
      if (out.veiled) parts.push('you can no longer see what it is planning');
      if (out.revealed) parts.push('you can see what it is up to again');
      $('.battle-log').textContent = parts.map((x) => x[0].toUpperCase() + x.slice(1)).join('. ') + '.';
      if (out.veiled) { root.classList.add('veil-in'); setTimeout(() => root.classList.remove('veil-in'), 700); }
      if (out.revealed) { burst($('.foe-intent'), 'sparks', 12, { spread: 150 }); lift($('.foe-intent'), 'Seen!', 'gold'); }
      if (controls?.autoWin && !out.lost) return finish(true, true);
      if (out.won || out.lost) { draw(); return finish(out.won); }
      if (duet) {
        if (out.taken >= 6 || s.hp <= s.maxHP * 0.3) partner('worry');
        else if (!pushed && s.foeHP <= s.foeMax / 2) { pushed = true; partner('push'); }
      }
      if (spec.coach && out.move.trick && spec.coach.say.trick) coach('trick', true);
      else if (spec.coach) {
        coach(out.dealt >= 7 ? 'hitBig' : out.move.dmg && !out.taken ? 'blocked' : out.taken >= 4 ? 'took' : !out.dealt && !out.blocked ? 'whiff' : out.healed ? 'healed' : s.foeGuard > before.guard ? 'herGuard' : 'hitSmall');
      }
      await startTurn();
      if (controls?.autoWin) return finish(true, true);
      busy = false;
      if (spec.auto) step();
    };
    const step = async () => {
      if (s.jam != null) locked[s.jam] = true;
      // Play-test hook: call a friend at once, keep by the plain policy, commit.
      if (duet) { const h = helpers.find((x) => x.id === duet.id); if (h && s.turn >= duetAt) { await call(h); if (s.foeHP === 0) return; } }
      else if (!helped && helpers.length && (['elite', 'boss'].includes(spec.foe.kind) || s.foeMax >= 34)) { await call(helpers[0]); if (s.foeHP === 0) return; }
      for (let keep; (keep = plan(s, shown, used)); used++) {
        locked = keep.map((k, i) => k || i === s.jam); s.rerolls--;
        await tumble(locked.map((k, i) => (k ? -1 : i)).filter((i) => i >= 0));
      }
      commit();
    };
    // 1, 2, 3 lock the dice; R rerolls; Enter commits.
    const keys = (e) => {
      if (root.hidden) return removeEventListener('keydown', keys);
      if (busy || e.metaKey || e.ctrlKey || e.altKey) return;
      const q = ['1', '2', '3'].includes(e.key) ? '.die[data-i="' + (e.key - 1) + '"]' : e.key.toLowerCase() === 'r' ? '.reroll:enabled' : e.key === 'Enter' && !e.target.closest?.('button') ? '.commit' : null;
      if (q) { e.preventDefault(); root.querySelector(q)?.click(); }
    };
    // During an animation, finish at the next input boundary so its pending
    // callbacks cannot draw over the next scene.
    if (controls?.autoWin) return finish(true, true);
    if (controls) controls.win = () => { if (!busy) finish(true, true); };
    addEventListener('keydown', keys);
    root.onclick = async (e) => {
      if (busy) return;
      const die = e.target.closest('.die');
      if (die) { locked[+die.dataset.i] = !locked[+die.dataset.i]; draw(); root.querySelector('.die[data-i="' + die.dataset.i + '"]')?.focus({ preventScroll: true }); once('locked'); return; }
      const helper = e.target.closest('.helper');
      if (helper) { if (helper.disabled) return; return call(helpers.find((h) => h.id === helper.dataset.id)); }
      if (e.target.closest('.reroll') && s.rerolls) {
        busy = true; s.rerolls--; used++;
        await tumble(locked.map((k, i) => (k || i === s.jam ? -1 : i)).filter((i) => i >= 0));
        if (controls?.autoWin) return finish(true, true);
        busy = false;
        if (!once('rerolled') && !s.rerolls) once('spent');
      } else if (e.target.closest('.commit')) commit();
    };
    if (spec.auto) step();
  });
}
