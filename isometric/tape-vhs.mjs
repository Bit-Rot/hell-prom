// A T-120, upright with the dust flap at the top. The two sides share a mould.
import * as T from './three.mjs';

function face(back) {
  const canvas = document.createElement('canvas');
  canvas.width = 1440;
  canvas.height = 800;
  const c = canvas.getContext('2d');
  const rect = (x, y, w, h, fill, r = 0) => {
    c.fillStyle = fill;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  };
  const disc = (x, y, r, fill) => {
    c.fillStyle = fill;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  };
  const text = (s, x, y, size, colour) => {
    c.fillStyle = colour;
    c.font = 'bold ' + size + 'px monospace';
    c.fillText(s, x, y);
  };
  const shell = c.createLinearGradient(0, 0, 540, 860);
  shell.addColorStop(0, '#50515b');
  shell.addColorStop(0.45, '#292934');
  shell.addColorStop(1, '#17161d');
  rect(0, 0, 1440, 800, shell);
  rect(0, 0, 1440, 6, '#797881');
  rect(0, 110, 1440, 12, '#090812');
  rect(0, 124, 1440, 4, '#64616b');
  for (const x of [0, 1350]) {
    for (let y = 154; y < 780; y += 13) {
      rect(x, y, 90, 5, '#12111a');
      rect(x, y + 5, 90, 3, '#62616a');
    }
  }
  if (back) {
    rect(108, 165, 1224, 568, '#11121a', 32);
    rect(113, 171, 1214, 558, shell, 26);
    for (const x of [127, 720, 1313]) {
      rect(x - 45, 0, 90, 88, '#0b0a10');
      rect(x - 39, 12, 78, 23, '#503032');
    }
    for (const [x, y] of [[146, 211], [1294, 211], [146, 700], [1294, 700], [720, 346]]) {
      disc(x, y, 30, '#090810');
      disc(x, y, 19, '#99959a');
      rect(x - 14, y - 4, 28, 8, '#26252e');
      rect(x - 4, y - 14, 8, 28, '#26252e');
    }
    disc(720, 596, 38, '#0c0b12');
    text('VHS', 662, 260, 60, '#676571');
    text('08  1127   B', 616, 704, 28, '#88868c');
  } else {
    text('VHS', 55, 87, 80, '#bdbcc0');
    text('VIDEO CASSETTE', 248, 78, 28, '#9999a0');
    text('T-120', 1230, 80, 46, '#e0dfda');
    rect(102, 201, 1236, 504, '#62606b', 29);
    rect(102, 195, 1236, 504, '#0c0b11', 29);
    rect(117, 212, 1206, 473, '#30303b', 22);
    for (let x = 130; x < 1312; x += 13) rect(x, 729, 5, 70, '#0e0d14');
    // Cream paper stock, faded stripes, two ruled lines and felt-tip ink.
    c.save();
    c.translate(720, 449);
    c.rotate(-0.023);
    rect(-301, -208, 610, 430, '#100e17', 11);
    rect(-305, -215, 610, 430, '#f4e8c9', 11);
    for (const [i, colour] of ['#d04935', '#ef8832', '#eabf3a', '#368981'].entries())
      rect(-305, -201 + i * 10, 610, 10, colour);
    for (const y of [-7, 150]) rect(-275, y, 550, 3, '#ac9e87');
    text('SP  120        LP  240        EP  360', -264, 194, 23, '#686357');
    // Hand-lettered "Summer Hits '87". Slight overdraw leaves darker joins.
    c.transform(1, -0.042, -0.15, 1, -3, 3);
    c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = '#be1822ed';
    c.lineWidth = 18;
    const ink = d => c.stroke(new Path2D(d));
    ink('M-191 -116 C-206 -155 -329 -85 -246 -75 S-207 -6 -266 -27 Q-280 -32 -274 -46');
    ink('M-176 -93 Q-199 23 -124 -88 L-123 -27 M-100 -25 L-96 -90 L-99 -47 Q-52 -143 -59 -33 Q-13 -143 -15 -27');
    ink('M11 -25 L15 -92 L12 -45 Q58 -151 52 -31 Q101 -144 97 -24');
    ink('M123 -54 C209 -63 153 -128 126 -65 Q108 -2 181 -43 M205 -87 L204 -24 Q208 -88 261 -95');
    ink('M-251 19 L-260 119 M-179 18 L-190 125 M-271 76 L-169 61 M-145 63 L-149 121 M-143 28 l-1 4');
    ink('M-91 18 Q-122 154 -67 108 M-123 57 L-62 48 M5 58 C-5 28 -82 80 -27 86 S-32 143 -48 114');
    ink('M74 13 l-12 34 M123 69 C218 14 95 -4 109 44 S207 94 145 122 Q70 136 123 69 M190 24 L264 17 Q221 73 216 124 M201 76 l43 -6');
    c.restore();
  }

  for (const x of [259, 1181]) {
    const y = 451;
    c.save();
    if (!back) {
      rect(x - 125, 241, 250, 424, '#676875', 19);
      rect(x - 125, 234, 250, 424, '#0a0a10', 19);
      rect(x - 112, 248, 224, 394, '#171520', 12);
      c.clip();
      for (let r = x < 720 ? 208 : 121; r > 94; r -= 6) {
        disc(x, y, r, '#433736');
        disc(x, y, r - 2, '#1c1416');
      }
    } else {
      disc(x, y, 128, '#5b5962');
      disc(x, y, 123, '#0c0b11');
    }
    disc(x, y, 94, '#a09b90');
    disc(x, y, 88, '#e2decb');
    disc(x, y, 62, '#24232e');
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      disc(x + Math.cos(a) * 61, y + Math.sin(a) * 61, 16, '#e2decb');
    }
    if (!back) {
      const glare = c.createLinearGradient(x - 100, 240, x + 150, 640);
      for (const [at, col] of [[0,'#c1e3ff50'],[0.42,'#aecfff06'],[0.44,'#e6f8ff38'],[0.65,'#cedfff14'],[1,'#9684cf35']])
        glare.addColorStop(at, col);
      rect(x - 112, 248, 224, 394, glare);
    }
    c.restore();
  }
  // Fine grain in the injection moulding and the paper.
  const pixels = c.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const d = Math.random() * 19 - 9;
    for (let j = 0; j < 3; j++) pixels.data[i + j] += d;
  }
  c.putImageData(pixels, 0, 0);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshLambertMaterial({ map });
}

export function cassette() {
  const group = new T.Group();
  const plastic = colour => new T.MeshLambertMaterial({ color: colour });
  const edge = plastic(0x444351), seam = plastic(0x15131c), rim = plastic(0x777786);
  const box = (x, y, z, w, h, d, mat) => {
    const part = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
    part.position.set(x, y, z);
    group.add(part);
  };
  box(0, 0, 0, 1.99, 1.10, 0.266, seam);
  box(0, 0, 0.076, 2, 1.11, 0.14, [edge, edge, rim, edge, face(false), seam]);
  box(0, 0, -0.076, 2, 1.11, 0.14, [edge, edge, rim, edge, seam, face(true)]);
  box(0, 0.483, 0, 2.01, 0.151, 0.291, edge);
  for (const side of [-1, 1]) {
    box(side, 0.377, 0, 0.012, 0.055, 0.17, seam);
    box(side, 0.16, 0, 0.012, 0.098, 0.12, seam);
    for (let i = 0; i < 12; i++) box(side, -0.48 + i * 0.037, 0, 0.023, 0.013, 0.24, edge);
  }
  return group;
}
