// SCHOOL DRAFT 1 dice rules. Three dice, two rerolls, lock what you keep.
// Plain faces hit, guard, mend or daze. Rare faces, which only people give
// you, do stranger things: play another die twice, leave a slow burn, prick
// whatever hits you, or set up next turn. Any face can be raised with a Spark.
// Pure logic: the battle overlay, the dice screen and the balance sim share it.

const zero = { hit: 0, guard: 0, mend: 0, daze: 0, burn: 0, thorn: 0, expose: 0, encore: 0, self: 0, pierce: false, up: 0 };
const f = (o, name) => ({ ...zero, name, ...o });
export const hit = (n) => f({ hit: n });
export const guard = (n) => f({ guard: n });
export const mend = (n) => f({ mend: n });
export const daze = (n) => f({ daze: n });
export const blank = () => f({});
export const special = (o, name) => f(o, name);
// Saved dice from before a rule existed still read correctly.
export const whole = (face) => ({ ...zero, ...face });

// The net is laid out top, left, centre, right, below, bottom.
export const starterDice = () => [
  { id: 'guts', name: 'Guts', faces: [hit(3), hit(2), hit(4), hit(3), guard(2), blank()] },
  { id: 'smarts', name: 'Smarts', faces: [guard(3), hit(2), guard(4), daze(3), guard(3), blank()] },
  { id: 'charm', name: 'Charm', faces: [hit(3), mend(2), mend(3), daze(3), hit(2), blank()] },
];
export const basics = { guts: 'hit', smarts: 'guard', charm: 'mend' };
export const plain = ['hit', 'guard', 'mend', 'daze'];
const stats = ['hit', 'guard', 'mend', 'daze', 'burn', 'thorn', 'expose'];

export const value = (x) => x.hit * 1.1 + x.guard * 0.8 + x.mend * 0.9 + x.daze * 0.8 + x.burn * 1.7 + x.thorn * 0.6 + x.expose * 1.1 +
  (x.encore ? 3.2 + x.encore : 0) + (x.pierce ? 0.6 : 0) - x.self;
export const isBlank = (x) => !(x.hit || x.guard || x.mend || x.daze || x.burn || x.thorn || x.expose || x.encore);
export const isRare = (x) => !!(x.burn || x.thorn || x.expose || x.encore || x.pierce || x.name);
// What a face is, for its picture, and which number a Spark raises.
export const kindOf = (x) => x.encore ? 'encore' : x.burn ? 'burn' : x.thorn ? 'thorn' : x.expose ? 'expose' : x.pierce && x.hit ? 'pierce' : plain.find((k) => x[k]) ?? 'blank';
export const primary = (x) => x.encore ? 'encore' : x.burn ? 'burn' : x.thorn ? 'thorn' : x.expose ? 'expose' : plain.find((k) => x[k]);

// A Spark adds one to a face, three times at most. A blank becomes a 2.
export const maxUp = 3;
export const canUpgrade = (x) => (x.up || 0) < maxUp;
export function upgraded(die, x) {
  if (isBlank(x)) return f({ [basics[die.id] ?? 'hit']: 2, up: 1 });
  const k = primary(x);
  return { ...x, [k]: x[k] + 1, up: (x.up || 0) + 1 };
}
export const remade = (kind) => f({ [kind]: 2 });
// Where a new face goes if nobody chooses: the die's blank, then its weakest.
export function weakest(die) {
  const at = die.faces.findIndex(isBlank);
  return at >= 0 ? at : die.faces.reduce((best, x, i) => (value(x) < value(die.faces[best]) ? i : best), 0);
}
export function graft(dice, dieId, face) {
  const die = dice.find((d) => d.id === dieId) ?? dice[0];
  die.faces[weakest(die)] = whole(face);
  return dice;
}
// A sensible use of a Spark, for the play-test driver and the sim: spread
// them across the dice, and on each die raise whatever gains the most.
export function bestUpgrade(dice) {
  const ups = dice.map((die) => die.faces.reduce((n, x) => n + (x.up || 0), 0));
  let best = null;
  dice.forEach((die, d) => die.faces.forEach((x, i) => {
    if (!canUpgrade(x)) return;
    const gain = value(upgraded(die, x)) - value(x) + (x.encore || x.burn ? 0.5 : 0) - ups[d] * 10;
    if (!best || gain > best.gain) best = { d, i, gain };
  }));
  return best;
}

const SCALE = 0.24;
export const roll = (die, random = Math.random) => Math.floor(random() * die.faces.length);

// heat: how many nights you have already got out. The school remembers.
// Rerolls are counted by the fight, not the turn: five, and when they are gone
// you play what you roll. extra: rerolls bought for good on the dice screen.
export const baseRerolls = 5;
// opts: { rerolls, guard } carried in from the dice screen or a lucky find;
// known: you have studied this kind of foe tonight, so it hits 1 softer and
// cannot hide its moves; practice: a friendly bout, no added sting.
export const sting = [1, 1, 2, 3, 3];
export function newFight(foe, hp, maxHP, dice, perks = [], act = 0, random = Math.random, heat = 0, opts = {}) {
  if (typeof opts === 'number') opts = { rerolls: opts };
  const extra = opts.rerolls ?? 0;
  // Five acts: foes toughen each act, and every attack carries a little extra.
  const scale = 1 + SCALE * act + 0.06 * Math.min(5, heat);
  const foeMax = Math.round(foe.hp * scale);
  return {
    foe, random, dice, perks, turn: 0, hp, maxHP, scale,
    foeHP: foeMax, foeMax, foeGuard: foe.armor ?? 0,
    bonus: opts.practice ? 0 : Math.max(0, sting[Math.min(4, act)] - (opts.known ? 1 : 0)), known: !!opts.known, charge: 0, at: Math.floor(random() * foe.moves.length),
    rerolls: baseRerolls + extra - (foe.sticky ? 1 : 0) + (perks.includes('sparehand') ? 1 : 0) + (perks.includes('mixtape') ? 1 : 0) + (perks.includes('tripod') ? 1 : 0),
    opening: (perks.includes('nightlight') ? 2 : 0) + (perks.includes('letterman') ? 2 : 0) + (perks.includes('tiara') ? 2 : 0) + (opts.guard ?? 0),
    burn: 0, exposed: 0, bank: { guard: 0, daze: 0 }, log: [],
    // Tricks played on you: an ache that takes a little each turn until it
    // fades (healing eases it), and one die made to sit a turn out.
    ache: 0, jam: null,
    // Some foes keep their next move to themselves: until you have dealt a
    // set amount of damage (a move with veil), or until you have got through
    // the first stretch of their health (a foe with shroud, a fraction).
    veil: 0, hideAbove: foe.shroud && !opts.known ? foeMax - Math.max(1, Math.round(foeMax * foe.shroud)) : 0,
  };
}
export const hidden = (s) => s.veil > 0 || (s.hideAbove > 0 && s.foeHP > s.hideAbove);
// Any damage to the foe goes through here, so it also wears a veil down.
function hurt(s, n) {
  const d = Math.min(s.foeHP, Math.max(0, n));
  s.foeHP -= d;
  if (s.veil) s.veil = Math.max(0, s.veil - d);
  return d;
}
export function intent(s) {
  const move = s.foe.moves[s.at % s.foe.moves.length];
  const loops = Math.floor(s.turn / s.foe.moves.length);
  return { ...move, dmg: move.dmg ? move.dmg + s.bonus + s.charge + (s.foe.grows ? loops * s.foe.grows : 0) : 0 };
}
export const rerolls = (s) => s.rerolls;

// What the three kept faces would do this turn. Changes nothing.
export function tally(s, faces) {
  const move = intent(s);
  const real = faces.filter((x) => !x.encore && !isBlank(x));
  const played = faces.filter((x) => !x.encore);
  let echoed = 0;
  for (const e of faces.filter((x) => x.encore)) {
    if (!real.length) continue;
    const best = real.reduce((a, b) => (value(b) > value(a) ? b : a));
    const k = primary(best);
    played.push({ ...best, [k]: best[k] + e.encore - 1, self: 0 });
    echoed++;
  }
  const sum = (k) => played.reduce((n, x) => n + x[k], 0);
  const hits = played.filter((x) => x.hit);
  let dealt = sum('hit') + s.exposed * hits.length;
  const pierce = hits.filter((x) => x.pierce).reduce((n, x) => n + x.hit + s.exposed, 0);
  let extra = 0;
  if (s.turn === 0 && dealt) extra += (s.perks.includes('pep') ? 2 : 0) + (s.perks.includes('whistle') ? 2 : 0);
  if (s.turn % 3 === 2 && dealt) extra += (s.perks.includes('backbeat') ? 3 : 0) + (s.perks.includes('stub') ? 3 : 0);
  if (s.perks.includes('partner')) extra += 2;
  dealt += extra;
  const blocked = Math.min(s.foeGuard, Math.max(0, dealt - pierce));
  const through = dealt - blocked;
  const shield = sum('guard') + (s.turn === 0 ? s.opening : 0) + s.bank.guard;
  const dazed = sum('daze') + s.bank.daze;
  const burn = s.burn + sum('burn');
  const felled = through >= s.foeHP || through + burn >= s.foeHP;
  const rooted = s.perks.includes('deeproots') && !s.rooted;
  // Some attacks go straight through guard. Only a daze takes the edge off those.
  let taken = Math.max(0, move.dmg - dazed - (move.pierce ? 0 : shield));
  if (taken && rooted) taken = Math.max(0, taken - 2);
  return {
    move, dealt: through, blocked, extra, echoed, shield, dazed,
    healed: Math.min(s.maxHP - s.hp, sum('mend')), recoil: sum('self'),
    burnAdded: sum('burn'), burn, thorn: move.dmg ? sum('thorn') : 0, exposeNext: sum('expose'),
    taken: felled ? 0 : taken, stopped: felled ? 0 : Math.min(move.dmg, move.dmg - taken), felled,
  };
}

// faces: the three faces kept this turn. Returns what happened, for the log.
export function resolve(s, faces, { preventHpLoss = false } = {}) {
  if (s.jam != null) faces = faces.map((x, i) => (i === s.jam ? blank() : x));
  const t = tally(s, faces);
  const was = hidden(s);
  const out = { ...t, burned: 0, thorned: 0, taken: 0, won: false, lost: false, veiled: 0, revealed: false, snagged: 0, ached: 0, eased: 0, jammed: null, aching: 0 };
  s.foeGuard -= t.blocked;
  hurt(s, t.dealt);
  // Keep the damage events and their side effects even when HP is protected.
  s.hp = Math.min(s.maxHP, s.hp + t.healed);
  if (!preventHpLoss) s.hp = Math.max(0, s.hp - t.recoil);
  s.burn = t.burn;
  // A slow burn ticks after your dice, through guard, then cools by one.
  if (s.foeHP && s.burn) {
    out.burned = hurt(s, s.burn);
    s.burn--;
  }
  out.burn = s.burn;
  if (s.foeHP && s.hp > 0) {
    out.taken = t.taken;
    if (out.taken && s.perks.includes('deeproots') && !s.rooted) s.rooted = true;
    if (!preventHpLoss) s.hp = Math.max(0, s.hp - out.taken);
    if (t.thorn) out.thorned = hurt(s, t.thorn);
    // An ache from an earlier turn: anything you healed eases it first,
    // then it takes its toll and fades by one. It never finishes you off.
    if (s.ache && s.foeHP) {
      const mended = faces.reduce((n, x) => n + (x.mend || 0), 0);
      out.eased = Math.min(s.ache, mended);
      s.ache -= out.eased;
      out.ached = Math.min(Math.max(0, s.hp - 1), s.ache);
      if (!preventHpLoss) s.hp -= out.ached;
      if (s.ache) s.ache--;
    }
    s.jam = null;
    if (s.foeHP && s.hp > 0) {
      if (t.move.dot) out.aching = s.ache = s.ache + t.move.dot;
      if (t.move.jam) out.jammed = s.jam = Math.floor(s.random() * s.dice.length);
      if (t.move.guard) s.foeGuard += t.move.guard;
      if (t.move.heal) s.foeHP = Math.min(s.foeMax, s.foeHP + t.move.heal);
      if (t.move.veil && !s.known) out.veiled = s.veil = Math.max(2, Math.round(t.move.veil * s.scale));
      if (t.move.snag && s.rerolls > 0) { out.snagged = Math.min(s.rerolls, t.move.snag); s.rerolls -= out.snagged; }
      s.charge = t.move.charge ? s.charge + t.move.charge : t.move.dmg ? 0 : s.charge;
      s.at++;
      s.turn++;
      s.exposed = t.exposeNext;
      s.bank = { guard: 0, daze: 0 };
    }
  }
  out.revealed = was && !hidden(s) && !out.veiled && s.foeHP > 0;
  out.won = s.foeHP === 0 && s.hp > 0;
  out.lost = s.hp === 0;
  return out;
}

// A friend steps in, once a fight. fx: { hit, pierce, strip, guard, daze, mend, burn, expose }.
export function assist(s, fx) {
  const out = { dealt: 0, blocked: 0, healed: 0, won: false, revealed: false };
  const was = hidden(s);
  if (fx.strip) s.foeGuard = 0;
  if (fx.hit) {
    out.blocked = fx.pierce ? 0 : Math.min(s.foeGuard, fx.hit);
    s.foeGuard -= out.blocked;
    out.dealt = hurt(s, fx.hit - out.blocked);
  }
  if (fx.mend) { out.healed = Math.min(s.maxHP - s.hp, fx.mend); s.hp += out.healed; s.ache = Math.max(0, s.ache - fx.mend); }
  if (fx.guard) s.bank.guard += fx.guard;
  if (fx.daze) s.bank.daze += fx.daze;
  if (fx.burn) s.burn += fx.burn;
  if (fx.expose) s.exposed += fx.expose;
  out.revealed = was && !hidden(s) && s.foeHP > 0;
  out.won = s.foeHP === 0;
  return out;
}

// A plain keep-or-reroll policy for the balance sim and the play-test driver.
// When the foe's move is hidden it plans for the foe's average.
export function autoKeep(s, shown) {
  const seen = !hidden(s);
  const move = seen ? intent(s) : { dmg: Math.round(s.foe.moves.reduce((n, m) => n + (m.dmg ? m.dmg + s.bonus : 0), 0) / s.foe.moves.length) };
  const others = (i) => shown.some((x, j) => j !== i && !x.encore && value(x) >= 2.4);
  return shown.map((face, i) => {
    if (i === s.jam) return true;
    if (isBlank(face)) return false;
    if (face.encore) return others(i);
    const best = Math.max(...s.dice[i].faces.map(value));
    if (seen && face.guard && !face.thorn && !face.hit && !face.daze && move.dmg === 0) return false;
    if (seen && face.thorn && move.dmg === 0) return false;
    if (face.mend && !face.hit && !face.daze && s.hp >= s.maxHP - 1) return false;
    return value(face) >= best * 0.62;
  });
}
// Whether that policy would spend a reroll now, and on what. used: rerolls
// already spent this turn. Five a fight makes it careful: one a turn while
// they last, a second only for a truly bad roll.
export function plan(s, shown, used = 0) {
  if (s.rerolls <= 0 || used >= 2) return null;
  const keep = autoKeep(s, shown);
  const bad = keep.filter((k) => !k).length;
  if (!bad) return null;
  const dead = shown.filter((x, i) => !keep[i] && (isBlank(x) || value(x) < 1.7)).length;
  if (used === 0 ? (bad >= 2 || dead >= 1 || s.rerolls >= 4) : (bad >= 2 && s.rerolls >= 3)) return keep;
  return null;
}
// opts.assist: an effect a friend adds on the first turn of this fight.
export function simulate(foe, hp, maxHP, dice, perks, act, random = Math.random, opts = {}) {
  const s = newFight(foe, hp, maxHP, dice, perks, act, random, opts.heat ?? 0, { rerolls: opts.extra ?? 0, known: opts.known, guard: opts.guard });
  if (opts.assist && assist(s, opts.assist).won) return { won: true, hp: s.hp, turns: 0 };
  // opts.duet: { fx, every }: somebody on stage with you, stepping in again and again.
  let next = 0;
  for (let guardRail = 0; guardRail < 40; guardRail++) {
    if (opts.duet && s.turn >= next) {
      next = s.turn + opts.duet.every;
      if (assist(s, opts.duet.fx).won) return { won: true, hp: s.hp, turns: s.turn + 1 };
    }
    let shown = s.dice.map((d, i) => (i === s.jam ? blank() : d.faces[roll(d, random)]));
    for (let used = 0, keep; (keep = plan(s, shown, used)); used++) {
      s.rerolls--;
      shown = shown.map((face, i) => (keep[i] ? face : s.dice[i].faces[roll(s.dice[i], random)]));
    }
    const out = resolve(s, shown);
    if (out.move.part) next = Math.max(next, s.turn + out.move.part);
    if (out.won || out.lost) return { won: out.won, hp: s.hp, turns: s.turn + 1 };
  }
  return { won: false, hp: s.hp, turns: 40 };
}
