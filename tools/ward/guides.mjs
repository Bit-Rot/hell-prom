import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { box, panel } from '../../.agents/skills/primitive-design/scripts/primitives.mjs';
import { sheet } from '../../.agents/skills/projection-artwork/scripts/guides.mjs';
const out = 'out/playtest/ward';
mkdirSync(out, { recursive: true });
const part = (id, faces, rect, colors, view) => ({ id, faces, rect, colors, view });
const mint = ['#b6c1a6', '#92a699', '#81888a'],
  bone = ['#fff2dd', '#e5ccbf', '#c4a3a4'];
const slope = box(0.7, 0.26, 1.3).map((f) => f.map(([x, y, z]) => [x, y * (x < 0 ? 1.35 : 0.5), z]));
const rail = (id, h, rect) => part(id, panel(1.65, h, 'x'), rect, ['#deccd3']);
const sets = {
  linen: [
    1400,
    1100,
    [
      part('mattress', box(3.05, 0.37, 1.68), [70, 45, 760, 570], bone),
      part('pillow', slope, [920, 110, 410, 425], bone),
      part('blanket', box(1.83, 0.54, 1.78), [345, 608, 710, 450], mint),
    ],
  ],
  iron: [1400, 820, [rail('head', 1.72, [55, 45, 580, 720]), rail('foot', 1.24, [760, 105, 575, 630])]],
  supplies: [
    1400,
    1100,
    [
      part('case', box(1.12, 1.46, 0.95), [110, 45, 520, 654], mint),
      part('lid', box(1.23, 0.11, 1.04), [820, 60, 480, 370], mint),
      part('plank', box(0.52, 0.19, 1.89), [667, 539, 660, 505], ['#e9a66d', '#ad5a41', '#713934']),
      part('stone', box(0.45, 0.24, 0.39), [142, 755, 350, 270], bone),
    ],
  ],
};
for (const [key, [w, h, parts]] of Object.entries(sets)) {
  const { svg, frames } = sheet(w, h, parts);
  writeFileSync(out + '/' + key + '.json', JSON.stringify({ w, h, parts, frames }, null, 2));
  execFileSync('convert', ['svg:-', out + '/' + key + '-guide.png'], { input: svg });
}

// Envelope shapes for cutout art. Heights here describe composition within each sheet.
// Plan view of the terrain has south at left and east at the bottom.
const silhouettes = {
  bark: [
    900,
    720,
    [
      [
        '#f8e2c2',
        '450,668 370,686 291,680 352,626 398,523 535,407 592,322 555,229 473,182 308,171 136,214 41,249 130,179 280,107 450,108 542,136 464,40 582,98 650,189 694,232 840,182 762,251 653,297 621,436 526,502 483,578 527,670',
      ],
    ],
  ],
  leaves: [
    860,
    720,
    [
      [
        '#f8e8d7',
        '48,229 92,128 244,51 405,72 545,30 719,86 810,173 752,221 659,189 575,256 407,229 291,290 207,235 128,263',
      ],
      ['#f3d3c4', '33,629 59,475 174,390 285,400 350,484 412,618 309,568 203,674 137,611'],
      ['#fddcbc', '471,542 539,405 673,351 783,420 840,618 717,570 645,640 558,553'],
    ],
  ],
  sprigs: [
    920,
    740,
    [
      ['#b53542', '71,46 116,46 122,116 150,144 150,284 116,320 102,374 85,374 72,324 46,282 46,145 70,120'],
      [
        '#c44249',
        '274,57 312,57 312,123 347,151 347,293 316,321 305,378 285,378 271,320 243,281 243,152 274,123',
      ],
      [
        '#bd253a',
        '477,70 564,51 587,86 661,105 799,69 875,106 742,151 620,127 565,142 598,359 540,301 517,368 508,141 464,129',
      ],
      ['#462137', '52,490 113,543 134,431 172,512 229,451 211,595 293,509 237,679 100,679'],
      ['#562435', '361,565 444,598 478,458 514,593 566,510 518,676 425,678'],
      ['#502439', '608,483 697,542 746,442 776,546 886,467 806,684 709,687'],
    ],
  ],
  fittings: [
    980,
    680,
    [
      ['#624557', '45,46 935,46 935,80 45,80'],
      ['#624557', '45,134 935,134 935,168 45,168'],
      ['#eccfb9', '55,273 195,213 420,248 470,329 437,558 297,632 72,591 23,486'],
      ['#e5cabb', '600,255 802,209 926,286 954,442 866,592 637,611 537,471'],
    ],
  ],
  // Only the elevation strip is used. Spills have their own cutouts.
  rim: [900, 580, [['#603346', '41,51 862,51 862,224 41,224']]],
  roots: [
    840,
    480,
    [
      [
        '#fcdeca',
        '45,322 227,223 105,94 308,149 371,60 420,161 603,65 547,190 787,147 543,254 672,394 443,321 358,443 314,305 219,377 246,300',
      ],
    ],
  ],
};
for (const [id, [w, h, polys]] of Object.entries(silhouettes)) {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    w +
    '" height="' +
    h +
    '"><rect width="100%" height="100%" fill="#d7d6e4"/>' +
    polys
      .map(
        ([color, points]) =>
          '<polygon points="' + points + '" fill="' + color + '" stroke="#391829" stroke-width="2"/>'
      )
      .join('') +
    '</svg>';
  execFileSync('convert', ['svg:-', out + '/' + id + '-guide.png'], { input: svg });
}
// Orthographic plan. 52 px/unit, east down, south left. The rear marsh
// islands are separate ink shapes on the same plane, never cropped polygons.
const bank = `
M 64,307 C76,287 143,295 148,241 Q147,220 126,203 Q64,166 124,116 C176,73 147,163 202,156
C 235,139 228,105 278,110 C 340,101 315,150 351,173
Q 410,178 376,231 Q 472,278 537,226 C 599,200 561,274 668,245
C 707,225 665,175 758,148 C 815,116 905,156 937,193
Q 953,244 988,257 C 1050,241 1071,163 1115,199 Q 1163,213 1156,274
C 1173,313 1131,363 1128,424 Q 1121,483 1053,503
C 991,534 937,478 899,514 Q 865,541 803,530 Q 768,521 740,543
Q 690,557 660,522 C 601,503 564,553 516,531 Q 488,513 459,529
C 416,570 339,513 279,531 Q 219,566 165,538 C 64,535 111,491 79,457
C 59,433 82,399 63,386 Q 35,349 64,307 Z
M 639,341 Q 679,300 752,341 C 801,363 873,287 953,302
C 990,289 976,336 1024,337 Q 1060,363 1104,346
C 1131,424 1062,455 995,437 C 945,415 909,491 854,465
C 792,436 760,507 728,451 Q 750,405 678,415 Q 623,404 639,341 Z
M 340,127 C 337,76 420,89 415,140 C 398,156 363,154 340,127 Z
M 493,177 C 477,121 610,117 608,158 C 614,198 526,200 493,177 Z
M 665,150 Q 617,112 679,99 Q 741,96 704,139 Z
M 992,151 C 966,84 1081,83 1090,146 Q 1046,198 992,151 Z`;
// Keep the water's front edge buried in the bank, extending it only behind the reed beds.
const water = `M 70,305 C 35,247 58,212 94,168 C 124,123 158,96 237,83
Q 177,72 262,67 C 337,67 383,32 492,66 Q 400,45 544,52 C 632,52 720,32 795,61
Q 747,42 868,63 Q 1043,36 1080,106 C 1124,140 1178,220 1131,309
Q 1162,365 1105,459 C 1018,541 943,485 885,500
C 790,520 773,513 679,504 Q 533,536 445,502 Q 263,539 123,492 Q 64,406 70,305 Z`;
const falls = `M50,92 Q85,81 142,54 Q198,30 254,69 Q295,85 325,75
C299,151 235,81 219,204 C204,303 236,339 207,377
C172,338 210,217 179,176 C147,134 137,215 114,193 C103,159 159,127 50,92 Z
M438,103 Q495,44 581,64 Q667,43 740,112
C668,116 687,193 655,231 C626,215 655,141 606,171 C567,198 593,367 565,403
C524,371 565,214 530,173 Q472,171 438,103 Z
M826,80 C911,28 944,103 1017,74 Q1090,55 1159,129
Q1106,148 1092,195 C1066,245 1105,331 1059,363
C1037,312 1067,200 1009,175 Q963,146 936,224 Q906,207 905,174 Q882,122 826,80 Z`;
for (const [id, h, color, path] of [
  ['salt', 600, '#f4d7be', bank],
  ['marsh', 600, '#a21130', water],
  ['drops', 464, '#b71938', falls],
]) {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="' +
    h +
    '"><rect width="1200" height="' +
    h +
    '" fill="#44334c"/><path fill="' +
    color +
    '" fill-rule="evenodd" d="' +
    path +
    '"/></svg>';
  execFileSync('convert', ['svg:-', out + '/' + id + '-guide.png'], { input: svg });
}
