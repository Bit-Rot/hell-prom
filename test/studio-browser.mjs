import assert from 'node:assert/strict';
import {mkdir, readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {combatDialogue} from '../dialogue-scenes.mjs';
import {openHarness} from '../tools/browser-harness.mjs';
import {dialogueGitHubFixture} from './fixtures/dialogue-publish.mjs';

const {browser,server,base} = await openHarness();
const evidence = process.env.STUDIO_EVIDENCE;
if (evidence) await mkdir(evidence,{recursive:true});
const token = 'fixture-token';
const oldVault = JSON.stringify({encrypted:'legacy-ciphertext-fixture'});
const before = combatDialogue['parish-candlewater'];
const old = {version:1,scenes:[],combat:[{
  encounter:'parish-candlewater',before,after:{...before,brock:['The flooded steps look slippery.',...before.brock.slice(1)]},
}]};

async function dragBefore(page,handle,target,checkDrag,horizontal = false) {
  await page.waitForFunction(() => document.querySelector('#draft-status').textContent !== 'Checking draft…');
  await handle.scrollIntoViewIfNeeded();
  await target.evaluate(node => node.scrollIntoView({block:'center'}));
  const source = await handle.boundingBox();
  const box = await target.boundingBox();
  const x = Math.round(source.x + source.width / 2);
  const y = Math.round(source.y + source.height / 2);
  const endX = horizontal ? Math.round(box.x + box.width / 4) : x;
  const endY = horizontal ? Math.round(box.y + box.height / 2) : Math.round(box.y + box.height / 4);
  if (page.viewportSize().width < 500) {
    const client = await page.context().newCDPSession(page);
    await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:endX,y:endY}]});
    await checkDrag();
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await client.detach();
  } else {
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.mouse.move(endX,endY,{steps:5});
    await checkDrag();
    await page.mouse.up();
  }
}

async function editMoves(page,editor,width) {
  const moves = editor.locator('.enemy-move');
  const order = () => moves.evaluateAll(cards => cards.map(card => card.dataset.beatId));
  const expanded = () => moves.locator('[aria-expanded=true]').count();
  const first = editor.locator('[data-beat-id="seal-the-wax"]');
  const last = editor.locator('[data-beat-id="drag-the-rim"]');
  const initial = ['seal-the-wax','peel-and-gouge','drag-the-rim'];
  assert.deepEqual(await order(),initial);
  assert.equal(await expanded(),0);
  await first.getByText('5 Block',{exact:true}).waitFor();
  await last.getByText('3 damage',{exact:true}).waitFor();
  const handle = last.getByRole('button',{name:'Drag move Drag the Rim',exact:true});
  await dragBefore(page,handle,first,async () => {
    await page.locator('.beat-drag-preview').getByText('3 damage',{exact:true}).waitFor();
    await first.locator('.beat-drop-guide').waitFor();
    if (evidence) await page.screenshot({path:join(evidence,'move-drag-' + width + '.png')});
  });
  assert.equal(await page.locator('.beat-drag-preview').count(),0);
  assert.deepEqual(await order(),['drag-the-rim','seal-the-wax','peel-and-gouge']);
  await handle.press('ArrowDown');
  assert.deepEqual(await order(),['seal-the-wax','drag-the-rim','peel-and-gouge']);
  assert.equal(await expanded(),0);

  const addMove = editor.getByRole('button',{name:'Add move',exact:true});
  await addMove.click();
  assert.deepEqual(await order(),['seal-the-wax','drag-the-rim','peel-and-gouge','move-1']);
  assert.equal(await expanded(),0);
  const newMove = editor.locator('[data-beat-id=move-1]');
  await newMove.locator('.beat-toggle').click();
  assert.equal(await expanded(),1);
  const remove = newMove.getByRole('button',{name:'Remove move Move 1',exact:true});
  assert.equal(await remove.innerText(),'×');
  await remove.click();
  assert.equal(await expanded(),0);

  await first.locator('.beat-toggle').click();
  assert.equal(await expanded(),1);
  const addEffect = first.getByRole('button',{name:'Add effect',exact:true});
  const effectTypes = first.getByRole('group',{name:'Effect type',exact:true});
  assert.equal(await addEffect.innerText(),'+');
  await addEffect.click();
  assert.equal(await first.locator('.move-effect').count(),1);
  await effectTypes.getByRole('button',{name:'Damage',exact:true}).press('Escape');
  assert.equal(await addEffect.getAttribute('aria-expanded'),'false');
  const addType = async label => {
    await addEffect.click();
    await effectTypes.getByRole('button',{name:label,exact:true}).click();
    return first.locator('.move-effect').last();
  };
  const buff = await addType('Buff');
  assert.equal(await buff.getByRole('combobox',{name:'Buff',exact:true}).inputValue(),'strength');
  await buff.getByRole('combobox',{name:'Buff',exact:true}).selectOption('thorns');
  await buff.getByText('Deals damage back when hit by an attack.',{exact:true}).waitFor();
  const debuff = await addType('Debuff');
  assert.equal(await debuff.getByRole('combobox',{name:'Debuff',exact:true}).inputValue(),'weak');
  await debuff.getByRole('combobox',{name:'Debuff',exact:true}).selectOption('vulnerable');
  await debuff.getByText('Enemy attacks deal 50% more damage.',{exact:true}).waitFor();
  const card = await addType('Card status');
  assert.equal(await card.locator('option[value=frozen]').count(),0);
  await card.getByRole('combobox',{name:'Card status',exact:true}).selectOption('stunned');
  const die = await addType('Dice status');
  assert.equal(await die.locator('option[value=stunned]').count(),0);
  await die.getByRole('combobox',{name:'Dice status',exact:true}).selectOption('frozen');
  const heal = await addType('Heal');
  await heal.getByRole('spinbutton',{name:'HP restored',exact:true}).fill('3');
  const summon = await addType('Summon');
  await summon.getByRole('combobox',{name:'Enemy to summon',exact:true}).selectOption('parish-weirhare');
  await summon.getByRole('spinbutton',{name:'Count',exact:true}).fill('2');
  assert.equal(await expanded(),1);
  const obstruction = await addType('Obstruction');
  await obstruction.getByRole('button',{name:'Remove effect 8',exact:true}).click();
  await first.getByRole('button',{name:'Seal the Wax',exact:true}).click();
  assert.equal(await expanded(),0);
  await first.getByText(/5 Block.*Thorns.*Vulnerable.*Stunned.*Frozen.*Heal 3 HP.*Summon 2 × Weir Hare/).waitFor();
  if (evidence) {
    await first.scrollIntoViewIfNeeded();
    await page.screenshot({path:join(evidence,'moves-' + width + '.png')});
  }
}

async function checkRoutes(page,editor,width,height) {
  const banterURL = page.url();
  assert.equal(new URL(banterURL).search,'?section=combat-banter&record=parish-candlewater');
  const story = editor.locator('#story-links');
  const activeBanter = story.locator('[data-story-node="combat/parish-candlewater"].story-current');
  const encounterNode = story.locator('[data-story-node="encounters/parish-candlewater"]');
  await activeBanter.waitFor();
  await encounterNode.getByRole('link',{name:'Candlewater',exact:true}).waitFor();
  assert.equal(await activeBanter.getAttribute('aria-current'),'true');
  assert.equal(await activeBanter.getAttribute('data-story-kind'),'dialogue');
  assert.equal(await activeBanter.locator('.story-icon').textContent(),'💬');
  assert.equal(await page.evaluate(async () =>
    (await document.fonts.load('400 1em "Story Emoji"','💬⚔️❓')).some(face => face.status === 'loaded')),true);
  assert.equal(await encounterNode.getAttribute('data-story-kind'),'encounter');
  assert.equal(await encounterNode.locator('.story-icon').textContent(),'⚔️');
  assert.notEqual(await activeBanter.evaluate(node => getComputedStyle(node).backgroundColor),
    await encounterNode.evaluate(node => getComputedStyle(node).backgroundColor));
  assert.equal(await story.getByText('You are here',{exact:true}).count(),0);
  assert.equal(await editor.getByRole('link',{name:'Open encounter',exact:true}).count(),0);
  const encounterLink = encounterNode.getByRole('link',{name:'Candlewater',exact:true});
  await encounterLink.click();
  const encounterURL = page.url();
  assert.equal(new URL(encounterURL).search,'?section=encounters&record=parish-candlewater');
  const scene = editor.getByRole('link',{name:'Candlewater',exact:true});
  assert.equal(await scene.getAttribute('href'),'?section=dialogue&record=candlewater');
  const banter = editor.getByRole('link',{name:'Combat Banter',exact:true});
  assert.equal(await banter.getAttribute('href'),'?section=combat-banter&record=parish-candlewater');

  await page.getByLabel('Search records').fill('Candlewater');
  await scene.click();
  const sceneURL = page.url();
  assert.equal(new URL(sceneURL).search,'?section=dialogue&record=candlewater');
  await editor.getByRole('heading',{name:'Scene settings',exact:true}).waitFor();
  await story.locator('[data-story-node="scenes/candlewater"].story-current').waitFor();
  const camp = story.locator('[data-story-node="scenes/camp-lantern-and-tape"] a').first();
  await camp.click();
  await page.waitForURL(/section=dialogue&record=camp-lantern-and-tape/);
  await story.locator('[data-story-node="scenes/camp-lantern-and-tape"].story-current').waitFor();
  await story.locator('[data-story-node="scenes/candlewater"] a').first().waitFor();
  await page.goBack();
  await page.waitForURL(sceneURL);
  await page.goBack();
  await page.waitForURL(encounterURL);
  await scene.waitFor();
  assert.equal(await page.getByLabel('Search records').inputValue(),'Candlewater');
  await page.goForward();
  await page.waitForURL(sceneURL);
  await editor.getByRole('heading',{name:'Scene settings',exact:true}).waitFor();
  await page.reload();
  await editor.getByRole('heading',{name:'Scene settings',exact:true}).waitFor();
  await page.goBack();
  await page.waitForURL(encounterURL);

  if (width >= 500) {
    const popup = page.context().waitForEvent('page');
    await scene.click({button:'middle'});
    const separate = await popup;
    await separate.waitForURL(sceneURL);
    await separate.locator('#editor-content').getByRole('heading',{name:'Scene settings',exact:true}).waitFor();
    assert.equal(page.url(),encounterURL);
    await separate.close();
  }

  const fresh = await browser.newPage({viewport:{width,height}});
  await fresh.goto(banterURL);
  const editorInFreshTab = fresh.locator('#editor-content');
  assert.notEqual(await editorInFreshTab.getByLabel('Brock banter line 1',{exact:true}).inputValue(),'The flooded steps look slippery.');
  await fresh.locator('#playback').getByText('The flame keeps moving against the current. Watch where it goes.',{exact:true}).waitFor();
  await fresh.goto(new URL('dialogue-editor.html?enemy=parish-wicklimpet#editor-content',banterURL).href);
  await fresh.waitForURL(new URL('editor.html?section=enemies&record=parish-wicklimpet',banterURL).href);
  await editorInFreshTab.getByRole('heading',{name:'Wicklimpet',exact:true}).waitFor();
  await fresh.close();

  await banter.click();
  await page.waitForURL(banterURL);
  await story.locator('[data-story-node="combat/parish-candlewater"].story-current').waitFor();
  await story.locator('[data-story-node="scenes/candlewater"] a').first().waitFor();
  if (evidence) await page.screenshot({path:join(evidence,'banter-' + width + '.png')});
}

async function exercise(width,height) {
  const page = await browser.newPage({viewport:{width,height},hasTouch:width < 500});
  const errors = [];
  page.on('pageerror',error => errors.push(error.message));
  const {request,pushes,deploy} = await dialogueGitHubFixture({autoDeploy:false});
  const fulfill = async route => {
    const source = route.request();
    const response = await request(source.url(),{method:source.method(),body:source.postData(),
      headers:{Authorization:source.headers().authorization}});
    await route.fulfill({status:response.status,body:Buffer.from(await response.arrayBuffer()),
      headers:{'Access-Control-Allow-Origin':'*','Content-Type':response.headers.get('content-type') ?? 'text/plain'}});
  };
  await page.route('https://api.github.com/**',fulfill);
  await page.route('https://bit-rot.github.io/hell-prom/**',fulfill);
  await page.addInitScript(({oldVault,old}) => {
    if (!localStorage.getItem('studio-browser-initialized')) {
      localStorage.setItem('studio-browser-initialized','1');
      localStorage.setItem('hell-prom.dialogue-studio.github-token.1',oldVault);
      localStorage.setItem('hell-prom.dialogue-studio.draft.1',JSON.stringify(old));
    }
  },{oldVault,old});
  const editor = page.locator('#editor-content');
  const nav = page.getByRole('navigation',{name:'Game data sections'});
  const section = name => nav.getByRole('link',{name,exact:true}).click();
  const record = async (name,query = name) => {
    await page.getByLabel('Search records').fill(query);
    await page.locator('#library-items').getByRole('link',{name:new RegExp('^' + name)}).first().click();
  };
  const field = name => editor.getByLabel(name,{exact:true});
  await page.goto(new URL('editor.html',base).href);
  await page.getByRole('heading',{name:'Game Data Studio',exact:true}).waitFor();
  await page.getByText('1 draft item saved',{exact:true}).waitFor();
  await page.locator('#import-edits').setInputFiles({
    name:'old-dialogue-export.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(old)),
  });
  await page.getByRole('link',{name:'Combat Banter',exact:true}).click();
  assert.deepEqual(await page.locator('#library-items :is(h3,h4)').allTextContents(),[
    'Act 1','Normal','Hard','Elite','Boss','Event',
    'Act 2','Normal','Hard','Elite','Boss','Event',
    'Act 3','Normal','Hard','Elite','Boss','Event',
  ]);
  await page.getByLabel('Search dialogue').fill('Candlewater');
  await page.locator('#library-items').getByRole('link',{name:/^Candlewater/}).click();
  assert.equal(await field('Brock banter line 1').inputValue(),'The flooded steps look slippery.');
  assert.equal(await page.evaluate(() => localStorage.getItem('hell-prom.dialogue-studio.draft.1')),null);
  await checkRoutes(page,editor,width,height);
  const brockLines = editor.locator('[data-banter-speaker="brock"]');
  await brockLines.getByRole('button',{name:'Add Brock banter line',exact:true}).click();
  await field('Brock banter line 4').fill('Watch the flood line.');
  assert.equal(await brockLines.locator('.combat-line').count(),4);
  const candiceLines = editor.locator('[data-banter-speaker="candice"]');
  for (const index of [3,2,1]) {
    await candiceLines.getByRole('button',{name:'Remove Candice banter line ' + index,exact:true}).click();
  }
  await candiceLines.getByText('No banter lines.',{exact:true}).waitFor();
  assert.equal(await candiceLines.locator('.combat-line').count(),0);

  await section('Enemies');
  await record('Cleft Pen');
  const minion = field('Minion');
  assert.equal(await minion.getAttribute('aria-describedby'),null);
  assert.equal(await editor.getByText('Formation minions leave', {exact:false}).count(),0);
  assert.equal(await minion.isChecked(),true);
  assert.equal(await field('Leader').count(),0);
  assert.equal(await field('Next phase').count(),0);
  await minion.uncheck();
  assert.equal(await minion.isChecked(),false);
  await minion.check();
  assert.equal(await minion.isChecked(),true);
  await record('Vestry Bell');
  assert.equal(await field('Minimum HP').inputValue(),'73');
  assert.equal(await field('Maximum HP').inputValue(),'79');
  await editor.getByRole('button',{name:'Catch on the Beam',exact:true}).waitFor();
  await record('Wicklimpet');
  await editor.getByRole('button',{name:'Disable',exact:true}).click();
  await page.locator('#library-items').getByRole('link',{name:'Wicklimpet Disabled',exact:true}).waitFor();
  await page.locator('#draft-error').getByText('active record references disabled enemy',{exact:false}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Publish live',exact:true}).isDisabled(),true);
  await editor.getByRole('button',{name:'Enable',exact:true}).click();
  const upload = field('Upload portrait');
  assert.equal(await upload.getAttribute('accept'),'image/*');
  assert.equal(await editor.getByRole('combobox',{name:'Portrait',exact:true}).count(),0);
  const portrait = editor.locator('.studio-portrait');
  const originalPortrait = await portrait.getAttribute('src');
  await upload.setInputFiles({name:'broken.png',mimeType:'image/png',buffer:Buffer.from('not an image')});
  await editor.getByRole('status').getByText('This file could not be opened as an image.',{exact:false}).waitFor();
  assert.equal(await portrait.getAttribute('src'),originalPortrait);
  await upload.setInputFiles({name:'Wide Portrait.svg',mimeType:'image/svg+xml',buffer:Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="1300" height="260"><rect width="1300" height="260" fill="#a43"/></svg>',
  )});
  await editor.locator('.studio-portrait[src^="data:image/webp;base64,"]').waitFor();
  assert.equal(await portrait.evaluate(async image => { await image.decode(); return image.naturalWidth; }),1024);
  const draftPortrait = await portrait.getAttribute('src');
  const pendingDownload = page.waitForEvent('download');
  await page.getByRole('button',{name:'Export edits',exact:true}).click();
  const exported = JSON.parse(await readFile(await (await pendingDownload).path(),'utf8'));
  const {portrait:portraitPath} = exported.records.find(({id}) => id === 'parish-wicklimpet').after;
  assert.match(portraitPath,/^assets\/enemy-portraits\/[a-f0-9]{64}\.webp$/);
  assert.equal(exported.portraits[portraitPath],draftPortrait.split(',')[1]);
  if (width >= 500) {
    const imported = await browser.newPage();
    await imported.goto(page.url());
    await imported.locator('#import-edits').setInputFiles({
      name:'portrait-draft.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(exported)),
    });
    const importedPortrait = imported.locator('.studio-portrait[src^="data:image/webp;base64,"]');
    await importedPortrait.waitFor();
    assert.equal(await importedPortrait.getAttribute('src'),draftPortrait);
    await imported.close();
  }
  const starting = editor.locator('.starting-effects');
  const plus = starting.getByRole('button',{name:'Add starting effect',exact:true});
  const types = starting.getByRole('group',{name:'Starting effect type',exact:true});
  assert.equal(await starting.locator('.starting-effect').count(),0);
  assert.equal(await plus.innerText(),'+');
  await plus.click();
  assert.equal(await starting.locator('.starting-effect').count(),0);
  await types.getByRole('button',{name:'Buff',exact:true}).click();
  const buffPicker = starting.getByRole('combobox',{name:'Buff',exact:true});
  await buffPicker.selectOption('thorns');
  await starting.getByText('Deals damage back when hit by an attack.',{exact:true}).waitFor();
  await buffPicker.selectOption('ritual');
  await starting.getByText('Gains Strength at the end of its turn.',{exact:true}).waitFor();
  await buffPicker.selectOption('thorns');
  const removeThorns = starting.getByRole('button',{name:'Remove Thorns',exact:true});
  assert.equal(await removeThorns.innerText(),'×');
  await removeThorns.click();
  assert.equal(await starting.locator('.starting-effect').count(),0);
  await plus.click();
  await types.getByRole('button',{name:'Debuff',exact:true}).click();
  await starting.getByRole('combobox',{name:'Debuff',exact:true}).selectOption('vulnerable');
  await starting.getByText('This enemy takes 50% more damage from attacks.',{exact:true}).waitFor();
  await starting.getByRole('spinbutton',{name:'Stacks',exact:true}).fill('2');
  if (evidence) {
    await starting.scrollIntoViewIfNeeded();
    await page.screenshot({path:join(evidence,'starting-effects-' + width + '.png')});
  }
  await editMoves(page,editor,width);
  await field('Display name').fill('Studio Wicklimpet');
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
  await page.locator('#create-scene').getByLabel('Display name').fill('Studio Browser Encounter');
  await page.getByRole('button',{name:'Create',exact:true}).click();
  assert.equal(new URL(page.url()).searchParams.get('record'),'studio-browser-encounter');
  await field('Display name').fill('Studio Foundry');
  const formation = editor.locator('.formation-slots');
  const addSlot = formation.getByRole('button',{name:'Add formation slot',exact:true});
  const picker = formation.getByRole('dialog',{name:'Choose an enemy'});
  const rows = formation.locator('.formation-slot');
  const order = () => rows.evaluateAll(cards => cards.map(card => card.dataset.enemyId));
  const selectEnemy = async name => {
    await picker.getByLabel('Search enemies').fill(name);
    await picker.getByRole('button',{name,exact:true}).click();
  };
  await addSlot.click();
  await picker.getByLabel('Search enemies').fill('does not exist');
  await picker.getByText('No enemies match this search.').waitFor();
  await picker.getByRole('button',{name:'Cancel',exact:true}).click();
  assert.equal(await rows.count(),0);
  await addSlot.click();
  await selectEnemy('Studio Wicklimpet');
  await addSlot.click();
  await selectEnemy('Weir Hare');
  assert.equal(await formation.getByRole('combobox').count(),0);
  assert.deepEqual(await order(),['parish-wicklimpet','parish-weirhare']);
  await rows.first().getByRole('button',{name:'Change Studio Wicklimpet in formation slot 1',exact:true}).click();
  await selectEnemy('Weir Hare');
  assert.deepEqual(await order(),['parish-weirhare','parish-weirhare']);
  await rows.first().getByRole('button',{name:'Change Weir Hare in formation slot 1',exact:true}).click();
  await selectEnemy('Studio Wicklimpet');
  assert.deepEqual(await order(),['parish-wicklimpet','parish-weirhare']);
  assert.equal(await rows.first().locator('.formation-image').getAttribute('src'),draftPortrait);
  await rows.first().locator('.formation-image').waitFor();
  await page.waitForFunction(() => [...document.querySelectorAll('.formation-slot img')]
    .every(image => image.complete && image.naturalWidth > 0));
  const firstBox = await rows.first().boundingBox();
  const secondBox = await rows.nth(1).boundingBox();
  assert.equal(firstBox.y,secondBox.y);
  assert.ok(secondBox.x > firstBox.x);
  const handle = index => formation.getByRole('button',{name:'Drag formation slot ' + index,exact:true});
  await dragBefore(page,handle(2),rows.first(),async () => {
    await page.locator('.beat-drag-preview').getByText('Weir Hare',{exact:true}).waitFor();
    await rows.first().locator('.beat-drop-guide').waitFor();
    if (evidence) await page.screenshot({path:join(evidence,'formation-drag-' + width + '.png')});
  },true);
  assert.deepEqual(await order(),['parish-weirhare','parish-wicklimpet']);
  await handle(1).press('ArrowRight');
  assert.deepEqual(await order(),['parish-wicklimpet','parish-weirhare']);
  await handle(2).press('ArrowLeft');
  assert.deepEqual(await order(),['parish-weirhare','parish-wicklimpet']);
  await addSlot.click();
  await selectEnemy('Weir Hare');
  await addSlot.click();
  await selectEnemy('Studio Wicklimpet');
  assert.equal(await addSlot.isDisabled(),true);
  assert.equal(await rows.count(),4);
  if (width < 500) {
    assert.ok(await formation.locator('.formation-order').evaluate(rail => rail.scrollWidth > rail.clientWidth));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await formation.getByRole('button',{name:'Remove formation slot 4',exact:true}).click();
  const removeSlot = formation.getByRole('button',{name:'Remove formation slot 3',exact:true});
  assert.equal(await removeSlot.innerText(),'×');
  await removeSlot.click();
  assert.equal(await rows.count(),2);
  const enemyPage = formation.getByRole('link',{name:'Go to Studio Wicklimpet page',exact:true});
  assert.equal(await enemyPage.getAttribute('href'),'?section=enemies&record=parish-wicklimpet');

  const conditions = editor.locator('#encounter-conditions');
  await conditions.getByRole('button',{name:'Add condition',exact:true}).click();
  await conditions.getByRole('group',{name:'Condition type',exact:true})
    .getByRole('button',{name:'Run tag',exact:true}).click();
  await conditions.getByLabel('Tag',{exact:true}).fill('studio-furnace-open');
  const victoryTags = editor.locator('.victory-tags');
  await victoryTags.getByRole('button',{name:'Add victory tag',exact:true}).click();
  await field('Run tag 1').fill('studio-defeated-the-warden');
  await editor.getByRole('link',{name:'Combat Banter',exact:true}).click();
  await editor.getByRole('button',{name:'Enable banter'}).waitFor();
  assert.equal(await editor.getByRole('heading',{name:'Studio Foundry'}).count(),1);
  await editor.getByRole('button',{name:'Enable banter'}).click();
  assert.equal(await editor.getByText('No banter lines.',{exact:true}).count(),5);
  await editor.getByRole('button',{name:'Disable banter'}).click();
  await editor.locator('[data-story-node="encounters/studio-browser-encounter"]')
    .getByRole('link',{name:'Studio Foundry',exact:true}).click();
  await enemyPage.click();
  assert.equal(await field('Minimum HP').inputValue(),'21');

  await section('Characters');
  await record('Brock');
  await field('Archetype').fill('Studio Guardian');
  await section('Cards, relics & statuses');
  await record('Strike','strike');
  await field('Rules text').fill('Studio strike rules.');
  assert.equal(await editor.getByRole('button',{name:'Add socket',exact:true}).innerText(),'+');
  await record('Chemical X');
  await field('Description').fill('Studio relic description.');
  await record('Frozen');
  await field('Description').fill('Studio status description.');
  await section('Events');
  assert.equal(await page.locator('#library-items').getByRole('link',{name:'Campaign',exact:true}).count(),0);
  await record('The Toll Furnace');
  await field('Event text').fill('Studio event text.');
  assert.equal(await editor.getByRole('button',{name:'Add choice',exact:true}).innerText(),'+');
  const firstChoice = editor.locator('.choice-tags-0');
  await firstChoice.getByRole('button',{name:'Add choice tag',exact:true}).click();
  await firstChoice.getByLabel('Run tag 1',{exact:true}).fill('studio-furnace-open');
  const story = editor.locator('#story-links');
  await story.getByText('Can appear later',{exact:true}).waitFor();
  await story.getByRole('link',{name:'Studio Foundry',exact:true}).click();
  await page.waitForURL(/section=encounters/);
  await story.getByRole('link',{name:'The Toll Furnace',exact:true}).waitFor();
  await page.goBack();
  await page.waitForURL(/section=events/);
  const eventAvailability = editor.locator('#event-conditions');
  await eventAvailability.getByRole('button',{name:'Add condition',exact:true}).click();
  await eventAvailability.getByRole('group',{name:'Condition type',exact:true})
    .getByRole('button',{name:'Run tag absent',exact:true}).click();
  await eventAvailability.getByLabel('Tag',{exact:true}).fill('studio-defeated-the-warden');
  await story.getByText('Blocked when tag is present',{exact:true}).waitFor();
  if (evidence) await story.screenshot({path:join(evidence,'story-links-' + width + '.png')});
  await section('Game Settings');
  await record('Campaign');
  await page.waitForURL(/section=game-settings&record=campaign/);
  await field('Base HP').fill('49');

  await page.goto(new URL('editor.html?section=balance&record=campaign',base).href);
  await page.waitForURL(/section=game-settings&record=campaign/);
  assert.equal(await field('Base HP').inputValue(),'49');
  await page.reload();
  await page.getByText('9 draft items saved',{exact:true}).waitFor();
  const campaignURL = page.url();
  await page.goto(new URL('editor.html?section=combat-banter&record=parish-candlewater',base).href);
  assert.equal(await field('Brock banter line 4').inputValue(),'Watch the flood line.');
  assert.equal(await candiceLines.locator('.combat-line').count(),0);
  await page.goto(campaignURL);
  await section('Encounters');
  await record('Studio Foundry');
  assert.equal(await field('Run tag 1').inputValue(),'studio-defeated-the-warden');
  assert.equal(await conditions.getByLabel('Tag',{exact:true}).inputValue(),'studio-furnace-open');
  assert.deepEqual(await order(),['parish-weirhare','parish-wicklimpet']);
  await section('Enemies');
  await record('Studio Wicklimpet','wicklimpet');
  assert.equal(await portrait.getAttribute('src'),draftPortrait);
  assert.deepEqual(await editor.locator('.enemy-move').evaluateAll(cards => cards.map(card => card.dataset.beatId)),
    ['seal-the-wax','drag-the-rim','peel-and-gouge']);
  assert.equal(await editor.locator('.enemy-move [aria-expanded=true]').count(),0);
  assert.equal(await starting.getByRole('combobox',{name:'Debuff',exact:true}).inputValue(),'vulnerable');
  assert.equal(await starting.getByRole('spinbutton',{name:'Stacks',exact:true}).inputValue(),'2');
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
  assert.equal(await publish.getByLabel('GitHub access token').inputValue(),'');
  assert.equal(await publish.getByRole('button',{name:'Unlock token',exact:true}).count(),0);
  await publish.getByLabel('GitHub access token').fill(token);
  await publish.getByRole('button',{name:'Connect GitHub',exact:true}).click();
  await publish.getByText('Connected as hell-prom-test').waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem('hell-prom.dialogue-studio.github-token.1')),oldVault);
  await publish.getByRole('button',{name:'Publish to GitHub'}).click();
  await publish.getByText('Committed to main. Checking GitHub Pages…',{exact:true}).waitFor();
  assert.equal(await publish.getByText('Live on GitHub Pages.',{exact:true}).isVisible(),false);
  assert.ok(await page.evaluate(() => localStorage.getItem('hell-prom.game-data-studio.draft.2')));
  assert.equal(pushes.length,1);
  assert.deepEqual(pushes[0].fileChanges.additions.map(file => file.path).sort(),[
    portraitPath,'content/combat-dialogue/parish.yml','content/enemies.json','content/game-data.json',
    'content/studio-assets.json','dialogue-scenes.mjs','eldritch-catalogue.mjs','game-data.mjs',
  ]);
  assert.equal(pushes[0].fileChanges.additions.find(file => file.path === portraitPath).contents,exported.portraits[portraitPath]);
  await page.reload();
  await page.getByRole('button',{name:'GitHub',exact:true}).click();
  assert.equal(await publish.getByLabel('GitHub access token').inputValue(),'');
  deploy();
  await publish.getByText('Live on GitHub Pages.',{exact:true}).waitFor();
  await publish.getByRole('button',{name:'Remove previously saved token',exact:true}).click();
  assert.equal(await page.evaluate(() => localStorage.getItem('hell-prom.dialogue-studio.github-token.1')),null);
  assert.equal(await page.evaluate(() => localStorage.getItem('hell-prom.game-data-studio.draft.2')),null);
  if (evidence) await page.screenshot({path:join(evidence,'published-' + width + '.png')});
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('Game Data Studio cross-section workflow passed at ' + width + ' × ' + height + '.');
}

async function exerciseStoryGraph(width) {
  const page = await browser.newPage({viewport:{width,height:860}});
  const changes = [
    ['source','Gather the Clues',[],['clue']],
    ['left','Ask the Ferryman',['clue'],['ferry']],
    ['right','Search the Wharf',['clue'],['wharf']],
    ['join','Find the Courier',['ferry','wharf'],['found']],
    ['payoff','Return the Letter',['found'],[]],
  ].map(([id,name,requires,grantRunTags]) => ({
    section:'events',id:'graph-' + id,before:null,after:{
      name,act:1,text:name,when:requires.map(runTag => ({runTag})),
      options:[['Continue','','heal',{grantRunTags}]],
    },
  }));
  await page.addInitScript(records => {
    if (localStorage.getItem('hell-prom.game-data-studio.draft.2')) return;
    localStorage.setItem('hell-prom.game-data-studio.draft.2',JSON.stringify({version:2,records,scenes:[],combat:[]}));
  },changes);
  await page.goto(new URL('editor.html?section=events&record=graph-source',base).href);
  const story = page.locator('#story-links');
  const rowNames = () => story.locator('.story-row').evaluateAll(rows => rows.map(row =>
    [...row.querySelectorAll('[data-story-node]')].map(node => node.dataset.storyNode)));
  const classes = ['source','left','right','join'].map(id => 'events/graph-' + id);
  await story.getByRole('link',{name:'Find the Courier',exact:true}).waitFor();
  assert.deepEqual(await rowNames(),[[classes[0]],classes.slice(1,3),[classes[3]]]);
  assert.equal(await story.locator('.story-viewport').evaluate(viewport => {
    const bounds = viewport.getBoundingClientRect();
    return [...viewport.querySelectorAll('.story-row:nth-of-type(2) .story-card')].every(card => {
      const box = card.getBoundingClientRect();
      return box.left >= bounds.left && box.right <= bounds.right;
    });
  }),true);
  const convergence = story.locator('[data-story-node="events/graph-join"]');
  assert.equal(await convergence.locator('.story-reason').count(),2);
  assert.equal(await convergence.getAttribute('data-story-kind'),'event');
  assert.equal(await convergence.locator('.story-icon').textContent(),'❓');
  await page.waitForFunction(() => {
    const canvas = document.querySelector('.story-lines');
    return canvas && canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
      .some((value,index) => index % 4 === 3 && value > 0);
  });
  await story.getByRole('button',{name:'Show more steps',exact:true}).click();
  await story.getByRole('link',{name:'Return the Letter',exact:true}).waitFor();
  assert.equal(await story.locator('.story-row').count(),4);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),true);
  if (evidence) await story.screenshot({path:join(evidence,'branching-story-' + width + '.png')});
  await convergence.getByRole('link',{name:'Find the Courier',exact:true}).click();
  await page.waitForURL(/record=graph-join/);
  await story.locator('[data-story-node="events/graph-join"].story-current').waitFor();
  await page.goBack();
  await story.locator('[data-story-node="events/graph-source"].story-current').waitFor();
  await page.close();
}

try {
  await exerciseStoryGraph(1440);
  await exerciseStoryGraph(390);
  await exercise(1440,950);
  await exercise(390,844);
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
