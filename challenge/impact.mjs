import { hitSound } from './impact-audio.mjs';

// Observe the disposable combat instance, never the saved battle. Record
// actual HP loss (after armor and caps) before the victory screen takes over.
export function watchHits(game) {
  const beats = [];
  const count = new Map();
  const damage = game.damageEnemy;
  game.damageEnemy = function (enemy, ...args) {
    const before = enemy?.hp;
    const block = damage.call(this, enemy, ...args);
    if (!before || (!block && before <= enemy.hp)) return block;
    // Pair simultaneous area hits. Fold very long chains into the fifth beat.
    const index = Math.min(4, count.get(enemy.id) ?? 0);
    count.set(enemy.id, index + 1);
    const beat = (beats[index] ??= new Map());
    const lost = (beat.get(enemy.id)?.lost ?? 0) + Math.max(0, before - enemy.hp);
    beat.set(enemy.id, { lost, hp: enemy.hp, max: enemy.maxHp, block: enemy.block });
    return block;
  };
  return beats;
}

const ink = '#190c25',
  paper = '#fff9da',
  red = '#ff2457',
  gold = '#ffcd3c',
  blue = '#54edff';
const clamp = (x) => Math.max(0, Math.min(1, x));
const tau = Math.PI * 2;

function burst(ctx, radius, color, spikes, rotation) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const angle = rotation + (i * Math.PI) / spikes;
    const r = radius * (i % 2 ? 0.43 : 0.93 + 0.25 * Math.sin(i * 12.23));
    ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  ctx.closePath();
  ctx.fill();
}

// Tint the same alpha cutout used by the WebGL billboard.
function silhouette(image) {
  if (!image?.width) return;
  const mask = document.createElement('canvas');
  mask.width = image.width;
  mask.height = image.height;
  const ctx = mask.getContext('2d');
  ctx.drawImage(image, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, mask.width, mask.height);
  return mask;
}

function strike(ctx, target, time, hold, beat) {
  const { x, y, width, height, lost, hp, mask } = target;
  const heavy = lost >= 8 || !hp;
  const accent = lost ? red : blue;
  const r = height * (heavy ? 0.93 : 0.74);
  const angle = (beat % 2 ? 1 : -1) * (height > innerWidth * 0.24 ? 0.23 : 0.37);
  const release = clamp((time - hold) / 270);
  const fly = 1 - (1 - release) ** 3;
  ctx.save();
  ctx.translate(x, y);
  if (time < hold && (beat === 0 || !hp)) {
    // Two held print frames. Keep the contrast reversal local to this target.
    const invert = time > hold * 0.55;
    burst(ctx, r * 1.28, accent, 17, angle);
    burst(ctx, r, invert ? paper : ink, 13, angle);
    if (mask) {
      ctx.filter = invert ? 'brightness(0)' : 'none';
      ctx.drawImage(mask, -width / 2, -height / 2, width, height);
      ctx.filter = 'none';
    }
  }
  ctx.globalAlpha = 1 - release;
  ctx.save();
  ctx.rotate(angle);
  ctx.scale(Math.min(1 + fly * 0.52, (innerWidth * 0.19) / r), 1 - fly);
  for (const [scale, color] of [
    [1, accent],
    [0.65, lost ? gold : paper],
    [0.32, paper],
  ]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-r * 2.15 * scale, 0);
    ctx.lineTo(-r * 0.18, -r * 0.118 * scale);
    ctx.lineTo(r * 1.42 * scale, 0);
    ctx.lineTo(r * 0.18, r * 0.095 * scale);
    ctx.fill();
  }
  ctx.restore();
  if (release > 0 && (heavy || !lost)) {
    ctx.strokeStyle = lost ? gold : blue;
    ctx.lineWidth = (1 - release) * 0.055 * r;
    ctx.beginPath();
    ctx.arc(0, 0, r * (0.31 + 0.66 * fly), 0, tau);
    ctx.stroke();
  }
  // The held cutout shatters as the actor springs back.
  if (time < hold) {
    ctx.restore();
    return;
  }
  for (let i = 0; i < (heavy ? 32 : 18); i++) {
    const a = i * 2.4 + angle;
    const d = r * (0.29 + 0.22 * Math.sin(i * 4.3) + (0.56 + (i % 6) * 0.21) * fly);
    ctx.save();
    ctx.translate(Math.cos(a) * d, Math.sin(a) * d * 0.76 + r * release ** 2 * 0.48);
    ctx.rotate(a + (i % 2 ? release * 6 : 0));
    ctx.fillStyle = [paper, accent, lost ? gold : blue, ink][i % 4];
    ctx.scale(r * (1 - release) * 0.04, r * (1 - release) * 0.04);
    if (i % 2) ctx.fillRect(-1, -1, 2, 2);
    else {
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(3, -0.7);
      ctx.lineTo(2, 0.7);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

function pop(ctx, { x, y, height, lost, hp }, t, still, w) {
  const size = Math.max(
    30,
    Math.min(height * (lost ? (hp ? 0.44 : 0.56) : 0.28), w * (lost ? 0.12 : 0.073), 110),
  );
  const label = lost ? '−' + lost : 'Block';
  ctx.save();
  ctx.font = size + 'px Bangers, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const margin = (ctx.measureText(label).width * 0.5 + size * 0.23) * 1.2;
  ctx.translate(
    Math.min(w - margin, Math.max(margin, x - height * 0.29)),
    Math.max(size * 0.8, y - height * (still ? 0.24 : 0.08 + 0.47 * (1 - (1 - t) ** 3))),
  );
  ctx.rotate(-0.14);
  const scale = still ? 1 : 1 + 0.42 * Math.sin(Math.min(1, t * 3) * Math.PI);
  ctx.scale(scale, scale);
  ctx.globalAlpha = clamp((1 - t) * 5);
  ctx.lineWidth = size * 0.15;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = ink;
  ctx.fillStyle = lost ? red : blue;
  ctx.strokeText(label, 0, size * 0.095);
  ctx.strokeText(label, 0, 0);
  ctx.fillText(label, 0, size * 0.065);
  ctx.fillStyle = lost ? (hp ? paper : gold) : blue;
  ctx.fillText(label, 0, 0);
  ctx.restore();
}

// The scene calls this after posing the actors, so each frame starts from
// clean world transforms. The overlay and the recoil share one clock.
export function createImpact(beats, { world, members, hero, right, steps, still }) {
  const canvas = document.createElement('canvas');
  canvas.id = 'combat-impact';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'pointer-events:none;z-index:3';
  const ctx = canvas.getContext('2d');
  const masks = new Map(),
    positions = new Map();
  const sequence = beats.map((beat) => {
    const targets = [];
    for (const [id, hit] of beat) {
      const node = world.querySelector('[data-enemy="' + id + '"]');
      const body = members[id];
      if (!node || !body) continue;
      if (!still && !masks.has(id)) masks.set(id, silhouette(body.material.map.image));
      targets.push({ ...hit, node, body, mask: masks.get(id) });
    }
    const lethal = targets.some((t) => !t.hp);
    const heavy = lethal || targets.some((t) => t.lost >= 8);
    const blocked = targets.every((t) => !t.lost);
    const hold = still ? 0 : lethal ? 155 : heavy ? 126 : blocked ? 65 : 95;
    return { targets, heavy, lethal, blocked, hold };
  });
  document.body.append(canvas);
  let index = 0,
    landed = false,
    last,
    elapsed = 0;
  return {
    canvas,
    project(body, x, bottom, pixels) {
      const height = body.scale.y * pixels;
      positions.set(body, { x, y: bottom - height / 2, height, width: body.scale.x * pixels });
    },
    frame(now, w, h, camera) {
      const ratio = Math.min(devicePixelRatio, 2);
      if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
        canvas.width = Math.round(w * ratio);
        canvas.height = Math.round(h * ratio);
        ctx.scale(ratio, ratio);
      }
      ctx.clearRect(0, 0, w, h);
      const beat = sequence[index];
      const { targets, heavy, lethal, blocked, hold } = beat;
      const final = index === sequence.length - 1;
      const duration = final ? (still ? 310 : hold + 310) : hold + 95;
      // Keep contact visible even on a slow first frame.
      elapsed += Math.max(0, Math.min(65, now - (last ?? now)));
      last = now;
      const lead = index || still ? 0 : 60;
      const time = elapsed - lead;
      if (time >= duration) {
        if (final) return false;
        index++;
        elapsed = 0;
        landed = false;
        return true;
      }
      if (time >= 0 && !landed) {
        landed = true;
        hitSound(steps, beat, index);
        for (const { node, hp, max, block } of targets) {
          const health = node.parentElement.querySelector('.health');
          health.querySelector('b').textContent = hp + '/' + max + ' HP';
          const shield = health.querySelector('.battle-mark');
          if (shield) {
            if (!block) shield.remove();
            else {
              shield.querySelector('b').textContent = block;
              shield.setAttribute('aria-label', 'Block ' + block);
            }
          }
          const bar = health.querySelector('i');
          bar.style.width = (hp / max) * 100 + '%';
          if (!still) bar.animate([{ filter: 'brightness(3)' }, { filter: 'none' }], { duration: 235 });
        }
      }
      if (!still) {
        const push = time < 0 ? -0.28 * Math.sin((Math.PI * elapsed) / lead) : 1 - clamp((time - hold) / 195);
        hero.position.addScaledVector(right, hero.scale.y * 0.33 * push);
        hero.scale.x *= 1 + push * 0.15;
        hero.scale.y *= 1 - push * 0.08;
        // Kick the camera on release, without displacing the hand or HUD.
        const shake = clamp((time - hold) / 185);
        const strength = hero.scale.y * (heavy ? 0.094 : blocked ? 0.019 : 0.046) * (1 - shake) ** 2;
        camera.translateX(strength * Math.sin(shake * tau * 3));
        camera.translateY(strength * 0.55 * Math.sin(shake * tau * 2));
      }
      if (time < 0) return true;
      for (const target of targets) {
        Object.assign(target, positions.get(target.body));
        if (!still) {
          const { body, lost } = target;
          const t = clamp((time - hold) / 270);
          const force = lost ? (lethal ? 1.4 : heavy ? 1.2 : 1) : 0.38;
          const kick = force * Math.sin(t * 2.3 * Math.PI) * (1 - t) ** 2 * 1.75;
          body.position.addScaledVector(right, body.scale.y * 0.24 * kick);
          body.position.y += body.scale.y * 0.12 * Math.max(0, kick);
          body.scale.x *= 1 - kick * 0.21;
          body.scale.y *= 1 + kick * 0.13;
          strike(ctx, target, time, hold, index);
        }
      }
      for (const target of targets) pop(ctx, target, time / duration, still, w);
      return true;
    },
  };
}
