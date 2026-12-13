import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {combatDialogue} from '../dialogue-scenes.mjs';
import {sealToken} from '../dialogue-token.mjs';
import {openHarness} from '../tools/browser-harness.mjs';
import {dialogueGitHubFixture} from './fixtures/dialogue-publish.mjs';

const {browser,server,base} = await openHarness();
const evidence = process.env.STUDIO_EVIDENCE;
if (evidence) await mkdir(evidence,{recursive:true});
const token = 'fixture-token';
const passphrase = 'Existing Dialogue Studio passphrase';
const vault = await sealToken(token,passphrase);
const before = combatDialogue['parish-candlewater'];
const old = {version:1,scenes:[],combat:[{
  encounter:'parish-candlewater',before,after:{...before,brock:['The flooded steps look slippery.',...before.brock.slice(1)]},
}]};

async function exercise(width,height) {
  const page = await browser.newPage({viewport:{width,height},hasTouch:width < 500});
  const errors = [];
  page.on('pageerror',error => errors.push(error.message));
  const {request,pushes,deploy} = await dialogueGitHubFixture({autoDeploy:false});
  const fulfill = async route => {
    const source = route.request();
    const response = await request(source.url(),{method:source.method(),body:source.postData(),
      headers:{Authorization:source.headers().authorization}});
    await route.fulfill({status:response.status,body:await response.text(),
      headers:{'Access-Control-Allow-Origin':'*','Content-Type':response.headers.get('content-type') ?? 'text/plain'}});
  };
  await page.route('https://api.github.com/**',fulfill);
  await page.route('https://bit-rot.github.io/hell-prom/**',fulfill);
  await page.addInitScript(({vault,old}) => {
    if (!localStorage.getItem('studio-browser-initialized')) {
      localStorage.setItem('studio-browser-initialized','1');
      localStorage.setItem('hell-prom.dialogue-studio.github-token.1',JSON.stringify(vault));
      localStorage.setItem('hell-prom.dialogue-studio.draft.1',JSON.stringify(old));
    }
  },{vault,old});
  const editor = page.locator('#editor-content');
  const nav = page.getByRole('navigation',{name:'Game data sections'});
  const section = name => nav.getByRole('button',{name,exact:true}).click();
  const record = async (name,query = name) => {
    await page.getByLabel('Search records').fill(query);
    await page.locator('#library-items').getByRole('button',{name:new RegExp('^' + name)}).first().click();
  };
  const field = name => editor.getByLabel(name,{exact:true});
  await page.goto(new URL('dialogue-editor.html',base).href);
  await page.getByRole('heading',{name:'Game Data Studio',exact:true}).waitFor();
  await page.getByText('1 draft item saved',{exact:true}).waitFor();
  await page.locator('#import-edits').setInputFiles({
    name:'old-dialogue-export.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(old)),
  });
  await page.getByRole('button',{name:'Combat remarks',exact:true}).click();
  assert.deepEqual(await page.locator('#library-items :is(h3,h4)').allTextContents(),[
    'Act 1','Normal','Hard','Elite','Boss','Event',
    'Act 2','Normal','Hard','Elite','Boss','Event',
    'Act 3','Normal','Hard','Elite','Boss','Event',
  ]);
  await page.getByLabel('Search dialogue').fill('Candlewater');
  await page.locator('#library-items').getByRole('button',{name:/^Candlewater/}).click();
  assert.equal(await field('Brock remark 1').inputValue(),'The flooded steps look slippery.');
  assert.equal(await page.evaluate(() => localStorage.getItem('hell-prom.dialogue-studio.draft.1')),null);

  await section('Enemies');
  await record('Wicklimpet');
  await editor.getByRole('button',{name:'Retire',exact:true}).click();
  await page.locator('#draft-error').getByText('active record references retired enemy',{exact:false}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Publish live',exact:true}).isDisabled(),true);
  await editor.getByRole('button',{name:'Restore',exact:true}).click();
  const buffs = editor.locator('.studio-block').filter({has:page.getByRole('heading',{name:'Starting buffs',exact:true})});
  const buffPicker = buffs.getByRole('combobox',{name:'Buff to add',exact:true});
  await buffPicker.selectOption('thorns');
  assert.equal(await buffPicker.getAttribute('aria-describedby'),'selected-buff-description');
  await buffs.getByText('Deals damage back when hit by an attack.',{exact:true}).waitFor();
  await buffPicker.selectOption('ritual');
  await buffs.getByText('Gains Strength at the end of its turn.',{exact:true}).waitFor();
  await buffPicker.selectOption('thorns');
  await buffs.getByRole('button',{name:'Add buff',exact:true}).click();
  assert.equal(await field('Thorns').inputValue(),'1');
  await buffs.getByRole('button',{name:'Remove Thorns',exact:true}).click();
  assert.equal(await field('Thorns').count(),0);
  await field('Name').fill('Studio Wicklimpet');
  await field('Minimum HP').fill('21');
  await section('Encounters');
  const encounterGroups = [
    'Act 1','Normal','Hard','Elite','Boss','Event',
    'Act 2','Normal','Hard','Elite','Boss','Event',
    'Act 3','Normal','Hard','Elite','Boss','Event',
  ];
  assert.deepEqual(await page.locator('#library-items :is(h3,h4)').allTextContents(),encounterGroups);
  await page.getByLabel('Search records').fill('act 1 hard');
  assert.deepEqual(await page.locator('#library-items :is(h3,h4)').allTextContents(),
    ['Act 1','Hard']);
  await page.getByLabel('Search records').clear();
  await page.getByRole('button',{name:'New encounter',exact:true}).click();
  await page.getByLabel('Encounter ID').fill('studio-browser-encounter');
  await page.getByRole('button',{name:'Create',exact:true}).click();
  await field('Name').fill('Studio Foundry');
  await editor.getByRole('button',{name:'Add formation slot'}).click();
  await editor.getByRole('combobox',{name:'Formation slots 1',exact:true}).selectOption('parish-wicklimpet');
  await editor.getByRole('button',{name:'Combat remarks',exact:true}).click();
  await editor.getByRole('button',{name:'Enable remarks'}).waitFor();
  assert.equal(await editor.getByRole('heading',{name:'Studio Foundry'}).count(),1);
  await editor.getByRole('button',{name:'Open encounter'}).click();
  await editor.getByRole('button',{name:'Studio Wicklimpet'}).click();
  assert.equal(await field('Minimum HP').inputValue(),'21');

  await section('Characters');
  await record('Brock');
  await field('Archetype').fill('Studio Guardian');
  await section('Cards, relics & statuses');
  await record('Strike','strike');
  await field('Rules text').fill('Studio strike rules.');
  await record('Chemical X');
  await field('Description').fill('Studio relic description.');
  await record('Frozen');
  await field('Description').fill('Studio status description.');
  await section('Events & balance');
  await record('The Toll Furnace');
  await field('Event text').fill('Studio event text.');
  await record('Campaign');
  await field('Base HP').fill('49');

  await page.reload();
  await page.getByText('9 draft items saved',{exact:true}).waitFor();
  await section('Characters');
  await record('Brock');
  assert.equal(await field('Archetype').inputValue(),'Studio Guardian');
  await page.getByRole('button',{name:'Review changes',exact:true}).click();
  const review = page.getByRole('dialog',{name:'Review draft changes'});
  assert.equal(await review.locator('details').count(),9);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true);
  await review.getByRole('button',{name:'Close',exact:true}).click();
  if (evidence) await page.screenshot({path:join(evidence,'studio-' + width + '.png')});

  await page.getByRole('button',{name:'Publish live',exact:true}).click();
  const publish = page.getByRole('dialog',{name:'Publish game data'});
  await publish.getByLabel('Passphrase',{exact:true}).fill(passphrase);
  await publish.getByRole('button',{name:'Unlock token'}).click();
  await publish.getByText('Connected as hell-prom-test').waitFor();
  await publish.getByRole('button',{name:'Publish to GitHub'}).click();
  await publish.getByText('Committed to main. Checking GitHub Pages…',{exact:true}).waitFor();
  assert.equal(await publish.getByText('Live on GitHub Pages.',{exact:true}).isVisible(),false);
  assert.ok(await page.evaluate(() => localStorage.getItem('hell-prom.game-data-studio.draft.2')));
  assert.equal(pushes.length,1);
  assert.deepEqual(pushes[0].fileChanges.additions.map(file => file.path).sort(),[
    'content/combat-dialogue/parish.yml','content/enemies.json','content/game-data.json',
    'dialogue-scenes.mjs','eldritch-catalogue.mjs','game-data.mjs',
  ]);
  deploy();
  await publish.getByText('Live on GitHub Pages.',{exact:true}).waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('hell-prom.game-data-studio.draft.2')),null);
  if (evidence) await page.screenshot({path:join(evidence,'published-' + width + '.png')});
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('Game Data Studio cross-section workflow passed at ' + width + ' × ' + height + '.');
}

try {
  await exercise(1440,950);
  await exercise(390,844);
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
