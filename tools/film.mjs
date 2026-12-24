// film.mjs <out-dir> '<json plan>' : step the tape page frame by frame and save a JPEG of each.
// plan: { url, start, seconds, fps, size:[w,h], before:[js...], cues:[{at, js}] , stills:{name: t} }
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const out = process.argv[2], plan = JSON.parse(process.argv[3]);
fs.mkdirSync(out, { recursive: true });
const [w, h] = plan.size || [1280, 800];
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
const page = await browser.newPage();
await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errors.push('console ' + m.text()); });
if (plan.auto) await page.evaluateOnNewDocument(() => { window.__auto = true; window.__fast = true; localStorage.clear(); });
await page.goto('http://localhost:8765/' + plan.url, { waitUntil: 'load' });
if (plan.auto) {
  for (let i = 0; i < 400; i++) { await new Promise((r) => setTimeout(r, 500)); if (await page.evaluate(() => window.__night?.S.flags.intro && document.querySelector('#night').hidden && (document.querySelector('#battle')?.hidden ?? true))) break; }
  await page.evaluate(() => { window.__auto = false; window.__fast = false; });
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
await wait(plan.settle ?? 3500);
for (const js of plan.before || []) { await page.evaluate(js); await wait(400); }
const fps = plan.fps || 15, n = Math.round((plan.seconds || 4) * fps), t0 = plan.start ?? 100;
const cues = [...(plan.cues || [])].sort((a, b) => a.at - b.at);
const stills = Object.entries(plan.stills || {});
for (let i = 0; i < n; i++) {
  const t = i / fps;
  while (cues.length && cues[0].at <= t + 1e-6) await page.evaluate(cues.shift().js);
  if (plan.each) await page.evaluate(new Function('t', plan.each), t);
  await page.evaluate((s) => { window.__tape.film(s); }, t0 + t);
  await wait(plan.pause ?? 30);
  await page.screenshot({ path: out + '/f' + String(i).padStart(4, '0') + '.jpg', type: 'jpeg', quality: 88 });
  for (const [name, at] of stills) if (Math.abs(at - t) < 0.5 / fps) await page.screenshot({ path: out + '/' + name + '.png' });
}
console.log(n + ' frames', errors.slice(0, 6).join('\n') || 'no errors');
await browser.close();
