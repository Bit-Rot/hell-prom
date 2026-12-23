import * as T from '../isometric/three.mjs';
import { names } from './dice.mjs';

// Filled silhouettes on a 24-unit grid. Interior contours cut through the ink.
export const marks = {
  Rope: 'M11 2C-2 2 0 20 11 19C22 18 21 5 11 5C3 5 4 16 11 16C17 16 17 8 11 8C7 8 7 13 11 13V11C13 11 13 14 11 14C7 14 7 7 11 7C18 7 19 17 11 17C1 17 2 4 11 4C21 4 19 13 20 17L17 21L22 22V12Q22 2 11 2',
  Pick: 'M2 5Q15 -2 22 14L16 10L6 22L2 19L13 8Q10 6 2 5',
  Hammer: 'M2 8L9 1L17 8L19 7L23 11L17 17L13 13L14 11L12 10L5 22L1 19L9 8L7 6L5 10Z',
  Fire: 'M11 1Q21 7 15 12L20 8Q26 19 13 23Q17 19 12 14Q11 18 8 18L10 23Q-2 18 5 8L7 12Q12 8 11 1',
  Heal: 'M8 2H16V8H22V16H16V22H8V16H2V8H8Z',
  Boot: 'M3 2H14L13 6H9V8H13V10H9V12H14Q15 15 20 15Q23 15 22 19H3ZM3 20H9V22H3ZM11 20H22V22H11Z',
  Sneak:
    'M4 11Q3 3 9 2Q15 3 13 10L10 14L5 13ZM4 15L9 16Q9 22 4 20ZM14 15Q12 8 17 7Q22 7 21 14L20 17L15 18ZM16 20L20 19Q21 23 17 23Z',
  Ear: 'M4 11C1 0 20 -3 21 8C22 14 17 15 15 20C13 25 4 23 6 16L9 17Q10 23 13 18C15 13 19 12 18 8C17 1 5 3 7 11ZM9 13Q6 6 13 6Q18 7 14 12L11 15Z',
  Eye: 'M1 12Q12 -5 23 12Q12 29 1 12ZM5 12Q12 1 19 12Q12 23 5 12ZM8 12A4 4 0 1 0 16 12A4 4 0 1 0 8 12',
  Mask: 'M2 3Q12 7 22 3L21 14Q19 20 12 23Q5 20 3 14ZM5 8Q6 14 11 11ZM19 8Q18 14 13 11ZM7 15Q12 22 17 15Q12 17 7 15',
  Demonic: 'M2 1L9 7H15L22 1L20 11L18 19L12 23L6 19L4 11ZM6 10L11 13L8 15ZM18 10L13 13L16 15Z',
  Angelic:
    'M1 5Q10 7 11 14V22L5 18L9 17L3 15L7 13L2 11ZM23 5Q14 7 13 14V22L19 18L15 17L21 15L17 13L22 11ZM6 4A6 3 0 1 0 18 4A6 3 0 1 0 6 4M9 4A3 1 0 1 0 15 4A3 1 0 1 0 9 4',
  Divination:
    'M4 10A8 8 0 1 0 20 10A8 8 0 1 0 4 10M7 9L10 8L12 4L13 8L17 9L13 11L12 15L10 11ZM6 18H18L21 22H3Z',
  Illusion: 'M15 1Q1 12 21 18A11 11 0 1 1 15 1M18 2L20 6L23 8L20 9L18 14L16 9L13 8L16 6Z',
  Enchantment: 'M14 1L17 6L23 7L19 11L20 17L15 14L10 17L11 11L6 7L12 6ZM2 19L8 12L11 15L5 23Z',
  Strength: 'M1 8H4V16H1ZM5 5H9V19H5ZM10 10H14V14H10ZM15 5H19V19H15ZM20 8H23V16H20Z',
  Dexterity: 'M2 20L13 9L12 5L21 2L19 12L15 11L4 22ZM1 14L9 7L6 13ZM10 22L17 15L15 20Z',
  Charisma: 'M1 4H20V16H11L5 22V16H1ZM5 8H16V10H5ZM5 12H13V14H5Z',
  Intelligence: 'M1 3Q7 2 11 6V22Q7 18 1 19ZM23 3Q17 2 13 6V22Q17 18 23 19Z',
  Constitution: 'M12 22L3 13C-4 4 7 -2 12 6C17 -2 28 4 21 13Z',
  Wisdom:
    'M2 2L10 6H14L22 2L20 17L12 23L4 17ZM5 11A3 3 0 1 0 11 11A3 3 0 1 0 5 11M13 11A3 3 0 1 0 19 11A3 3 0 1 0 13 11M10 15L12 19L14 15Z',
};
export const symbols = [null, 0, 1, 2, 3, 4, 5, 6, ...Object.keys(marks), ...names];
export function atlas() {
  const canvas = document.createElement('canvas'),
    c = canvas.getContext('2d');
  canvas.width = canvas.height = 1024;
  c.fillStyle = 'white';
  symbols.forEach((key, i) => {
    if (key === null) return;
    c.save();
    c.translate((i % 8) * 128 + 64, Math.floor(i / 8) * 128 + 64);
    c.scale(3.65, 3.65);
    c.translate(-12, -12);
    if (marks[key]) c.fill(new Path2D(marks[key]), 'evenodd');
    else if (typeof key === 'number' && key > 0) {
      const dot = (x, y) => {
        c.beginPath();
        c.arc(x, y, key === 1 ? 4 : 2.85, 0, 2 * Math.PI);
        c.fill();
      };
      if (key % 2) dot(12, 12);
      if (key >= 2) {
        dot(5, 19);
        dot(19, 5);
      }
      if (key >= 4) {
        dot(5, 5);
        dot(19, 19);
      }
      if (key === 6) {
        dot(5, 12);
        dot(19, 12);
      }
    } else {
      c.font = '900 23px sans-serif';
      c.textAlign = 'center';
      c.fillText(key === 0 ? '0' : key.slice(0, 2).toUpperCase(), 12, 20, 23);
    }
    c.restore();
  });
  return new T.CanvasTexture(canvas);
}
