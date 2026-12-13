import assert from 'node:assert/strict';
import {mkdir, readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {openHarness} from '../tools/browser-harness.mjs';

const {browser, server, base} = await openHarness();
const live = process.env.EDITOR_URL;
const evidence = process.env.EDITOR_EVIDENCE;
if (evidence) await mkdir(evidence, {recursive:true});
try {
  for (const [width, height] of [[1536,900], [390,844]]) {
    const page = await browser.newPage({viewport:{width,height}, hasTouch:width < 500, acceptDownloads:true});
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => {
      if (response.status() >= 400) errors.push(response.status() + ' ' + response.url());
    });
    await page.goto(new URL('dialogue-editor.html', live ?? base).href);
    const editor = page.locator('#editor-content');
    const preview = page.locator('#playback');
    const search = page.getByLabel('Search dialogue');
    const expanded = () => editor.locator('.beat-toggle[aria-expanded="true"]').count();
    const openBeat = async id => {
      const control = editor.locator('[data-beat-id="' + id + '"] .beat-toggle');
      if (await control.getAttribute('aria-expanded') === 'false') await control.click();
    };
    await preview.getByText('The gym was here', {exact:false}).waitFor();
    assert.equal(await expanded(),0);

    await openBeat('dress-code');
    const variants = editor.locator('[data-beat-id="dress-code"] .beat-fields');
    assert.equal(await variants.locator('.order-controls').count(),0);
    assert.equal(await variants.getByRole('button',{name:'Remove formalwear',exact:true}).innerText(),'×');

    await search.fill('east exit');
    await page.getByRole('button',{name:/^East exit/}).click();
    assert.deepEqual(await page.locator('#library-items h3').allTextContents(),['Campsite']);
    assert.equal(await editor.getByLabel('Trigger').isEnabled(),true);
    await page.getByRole('button',{name:'Run preview',exact:true}).click();
    await page.locator('#scene-order [data-winner]').getByText('Lantern and tape',{exact:false}).waitFor();
    await page.getByLabel('Run tags',{exact:true}).fill('scene-completed:camp-lantern-and-tape');
    await page.getByRole('button',{name:'Run preview',exact:true}).click();
    await page.locator('#scene-order [data-winner]').getByText('East exit',{exact:false}).waitFor();

    await page.getByRole('button',{name:'New scene',exact:true}).click();
    await page.getByLabel('Scene ID').fill('studio-test-campsite');
    await page.getByRole('button',{name:'Create',exact:true}).click();
    assert.equal(await expanded(),0);
    await openBeat('line-1');
    await editor.getByLabel('Text',{exact:true}).fill('I found the spare key.');
    await editor.getByRole('button',{name:'Add condition',exact:true}).click();
    await editor.getByLabel('Tag',{exact:true}).fill('studio-found-the-key');
    await editor.getByRole('button',{name:'Add condition',exact:true}).click();
    await editor.getByRole('combobox',{name:'Condition',exact:true}).last().selectOption('notPermanentTag');
    await editor.getByLabel('Tag',{exact:true}).last().fill('studio-key-recorded');
    await editor.getByRole('button',{name:'Play once per run',exact:true}).click();
    assert.equal(await editor.getByRole('combobox',{name:'Condition',exact:true}).last().inputValue(),'notRunTag');
    await page.getByLabel('Run tags',{exact:true}).fill('studio-found-the-key, studio-key-recorded');
    await page.getByRole('button',{name:'Run preview',exact:true}).click();
    await preview.getByText('I found the spare key.',{exact:true}).waitFor();
    await page.getByLabel('Permanent tags',{exact:true}).fill('studio-key-recorded');
    await page.getByRole('button',{name:'Run preview',exact:true}).click();
    await page.locator('#scene-order [data-winner]').getByText('Lantern and tape',{exact:false}).waitFor();
    await page.getByLabel('Permanent tags',{exact:true}).clear();
    await page.getByLabel('Run tags',{exact:true}).fill('studio-found-the-key, scene-completed:studio-test-campsite');
    await page.getByRole('button',{name:'Run preview',exact:true}).click();
    await page.locator('#scene-order [data-winner]').getByText('Lantern and tape',{exact:false}).waitFor();

    const beats = editor.locator('.beat-list');
    const adder = editor.locator('.beat-list + .beat-adder');
    const addBeat = adder.getByRole('button',{name:'Add beat',exact:true});
    assert.equal(await addBeat.innerText(),'+');
    assert.equal(await beats.locator('.beat-toggle[aria-expanded="true"]').count(),1);
    await addBeat.click();
    await adder.getByRole('button',{name:'Narration',exact:true}).click();
    const nextBeat = beats.locator('[data-beat-id="narration-1"]');
    assert.equal(await nextBeat.locator('.beat-toggle').getAttribute('aria-expanded'),'false');
    assert.equal(await expanded(),1);
    await openBeat('narration-1');
    await nextBeat.getByLabel('Text',{exact:true}).fill('The door is open.');
    assert.equal(await beats.locator('[data-beat-id]').last().getAttribute('data-beat-id'),'narration-1');
    const firstBeat = beats.locator('[data-beat-id="line-1"]');
    const lineToggle = firstBeat.getByRole('button',{name:'Dialogue line · line-1',exact:true});
    await lineToggle.click();
    assert.equal(await lineToggle.getAttribute('aria-expanded'),'true');
    assert.equal(await firstBeat.getByLabel('Text',{exact:true}).inputValue(),'I found the spare key.');
    assert.equal(await firstBeat.locator('.beat-header .order-controls').count(),0);
    assert.equal(await nextBeat.getByRole('button',{name:'Narration · narration-1',exact:true})
      .getAttribute('aria-expanded'),'false');
    assert.equal(await nextBeat.getByLabel('Text',{exact:true}).count(),0);
    assert.match(await nextBeat.locator('.beat-summary').innerText(),/The door is open/);
    const grab = nextBeat.getByRole('button',{name:'Drag beat narration-1'});
    await nextBeat.scrollIntoViewIfNeeded();
    await firstBeat.scrollIntoViewIfNeeded();
    const source = await grab.boundingBox();
    const target = await firstBeat.boundingBox();
    const x = Math.round(source.x + source.width / 2);
    const y = Math.round(source.y + source.height / 2);
    const destination = Math.round(target.y + target.height / 4);
    const dragPreview = page.locator('.beat-drag-preview');
    const dropGuide = firstBeat.locator('.beat-drop-guide');
    const checkDrag = async () => {
      await dragPreview.getByText('The door is open.',{exact:true}).waitFor();
      await dropGuide.waitFor();
      assert.equal(await dragPreview.getAttribute('aria-hidden'),'true');
      assert.ok(await nextBeat.getAttribute('data-beat-dragging') !== null);
      assert.equal(await dragPreview.evaluate(node => getComputedStyle(node).pointerEvents),'none');
      if (evidence) await page.screenshot({path:join(evidence,'beat-drag-' + width + '.png')});
    };
    if (width < 500) {
      const client = await page.context().newCDPSession(page);
      await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
      await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:destination}]});
      await checkDrag();
      await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await client.detach();
    } else {
      await page.mouse.move(x,y);
      await page.mouse.down();
      await page.mouse.move(x,destination,{steps:5});
      await checkDrag();
      await page.mouse.up();
    }
    assert.equal(await dragPreview.count(),0);
    assert.equal(await dropGuide.count(),0);
    assert.match(await nextBeat.getAttribute('class'),/beat-just-dropped/);
    const order = () => editor.locator('[data-beat-id]').evaluateAll(cards => cards.map(card => card.dataset.beatId));
    assert.deepEqual(await order(),['mark-scene-seen','narration-1','line-1']);
    assert.equal(await lineToggle.getAttribute('aria-expanded'),'true');
    await page.getByRole('button',{name:'Preview selected scene',exact:true}).click();
    await preview.getByText('The door is open.',{exact:true}).waitFor();
    await page.reload();
    await search.fill('studio test campsite');
    await page.locator('#library-items').getByRole('button',{name:/^Studio test campsite/}).click();
    assert.deepEqual(await order(),['mark-scene-seen','narration-1','line-1']);
    assert.equal(await expanded(),0);
    await nextBeat.getByRole('button',{name:'Drag beat narration-1'}).press('ArrowDown');
    assert.deepEqual(await order(),['mark-scene-seen','line-1','narration-1']);
    assert.equal(await expanded(),0);
    await openBeat('narration-1');
    const removeBeat = nextBeat.getByRole('button',{name:'Remove narration-1',exact:true});
    assert.equal(await removeBeat.innerText(),'×');
    await removeBeat.click();
    assert.deepEqual(await order(),['mark-scene-seen','line-1']);
    assert.equal(await expanded(),0);
    await addBeat.click();
    await adder.getByRole('button',{name:'Narration',exact:true}).click();
    assert.deepEqual(await order(),['mark-scene-seen','line-1','narration-1']);
    assert.equal(await expanded(),0);
    page.once('dialog',dialog => dialog.accept());
    await editor.getByRole('button',{name:'Discard new scene',exact:true}).click();
    await page.getByLabel('Run tags',{exact:true}).clear();
    await search.fill('run opening');
    await page.locator('#library-items').getByRole('button',{name:/^Run opening/}).click();

    const add = async (id, body, tag) => {
      await page.getByRole('button', {name:'New scene', exact:true}).click();
      await page.getByLabel('Scene ID').fill(id);
      await page.getByRole('button', {name:'Create', exact:true}).click();
      await editor.getByLabel('Trigger').selectOption('victory');
      await openBeat('line-1');
      await editor.getByLabel('Text', {exact:true}).fill(body);
      await editor.getByRole('button', {name:'Add condition', exact:true}).click();
      await editor.getByLabel('Tag', {exact:true}).fill(tag);
      await page.getByRole('button', {name:'Run preview', exact:true}).click();
    };
    await add('studio-test-general', 'We made it home.', 'won-this-run');
    await add('studio-test-event', 'We brought the cloth back too.', 'event-completed:parish-recover-the-cloth');
    await preview.getByText('We made it home.', {exact:true}).waitFor();
    await page.getByLabel('Completed ? event').selectOption('parish-recover-the-cloth');
    await page.getByRole('button', {name:'Run preview', exact:true}).click();
    await preview.getByText('We brought the cloth back too.', {exact:true}).waitFor();
    assert.match(await page.locator('#scene-order [data-winner]').innerText(), /20 · Selected/);
    await page.getByRole('button', {name:'Lower studio-test-event', exact:true}).click();
    await preview.getByText('We made it home.', {exact:true}).waitFor();
    await page.getByRole('button', {name:'Preview selected scene', exact:true}).click();
    await preview.getByText('We brought the cloth back too.', {exact:true}).waitFor();

    await search.fill('lantern and tape');
    await page.locator('#library-items').getByRole('button',{name:/^Lantern and tape/}).click();
    await openBeat('rattle');
    const rattle = editor.locator('[data-beat-id="rattle"] .cue-list');
    assert.equal(await rattle.first().locator('[data-cue]').count(),0);
    assert.equal(await rattle.last().locator('[data-cue]').count(),4);
    assert.equal(await rattle.last().locator('[data-cue="expression:riley"]').getByRole('combobox',{name:'Expression',exact:true}).inputValue(),'surprised');
    assert.equal(await rattle.last().getByLabel('Pause in milliseconds').inputValue(),'280');
    const rattleFields = editor.locator('[data-beat-id="rattle"] .beat-fields');
    assert.equal(await rattleFields.locator('.order-controls').count(),0);
    assert.equal(await rattleFields.locator('.segment-header').getByRole('button',{name:'Remove segment 2'}).innerText(),'×');

    await search.fill('east exit');
    await page.getByRole('button', {name:/^East exit/}).click();
    await openBeat('count-me');
    await editor.getByLabel('Text', {exact:true}).first().fill('Give me somebody to trade watch with.');
    const cues = editor.locator('[data-beat-id="count-me"] .cue-list');
    const cue = key => cues.locator('[data-cue="' + key + '"]');
    async function addCue(type) {
      await cues.locator('summary').click();
      await cues.getByRole('button',{name:type,exact:true}).click();
    }
    assert.equal(await cues.locator('[data-cue]').count(),0);
    await addCue('Change expression');
    await cue('expression:brock').getByRole('combobox',{name:'Character',exact:true}).selectOption('candice');
    await cue('expression:candice').getByRole('combobox',{name:'Expression',exact:true}).selectOption('happy');
    await addCue('Change expression');
    await cue('expression:brock').getByRole('combobox',{name:'Expression',exact:true}).selectOption('angry');
    await addCue('Sound');
    assert.equal(await cue('sound').getByRole('combobox',{name:'Sound',exact:true}).inputValue(),'lantern-rattle');
    await addCue('Focus');
    await cue('focus').getByRole('combobox',{name:'Focus',exact:true}).selectOption('');
    await addCue('Pause');
    await cue('pause').getByLabel('Pause in milliseconds').fill('320');
    assert.equal(await cues.locator('[data-cue]').count(),5);
    const removeSound = cue('sound').getByRole('button',{name:'Remove sound',exact:true});
    assert.equal(await removeSound.innerText(),'×');
    await removeSound.click();
    assert.equal(await cue('sound').count(),0);
    await addCue('Sound');
    await editor.getByRole('button',{name:'Add segment',exact:true}).click();
    const removeSegment = editor.locator('.segment-header').getByRole('button',{name:'Remove segment 2',exact:true});
    assert.equal(await removeSegment.innerText(),'×');
    await removeSegment.click();
    assert.equal(await editor.getByLabel('Text',{exact:true}).inputValue(),'Give me somebody to trade watch with.');
    if (evidence) await cues.screenshot({path:join(evidence,'cues-' + width + '.png')});
    await page.getByRole('button', {name:'Preview selected scene', exact:true}).click();
    await preview.getByText('Give me somebody to trade watch with.', {exact:true}).waitFor();
    if (evidence) await page.screenshot({path:join(evidence, 'studio-' + width + '.png'), fullPage:true});

    await page.getByRole('button', {name:'Combat remarks', exact:true}).click();
    await search.fill('Candlewater');
    await page.getByRole('button', {name:/^Candlewater/}).click();
    await editor.getByLabel('Brock remark 1', {exact:true}).fill('Stay on the high stones.');
    const downloadReady = page.waitForEvent('download');
    await page.getByRole('button', {name:'Export edits', exact:true}).click();
    const download = await downloadReady;
    const data = JSON.parse(await readFile(await download.path(), 'utf8'));
    assert.equal(data.scenes.length, 3);
    assert.equal(data.combat.length, 1);
    const edited = data.scenes.find(change => change.after.id === 'camp-east-exit').after;
    const segment = edited.beats.find(beat => beat.id === 'count-me').segments[0];
    assert.deepEqual(segment.expressions,{candice:'happy',brock:'angry'});
    assert.equal(segment.sound,'lantern-rattle');
    assert.equal(segment.focus,null);
    assert.equal(segment.pause,320);
    assert.equal(data.scenes.find(change => change.after.id === 'studio-test-general').after.priority, 20);
    if (evidence) await download.saveAs(join(evidence, 'studio-edits-' + width + '.json'));

    await page.reload();
    await search.fill('east exit');
    await page.getByRole('button', {name:/^East exit/}).click();
    assert.equal(await expanded(),0);
    await openBeat('count-me');
    assert.equal(await editor.getByLabel('Text', {exact:true}).first().inputValue(), 'Give me somebody to trade watch with.');
    assert.equal(await cue('pause').getByLabel('Pause in milliseconds').inputValue(),'320');
    assert.equal(await cue('expression:candice').getByRole('combobox',{name:'Expression',exact:true}).inputValue(),'happy');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.evaluate(() => localStorage.removeItem('hell-prom.game-data-studio.draft.2'));
    await page.reload();
    await page.getByRole('status').filter({hasText:'Published catalogue'}).waitFor();
    await page.locator('#import-edits').setInputFiles({
      name:'hell-prom-dialogue-edits.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(data)),
    });
    await page.getByRole('status').filter({hasText:'4 draft items saved'}).waitFor();
    await search.fill('studio test general');
    await page.getByRole('button', {name:/^Studio test general/}).click();
    assert.equal(await editor.getByLabel('Priority').inputValue(), '20');
    assert.deepEqual(errors, []);
    await page.close();
    console.log('Dialogue Studio passed at ' + width + ' × ' + height + (live ? ' on GitHub Pages.' : ' in local Chromium.'));
  }
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
