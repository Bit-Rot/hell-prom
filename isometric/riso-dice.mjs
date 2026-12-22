// SCHOOL DRAFT 1 dice rules. Three dice, two rerolls, lock what you keep.
// A face can hit, guard, mend, daze (cut the foe's next attack) or do nothing.
// Pure logic: the overlay in riso-battle.mjs and the balance sim both use it.

const f = (o, name) => ({ hit: 0, guard: 0, mend: 0, daze: 0, self: 0, pierce: false, name, ...o });
export const hit = (n) => f({ hit: n });
export const guard = (n) => f({ guard: n });
export const mend = (n) => f({ mend: n });
export const daze = (n) => f({ daze: n });
export const blank = () => f({});
export const special = (o, name) => f(o, name);

export const starterDice = () => [
  { id: 'guts', name: 'Guts', faces: [hit(3), hit(3), hit(4), hit(2), guard(2), blank()] },
  { id: 'smarts', name: 'Smarts', faces: [guard(3), guard(3), guard(4), hit(2), daze(3), blank()] },
  { id: 'charm', name: 'Charm', faces: [hit(2), hit(3), mend(3), mend(2), daze(3), blank()] },
];

export const value = (face) => face.hit * 1.1 + face.guard * 0.8 + face.mend * 0.9 + face.daze * 0.8 - face.self;
export const isBlank = (face) => !(face.hit || face.guard || face.mend || face.daze);

// A gift replaces the die's blank, then its weakest face.
export function graft(dice, dieId, face) {
  const die = dice.find((d) => d.id === dieId) ?? dice[0];
  let at = die.faces.findIndex(isBlank);
  if (at < 0) at = die.faces.reduce((best, x, i) => (value(x) < value(die.faces[best]) ? i : best), 0);
  die.faces[at] = face;
  return dice;
}

export const roll = (die, random = Math.random) => Math.floor(random() * die.faces.length);

// heat: how many nights you have already got out. The school remembers.
export function newFight(foe, hp, maxHP, dice, perks = [], act = 0, random = Math.random, heat = 0) {
  // Five acts: foes toughen by about a fifth each act and hit harder from the third.
  const scale = 1 + 0.25 * act + 0.06 * Math.min(5, heat);
  return {
    foe, random, dice, perks, turn: 0, hp, maxHP,
    foeHP: Math.round(foe.hp * scale), foeMax: Math.round(foe.hp * scale), foeGuard: foe.armor ?? 0,
    bonus: [0, 0, 1, 1, 2][Math.min(4, act)], charge: 0, at: Math.floor(random() * foe.moves.length),
    rerollsPerTurn: 2 - (foe.sticky ? 1 : 0),
    opening: (perks.includes('nightlight') ? 2 : 0) + (perks.includes('letterman') ? 2 : 0),
    log: [],
  };
}
export function intent(s) {
  const move = s.foe.moves[s.at % s.foe.moves.length];
  const loops = Math.floor(s.turn / s.foe.moves.length);
  return { ...move, dmg: move.dmg ? move.dmg + s.bonus + s.charge + (s.foe.grows ? loops * s.foe.grows : 0) : 0 };
}
export const rerolls = (s) => s.rerollsPerTurn + (s.turn === 0 && s.perks.includes('sparehand') ? 1 : 0);

// faces: the three faces kept this turn. Returns what happened, for the log.
export function resolve(s, faces) {
  const move = intent(s);
  let dealt = faces.reduce((n, x) => n + x.hit, 0);
  const pierce = faces.filter((x) => x.pierce).reduce((n, x) => n + x.hit, 0);
  if (s.turn === 0 && s.perks.includes('pep') && dealt) dealt += 2;
  if (s.turn % 3 === 2 && s.perks.includes('backbeat') && dealt) dealt += 3;
  if (s.perks.includes('partner')) dealt += 2;
  const shield = faces.reduce((n, x) => n + x.guard, 0) + (s.turn === 0 ? s.opening : 0);
  const healed = Math.min(s.maxHP - s.hp, faces.reduce((n, x) => n + x.mend, 0));
  const dazed = faces.reduce((n, x) => n + x.daze, 0);
  const recoil = faces.reduce((n, x) => n + x.self, 0);
  const blocked = Math.min(s.foeGuard, Math.max(0, dealt - pierce));
  const through = dealt - blocked;
  s.foeGuard -= blocked;
  s.foeHP = Math.max(0, s.foeHP - through);
  s.hp = Math.max(0, Math.min(s.maxHP, s.hp + healed) - recoil);
  const out = { dealt: through, blocked, healed, shield, dazed, recoil, move, taken: 0, won: s.foeHP === 0, lost: false };
  if (!out.won && s.hp > 0) {
    out.taken = Math.max(0, move.dmg - dazed - shield);
    if (out.taken && s.perks.includes('deeproots') && !s.rooted) {
      s.rooted = true;
      out.taken = Math.max(0, out.taken - 2);
    }
    s.hp = Math.max(0, s.hp - out.taken);
    if (move.guard) s.foeGuard += move.guard;
    if (move.heal) s.foeHP = Math.min(s.foeMax, s.foeHP + move.heal);
    s.charge = move.charge ? s.charge + move.charge : move.dmg ? 0 : s.charge;
    s.at++;
    s.turn++;
  }
  out.lost = s.hp === 0;
  return out;
}

// A plain keep-or-reroll policy for the balance sim and the play-test driver.
export function autoKeep(s, shown) {
  const move = intent(s);
  const need = Math.max(0, move.dmg);
  return shown.map((face, i) => {
    if (isBlank(face)) return false;
    const best = Math.max(...s.dice[i].faces.map(value));
    if (face.guard && need === 0) return false;
    if (face.mend && s.hp >= s.maxHP - 1) return false;
    return value(face) >= best * 0.62;
  });
}
export function simulate(foe, hp, maxHP, dice, perks, act, random = Math.random) {
  const s = newFight(foe, hp, maxHP, dice, perks, act, random);
  for (let guardRail = 0; guardRail < 40; guardRail++) {
    let shown = s.dice.map((d) => d.faces[roll(d, random)]);
    for (let r = rerolls(s); r > 0; r--) {
      const keep = autoKeep(s, shown);
      if (keep.every(Boolean)) break;
      shown = shown.map((face, i) => (keep[i] ? face : s.dice[i].faces[roll(s.dice[i], random)]));
    }
    const out = resolve(s, shown);
    if (out.won || out.lost) return { won: out.won, hp: s.hp, turns: s.turn + 1 };
  }
  return { won: false, hp: s.hp, turns: 40 };
}
