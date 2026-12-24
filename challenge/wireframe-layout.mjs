import { describe } from './card-ui.mjs';
import { illustration } from './illustrations.mjs';

const ink = '#211c31',
  paper = '#fff3d9',
  border = '#493c53';
const layouts = [
  {
    name: 'Dice band',
    hint: 'A full row separates dice from art. Longer rules shrink the picture.',
    shape:
      'M14 9 Q115 -3 236 9 L246 39 Q224 73 235 111 Q248 162 240 224 L246 323 Q243 347 185 342 Q122 350 31 343 L5 326 Q14 269 8 228 Q0 149 17 108 Q25 80 4 41Z',
    header: 'M4 43 Q124 54 246 43',
    picture: 118,
    split: 242,
  },
  {
    name: 'Center notch',
    hint: 'Dice sit together below the title. The backdrop fills the space on either side.',
    shape:
      'M5 35 L20 13 Q56 7 80 10 Q130 -5 169 10 Q212 6 232 15 L246 36 L236 91 Q249 168 237 254 L244 317 L222 341 Q153 351 32 342 L6 320 Q18 249 7 182 Q3 138 14 95Z',
    header: 'M5 45 Q125 58 245 45',
    picture: 46,
    split: 248,
  },
  {
    name: 'Corner tabs',
    hint: 'One die hangs from the left edge. A second takes the right, leaving the center open.',
    shape:
      'M5 75 Q16 46 9 10 Q24 4 51 14 Q123 -4 202 14 Q222 6 241 10 Q235 41 246 72 Q241 131 234 151 Q245 204 242 254 L245 314 Q244 335 218 343 L162 340 Q126 352 92 340 L31 344 Q1 335 7 305 Q13 224 6 193 L14 142Z',
    header: 'M5 45 Q120 64 245 45',
    picture: 48,
    split: 223,
  },
];
export { layouts };

function fill(c, path, color, stroke = ink, width = 3) {
  const shape = typeof path === 'string' ? new Path2D(path) : path;
  c.fillStyle = color;
  c.fill(shape);
  if (stroke) {
    c.lineWidth = width;
    c.strokeStyle = stroke;
    c.stroke(shape);
  }
}
function type(c, text, y, font, color, width, x = 125) {
  c.font = font;
  c.fillStyle = color;
  c.fillText(text, x, y, width);
}
function round(x, y, w, h, r) {
  const p = new Path2D();
  p.roundRect(x, y, w, h, r);
  return p;
}

// Keep a fixed reading order. Allocate the writing
// area before placing the image so the slots never shift with rule length.
function fit(c, text, index) {
  const limit = [99, 119, 96][index];
  const width = 199;
  for (let size = 23; size >= 10; size -= 0.5) {
    c.font = 'bold ' + size + 'px Hand';
    const lines = [''];
    for (const word of text.split(' ')) {
      const next = (lines.at(-1) + ' ' + word).trim();
      if (c.measureText(next).width <= width) lines[lines.length - 1] = next;
      else lines.push(word);
    }
    const height = lines.length * size * 1.08;
    if (height <= limit) return { lines, size, height, width };
  }
  throw Error('Cannot fit ' + text);
}

function die(c, x, label, guide) {
  const y = 83;
  fill(c, round(x - 32, y - 32, 64, 64, 13), ink, null);
  c.setLineDash([7, 4]);
  fill(
    c,
    round(x - 27, y - 27, 54, 54, 10),
    guide ? '#caf0e6' : '#13202b',
    guide ? '#2b6a67' : '#89ebd3',
    2.5,
  );
  c.setLineDash([]);
  type(c, label, y + 1, '23px Bangers', guide ? '#214746' : '#e4fff4', 46, x);
}

function guideArt(c, top, bottom) {
  const mid = (top + bottom) / 2;
  c.save();
  c.translate(125, mid - 10);
  c.strokeStyle = '#70697b';
  c.lineWidth = 2;
  c.stroke(round(-19, -14, 38, 28, 4));
  c.stroke(new Path2D('M-18 8L-8 -1L-2 6L6 -5L18 9'));
  c.beginPath();
  c.arc(-8, -7, 2.5, 0, Math.PI * 2);
  c.stroke();
  c.restore();
  type(c, 'Illustration', mid + 19, 'bold 16px Hand', '#484253', 150);
}

function picture(c, key, art, x, y, w, h, safeTop) {
  const usable = h + y - safeTop - 10;
  if (art) {
    // Center the uncut illustration in the area clear of the sockets.
    c.fillStyle = '#fff';
    c.fillRect(x, y, w, h);
    const scale = Math.min((w - 4) / art.width, (usable - 4) / art.height);
    c.drawImage(
      art,
      x + (w - art.width * scale) / 2,
      safeTop + (usable - art.height * scale) / 2,
      art.width * scale,
      art.height * scale,
    );
    return;
  }
  for (const front of [false, true]) {
    c.save();
    const s = front ? Math.min(w / 240, usable / 140) : Math.max(w / 240, h / 140);
    const mid = front ? safeTop + usable / 2 : y + h / 2;
    c.translate(x + (w - 240 * s) / 2, mid - 70 * s);
    c.scale(s, s);
    illustration(c, key, front);
    c.restore();
  }
}

export function draw(canvas, copy, index, guide, art) {
  const c = canvas.getContext('2d');
  const layout = layouts[index];
  const { title, text, slots } = describe(copy);
  canvas.width = 750;
  canvas.height = 1050;
  c.scale(3, 3);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const { size, lines, height, width } = fit(c, text, index);
  const split = Math.min(layout.split, Math.floor(323 - height));
  const shape = new Path2D(layout.shape);
  fill(c, shape, border, ink, 6);
  c.clip(shape);

  // The window extends under the header. Only the background can go
  // under the slots. Each full illustration has a protected region below.
  const start = index === 0 && !slots.length ? 88 : layout.picture;
  const floor = split + 5;
  const safeTop = Math.max(start, slots.length ? 116 : 86);
  c.save();
  c.beginPath();
  c.rect(12, start, 226, floor - start);
  c.clip();
  if (guide) {
    c.fillStyle = '#dfdce3';
    c.fillRect(12, start, 226, floor - start);
    guideArt(c, slots.length ? 116 : 91, split);
  } else {
    picture(c, copy.key, art, 12, start, 226, floor - start, safeTop);
  }
  c.restore();

  // A notch joins the socket housing to the nameplate. Corner tabs
  // leave the middle free for the background to meet the title.
  if (index === 1) {
    const a = slots.length === 2 ? 50 : 84;
    const b = 250 - a;
    const bottom = slots.length ? 117 : 85;
    fill(
      c,
      `M0 34H250V58 Q${b} 59 ${b} 78 L${b - 3} ${bottom - 9} Q${b - 5} ${bottom} ${b - 18} ${bottom} H${a + 18} Q${a + 4} ${bottom} ${a + 3} ${bottom - 10} L${a} 77 Q${a} 60 0 58Z`,
      border,
      ink,
      3,
    );
  }
  if (index === 2 && slots.length) {
    for (let side = 0; side < slots.length; side++) {
      c.save();
      if (side) {
        c.translate(250, 0);
        c.scale(-1, 1);
      }
      fill(c, 'M0 37H96L89 104Q87 118 74 118H36Q14 118 0 104Z', border, ink, 3);
      c.restore();
    }
  }
  const edge = index === 0 ? 'Q124 -5 250 0' : index === 1 ? 'Q62 5 125 -1 Q181 -6 250 2' : 'Q123 -13 250 0';
  c.save();
  c.translate(0, split);
  fill(c, 'M0 0 ' + edge + ' V150H0Z', guide ? '#f7f3eb' : paper, ink, 4);
  c.restore();

  if (index === 0)
    fill(c, slots.length ? 'M0 35H250V115Q125 125 0 115Z' : 'M0 35H250V86Q125 95 0 86Z', '#635b72', ink, 4);
  fill(c, layout.header + ' L260 -10H-10Z', guide ? '#fff9eb' : '#352b46', ink, 4);
  type(c, guide ? 'Card title' : title, 29, '31px Bangers', guide ? ink : copy.up ? '#ffd266' : paper, 203);

  const targets = slots.map(({ label }, i) => {
    const x = index === 2 ? (i ? 196 : 54) : 125 + (i - (slots.length - 1) / 2) * 73;
    die(c, x, guide ? 'Die' : label, guide);
    return x;
  });
  if (!slots.length) {
    fill(c, round(86, 53, 78, 31, 10), ink, null);
    type(c, 'Free', 69, '20px Bangers', '#c1f7eb', 68);
  }
  const center = (split + 334) / 2;
  if (guide) {
    type(c, 'Rules text', center - 13, '22px Bangers', ink, 180);
    for (const [dy, length] of [
      [8, 150],
      [18, 110],
    ])
      fill(c, round(125 - length / 2, center + dy, length, 4, 2), '#bcb6b1', null);
  } else {
    lines.forEach((line, i) =>
      type(
        c,
        line,
        center + (i - (lines.length - 1) / 2) * size * 1.08,
        'bold ' + size + 'px Hand',
        ink,
        width,
      ),
    );
  }
  canvas.setAttribute(
    'aria-label',
    guide
      ? layout.name + ' · Title, ' + slots.length + ' dice slots, illustration, rules text'
      : title + ' · ' + (slots.map((s) => s.label).join(', ') || 'Free') + ' · ' + text,
  );
  return { size, lines, height, width, split, targets };
}
