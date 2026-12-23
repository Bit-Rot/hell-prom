// Each original print occupies 250 × 350 art units. Both plates use the
// same illustration window so subjects stay inside the cutout on tilt.
import { illustration } from './illustrations.mjs';
import { painted } from './study-sheets.mjs';
import { describe } from './card-ui.mjs';

const ink = '#1c102b',
  ivory = '#fff1cd',
  gold = '#ffcb60',
  coral = '#fc4a68',
  ice = '#7af5da';

function tools(c) {
  function path(data, fill, stroke = ink, width = 3) {
    const p = new Path2D(data);
    if (fill) {
      c.fillStyle = fill;
      c.fill(p);
    }
    if (width) {
      c.strokeStyle = stroke;
      c.lineWidth = width;
      c.stroke(p);
    }
  }
  function mirror(draw) {
    draw();
    c.save();
    c.translate(250, 0);
    c.scale(-1, 1);
    draw();
    c.restore();
  }
  function circle(x, y, r, color) {
    c.beginPath();
    c.arc(x, y, r, 0, 2 * Math.PI);
    c.fillStyle = color;
    c.fill();
  }
  function spark(x, y, r, color = gold) {
    c.save();
    c.translate(x, y);
    c.scale(r, r);
    path('M0 -1L.24 -.24L.8 0L.24 .24L0 1L-.24 .24L-.8 0L-.24 -.24Z', color, ink, 0);
    c.restore();
  }
  function stripe(data, base, color) {
    path(data, base);
    c.save();
    c.clip(new Path2D(data));
    for (let x = -350; x < 250; x += 7) path('M' + x + ' 0l350 350', null, color, 3);
    c.restore();
  }
  return { path, mirror, circle, spark, stripe };
}

export const frames = [
  ...painted,
  {
    id: 'A1',
    name: 'Varsity',
    sample: 'strike',
    window: 'M14 112L236 108V231L125 241L14 231Z',
    title: 32,
    slot: 79,
    effect: 287,
    color: ivory,
    draw({ path, mirror, spark }, c) {
      const outline = 'M24 5H226L245 24V317Q242 338 125 347Q8 338 5 317V24Z';
      path(outline, '#371b33', coral, 6);
      c.setLineDash([4, 4]);
      path('M14 66V316Q32 332 125 338Q218 332 236 316V66', null, ivory, 1.4);
      c.setLineDash([]);
      mirror(() => {
        path('M3 16L36 23V62L21 54L3 61L13 39Z', '#ad274c');
        path('M9 72L67 69L76 78L9 82ZM9 87L68 85L59 94L9 97Z', ivory);
        path('M7 113L36 110L26 123L7 125ZM7 130L18 128L7 144Z', gold);
      });
      path('M16 11L125 4L234 11V54L125 47L16 54Z', coral);
      path('M21 16L125 10L229 16M21 47L125 41L229 47', null, '#ffb89a', 1.5);
      path('M17 238L125 247L233 238', null, gold, 3);
      for (const x of [101, 125, 149]) spark(x, 330, x === 125 ? 10 : 6);
    },
  },
  {
    id: 'A2',
    name: 'Belfry',
    sample: 'wind-up',
    window: 'M15 138Q35 109 125 107Q215 109 235 138V231Q125 247 15 231Z',
    title: 32,
    slot: 78,
    effect: 286,
    color: ivory,
    draw({ path, mirror, spark, circle }) {
      path('M6 332V40L27 9L91 12L125 3L159 12L223 9L244 40V332L222 345H28Z', '#192838', gold, 4);
      path('M19 128Q125 62 231 128M7 244L125 256L243 244', null, '#386071', 3);
      mirror(() => {
        path('M12 125V52L26 25L40 52V104ZM43 101V65L55 45L68 65V92Z', '#27556c', gold, 2);
        path('M26 33V112M14 72H38M55 54V93M45 80H68', null, '#12172e', 3);
        spark(26, 72, 14, ice);
        spark(55, 80, 10);
        path('M6 263L25 245L6 224ZM7 292L32 333L69 344H20L7 329Z', gold, ink, 2);
        path('M15 317L26 337L16 333Z', ink);
      });
      path('M28 15H222L230 35L213 51H37L20 35Z', '#172032', gold, 2);
      path('M61 328H100L125 336L150 328H189', null, gold, 2);
      circle(125, 330, 9, gold);
      circle(125, 330, 6, '#38475a');
      spark(125, 330, 6, ice);
    },
  },
  {
    id: 'A3',
    name: 'Locker',
    sample: 'defend',
    window: 'M19 114H231V234H19Z',
    title: 31,
    slot: 80,
    effect: 286,
    color: ink,
    draw({ path, mirror, circle }) {
      path('M17 4H233L246 16V332L233 346H17L4 332V16Z', '#236273');
      path('M14 7H236L242 14V327H8V14Z', '#61c5bf', ink, 3);
      path('M15 240L235 232L237 329L196 332L182 340L18 335Z', '#fff1ca', ink, 3);
      for (let y = 260; y < 327; y += 17) path('M23 ' + y + 'l208 -4', null, '#daab9599', 1.2);
      path('M22 13H228V49H22Z', '#222337');
      mirror(() => {
        for (let y = 61; y < 100; y += 12) {
          path('M21 ' + y + 'h45l-5 7H16Z', '#224055', ink, 2);
          path('M21 ' + (y + 1) + 'h43', null, '#c3ffdf', 2);
        }
        circle(14, 32, 5, ink);
        circle(13, 31, 3, ivory);
        path('M7 240L38 229L44 244L10 252Z', gold, ink, 2);
        path('M4 305L31 334L6 330Z', ink);
      });
    },
  },
  {
    id: 'B1',
    name: 'Gig flyer',
    sample: 'bump',
    window: 'M9 116L239 102L237 227L14 242Z',
    title: 32,
    slot: 79,
    effect: 285,
    color: ink,
    draw({ path, stripe, mirror, circle }) {
      stripe(
        'M8 7L239 3L246 66L237 74L244 80L241 192L246 203L238 212L244 339L162 346L156 340L144 344L6 346L12 278L4 270L10 263L5 202L9 116L4 97Z',
        '#21112c',
        '#462940',
      );
      path('M10 236L34 239L70 233L121 235L205 228L235 231L240 330L207 337L156 329L61 339L13 334Z', ivory);
      path('M8 10L233 5L241 42L180 48L153 45L14 55Z', ink, gold, 3);
      mirror(() => {
        path('M22 65L66 58L44 78L67 72L20 104L35 85L15 91Z', gold);
        path('M8 14L33 7L39 18L13 26ZM14 321L45 329L40 342L9 335Z', coral, ink, 1.5);
        for (let i = 0; i < 5; i++) circle(12, 250 + i * 14, 3, ink);
      });
      path('M86 330L170 327L142 332L152 336L95 337Z', ink);
    },
  },
  {
    id: 'B2',
    name: 'Grimoire',
    sample: 'angry',
    window: 'M23 114Q80 102 129 115Q180 102 236 114V236Q185 227 130 238Q83 227 23 236Z',
    title: 34,
    slot: 81,
    effect: 280,
    color: ivory,
    draw({ path, circle, spark, mirror }) {
      path('M8 15Q10 6 25 6H227Q243 6 244 17V330Q243 346 227 346H25Q8 345 8 335Z', '#c59c60');
      path('M6 15Q7 5 21 5H226Q242 5 242 18V318Q240 333 225 333H17L6 328Z', '#183f3f');
      path('M20 15H226L232 21V318L222 325H20Z', null, '#51836b', 2);
      path('M21 43Q42 57 125 54Q208 57 229 43', null, gold, 2);
      mirror(() => {
        circle(49, 80, 15, gold);
        circle(56, 75, 14, '#183f3f');
        spark(63, 81, 7, ivory);
        spark(34, 62, 4, ivory);
        path('M18 10H64L24 40ZM18 304L54 330H18Z', gold);
        path('M28 244Q46 237 67 241', null, gold, 2);
      });
      path('M8 12Q13 5 22 7V332H8Z', '#296259');
      for (const y of [34, 89, 271, 310]) path('M5 ' + y + 'h19v10H5Z', gold);
      path('M189 318L210 316L213 348L203 341L191 348Z', coral, ink, 2);
    },
  },
  {
    id: 'B3',
    name: 'Afterparty',
    sample: 'scissors',
    window: 'M13 121L31 109H219L237 121V224L218 236H32L13 224Z',
    title: 33,
    slot: 78,
    effect: 280,
    color: '#ffedf9',
    draw({ path, spark, mirror }) {
      path('M5 21L21 5H229L245 21V311L218 345H32L5 311Z', '#241534', '#ee5eb5', 5);
      path('M15 25L26 14H224L235 25V304L209 335H41L15 304Z', null, '#7c508d', 2);
      mirror(() => {
        path('M7 70L35 49H74L56 60H33L7 82ZM5 89L34 66H49L31 92L7 106Z', '#6e437e');
        path('M9 309L36 337H85M14 301L41 331H76M20 305L42 324H68', null, '#ec72c0', 2);
        path('M11 37L32 19L22 39L41 30L19 54L23 39Z', ice, ink, 2);
        spark(53, 80, 17, ice);
        spark(65, 94, 7, '#ff94e2');
        path('M12 226L34 240H94', null, ice, 2);
      });
      path('M125 323C111 304 98 328 125 339C152 328 139 304 125 323Z', coral, '#ffb6dd', 2);
    },
  },
];

function fitEffect(c, text, width, height) {
  for (let size = 23; size >= 10; size--) {
    c.font = 'bold ' + size + 'px Hand';
    const lines = [''];
    // Keep short final values with the preceding word.
    const words = text.replace(/ (\S{1,4})$/, '\u00a0$1').split(' ');
    for (const word of words) {
      const next = (lines.at(-1) + ' ' + word).trim();
      if (c.measureText(next).width > width) lines.push(word);
      else lines[lines.length - 1] = next;
    }
    if (lines.length * size * 1.08 <= height) return { lines, size };
  }
  throw Error('Card effect is too long to fit.');
}

function sockets(c, y, slots) {
  if (!slots.length) {
    c.fillStyle = gold;
    c.font = '24px Bangers';
    c.fillText('Free', 125, y);
    return;
  }
  slots.forEach(({ label }, i) => {
    const x = 125 + (i - (slots.length - 1) / 2) * 55;
    c.save();
    c.beginPath();
    c.roundRect(x - 23, y - 23, 46, 46, 10);
    c.fillStyle = '#150d22';
    c.fill();
    c.strokeStyle = '#a46283';
    c.lineWidth = 2;
    c.setLineDash([6, 4]);
    c.stroke();
    c.fillStyle = '#f6d4cc';
    c.font = '22px Bangers';
    c.fillText(label, x, y + 1, 40);
    c.restore();
  });
}

export function paintFrame(canvas, frame, copy, front, artwork = null) {
  const c = canvas.getContext('2d');
  canvas.width = 750;
  canvas.height = 1050;
  c.scale(3, 3);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  const brush = tools(c);
  const { rim, box } = frame;
  if (!front && !rim) frame.draw(brush, c);
  if (!copy) {
    if (!front) {
      if (rim) c.drawImage(rim, 0, 0, 250, 350);
      else brush.path(frame.window, 'white', ink, 5);
    }
    return frame.id + ' ' + frame.name;
  }
  const { title, text, slots, detail } = describe(copy);
  // The original prints have two depth layers. The paintings are
  // single plates, clipped behind the transparent window in the rim.
  const [x, y, w, h] = box || [5, 102, 240, 140];
  if (!front || !artwork) {
    c.save();
    if (rim) {
      c.beginPath();
      c.rect(x, y, w, h);
      c.clip();
    } else c.clip(new Path2D(frame.window));
    c.translate(x, y);
    if (artwork) {
      const white = artwork.dataset.matte === 'white';
      const scale = white
        ? Math.min((w - 6) / artwork.width, (h - 6) / artwork.height)
        : Math.max(w / artwork.width, h / artwork.height);
      const aw = artwork.width * scale,
        ah = artwork.height * scale;
      c.fillStyle = '#fff';
      c.fillRect(0, 0, w, h);
      c.drawImage(artwork, (w - aw) / 2, (h - ah) / 2, aw, ah);
    } else {
      c.scale(w / 240, h / 140);
      illustration(c, copy.key, front);
    }
    c.restore();
  }
  if (front && !artwork && rim) {
    c.globalCompositeOperation = 'destination-out';
    c.drawImage(rim, 0, 0, 250, 350);
  }
  if (!front) {
    if (rim) c.drawImage(rim, 0, 0, 250, 350);
    else brush.path(frame.window, null, ink, 5);
    c.font = '31px Bangers';
    c.fillStyle = copy.up ? gold : ivory;
    c.strokeStyle = ink;
    c.lineWidth = 4;
    c.strokeText(title, 125, frame.title, 168);
    c.fillText(title, 125, frame.title, 168);
    c.save();
    if (rim) {
      c.translate(125, frame.slot);
      c.scale(0.76, 0.76);
      c.translate(-125, -frame.slot);
    }
    sockets(c, frame.slot, slots);
    c.restore();
    const { lines, size } = fitEffect(c, text, rim ? 174 : 188, rim ? 60 : 68);
    c.fillStyle = frame.color ?? ink;
    lines.forEach((line, i) =>
      c.fillText(line, 125, frame.effect + (i - (lines.length - 1) / 2) * size * 1.08, 196),
    );
  }
  return [frame.id, frame.name, title, detail, text].join(' · ');
}
