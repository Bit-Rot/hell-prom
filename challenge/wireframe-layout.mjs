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
// Each opening is traced in a 250 × 200 box between the title and the rules.
// Only the side treatment changes across the four center-notch studies.
const notch = layouts[1];
layouts.push(
  {
    ...notch,
    name: 'Fine edge',
    hint: 'A narrow ink border follows the art from top to bottom.',
    opening:
      'M31 -8 Q22 8 25 25 Q30 56 23 92 Q20 135 25 190 L35 208 H216 Q228 197 226 162 Q230 92 222 43 Q220 7 211 -8Z',
    inset: 26,
    trim: 'M14 2 Q18 42 13 88 Q11 144 17 199 L21 191 Q12 136 18 83 Q24 43 19 13Z',
    color: '#fac780',
  },
  {
    ...notch,
    name: 'Arch',
    hint: 'Wide shoulders taper into slim sides and curve back around the picture.',
    opening:
      'M93 -9 C31 5 27 25 24 77 Q16 167 34 183 Q44 199 89 209 H161 Q224 198 227 156 Q234 89 222 42 Q215 10 151 -9Z',
    inset: 30,
    trim: 'M15 6 Q24 10 52 5 Q19 20 18 61 Q17 28 15 6Z M14 128 Q18 181 51 199 L21 195 Q14 167 14 128Z',
    color: '#ffc777',
    gem: 'M24 15 Q26 25 31 26 Q24 30 22 42 Q21 30 16 28 Q23 23 24 15Z',
  },
  {
    ...notch,
    name: 'Bat wings',
    hint: 'Pointed folds wrap around the corners and open up near the center.',
    opening:
      'M41 -6 L57 29 Q28 16 34 65 L21 54 Q13 92 20 124 L31 112 Q23 147 40 160 L29 159 Q32 189 55 185 L43 208 H204 L192 187 Q223 182 218 154 L211 157 Q227 122 219 104 L232 119 Q231 72 218 51 L212 66 Q214 25 191 32 L206 -6Z',
    inset: 37,
    trim: 'M11 1 L35 4 L48 21 Q22 10 29 49 Q17 30 11 1Z M14 10 L22 48 L15 41Z M13 131 L21 123 Q13 178 42 192 L35 198 L22 192 Q16 177 13 131Z M19 64 Q11 75 14 108Z',
    color: '#fb7466',
    gem: 'M17 161 L26 181 L41 190 L25 186Z M21 7 L33 8 L38 13Z',
  },
);
// The title and footer cuts are measured on the source paintings in card
// coordinates. Stretch only the open middle and the blank paper on long cards.
const paintings = [
  { name: 'Ember Ticket', file: 'ember', titleY: 32, titleWidth: 158, cap: 62, split: 244, tone: '#522539' },
  { name: 'Moonlit Dance', file: 'moon', titleY: 31, titleWidth: 182, cap: 62, split: 244, tone: '#17424e' },
  { name: 'Briarwood', file: 'thorn', titleY: 37, titleWidth: 188, cap: 70, split: 241, tone: '#642339' },
].map((spec) => ({
  ...notch,
  ...spec,
  picture: spec.cap - 16,
  inset: 17,
  src: './assets/challenge/studies/b0-' + spec.file + '.webp',
}));
layouts.push(...paintings);
export { layouts };

// Follow the actual alpha silhouette of each hand-painted edge. The art
// extends just under the ink, never beyond it onto the page.
export async function loadPaintings() {
  await Promise.all(
    paintings.map(async (layout) => {
      const image = new Image();
      image.src = layout.src;
      await image.decode();
      const scan = document.createElement('canvas');
      scan.width = 500;
      scan.height = 700;
      const ctx = scan.getContext('2d');
      ctx.drawImage(image, 0, 0, 500, 700);
      const { data } = ctx.getImageData(0, 0, 500, 700);
      const edge = (x, y, step) => {
        while (x >= 0 && x < 500 && data[(500 * y + x) * 4 + 3] < 192) x += step;
        return x / 2 + (step === 1 ? 1.5 : -1);
      };
      const left = [],
        right = [];
      for (let y = layout.picture * 2; y <= (layout.split + 7) * 2; y++) {
        left.push(edge(0, y, 1));
        right.push(edge(499, y, -1));
      }
      Object.assign(layout, { image, left, right });
    }),
  );
}

function paintB0(c, layout, split) {
  const { image, cap, left, right, picture } = layout;
  const seam = layout.split - 10;
  const end = split - 10;
  const scale = image.height / 350;
  const strip = (a, b, y, bottom) =>
    c.drawImage(image, 0, a * scale, image.width, (b - a) * scale, 0, y, 250, bottom - y);
  strip(0, cap, 0, cap);
  strip(cap, seam, cap, end);
  strip(seam, 350, end, 350);
  const clip = new Path2D();
  const row = (i) => {
    const y = picture + i / 2;
    if (y < cap) return y;
    if (y < seam) return cap + ((y - cap) * (end - cap)) / (seam - cap);
    return end + ((y - seam) * (350 - end)) / (350 - seam);
  };
  left.forEach((x, i) => clip.lineTo(x, row(i)));
  for (let i = right.length - 1; i >= 0; i--) clip.lineTo(right[i], row(i));
  clip.closePath();
  return clip;
}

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
  const limit = index === 0 ? 99 : index === 2 ? 96 : layouts[index].src ? 112 : 119;
  const width = layouts[index].src ? 188 : 199;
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

function picture(c, key, art, x, y, w, h, safeTop, inset) {
  const usable = h + y - safeTop - 10;
  const safeWidth = w - inset * 2;
  if (art) {
    // Center the uncut illustration in the area clear of the sockets.
    c.fillStyle = '#fff';
    c.fillRect(x, y, w, h);
    const scale = Math.min((safeWidth - 4) / art.width, (usable - 4) / art.height);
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
    const s = front ? Math.min(safeWidth / 240, usable / 140) : Math.max(w / 240, h / 140);
    const mid = front ? safeTop + usable / 2 : y + h / 2;
    c.translate(x + (w - 240 * s) / 2, mid - 70 * s);
    c.scale(s, s);
    illustration(c, key, front);
    c.restore();
  }
}

function paintFrame(c, layout, index, split, start, shape, guide) {
  fill(c, shape, border, null);
  c.save();
  c.clip(shape);
  // Cut a transparent window through the stock itself. No matte or keyed edges.
  const opening = new Path2D();
  const scale = (split - start) / 200;
  if (layout.opening) opening.addPath(new Path2D(layout.opening), new DOMMatrix([1, 0, 0, scale, 0, start]));
  else opening.rect(0, start, 250, split - start + 6);
  c.globalCompositeOperation = 'destination-out';
  c.fill(opening);
  c.globalCompositeOperation = 'source-over';
  if (layout.trim) {
    c.strokeStyle = ink;
    c.lineWidth = 3.5;
    c.stroke(opening);
    for (const right of [false, true]) {
      c.save();
      c.translate(right ? 250 : 0, start);
      c.scale(right ? -1 : 1, scale);
      fill(c, layout.trim, guide ? '#a9a1af' : layout.color, null);
      if (layout.gem) fill(c, layout.gem, guide ? '#ece9e6' : '#fff0b5', null);
      c.restore();
    }
  }
  const edge = index === 0 ? 'Q124 -5 250 0' : index === 2 ? 'Q123 -13 250 0' : 'Q62 5 125 -1 Q181 -6 250 2';
  c.save();
  c.translate(0, split);
  fill(c, 'M0 0 ' + edge + ' V150H0Z', guide ? '#f7f3eb' : paper, ink, 4);
  c.restore();
  if (index === 0)
    fill(c, start === 88 ? 'M0 35H250V86Q125 95 0 86Z' : 'M0 35H250V115Q125 125 0 115Z', '#635b72', ink, 4);
  fill(c, layout.header + ' L260 -10H-10Z', guide ? '#fff9eb' : '#352b46', ink, 4);
  c.restore();
  c.lineWidth = 6;
  c.strokeStyle = ink;
  c.stroke(shape);
}

function paintSlots(c, index, slots, targets, guide, shape, tone = border) {
  c.clip(shape);
  if (index !== 0 && index !== 2) {
    const a = slots.length === 2 ? 50 : 84;
    const b = 250 - a;
    const bottom = slots.length ? 117 : 85;
    fill(
      c,
      `M${b + 16} 49 Q${b} 51 ${b} 71 L${b - 3} ${bottom - 9} Q${b - 5} ${bottom} ${b - 18} ${bottom} H${a + 18} Q${a + 4} ${bottom} ${a + 3} ${bottom - 10} L${a} 71 Q${a} 51 ${a - 16} 49 Q125 54 ${b + 16} 49Z`,
      tone,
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
  slots.forEach(({ label }, i) => {
    die(c, targets[i], guide ? 'Die' : label, guide);
  });
  if (!slots.length) {
    fill(c, round(86, 53, 78, 31, 10), ink, null);
    type(c, 'Free', 69, '20px Bangers', '#c1f7eb', 68);
  }
}

function paintRules(c, guide, { split, lines, size, width }, painted) {
  const center = (split + (painted ? 348 : 334)) / 2;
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
        // The painted corners curl into the last line.
        painted && i === lines.length - 1 ? 165 : width,
      ),
    );
  }
}

// The review uses the same 250 × 350 coordinate space as combat. Each
// layer has its own transparent surface and can be inspected independently.
export function draw(stack, copy, index, guide, art) {
  const layout = layouts[index];
  const { title, text, slots } = describe(copy);
  const layer = (name) => {
    let canvas = stack.querySelector('[data-layer="' + name + '"]');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.dataset.layer = name;
      canvas.setAttribute('aria-hidden', 'true');
      canvas.width = 500;
      canvas.height = 700;
      stack.append(canvas);
    }
    const c = canvas.getContext('2d');
    c.reset();
    c.scale(2, 2);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineCap = 'round';
    return c;
  };
  const pictureLayer = layer('art');
  const frameLayer = layer('frame');
  const titleLayer = layer('title');
  const slotLayer = layer('slots');
  const rulesLayer = layer('rules');
  const metrics = fit(rulesLayer, text, index);
  const split = Math.min(layout.split, Math.floor((layout.src ? 312 : 323) - metrics.height));
  const targets = slots.map((_, i) =>
    index === 2 ? (i ? 196 : 54) : 125 + (i - (slots.length - 1) / 2) * 73,
  );
  const painted = !!layout.src;
  const shape = new Path2D(layout.shape);
  const start = index === 0 && !slots.length ? 88 : layout.picture;
  const safeTop = Math.max(start, slots.length ? 119 : 88) + (painted ? layout.cap - 60 : 0);
  const height = split + (painted ? 8 : 5) - start;
  pictureLayer.clip(painted ? paintB0(frameLayer, layout, split) : shape);
  pictureLayer.beginPath();
  pictureLayer.rect(0, start, 250, height);
  pictureLayer.clip();
  if (guide) {
    pictureLayer.fillStyle = '#dfdce3';
    pictureLayer.fillRect(0, start, 250, height);
    guideArt(pictureLayer, safeTop, split);
  } else {
    picture(pictureLayer, copy.key, art, 0, start, 250, height, safeTop, layout.inset ?? 12);
  }
  if (!painted) paintFrame(frameLayer, layout, index, split, start, shape, guide);
  type(
    titleLayer,
    guide ? 'Card title' : title,
    layout.titleY ?? 29,
    '31px Bangers',
    guide && !painted ? ink : copy.up ? '#ffd266' : paper,
    layout.titleWidth ?? 203,
  );
  if (painted) slotLayer.translate(0, layout.cap - 60);
  paintSlots(slotLayer, index, slots, targets, guide, shape, layout.tone);
  paintRules(rulesLayer, guide, { ...metrics, split }, painted);
  stack.setAttribute(
    'aria-label',
    guide
      ? layout.name + ' · Title, ' + slots.length + ' dice slots, illustration, rules text'
      : title + ' · ' + (slots.map((s) => s.label).join(', ') || 'Free') + ' · ' + text,
  );
  return { ...metrics, split, targets };
}
