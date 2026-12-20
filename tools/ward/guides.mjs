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
      ['#c44249', '274,57 312,57 312,123 347,151 347,293 316,321 305,378 285,378 271,320 243,281 243,152 274,123'],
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
  shore: [
    960,
    480,
    [
      [
        '#ebcdbd',
        '45,80 185,73 210,109 257,103 286,133 400,145 484,112 549,76 677,60 710,135 762,139 784,51 908,52 921,131 888,166 816,176 797,228 699,195 580,193 558,240 534,279 613,332 752,362 804,339 880,328 895,398 678,413 562,376 439,428 296,394 245,419 129,397 60,410 35,363 65,303 46,244 84,195',
      ],
    ],
  ],
  water: [960, 480, [['#9d1834', '4,4 956,4 956,476 4,476']]],
  rim: [
    900,
    580,
    [
      ['#603346', '41,51 862,51 862,224 41,224'],
      [
        '#af1331',
        '34,320 846,320 846,363 714,371 703,452 691,364 357,382 344,547 326,382 181,375 158,421 145,372 34,372',
      ],
    ],
  ],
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
