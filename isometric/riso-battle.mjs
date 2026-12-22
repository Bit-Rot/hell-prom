// Dice battle overlay for SCHOOL DRAFT 1. Roll three dice, lock what you
// like, reroll the rest twice, then commit against the foe's shown move.
import { newFight, intent, rerolls, resolve, roll, isBlank, autoKeep } from './riso-dice.mjs';

const icons = {
  hit: 'M4 20l9-9m-6 3 3 3m2-4 2 2 6-10 1-3-3 1-10 6 2 2M3 21l3-3',
  guard: 'M12 2 4 5v7c0 5 3.5 8 8 10 4.5-2 8-5 8-10V5l-8-3Z',
  mend: 'M12 21 4 13c-5-5 2-11 6-7l2 2 2-2c4-4 11 2 6 7l-8 8Z',
  daze: 'M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4Z',
};
const svg = (k) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="' + icons[k] + '"/></svg>';
export function faceHTML(face) {
  if (isBlank(face)) return '<span class="pip blank">—</span>';
  return ['hit', 'guard', 'mend', 'daze'].filter((k) => face[k])
    .map((k) => '<span class="pip ' + k + '">' + svg(k) + '<b>' + face[k] + '</b></span>').join('') +
    (face.name ? '<small>' + face.name + '</small>' : '');
}
export function faceText(face) {
  if (isBlank(face)) return 'Blank';
  const words = { hit: 'damage', guard: 'guard', mend: 'heal', daze: 'daze' };
  return (face.name ? face.name + ': ' : '') + ['hit', 'guard', 'mend', 'daze'].filter((k) => face[k]).map((k) => face[k] + ' ' + words[k]).join(', ') +
    (face.pierce ? ', ignores guard' : '') + (face.self ? ', costs you ' + face.self + ' HP' : '');
}

let root;
function mount() {
  if (root) return;
  root = document.createElement('section');
  root.id = 'battle';
  root.hidden = true;
  root.setAttribute('aria-label', 'Dice battle');
  root.innerHTML =
    '<div class="battle-wash"></div>' +
    '<div class="battle-foe"><img alt=""><div class="foe-card"><h2></h2><p class="foe-blurb"></p>' +
    '<div class="bar foe-bar"><i></i><span></span></div><p class="foe-intent" aria-live="polite"></p></div></div>' +
    '<div class="battle-you"><div class="bar you-bar"><i></i><span></span></div>' +
    '<div class="dice" role="group" aria-label="Your dice. Select a die to lock or unlock it."></div>' +
    '<p class="battle-log" aria-live="polite"></p>' +
    '<div class="battle-actions"><button type="button" class="reroll"></button><button type="button" class="commit">Commit</button></div>' +
    '<p class="battle-help">Click a die to lock it. Daze cuts the foe’s attack; guard blocks what is left.</p></div>' +
    '<div class="battle-impact" aria-hidden="true"><i class="burst"></i><img alt=""><b></b></div>' +
    '<div class="battle-banner" hidden></div>';
  document.body.append(root);
}
const wait = (ms) => new Promise((r) => setTimeout(r, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms));


// Landing a hit: two frozen impact frames (the foe as a flat silhouette on a
// burst), then a shake that scales with the damage, and a number that pops.
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
async function strike(out) {
  const hit = out.dealt, heavy = hit >= 8;
  const number = root.querySelector('.battle-impact b');
  number.textContent = hit ? '−' + hit : out.blocked ? 'Blocked' : '';
  root.style.setProperty('--amp', Math.min(34, 8 + hit * 2.6) + 'px');
  root.style.setProperty('--tilt', (hit % 2 ? -1 : 1) * Math.min(7, 2 + hit / 2) + 'deg');
  if (hit && !still()) {
    root.classList.add('impact', 'impact-a');
    await wait(heavy ? 95 : 70);
    root.classList.replace('impact-a', 'impact-b');
    await wait(heavy ? 95 : 60);
    if (heavy) { root.classList.replace('impact-b', 'impact-a'); await wait(55); }
    root.classList.remove('impact', 'impact-a', 'impact-b');
  }
  if (hit || out.blocked) {
    root.classList.add(hit ? 'strike' : 'clang', 'pop');
    await wait(hit ? (heavy ? 520 : 400) : 300);
    root.classList.remove('strike', 'clang', 'pop');
  } else await wait(160);
}

// spec: { foe, art, hp, maxHP, dice, perks, act, auto }. Resolves to { won, hp }.
export async function fight(spec) {
  mount();
  const s = newFight(spec.foe, spec.hp, spec.maxHP, spec.dice, spec.perks, spec.act, Math.random, spec.heat ?? 0);
  const $ = (q) => root.querySelector(q);
  root.hidden = false;
  document.documentElement.classList.add('talking');
  $('.battle-banner').hidden = true;
  $('.battle-foe img').src = spec.art;
  $('.battle-impact img').src = spec.art;
  $('.battle-foe img').alt = spec.foe.name;
  $('h2').textContent = spec.foe.name;
  $('.foe-blurb').textContent = spec.foe.blurb ?? '';
  $('.battle-log').textContent = s.opening ? 'You start with ' + s.opening + ' guard.' : 'Roll for it.';
  let shown, locked, left;
  const draw = () => {
    const move = intent(s);
    $('.foe-bar i').style.width = (100 * s.foeHP) / s.foeMax + '%';
    $('.foe-bar span').textContent = s.foeHP + ' / ' + s.foeMax + (s.foeGuard ? '  +' + s.foeGuard + ' guard' : '');
    $('.you-bar i').style.width = (100 * s.hp) / s.maxHP + '%';
    $('.you-bar span').textContent = 'You  ' + s.hp + ' / ' + s.maxHP;
    $('.foe-intent').innerHTML = '<b>Next: ' + move.name + '</b> ' +
      [move.dmg && move.dmg + ' damage', move.guard && 'gains ' + move.guard + ' guard', move.heal && 'heals ' + move.heal, move.charge && 'winds up'].filter(Boolean).join(', ');
    $('.dice').innerHTML = s.dice.map((d, i) =>
      '<button type="button" class="die ' + d.id + (locked[i] ? ' locked' : '') + '" data-i="' + i + '" aria-pressed="' + locked[i] + '" aria-label="' + d.name + ' die: ' + faceText(shown[i]) + (locked[i] ? ', locked' : '') + '">' +
      '<span class="face">' + faceHTML(shown[i]) + '</span><em>' + d.name + '</em></button>').join('');
    $('.reroll').textContent = 'Reroll (' + left + ')';
    $('.reroll').disabled = !left || locked.every(Boolean);
  };
  const tumble = async (which) => {
    for (let n = 0; n < 5; n++) {
      which.forEach((i) => { shown[i] = s.dice[i].faces[roll(s.dice[i])]; });
      draw();
      root.querySelectorAll('.die').forEach((el, i) => which.includes(i) && el.classList.add('rolling'));
      await wait(70);
    }
    draw();
  };
  const startTurn = async () => {
    shown = s.dice.map((d) => d.faces[0]);
    locked = s.dice.map(() => false);
    left = rerolls(s);
    await tumble([0, 1, 2]);
  };
  await startTurn();
  return new Promise((done) => {
    let busy = false;
    const finish = async (won) => {
      const banner = $('.battle-banner');
      banner.textContent = won ? 'They’re down!' : 'Knocked out';
      banner.dataset.result = won ? 'won' : 'lost';
      banner.hidden = false;
      await wait(900);
      root.hidden = true;
      document.documentElement.classList.remove('talking');
      root.onclick = null;
      done({ won, hp: s.hp });
    };
    const commit = async () => {
      busy = true;
      const out = resolve(s, shown);
      const parts = [];
      if (out.dealt || out.blocked) parts.push('You hit for ' + out.dealt + (out.blocked ? ' (' + out.blocked + ' blocked)' : ''));
      if (out.healed) parts.push('heal ' + out.healed);
      if (out.recoil) parts.push('it costs you ' + out.recoil);
      draw();
      await strike(out);
      if (!out.won && !out.lost) {
        parts.push(out.move.dmg ? out.move.name + ' hits you for ' + out.taken + (out.shield + out.dazed ? ' (' + (out.move.dmg - out.taken) + ' stopped)' : '') : spec.foe.name + ' uses ' + out.move.name);
        if (out.taken) { root.style.setProperty('--amp', Math.min(26, 6 + out.taken * 2) + 'px'); root.classList.add('ouch'); await wait(340); root.classList.remove('ouch'); }
      }
      $('.battle-log').textContent = parts.join('. ') + '.';
      if (out.won || out.lost) return finish(out.won);
      await startTurn();
      busy = false;
      if (spec.auto) step();
    };
    const step = async () => {
      // Play-test hook: keep by the plain policy, then commit.
      while (left && !autoKeep(s, shown).every(Boolean)) {
        locked = autoKeep(s, shown); left--;
        await tumble(locked.map((k, i) => (k ? -1 : i)).filter((i) => i >= 0));
      }
      commit();
    };
    root.onclick = async (e) => {
      if (busy) return;
      const die = e.target.closest('.die');
      if (die) { locked[+die.dataset.i] = !locked[+die.dataset.i]; draw(); return; }
      if (e.target.closest('.reroll') && left) {
        busy = true; left--;
        await tumble(locked.map((k, i) => (k ? -1 : i)).filter((i) => i >= 0));
        busy = false;
      } else if (e.target.closest('.commit')) commit();
    };
    if (spec.auto) step();
  });
}
