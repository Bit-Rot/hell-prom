// Original two-plate screen prints. Coordinates are in a 240 × 140 window.
// The scenery stays behind the moving cutout, even when it breaks the border.
const ink = '#190f2b',
  paper = '#fff1c9',
  gold = '#ffc341',
  fire = '#ff465e',
  ice = '#58f0dc',
  lilac = '#bd86ff',
  metal = '#8c97c4',
  night = '#40305c';
const inks = [
  [fire, '#931849', gold],
  [ice, '#15647b', lilac],
  [lilac, '#65279a', ice],
  [gold, '#bd4338', fire],
  ['#ff70ba', '#8a2674', ice],
  ['#91f172', '#257366', gold],
];

function brush(ctx) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const draw = (shape, color, line = 5, edge = ink) => {
    if (color) {
      ctx.fillStyle = color;
      ctx.fill(shape);
    }
    if (line) {
      ctx.lineWidth = line;
      ctx.strokeStyle = edge;
      ctx.stroke(shape);
    }
  };
  const p = (d, ...style) => draw(new Path2D(d), ...style);
  const circle = (x, y, r, ...style) => {
    const path = new Path2D();
    path.arc(x, y, r, 0, Math.PI * 2);
    draw(path, ...style);
  };
  function at(x, y, angle, size, paint) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((angle * Math.PI) / 180);
    ctx.scale(size, size);
    paint();
    ctx.restore();
  }
  return { p, circle, at };
}

export function illustration(ctx, key, front) {
  const [palette, scene, ...subjects] = key==='lethargy'?[4,'seal',['clock',120,70,145,1.18],['slash',118,76,-4,1]]:prints[key];
  const [pop, dark, accent] = inks[palette];
  const { p, circle, at } = brush(ctx);
  const gleam = (x, y, s) => at(x, y, 0, s, () => p('M0 -18L4 -4L14 0L4 4L0 18L-4 4L-14 0L-4 -4Z', paper, 2));
  if (!front) {
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, 240, 140);
    circle(120, 70, 68, pop, 0);
    for (let i = 0; i < 16; i++) at(120, 70, i * 22.5, 1, () => p('M-10 -150L0 -26L20 -150', pop, 0));
    for (let y = 0; y < 145; y += 6)
      for (let x = y % 12; x < 245; x += 6)
        circle(x, y, 0.45 + (1.35 * Math.abs(x - 120)) / 120, ink + '76', 0);
    if (scene === 'gym') {
      p('M0 14Q56 63 120 12Q184 63 240 14', null, 4);
      for (const x of [12, 38, 64, 90, 150, 176, 202, 228])
        at(x, 32 - Math.abs((x % 120) - 60) * 0.28, 0, 1, () => p('M-11 0L0 25L11 0Z', accent, 3));
      p('M0 104L240 104V140H0M0 120H240M30 104L0 140M210 104L240 140', night, 3);
    } else if (scene === 'hall') {
      for (const x of [0, 32, 64, 144, 176, 208])
        at(x, 0, 0, 1, () => p('M0 140V4H32V140M8 22H24M8 30H24M8 38H24M9 60V79', ink + '77', 3));
    } else if (scene === 'roof') {
      circle(169, 47, 41, paper, 0);
      p(
        'M0 144V60L17 70L29 22L44 73H67V49L82 33L94 58V81H164V70L183 44L201 73V51L214 10L228 51V82L240 72V144',
        ink,
        0,
      );
      for (const x of [12, 27, 42, 73, 85, 168, 181, 207, 221]) p('M' + x + ' 85v18', null, 6, accent);
    } else if (scene === 'kiln') {
      p(
        'M0 140V58Q15 74 21 104L34 37L59 103L66 71L108 131L187 74L176 99L212 44L212 97L240 68V140',
        accent,
        4,
      );
      p('M0 140L23 105L48 128L53 110L160 135L205 98L195 125L240 97V140', paper, 0);
    } else {
      circle(120, 70, 60, null, 3, paper);
      circle(120, 70, 53, null, 2, paper);
      p('M120 16L151 112L69 53H171L89 112Z', null, 3, paper);
    }
    return;
  }
  const eye = () => {
    p('M-26 0Q-3 -26 26 0Q0 25 -26 0Z', paper, 4);
    circle(0, 0, 10, fire, 3);
    p('M0 -8L4 0L0 8L-4 0Z', ink, 0);
    circle(-4, -4, 3, paper, 0);
  };
  const wings = () =>
    p(
      'M0 16Q-38 -55 -90 -40L-67 -24L-88 -23L-58 6L-68 9L-29 31L0 21L33 31L68 9L58 6L88 -23L67 -24L90 -40Q38 -55 0 16Z',
      paper,
      6,
    );
  const motifs = {
    blade() {
      p('M-7 58V21H7V58Z', fire);
      circle(0, 55, 10, gold);
      p('M-12 21L-17 -35L0 -66L16 -35L12 21Z', paper);
      p('M0 -54L11 -33L7 14H0Z', metal, 0);
      p('M-36 4L0 17L36 4L25 25H-25Z', gold);
      at(0, 18, 0, 0.59, eye);
    },
    book() {
      p('M-44 -42H30L44 -29V47H-44Z', night);
      p('M-40 25H38V40H-40Z', paper, 3);
      p('M-45 -46H37V29H-45Z', accent);
      p('M-33 -43V27M26 36V57L18 48L11 57V34', fire, 4);
      p('M-3 -39L27 -12L-3 18L-31 -12Z', night, 3);
      at(-3, -11, -8, 0.84, eye);
    },
    shield() {
      p('M-49 -39L-16 -40L0 -53L19 -40H49Q52 27 0 57Q-49 30 -49 -39Z', gold);
      p('M-37 -29L0 -38L37 -29Q33 22 0 43Q-30 22 -37 -29Z', night, 4);
      p('M0 -34L33 -26Q31 17 0 38Z', metal, 0);
      at(0, -4, 0, 1, eye);
    },
    die() {
      p('M-40 -29L12 -43L43 -20L39 31L-14 45L-42 25Z', gold);
      p('M-41 -29L-12 -9L-14 45L-42 25Z', fire, 4);
      p('M-12 -9L43 -20L39 31L-14 45Z', paper, 4);
      for (let i = 0; i < 3; i++) for (const x of [1, 26]) circle(x - i, i * 14 + 3 - x * 0.2, 5, ink, 0);
      circle(3, -26, 6, ink, 0);
      circle(-27, 8, 6, paper, 0);
    },
    rewind() {
      p('M-47 28C-3 79 70 18 27 -31L18 -13L2 -58L55 -57L40 -44C101 24 13 109 -47 28Z', paper);
      p('M45 -23C0 -73 -63 -22 -29 27L-18 10L-5 57L-57 54L-41 40C-99 -25 -8 -109 45 -23Z', accent);
    },
    fist() {
      p(
        'M-41 64L-34 26L-50 -16L-41 -40L-22 -44L-16 -53L4 -52L10 -46L26 -45L30 -36L44 -30L41 5L23 27L31 67Z',
        fire,
      );
      p('M-45 -15L-28 -20L-3 -7L7 -25L31 -15L24 1L6 16L-25 13', gold, 4);
      p('M-22 -44L-19 -25M9 -44L7 -29M28 -34L26 -22M-24 19L12 22', null, 4);
      p('M-38 26L27 24L32 42L-39 48Z', paper);
      circle(-6, 36, 7, ink, 0);
    },
    clock() {
      p(
        'M-24 -24Q-63 -7 -54 -47Q-24 -69 -11 -39L11 -39Q30 -69 54 -47Q63 -7 24 -24M-26 31L-36 53M26 31L36 53',
        fire,
        7,
      );
      circle(0, 2, 46, gold);
      circle(0, 2, 37, paper, 4);
      for (let i = 0; i < 12; i++) at(0, 2, i * 30, 1, () => p('M0 -34V-28', null, 3));
      p('M-19 -7L0 2L11 -23', null, 6);
      circle(0, 2, 6, fire, 3);
    },
    boost() {
      p('M-55 42L0 -8L55 42L46 66L0 27L-46 66Z', gold);
      p('M-60 0L0 -55L60 0L55 19L0 -27L-55 19Z', paper);
    },
    wings,
    eye,
    imp() {
      p(
        'M-37 -7Q-69 -24 -49 -55L-24 -28Q-4 -43 21 -30L51 -56Q64 -27 39 -7L58 5L36 13Q32 40 0 43Q-33 40 -36 15L-58 3Z',
        fire,
      );
      p('M-29 -11L-6 0L-20 8ZM29 -11L6 0L20 8ZM-17 16L17 14L11 27L-8 29Z', paper, 4);
      p('M-12 40L-30 32L-27 54L0 46L24 57L29 31L12 39Z', accent, 4);
    },
    boot() {
      p('M-40 -55H11L15 -8Q24 4 52 10L59 33H-47L-38 6Z', accent);
      p('M-44 -52H16V-34H-45ZM-47 25H60V42H-48Z', paper);
      p('M-5 -25L14 -27M-3 -13L17 -17M4 -2L22 -7M25 22Q24 8 39 7', null, 5);
      at(-19, 3, 22, 0.68, eye);
    },
    axe() {
      p('M-7 -49H8L6 61H-9Z', gold);
      p('M-57 -62Q0 -23 57 -62Q70 -23 48 4Q-1 -26 -48 4Q-70 -21 -57 -62Z', metal);
      p('M-53 -51L-35 -42L-30 -12L-47 -4ZM53 -51L35 -42L30 -12L47 -4Z', paper, 0);
      at(0, -26, 0, 0.81, eye);
    },
    hammer() {
      p('M-8 -28H8V55L-2 62L-9 56Z', gold);
      p('M-50 -55H44L56 -40V-12L46 -3H-49L-56 -11V-44Z', metal);
      p('M-33 -57V-1H-45V-57ZM32 -57V-1H44V-57Z', paper, 4);
      p('M0 -50L17 -29L0 -8L-17 -29Z', fire, 4);
      p('M-6 18L7 11M-6 33L7 26M-6 48L7 41', null, 4);
    },
    bolt() {
      p('M-12 -58H40L8 -12L37 -13L-35 65L-12 10H-43Z', gold);
      p('M-8 -51L24 -52L-12 -4L-1 -33L-25 -4Z', paper, 0);
    },
    hook() {
      p('M-9 -55H9V9Q26 40 40 8L22 4L52 -28Q75 55 22 55Q-9 55 -9 11Z', metal);
      circle(0, -40, 20, gold);
      circle(0, -40, 8, night, 4);
      p('M4 19Q23 52 48 19', null, 4, paper);
    },
    slash() {
      p('M-90 32Q13 10 94 -47L73 -14L89 -18Q30 29 -90 32Z', paper, 4);
      p('M-78 45Q10 43 51 17L27 36Z', gold, 3);
    },
    bell() {
      circle(0, 40, 13, fire);
      circle(0, -47, 12, gold);
      p('M-54 35C-20 10 -49 -39 0 -39C49 -39 20 9 54 35Z', gold);
      p('M-24 5Q-26 -22 -12 -26', null, 6, paper);
      p('M-43 21H42', null, 4);
      at(2, -3, 0, 0.71, eye);
    },
    ball() {
      circle(0, 0, 47, accent);
      p('M-46 -3H46M0 -46V46M-34 -31Q-9 0 -34 31M34 -31Q9 0 34 31', null, 5);
      p('M-37 -17Q-28 -36 -10 -38', null, 5, paper);
    },
    sling() {
      p('M-7 55L-10 -1L-48 -40L-36 -54L0 -18L38 -56L51 -43L10 0L8 55Z', gold);
      p('M-44 -44L0 9L43 -45', null, 7);
      circle(0, 0, 17, fire);
      p('M-9 20H9M-9 32H9M-9 44H9', null, 4);
    },
    rivet() {
      p('M-18 -35L17 -35L11 41L0 60L-15 41Z', metal);
      p('M-37 -31Q-37 -62 0 -62Q37 -62 37 -31Z', gold);
      p('M-13 -4L13 -13M-13 13L13 4M-13 30L13 21', null, 5);
    },
    spring() {
      p(
        'M-31 -51C88 -65 3 4 -31 -12S43 -50 35 -8S-62 34 -34 7S76 -3 23 36S-64 47 -24 31Q5 21 39 56',
        null,
        19,
      );
      p(
        'M-31 -51C88 -65 3 4 -31 -12S43 -50 35 -8S-62 34 -34 7S76 -3 23 36S-64 47 -24 31Q5 21 39 56',
        null,
        9,
        ice,
      );
    },
    anvil() {
      p('M-63 -32H61V-14H42Q8 7 44 25H55V44H-41V25Q1 12 -21 -10Q-53 -11 -63 -32Z', metal);
      p('M-62 -33H62V-18H-47ZM-34 28H52V40H-38Z', night, 4);
      at(13, 3, 0, 0.78, eye);
    },
    tongs() {
      p('M-28 60L11 -28L3 -44L24 -60L30 -36L-13 61ZM27 60L-11 -28L-3 -44L-24 -60L-30 -36L12 61Z', metal);
      circle(0, 0, 12, gold);
    },
    moon() {
      p('M36 -51A56 56 0 1 0 49 37Q-37 41 36 -51Z', gold);
      at(-25, 3, -24, 0.77, eye);
    },
    rock() {
      p('M-62 0L-29 -49L18 -56L58 -21L52 29L16 52L-35 38Z', metal);
      p('M-62 0L-13 11L18 -56M-13 11L16 52L28 -11L58 -21', night, 4);
      p('M-41 -16L-25 -41L6 -47L-22 -31Z', paper, 0);
    },
    tower() {
      p('M-40 55L-26 -12L-39 -23V-54H-17V-37H-9V-54H10V-37H19V-54H40V-24L27 -12L39 55Z', metal);
      p('M-12 54V29Q0 8 12 29V54', ink);
      at(0, -8, 0, 0.84, eye);
    },
    shears() {
      p('M-50 -40L-3 25L12 23L53 -52L0 -4Z', paper);
      circle(-15, 35, 20, fire);
      circle(23, 35, 20, fire);
      circle(-15, 35, 8, night, 3);
      circle(23, 35, 8, night, 3);
      circle(2, 5, 7, gold, 3);
    },
    gear() {
      for (let i = 0; i < 8; i++) at(0, 0, i * 45, 1, () => p('M-11 -32L-9 -54H9L11 -32Z', gold, 4));
      circle(0, 0, 41, gold);
      circle(0, 0, 27, night, 4);
      at(0, 0, -10, 0.9, eye);
    },
    heart() {
      p('M0 -23C-34 -83 -103 -11 0 51C103 -11 34 -83 0 -23Z', fire);
      p('M-32 -11Q-32 -25 -19 -24', null, 6, paper);
    },
    rose() {
      p('M0 62V-3M0 37Q-39 41 -45 11Q-11 4 0 37Q11 4 45 11Q39 41 0 37Z', ice);
      for (let i = 0; i < 5; i++)
        at(0, -16, 72 * i, 1, () => p('M0 11Q-47 -30 -6 -43Q18 -41 14 -12Z', fire, 4));
      circle(0, -17, 15, gold);
    },
    lock() {
      p('M-28 0V-24A28 28 0 0 1 28 -24V0', null, 25);
      p('M-28 0V-24A28 28 0 0 1 28 -24V0', null, 14, paper);
      p('M-42 -11H42V44H-42Z', gold);
      circle(0, 10, 10, ink, 0);
      p('M0 14L-6 33H6Z', ink, 2);
    },
    bottle() {
      p('M-15 -49H15V-12L43 30L36 48H-36L-43 30L-15 -12Z', paper);
      p('M-19 -58H19V-43H-19Z', gold);
      p('M-22 7L19 2L36 30L31 40H-31L-36 30Z', accent, 3);
      circle(8, 23, 6, paper, 2);
      circle(-10, 31, 4, paper, 2);
    },
    crown() {
      p('M-42 32L-60 -38L-22 -9L0 -48L21 -9L60 -38L42 32Z', gold);
      p('M-42 20H42V37H-42Z', fire);
      at(0, 0, 0, 0.9, eye);
    },
    ribbon() {
      p('M-29 6L-51 55L-24 45L-9 60L0 9L15 60L30 46L50 55L24 0Z', fire);
      circle(0, -12, 37, gold);
      circle(0, -12, 27, night, 4);
      at(0, -11, 0, 0.9, eye);
    },
    tray() {
      p('M-71 0H71L55 24H-55Z', metal);
      p('M-59 7H57', null, 4, paper);
    },
    candle() {
      p('M-18 -10H18V57H-18Z', paper);
      p('M0 -9Q-33 -18 2 -63Q33 -23 0 -9Z', gold);
      p('M-18 -11Q-10 31 -1 4Q9 50 18 -11Z', fire, 3);
    },
  };
  for (const [name, x, y, angle, size] of subjects) at(x, y, angle, size, motifs[name]);
  gleam(34, 39, 0.88);
  gleam(207, 92, 0.78);
  gleam(195, 31, 0.5);
}
export const prints = {
  strike: [0, 'kiln', ['blade', 122, 70, 49, 1.14]],
  defend: [1, 'hall', ['wings', 120, 72, -10, 1.04], ['shield', 119, 70, -8, 1.12]],
  'do-over': [4, 'gym', ['rewind', 120, 70, -20, 1.1], ['die', 120, 69, 9, 0.54]],
  'square-up': [2, 'gym', ['fist', 67, 90, -20, 0.8], ['fist', 175, 90, 20, 0.8], ['shield', 120, 69, 0, 1]],
  'warm-up': [3, 'kiln', ['fist', 117, 68, 31, 1.14]],
  bump: [5, 'hall', ['boost', 120, 83, 14, 0.86], ['die', 122, 45, -18, 0.83]],
  'wind-up': [2, 'roof', ['wings', 120, 68, 7, 1.1], ['clock', 124, 67, -14, 1.05]],
  // Fencing club and schoolyard
  'close-the-gap': [
    4,
    'hall',
    ['boot', 80, 68, -17, 0.95],
    ['blade', 154, 65, 64, 0.87],
    ['slash', 119, 94, -4, 0.95],
  ],
  'shield-hook': [1, 'roof', ['shield', 88, 66, -20, 0.94], ['hook', 146, 63, 23, 0.96]],
  'guarded-cut': [5, 'hall', ['shield', 122, 69, 6, 0.96], ['slash', 126, 62, -12, 1]],
  shieldbreaker: [
    3,
    'kiln',
    ['shield', 99, 73, -15, 0.94],
    ['hammer', 156, 60, 26, 0.89],
    ['bolt', 102, 75, 0, 0.93],
  ],
  'fuse-strike': [0, 'roof', ['clock', 90, 74, -20, 0.81], ['blade', 134, 73, 44, 1.1]],
  buckler: [2, 'seal', ['clock', 118, 72, 12, 1.14], ['shield', 120, 75, 9, 0.69]],
  'bellows-guard': [
    3,
    'kiln',
    ['wings', 120, 69, 0, 1],
    ['shield', 120, 76, -6, 0.86],
    ['bolt', 120, 75, 10, 0.48],
  ],
  'wide-arc': [0, 'gym', ['imp', 105, 75, -22, 0.92], ['slash', 120, 65, 8, 1.2]],
  'battle-axe': [2, 'hall', ['axe', 120, 75, 37, 1.04]],
  jab: [4, 'gym', ['fist', 120, 67, 65, 1.2], ['bolt', 59, 48, 38, 0.61]],
  uppercut: [5, 'roof', ['imp', 151, 45, 31, 0.79], ['fist', 95, 95, 18, 1], ['slash', 82, 61, -32, 0.8]],
  'furnace-guard': [0, 'kiln', ['die', 77, 70, -14, 0.86], ['shield', 142, 70, 17, 1.1]],
  hammer: [3, 'hall', ['hammer', 118, 70, 43, 1.13]],
  slingshot: [1, 'gym', ['sling', 109, 71, -19, 1.03], ['die', 178, 38, 24, 0.54]],
  quick: [4, 'hall', ['rewind', 125, 67, 12, 1.09], ['blade', 114, 75, 53, 0.94]],
  dash: [1, 'hall', ['boot', 117, 66, 31, 1], ['slash', 120, 82, 2, 1]],
  sidewall: [5, 'roof', ['tower', 91, 67, -5, 1], ['shield', 146, 81, 14, 0.8]],
  'furnace-pin': [3, 'kiln', ['die', 96, 78, 36, 0.9], ['rivet', 142, 62, 43, 1.1]],
  'hot-rivet': [0, 'kiln', ['rivet', 97, 68, -40, 1.07], ['die', 160, 80, -16, 0.64]],
  'rivet-jab': [2, 'seal', ['fist', 104, 77, 44, 0.94], ['rivet', 157, 49, -112, 0.8]],
  'sure-footing': [5, 'gym', ['boot', 112, 78, -17, 0.98], ['die', 172, 94, 7, 0.66]],
  'salvage-guard': [1, 'hall', ['gear', 82, 68, -22, 0.86], ['shield', 145, 75, 12, 0.93]],
  'return-spring': [4, 'hall', ['spring', 87, 74, 27, 0.95], ['die', 156, 63, -14, 0.94]],
  workbench: [
    3,
    'gym',
    ['book', 72, 74, -22, 0.88],
    ['hammer', 147, 60, 47, 0.92],
    ['tray', 120, 103, 0, 1.2],
  ],
  'forge-tongs': [5, 'kiln', ['die', 121, 36, -8, 0.59], ['tongs', 120, 78, 14, 0.93]],
  'set-stance': [2, 'gym', ['boot', 71, 79, -16, 0.86], ['shield', 133, 70, 4, 1.1]],
  'weight-shift': [1, 'seal', ['ball', 87, 70, -18, 0.89], ['rock', 146, 76, 19, 0.84]],
  'true-edge': [0, 'hall', ['eye', 94, 56, -12, 1.77], ['blade', 131, 84, 67, 1.25]],
  'hilt-check': [4, 'hall', ['imp', 139, 65, 17, 1], ['blade', 84, 68, 146, 0.97]],
  'half-moon-charm': [2, 'roof', ['moon', 110, 67, 8, 0.92], ['die', 148, 57, 21, 0.66]],
  whirlwind: [
    1,
    'roof',
    ['rewind', 121, 67, -7, 1.1],
    ['die', 86, 55, -20, 0.54],
    ['die', 156, 82, 13, 0.56],
    ['slash', 120, 81, 3, 0.98],
  ],
  backstep: [5, 'hall', ['rewind', 112, 72, 14, 1], ['boot', 118, 65, -30, 0.67]],
  brace: [2, 'hall', ['shield', 87, 64, -17, 0.97], ['shield', 151, 77, 14, 0.96]],
  'quench-plate': [1, 'kiln', ['shield', 93, 71, -16, 1], ['bottle', 153, 67, -47, 0.92]],
  'shield-bash': [0, 'gym', ['imp', 157, 63, 28, 0.88], ['shield', 95, 77, -24, 1.08]],
  'signal-hammer': [3, 'roof', ['bell', 94, 64, -13, 0.96], ['hammer', 158, 72, 36, 0.94]],
  'siege-engine': [
    0,
    'roof',
    ['gear', 64, 85, 13, 0.65],
    ['tower', 117, 67, 4, 1.07],
    ['gear', 173, 87, -31, 0.76],
  ],
  boulder: [2, 'gym', ['imp', 149, 105, 18, 0.65], ['rock', 112, 56, 18, 1.04]],
  'raking-cut': [
    4,
    'roof',
    ['blade', 105, 69, 25, 1],
    ['slash', 124, 46, 6, 0.88],
    ['slash', 132, 81, 2, 0.95],
  ],
  rapid: [3, 'gym', ['blade', 74, 68, 47, 0.91], ['blade', 119, 68, 47, 0.91], ['blade', 165, 68, 47, 0.91]],
  flex: [0, 'gym', ['fist', 74, 71, 24, 0.92], ['fist', 167, 71, -24, 0.92], ['heart', 121, 78, 0, 0.71]],
  'follow-through': [
    5,
    'gym',
    ['die', 157, 52, 25, 0.8],
    ['boot', 85, 77, -38, 1.03],
    ['slash', 129, 96, 5, 0.81],
  ],
  'tempered-edge': [3, 'kiln', ['blade', 96, 71, -25, 1], ['die', 157, 71, 14, 0.88]],
  scissors: [4, 'hall', ['die', 65, 70, -20, 0.66], ['die', 174, 70, 28, 0.66], ['shears', 120, 70, 0, 1.12]],
  'safe-roll': [5, 'roof', ['die', 91, 74, -15, 1], ['blade', 147, 68, 32, 1]],
  'second-spark': [0, 'seal', ['bolt', 94, 68, 12, 0.92], ['bolt', 145, 67, 12, 0.92]],
  'juggling-ball': [
    4,
    'gym',
    ['ball', 68, 83, -17, 0.73],
    ['die', 119, 37, 25, 0.68],
    ['ball', 168, 80, 14, 0.75],
  ],
  // Occult shop class and prom night
  'anvil-feint': [2, 'kiln', ['clock', 92, 55, -19, 0.75], ['anvil', 137, 87, 10, 1]],
  'tension-bar': [
    1,
    'hall',
    ['spring', 120, 66, 90, 1.16],
    ['rivet', 51, 76, -9, 0.83],
    ['rivet', 189, 76, 8, 0.83],
  ],
  'coil-clamp': [3, 'seal', ['spring', 101, 68, -22, 1], ['tongs', 150, 69, 31, 0.96]],
  'iron-charge': [0, 'hall', ['clock', 119, 71, 10, 1.04], ['bolt', 117, 66, 18, 0.9]],
  watchtower: [5, 'roof', ['tower', 103, 68, -6, 1.09], ['moon', 161, 53, -8, 0.61]],
  'heat-shield': [0, 'kiln', ['shield', 120, 70, 0, 1.1], ['candle', 120, 67, 0, 0.67]],
  'ground-lance': [3, 'gym', ['blade', 120, 66, 209, 1.08], ['bolt', 60, 85, 61, 0.67]],
  'ratchet-guard': [5, 'hall', ['shield', 110, 67, -6, 1.08], ['gear', 154, 82, 17, 0.77]],
  'temper-cycle': [2, 'kiln', ['rewind', 120, 70, 0, 1.04], ['bottle', 119, 66, -28, 0.72]],
  'clockwork-clamp': [3, 'hall', ['gear', 105, 66, 0, 1], ['tongs', 145, 69, 26, 1]],
  'crimp-and-draw': [1, 'gym', ['tongs', 86, 71, -9, 1.01], ['blade', 146, 66, 41, 1]],
  'calibrated-grip': [4, 'seal', ['fist', 106, 75, 32, 1], ['gear', 161, 52, 0, 0.69]],
  'chisel-burst': [
    3,
    'kiln',
    ['rivet', 85, 74, -38, 0.82],
    ['rivet', 123, 71, 0, 0.93],
    ['rivet', 160, 74, 38, 0.82],
  ],
  'guardbreak-forge': [0, 'kiln', ['anvil', 122, 88, 0, 1], ['axe', 109, 52, -36, 0.81]],
  riposte: [1, 'gym', ['blade', 120, 68, -46, 1.11], ['rose', 118, 75, 47, 0.96]],
  'copper-shield': [3, 'seal', ['shield', 118, 70, -10, 1.1], ['ribbon', 152, 84, 23, 0.65]],
  'forged-mantle': [2, 'kiln', ['wings', 120, 66, 0, 1.15], ['ribbon', 119, 70, -14, 1]],
  'pressure-bell': [0, 'seal', ['spring', 101, 88, 12, 0.67], ['bell', 128, 54, 21, 1]],
  spillover: [1, 'hall', ['bottle', 131, 68, 111, 1.08], ['bolt', 76, 75, 17, 0.64]],
  'last-stand': [
    4,
    'roof',
    ['wings', 120, 66, 0, 1.04],
    ['heart', 120, 70, 0, 1],
    ['candle', 120, 68, 0, 0.6],
  ],
  'sledge-barrage': [
    0,
    'gym',
    ['hammer', 68, 79, -24, 0.76],
    ['hammer', 120, 62, 0, 0.85],
    ['hammer', 174, 79, 24, 0.76],
  ],
  'crystal-sword': [1, 'seal', ['rock', 102, 81, 6, 0.83], ['blade', 136, 66, 37, 1.11]],
  'layered-plate': [
    5,
    'gym',
    ['shield', 76, 69, -23, 0.84],
    ['shield', 164, 69, 23, 0.84],
    ['shield', 120, 75, 0, 0.99],
  ],
  'catch-tray': [
    3,
    'hall',
    ['die', 83, 52, -16, 0.74],
    ['die', 152, 54, 19, 0.83],
    ['tray', 121, 90, -7, 1.16],
  ],
  shields: [2, 'roof', ['wings', 122, 66, 0, 1.12], ['shield', 120, 68, 0, 1.07], ['lock', 119, 70, 0, 0.55]],
  'echo-gear': [5, 'seal', ['gear', 78, 55, -6, 0.65], ['gear', 151, 78, 18, 0.97]],
  angry: [0, 'kiln', ['imp', 120, 69, 0, 1.24], ['fist', 58, 90, 24, 0.64], ['fist', 183, 90, -24, 0.64]],
  'anvil-drop': [4, 'roof', ['imp', 118, 106, 4, 0.65], ['anvil', 120, 53, -8, 1.21]],
  'flint-wheel': [3, 'kiln', ['gear', 117, 68, -6, 1.06], ['bolt', 153, 71, 20, 0.85]],
  'iron-shelter': [1, 'roof', ['tower', 132, 65, 0, 1], ['lock', 97, 86, -14, 0.79]],
  counterweight: [
    5,
    'hall',
    ['tray', 118, 88, -15, 1.17],
    ['rock', 79, 69, 0, 0.63],
    ['heart', 153, 49, 24, 0.72],
  ],
  redline: [4, 'kiln', ['heart', 102, 66, -20, 1.12], ['bolt', 145, 67, 9, 0.97]],
  'locksmiths-brace': [3, 'hall', ['die', 85, 56, -28, 0.84], ['lock', 144, 78, 14, 0.99]],
  'piston-engine': [
    2,
    'hall',
    ['gear', 119, 72, 0, 1],
    ['rivet', 70, 70, 21, 0.83],
    ['rivet', 173, 70, -21, 0.83],
  ],
  'midnight-charm': [
    2,
    'roof',
    ['moon', 118, 64, 7, 1.01],
    ['die', 122, 76, -14, 0.65],
    ['die', 173, 91, 21, 0.65],
  ],
  'calibration-press': [1, 'kiln', ['gear', 110, 70, 0, 0.87], ['hammer', 150, 66, 44, 0.97]],
  'pressure-release': [
    0,
    'hall',
    ['bottle', 116, 81, -10, 0.95],
    ['slash', 121, 52, -9, 1.16],
    ['bolt', 153, 50, 33, 0.7],
  ],
  'furnace-relay': [
    3,
    'gym',
    ['candle', 92, 67, -19, 1.05],
    ['candle', 144, 65, 27, 1.04],
    ['gear', 120, 95, 0, 0.61],
  ],
  'loaded-forge': [
    4,
    'kiln',
    ['die', 117, 49, 16, 0.87],
    ['anvil', 121, 93, 0, 0.96],
    ['crown', 121, 30, 8, 0.48],
  ],
};
