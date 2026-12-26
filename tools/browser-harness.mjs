import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {extname} from 'node:path';
import {combatDialogue as publishedCombat, dialogueScenes as publishedScenes} from '../dialogue-scenes.mjs';

const require = createRequire(import.meta.url);
const mime = {'.svg':'image/svg+xml','.html':'text/html', '.css':'text/css', '.json':'application/json', '.mjs':'text/javascript', '.webp':'image/webp', '.png':'image/png', '.woff2':'font/woff2', '.wav':'audio/wav'};
const root = new URL('../', import.meta.url);

export async function openHarness({dialogueScenes = publishedScenes, combatDialogue = publishedCombat} = {}) {
  const {chromium} = require(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
  const browser = await chromium.launch({executablePath:process.env.CHROME_BIN});
  const server = createServer(async (request, response) => {
    try {
      const path = new URL(request.url, 'http://localhost').pathname;
      if (path === '/dialogue-scenes.mjs' && (dialogueScenes !== publishedScenes || combatDialogue !== publishedCombat)) {
        response.writeHead(200, {'content-type':'text/javascript'})
          .end('export const dialogueScenes = ' + JSON.stringify(dialogueScenes) + ';\n' +
            'export const combatDialogue = ' + JSON.stringify(combatDialogue) + ';\n' +
            (dialogueScenes.selectLegacyCamp ? "import {selectLegacyCamp} from './tools/legacy-campsite.mjs';\n" +
              'dialogueScenes.selectLegacyCamp = selectLegacyCamp;\n' : ''));
        return;
      }
      const file = new URL('.' + (path === '/' ? '/index.html' : path), root);
      const type = mime[extname(file.pathname)];
      if (!file.href.startsWith(root.href) || !type) throw new Error('Not a static asset');
      const contents = await readFile(file);
      response.writeHead(200, {'content-type':type}).end(contents);
    } catch {
      response.writeHead(404).end();
    }
  });
  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
  } catch (error) {
    await browser.close();
    throw error;
  }
  return {browser, server, base:'http://127.0.0.1:' + server.address().port + '/'};
}

export const action = (page, key, value = '') =>
  page.locator('[data-action=' + JSON.stringify(key) + '][data-value=' + JSON.stringify(String(value)) + ']');
export const die = (page, id) => page.locator('[data-die=' + JSON.stringify(String(id)) + ']');
export const phase = page => page.locator('#room').getAttribute('data-phase');
export const activate = (page, locator) => page.viewportSize().width < 600 ? locator.tap() : locator.click();


// Reveal the visible line without consuming the recorded advance action.
export const revealDialogueLine = page => page.locator('#dialogue:not([hidden])').evaluate(overlay => {
  const line = overlay.querySelector('.dialogue-line');
  if (!line.hidden && line.dataset.revealed === 'false') {
    overlay.querySelector('[data-action="dialogue-advance"]').click();
  }
});
