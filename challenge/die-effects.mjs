import * as T from '../isometric/three.mjs';

// Draw each seal once. The table and the inspection panel use identical marks.
// Each silhouette must stay legible even with motion disabled and at HUD scale.
export const seals = {
  pride: { color: '#cb98ff', path: 'M2 5L7.5 10 12 2 16.5 10 22 5 19 17H5Z M5 19H19V22H5Z' },
  greed: { color: '#ffca44', path: 'M12 1A11 11 0 1 0 12 23A11 11 0 1 0 12 1 M12 5L7 12 12 19 17 12Z' },
  lust: { color: '#ff62af', path: 'M12 22L3.5 13C-3 5 6-1 12 6C18-1 27 5 20.5 13Z' },
  envy: {
    color: '#4af6bd',
    path: 'M0 12Q12 -5 24 12Q12 29 0 12 M12 7A5 5 0 1 0 12 17A5 5 0 1 0 12 7 M12 10A2 2 0 1 0 12 14A2 2 0 1 0 12 10',
  },
  gluttony: {
    color: '#ff9340',
    path: 'M1 4H23L19 14 16 8 12 13 8 8 5 14Z M2 14L7 18 10 15 13 18 17 15 21 17 23 13Q20 23 12 22Q5 22 2 14',
  },
  wrath: { color: '#ff5450', path: 'M11 1H21L14 9H21L5 24 9 14H3Z' },
  sloth: {
    color: '#83cbff',
    path: 'M12 2A10 10 0 1 0 22 13Q9 19 12 2 M18 1L19 5 23 6 19 7 18 11 17 7 13 6 17 5Z',
  },
};
function sealMaterial({ color, path }, badge) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const c = canvas.getContext('2d');
  // Extra padding on the badge for a crisp dark backing and colored ring.
  c.scale(4, 4);
  if (badge) {
    c.arc(12, 12, 11, 0, Math.PI * 2);
    c.fillStyle = '#1c0d25';
    c.fill();
    c.strokeStyle = color;
    c.lineWidth = 1.5;
    c.stroke();
    c.translate(4, 4);
    c.scale(2 / 3, 2 / 3);
  }
  c.fillStyle = color;
  c.fill(new Path2D(path), 'evenodd');
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
}
const cache = new Map();
const plane = new T.PlaneGeometry(1, 1);
export function dieEffect(group, type) {
  if (!seals[type]) return;
  if (!cache.has(type)) cache.set(type, [sealMaterial(seals[type], true), sealMaterial(seals[type], false)]);
  const [base, spark] = cache.get(type);
  const badge = new T.Mesh(plane, base);
  const mote = new T.Mesh(plane, spark);
  group.add(badge, mote);
  badge.renderOrder = 2;
  mote.renderOrder = 1;
  // The seal follows the moving die but faces the camera throughout a toss.
  return (time, reduced) => {
    const phase = (time * 0.46) % 1,
      wave = Math.sin(phase * Math.PI * 2);
    // Keep even a pulsing seal clear of the upper-right pip on a rolled two.
    badge.position.set(0.43, 0.54, 0.9);
    let x = 1,
      y = 1;
    if (!reduced) {
      switch (type) {
        case 'pride':
          badge.position.y += 0.055 * wave;
          break;
        case 'greed':
          x = 1 - 0.52 * Math.pow(Math.sin(Math.PI * phase), 12);
          break;
        case 'lust':
          x = y = 1 + 0.18 * Math.pow(Math.sin(phase * Math.PI * 2), 8);
          break;
        case 'envy':
          y = 1 - 0.7 * Math.pow(Math.sin(phase * Math.PI), 32);
          break;
        case 'gluttony':
          badge.rotation.z = 0.19 * wave;
          break;
        case 'wrath':
          badge.position.x += 0.045 * Math.sin(phase * 64) * Math.max(wave, 0) ** 4;
          break;
        case 'sloth':
          badge.rotation.z = wave * 0.35;
          break;
      }
    } else badge.rotation.z = 0;
    badge.scale.set(0.55 * x, 0.55 * y, 1);
    mote.visible = !reduced;
    mote.position.set(0.12 - 0.34 * phase, 0.64 + 0.24 * phase, 0.95);
    mote.scale.setScalar(0.2 * Math.sin(Math.PI * phase));
  };
}
