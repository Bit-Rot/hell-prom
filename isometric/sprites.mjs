import * as T from './three.mjs';
import { paths } from './content.mjs';

export const itemSymbol = {
  aid: 'cross',
  staff: 'key',
  brass: 'key',
  lockpick: 'pick',
  fuse: 'bolt',
  toolkit: 'hammer',
  battery: 'bolt',
};
export const objectSymbol = {
  scoutCache: 'scout',
  supplyCache: 'supplies',
  find: 'supplies',
  pump: 'bolt',
  cameras: 'scout',
  research: 'deck',
  battery: 'bolt',
  medicine: 'cross',
  locker: 'lock',
  hidden: 'lock',
  case: 'lock',
  emergency: 'lock',
  backstage: 'door',
  bench: 'scrap',
  tools: 'hammer',
  fuse: 'bolt',
  box: 'bolt',
  drain: 'wind',
  journal: 'deck',
  bleachers: 'fist',
  rift: 'spool',
  reserve: 'pass',
  fund: 'seal',
};
export function icon(id) {
  return (
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="' +
    (paths[itemSymbol[id] || id] || paths.supplies) +
    '"/></svg>'
  );
}
const images = new Map(),
  loader = new T.TextureLoader();
export function sprite(file, height, invalidate) {
  let texture = images.get(file);
  if (!texture) {
    texture = loader.load('./assets/' + file + '.webp', invalidate);
    texture.colorSpace = T.SRGBColorSpace;
    images.set(file, texture);
  }
  const body = new T.Sprite(new T.SpriteMaterial({ map: texture, depthWrite: false, depthTest: false }));
  body.center.set(0.5, 0);
  body.userData.height = height;
  return body;
}
export function objectSprite(symbol, ready) {
  const key = symbol + ready;
  if (!images.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 160;
    const ctx = canvas.getContext('2d');
    const rim = ready ? '#96ffda' : '#ffbb78';
    ctx.strokeStyle = '#251e2c';
    ctx.lineWidth = 7;
    ctx.fillStyle = '#211d31';
    ctx.beginPath();
    ctx.roundRect(13, 13, 134, 112, 22);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = rim;
    ctx.strokeRect(32, 6, 96, 18);
    ctx.fillStyle = '#503747';
    ctx.fillRect(32, 6, 96, 18);
    ctx.fillStyle = '#3d3248';
    ctx.fillRect(18, 57, 124, 50);
    ctx.beginPath();
    ctx.roundRect(13, 13, 134, 112, 22);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(62, 127);
    ctx.lineTo(80, 154);
    ctx.lineTo(98, 127);
    ctx.fillStyle = rim;
    ctx.fill();
    ctx.translate(38, 26);
    ctx.scale(3.5, 3.5);
    ctx.lineWidth = 2;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.stroke(new Path2D(paths[symbol] || paths.supplies));
    const texture = new T.CanvasTexture(canvas);
    texture.colorSpace = T.SRGBColorSpace;
    images.set(key, texture);
  }
  const body = new T.Sprite(new T.SpriteMaterial({ map: images.get(key), depthWrite: false, depthTest: false }));
  body.center.set(0.5, 0);
  body.renderOrder = 100;
  return body;
}
export function shadow(radius) {
  const disc = new T.Mesh(
    new T.CircleGeometry(radius, 32),
    new T.MeshBasicMaterial({
      color: 0x201830,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    })
  );
  disc.rotation.x = -Math.PI / 2;
  disc.scale.y = 0.74;
  disc.position.y = 0.1;
  return disc;
}

// A low wood tap and short filtered noise burst for each alternating step.
export class Steps {
  enabled = true;
  unlock() {
    if (!this.enabled || !window.AudioContext) return;
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.noise = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * 0.1), this.ctx.sampleRate);
      const samples = this.noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }
  tap(i) {
    const ctx = this.ctx;
    if (!this.enabled || !ctx || ctx.state !== 'running') return;
    const time = ctx.currentTime;
    const mix = ctx.createGain(),
      tap = ctx.createOscillator(),
      grit = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter();
    mix.gain.setValueAtTime(0.001, time);
    mix.gain.linearRampToValueAtTime(0.11, time + 0.006);
    mix.gain.exponentialRampToValueAtTime(0.001, time + 0.099);
    mix.connect(ctx.destination);
    tap.frequency.setValueAtTime(i % 2 ? 178 : 146, time);
    tap.frequency.exponentialRampToValueAtTime(65, time + 0.08);
    tap.connect(mix);
    tap.start();
    tap.stop(time + 0.1);
    grit.buffer = this.noise;
    filter.frequency.value = 910;
    grit.connect(filter).connect(mix);
    grit.start();
  }
}
