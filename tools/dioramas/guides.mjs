// Flat projections for cutouts, measured orthographic projections for solids.
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { box } from '../../.agents/skills/primitive-design/scripts/primitives.mjs';
import { sheet } from '../../.agents/skills/projection-artwork/scripts/guides.mjs';
const dir = 'out/playtest/dioramas/';
mkdirSync(dir, { recursive: true });
function guide(id, w, h, body) {
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    w +
    '" height="' +
    h +
    '"><rect width="100%" height="100%" fill="#211a32"/>' +
    body +
    '</svg>';
  execFileSync('convert', ['svg:-', dir + id + '-guide.png'], { input: svg });
}
const path = (d, c) => '<path d="' + d + '" fill="' + c + '"/>';
const rect = (x, y, w, h, c, r = 0) =>
  '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + r + '" fill="' + c + '"/>';
const disk = (x, y, r, c) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/>';
const ring = (x, y, r, c, w = 6) =>
  '<circle cx="' +
  x +
  '" cy="' +
  y +
  '" r="' +
  r +
  '" stroke="' +
  c +
  '" fill="none" stroke-width="' +
  w +
  '"/>';
const gold = '#ffb666',
  slate = '#49416e',
  ruby = '#bd142e',
  bark = '#713259',
  moss = '#b0a339',
  ivory = '#ffe0c4';
guide(
  'walks',
  1400,
  1250,
  rect(52, 56, 1296, 518, '#aa6493', 23) +
    rect(52, 679, 1296, 518, '#673347', 18) +
    rect(56, 878, 1288, 124, '#ed8b56') +
    rect(56, 886, 1288, 108, '#a40c31')
);
guide(
  'tiles',
  1200,
  1200,
  rect(58, 58, 1084, 1084, '#e4bca8', 19) +
    rect(230, 230, 740, 740, '#ffda9f') +
    rect(249, 249, 702, 702, '#6b202d')
);
const tree =
  path(
    'M30 998 Q130 884 145 720 L161 390 L80 232 L164 300 Q245 204 250 53 Q323 137 345 407 L437 279 L363 487 L387 804 L466 985 L295 920 L221 936 Z',
    bark
  ) +
  path('M155 422 Q238 298 350 410 Q265 539 155 422Z', '#fb332f') +
  disk(252, 416, 31, '#311429');
guide(
  'wood',
  1500,
  1050,
  tree +
    path(
      'M530 984 L655 792 L688 581 L563 650 L672 462 L604 512 L715 340 L650 415 L791 42 L899 388 L849 358 L982 553 L867 487 L991 690 L854 602 L885 876 L981 952 L832 910 L732 995 Z',
      slate
    ) +
    disk(1240, 220, 155, '#ffea76') +
    path('M1057 767 Q1180 697 1207 507 L1250 476 L1311 623 L1460 734 L1311 697 L1260 784 L1218 676Z', moss) +
    path('M1117 982 Q1124 860 1257 893 L1341 829 L1440 988 Z', bark)
);
guide(
  'theatre',
  1500,
  1080,
  path(
    'M49 770 L49 358 L429 72 L810 358 L810 770 L719 770 L719 397 L429 186 L142 397 L142 770 Z',
    '#693449'
  ) +
    path('M899 323 L1129 85 Q1173 287 1022 493 L1132 718 L852 718 L974 490 Z', ruby) +
    path('M1217 344 L1297 78 L1374 344 L1456 462 Q1353 538 1137 462 Z', '#e77e24') +
    rect(1254, 566, 148, 226, ruby) +
    path('M52 975 Q218 728 483 887 Q614 928 764 867 Q558 1027 383 939 Q174 883 52 975Z', ruby) +
    rect(847, 894, 600, 45, '#673448')
);
guide(
  'ruins',
  1480,
  1010,
  path(
    'M53 658 L57 352 Q151 168 298 72 Q463 203 533 352 L539 654 L432 654 L426 371 L298 215 L160 371 L161 658 Z',
    slate
  ) +
    ring(814, 305, 184, gold, 22) +
    disk(814, 305, 176, '#100a1e') +
    path('M1106 731 L1183 235 L1416 39 L1382 688 Z', '#592638') +
    path('M34 962 L133 727 L202 808 L326 744 L449 967Z', '#822739') +
    path(
      'M569 943 L567 708 L768 549 L966 708 L967 943 L896 943 L896 744 L768 647 L638 744 L638 943 Z',
      '#804055'
    )
);
guide(
  'marble',
  1500,
  1070,
  path('M53 697 Q158 324 396 296 Q620 42 899 159 Q1193 66 1447 708 Z', '#615885') +
    path('M63 994 L143 835 L206 867 L281 754 L443 943 L575 872 L669 997Z', slate) +
    path('M810 1003 L864 790 L922 978 L992 856 L1022 989Z', '#c23541') +
    path('M1122 927 L1304 898 L1341 750 L1372 898 L1462 927 L1372 937 L1342 1045 L1312 937Z', ivory)
);

// Box corner order and units are shared with the baker.
export const solids = {
  relics: [
    ['pillar', [0.8, 3.92, 0.77], [38, 38, 429, 957], ['#993a47', '#381629', '#702538']],
    ['kit', [1.14, 0.82, 0.74], [588, 64, 680, 526], ['#b07457', '#482032', '#913d40']],
  ],
  fittings: [
    ['platform', [1.68, 0.17, 1.68], [36, 40, 804, 512], ['#eee3cc', '#92787d', '#b49e89']],
    ['stair', [2.22, 0.28, 0.58], [60, 672, 708, 510], ['#d3a794', '#493f5e', '#716482']],
  ],
  cabinets: [
    ['lockers', [5.28, 2.8, 1.12], [40, 40, 900, 845], ['#6f6572', '#2c2f45', '#465961']],
    ['door', [1.92, 2.58, 0.28], [1030, 36, 412, 620], ['#ec9156', '#552437', '#97363b']],
    ['threshold', [1.92, 0.16, 0.58], [43, 940, 571, 284], ['#fbe1a4', '#8d4853', '#9e6650']],
    ['case', [1.76, 0.96, 1.15], [720, 842, 502, 385], ['#772839', '#332032', '#512b3a']],
  ],
  stage: [
    ['stage', [7.8, 0.84, 2.94], [48, 41, 1024, 740], ['#8d4053', '#412337', '#53263d']],
    ['tread', [3.42, 0.235, 0.44], [39, 773, 616, 430], ['#b45953', '#231427', '#401d2d']],
    ['pump', [1.57, 1.37, 0.96], [795, 770, 500, 435], ['#898696', '#39395f', '#4b5475']],
  ],
};
for (const [id, items] of Object.entries(solids)) {
  const { svg, frames } = sheet(
    1500,
    1250,
    items.map(([id, size, rect, colors]) => ({ id, faces: box(...size), rect, colors })),
    '#211a32'
  );
  const inserts =
    id === 'relics'
      ? path('M517 840 L738 768 L1009 920 L909 1129 L575 991Z', '#ab0b32') +
        path('M1094 675 L1396 693 L1261 1155Z', '#9b1f37')
      : id === 'fittings'
        ? path('M956 752 L1034 137 L1068 502 L1139 72 L1129 783Z M1221 760 L1338 263 L1443 779Z', '#fa403f') +
          path('M834 1065 Q896 885 1118 1036 Q1230 849 1426 1109 L965 1154 Z', '#9dbe42')
        : id === 'cabinets'
          ? rect(1315, 690, 145, 526, '#465961')
          : rect(1174, 139, 250, 260, ruby, 42) +
            rect(1170, 409, 258, 60, ruby) +
            path(
              'M1187 473 L1194 709 L1209 709 L1213 473 L1381 473 L1394 709 L1414 709 L1409 473Z',
              '#693942'
            );
  execFileSync('convert', ['svg:-', dir + id + '-guide.png'], {
    input: svg.replace('</svg>', inserts + '</svg>'),
  });
  writeFileSync(dir + id + '.json', JSON.stringify(frames));
}
guide(
  'tower',
  1490,
  1180,
  path('M44 813 L143 74 L484 74 L595 813 L552 813 L468 165 L185 165 L83 813Z', '#9392ac') +
    path('M122 721 L485 216 L491 252 L144 756Z M513 721 L171 216 L166 252 L501 756Z', slate) +
    rect(654, 84, 380, 260, ivory) +
    rect(654, 363, 380, 54, '#cca69e') +
    rect(670, 426, 31, 58, slate) +
    rect(990, 426, 31, 58, slate) +
    ring(1274, 253, 134, '#ec5444', 64) +
    path('M717 937 L710 698 Q840 476 939 693 L949 938 L912 938 L905 705 Q824 539 750 709 L750 937Z', ivory) +
    rect(1131, 544, 280, 378, slate) +
    rect(57, 1028, 1360, 72, ivory, 32)
);
guide(
  'edges',
  1480,
  1160,
  rect(51, 42, 1378, 164, bark) +
    rect(51, 268, 1378, 164, '#69273b') +
    rect(51, 502, 1378, 164, slate) +
    path('M62 755 Q193 842 379 749 L206 868 L182 1108 L156 938 Z', bark) +
    path('M473 753 Q566 774 720 748 L647 861 L632 1108 L586 1046 L573 841Z', '#f23036') +
    path('M801 1100 Q792 826 1001 766 L955 1099Z', '#6a2740') +
    path('M1101 1100 Q1082 893 1215 842 L1367 774 L1357 1103Z', moss)
);

guide(
  'undertow',
  1500,
  1160,
  path(
    'M46 259 Q114 279 127 174 Q228 56 450 98 Q542 2 673 125 Q819 66 927 294 Q1013 419 789 494 Q659 435 569 547 Q449 475 369 517 Q68 513 46 259Z',
    '#86132d'
  ) +
    ring(491, 850, 249, '#e34237', 14) +
    path(
      'M981 1100 Q1207 959 1132 576 L997 286 L1134 397 L1220 60 L1298 384 L1457 216 L1338 562 Q1275 964 1452 1106 L1231 1004 Z',
      bark
    ) +
    path('M1124 521 Q1201 439 1294 518 Q1204 620 1124 521Z', ruby) +
    disk(1208, 523, 26, '#120b25')
);
