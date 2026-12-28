import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {Game, seededRandom} from '../game.mjs';
import {encodeProfile, encodeRun, PROFILE_KEY, RUN_KEY} from '../run-storage.mjs';
import {glyph} from '../experiments/map-icons.mjs';
import {storageKeys} from '../experiments/storage.mjs';
import {action, activate, openHarness, phase, revealDialogueLine} from '../tools/browser-harness.mjs';

const {browser, server, base:local} = await openHarness();
const base = process.env.EXPERIMENTS_URL ?? local;
const out = process.env.EXPERIMENTS_EVIDENCE;
if (out) await mkdir(out, {recursive:true});
const capture = (page, name) => out ? page.screenshot({path:out + '/' + name + '.png'}) : undefined;
const failures = [];
const button = (page, name) => page.getByRole('button', {name, exact:true});
const link = (page, name) => page.getByRole('link', {name, exact:true});
async function newPage(width, height) {
  const page = await browser.newPage({viewport:{width, height}, hasTouch:width < 600, reducedMotion:'reduce'});
  page.setDefaultTimeout(12000);
  page.on('pageerror', error => failures.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400 && response.url().startsWith(base)) failures.push(response.status() + ' ' + response.url());
  });
  return page;
}
const read = (page, key) => page.evaluate(key => localStorage.getItem(key), key);
function currentRoom(page) { return page.locator('.location strong'); }
async function partyInCurrentRoom(page) {
  const room = await page.locator('.map-room.current').boundingBox();
  const token = await page.locator('.party-token').boundingBox();
  assert.ok(token && Math.abs(token.x + token.width / 2 - room.x - room.width / 2) < 1);
  assert.ok(Math.abs(token.y + token.height / 2 - room.y - room.height / 2) < 1);
}
async function okWidth(page) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'page must fit the viewport');
}

async function dialogueBeat(page, id) {
  await page.locator('#dialogue:not([hidden])[data-beat="' + id + '"]').waitFor();
  await revealDialogueLine(page);
}
async function roomScene(page, room, choice, painted = false) {
  const prefix = painted ? 'art-' : '';
  const {width, height} = page.viewportSize();
  const advance = () => activate(page, action(page, 'dialogue-advance'));
  const portraits = page.locator('.dialogue-portrait');
  const sizes = () => portraits.evaluateAll(images => images.map(image => {
    const {width, height} = image.getBoundingClientRect();
    return [image.dataset.character, width, height];
  }));
  await page.locator('#dialogue[data-scene="room-' + room + '"]:visible').waitFor();
  assert.ok(await page.locator('#game').evaluate(el => el.inert));
  assert.equal(await page.locator('.encounter').count(), 0);
  assert.equal(await page.locator('#dialogue').evaluate(el => getComputedStyle(el, '::before').animationName), 'none');
  const castSize = await sizes();
  if (painted) {
    const minimum = width === 1280 ? 375 : 130;
    assert.ok(castSize.every(([,w]) => w >= minimum), 'painted dialogue uses the larger portraits');
  }
  for (let i = 0; i < 4; i++) {
    await dialogueBeat(page, 'intro-' + i);
    assert.deepEqual(await sizes(), castSize);
    assert.equal(await page.locator('.dialogue-portrait.is-speaker').count(), 1);
    if (i === 2) {
      await portraits.evaluateAll(images => Promise.all(images.map(image => image.decode())));
      await page.evaluate(() => document.fonts.ready);
      const bubble = await page.locator('.dialogue-panel').boundingBox();
      const tail = await page.locator('.dialogue-frame path').evaluate(p => p.getBBox().y);
      assert.ok(tail < 0, 'speech tail points upward');
      for (const portrait of await portraits.all()) {
        const box = await portrait.boundingBox();
        assert.ok(box.y >= 0 && box.y + box.height * .35 < bubble.y + tail + 1);
        assert.ok(box.y + box.height <= height + 1);
      }
      await capture(page, prefix + room + '-intro-' + width);
    }
    if (i === 2) {
      if (width < 600) await page.touchscreen.tap(10, 12);
      else await page.mouse.click(10, 12);
    } else await advance();
  }
  await dialogueBeat(page, 'reward');
  assert.deepEqual(await sizes(), castSize, 'the prompt must keep the dialogue portrait dimensions');
  await page.mouse.click(10, 12);
  assert.equal(await portraits.count(), 3);
  assert.equal(await page.locator('.dialogue-choices button:visible').count(), ['library','science'].includes(room) ? 3 : 2);
  assert.equal(await page.locator('.dialogue-next').isVisible(), false);
  assert.equal(await page.locator('.dialogue-choices button:focus').count(), 1);
  if (room === 'science') {
    assert.ok(await action(page, 'dialogue-choose', 2).isDisabled());
    assert.match(await action(page, 'dialogue-choose', 2).innerText(), /Needs Talia/);
  }
  await okWidth(page);
  const modal = await page.locator('.dialogue-panel').boundingBox();
  if (painted) {
    assert.ok(modal.x >= 0 && modal.x + modal.width <= width);
    assert.ok(modal.y >= 0 && modal.y + modal.height <= height);
  } else {
    assert.ok(Math.abs(modal.x * 2 + modal.width - width) < 1 && Math.abs(modal.y * 2 + modal.height - height) < 1);
  }
  if (width === 1280) assert.equal(modal.width, 456);
  for (const portrait of await portraits.all()) {
    const {x,y,width:w,height:h} = await portrait.boundingBox();
    assert.ok(Math.abs(y + h - height) < 1);
    assert.ok(y > modal.y + modal.height || x + w * .7 < modal.x || x + w * .3 > modal.x + modal.width,
      'the decision should leave the party’s faces visible');
  }
  await capture(page, prefix + room + '-choices-' + width);
  await activate(page, action(page, 'dialogue-choose', choice));
  await dialogueBeat(page, 'response-' + choice + '-0');
  assert.deepEqual(await sizes(), castSize, 'the response must keep the same portrait dimensions');
  if (room === 'library') {
    await page.reload();
    await dialogueBeat(page, 'response-' + choice + '-0');
    assert.equal(await page.locator('.dialogue-choices button').count(), 0);
  }
  await advance();
  await dialogueBeat(page, 'response-' + choice + '-1');
  assert.deepEqual(await sizes(), castSize);
  await advance();
  if (painted) await page.locator('#dialogue').waitFor({state:'hidden'});
  else await currentRoom(page).waitFor();
  assert.equal(await page.locator('#dialogue').isVisible(), false);
  assert.equal(await page.locator('#game').evaluate(el => el.inert), false);
}

try {
  const desktop = await newPage(1280, 720);
  await desktop.goto(base + '?seed=experiment-isolation');
  await desktop.getByRole('heading', {name:'Main Menu'}).waitFor();
  await action(desktop, 'new-game').click();
  await desktop.getByRole('heading', {name:'Choose 2–5 characters'}).waitFor();
  assert.equal(await desktop.locator('input[data-character-id]').count(), 5);
  await action(desktop, 'main-menu', 'back').click();
  const activeRun = encodeRun(new Game(seededRandom('experiment-isolation'), ['max', 'felix', 'riley'], {}, []));
  const existingProfile = encodeProfile({maxHpBonus:5, permanentTags:['isolation-test']});
  await desktop.evaluate(entries => entries.forEach(([key, value]) => localStorage.setItem(key, value)),
    [[RUN_KEY,activeRun], [PROFILE_KEY,existingProfile]]);
  await desktop.reload();
  await button(desktop, 'Continue').waitFor();
  assert.equal(await button(desktop, 'Progression').isDisabled(), true);
  await link(desktop, 'Experiments').focus();
  await desktop.keyboard.press('Enter');
  await desktop.getByRole('heading', {name:'Experiments', exact:true}).waitFor();
  const passName = 'Interior 3D Asset Test';
  const exteriorName = 'Exterior 3D Asset Test';
  const catalogueNames = ['Challenge Dice', 'Chris Aesthetic Experiment 1', 'Chris Aesthetic Experiment 2 (horror)', 'Chris Mechanical Experiment 1 (deckbuilder)'];
  assert.deepEqual(await desktop.locator('.preset-card h2').allTextContents(), catalogueNames);
  for (const name of catalogueNames) {
    await button(desktop, 'Play ' + name).waitFor();
    await button(desktop, 'Tune ' + name).waitFor();
  }
  await capture(desktop, 'catalogue-1280');
  await desktop.goto(base + 'isometric.html?play=1');
  await desktop.locator('canvas[data-party="3"][data-rooms="1"][data-pitch="45.00"]').waitFor();
  assert.match(desktop.url(), /isometric\.html/);
  await capture(desktop, 'iso-start');
  const eastDoor = desktop.getByRole('button', {name:/East door from Main Lobby/});
  const doorPath = glyph('door').match(/<path d="([^"]+)"/)[1];
  assert.equal(await eastDoor.locator('path').getAttribute('d'), doorPath);
  await button(desktop, 'Scout a door').focus();
  await desktop.keyboard.press('Enter');
  await desktop.getByRole('button', {name:/Scout East door from Main Lobby/}).focus();
  await desktop.keyboard.press('Enter');
  await desktop.locator('canvas[data-rooms="2"]').waitFor();
  assert.equal(await desktop.getByRole('dialog').count(), 0);
  await desktop.locator('.room-tag').filter({hasText:'Hallway'}).waitFor();
  assert.equal(await desktop.locator('canvas').getAttribute('data-pitch'),'45.00');
  assert.equal(await desktop.locator('.map-door.e path').getAttribute('d'), doorPath);
  const frame = await desktop.locator('canvas').boundingBox();
  assert.equal(frame.width, 1280);
  assert.equal(frame.height, 720);
  assert.equal(await desktop.locator('.context').count(), 0);
  await eastDoor.focus();
  await desktop.keyboard.press('Enter');
  await currentRoom(desktop).filter({hasText:'Hallway'}).waitFor();
  assert.equal(await desktop.locator('.encounter').count(),0);
  assert.match(await currentRoom(desktop).innerText(), /Hallway/);
  const lost = desktop.locator('.feature-pin:not(.painted)[data-value="hall/lost"]');
  await lost.waitFor();
  assert.equal(await desktop.locator('.faces img[src^="./assets/party/"]').count(),3);
  assert.ok(await desktop.evaluate(() => !performance.getEntriesByType('resource').some(r => r.name.includes('/assets/isometric/'))));
  await capture(desktop, 'iso-hall');
  await lost.click();
  await button(desktop, 'Check the box').click();
  await lost.waitFor({state:'detached'});
  await desktop.reload();
  await currentRoom(desktop).waitFor();
  assert.match(await currentRoom(desktop).innerText(), /Hallway/);
  const snapshot = JSON.parse(await read(desktop, storageKeys.run));
  assert.deepEqual(snapshot.run.wing.visited, ['lobby', 'hall']);
  assert.ok(snapshot.run.wing.resolved.hall.includes('lost'));
  await desktop.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  // The paint study must not replace a standard expedition, its stash, or its URL.
  const originalRun = await read(desktop, storageKeys.run);
  const originalProfile = await read(desktop, storageKeys.profile);
  await desktop.goto(base + 'isometric-art-1.html?setup=1');
  await desktop.getByRole('heading', {name:passName,exact:true}).waitFor();
  await button(desktop, 'Copy Experiment Link').click();
  const passUrl = new URL(await desktop.evaluate(() => navigator.clipboard.readText()));
  assert.ok(passUrl.pathname.endsWith('/isometric-art-1.html'));
  assert.equal(passUrl.searchParams.get('party'), 'max,felix,riley');
  await desktop.goto(base + 'isometric-art-1.html');
  await desktop.locator('canvas[data-room="lobby"][data-party="3"]').waitFor();
  assert.match(desktop.url(), /isometric-art-1\.html\?resume=1/);
  const artSprites = await desktop.locator('.faces img').evaluateAll(images => Promise.all(images.map(async img => {
    await img.decode();
    return img.getAttribute('src');
  })));
  assert.deepEqual(artSprites, ['max','felix','riley'].map(id => './assets/isometric/party/' + id + '.webp'));
  await desktop.locator('canvas[data-painted="lobby"]').waitFor();
  const checkArtMap = async () => {
    assert.equal(await desktop.locator('#game [title], #markers .room-tag, #hud .location, .map-door > svg').count(), 0);
  };
  await checkArtMap();
  const thresholds = await desktop.locator('.map-door.threshold').evaluateAll(elements => elements.map(el => {
    const angle = parseFloat(el.style.getPropertyValue('--angle'));
    return [el.dataset.value, Math.sign(Math.cos(angle)), Math.sign(Math.sin(angle)), el.offsetWidth >= 48];
  }));
  assert.deepEqual(thresholds, [['lobby/e', 1, 1, true], ['lobby/s', -1, 1, true]]);
  const upper = desktop.locator('.map-door[data-value="lobby/n"]');
  await upper.hover();
  assert.equal(await upper.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)');
  await capture(desktop, 'art-lobby');
  // Count visible player pixels with a depth-only wall. A tilted camera
  // should not cut a character off at the head when the wall is behind.
  const coverage = await desktop.evaluate(async () => {
    const [T, {Stage}, art] = await Promise.all([
      import('./isometric/three.mjs'), import('./isometric/stage.mjs'), import('./isometric/interior.mjs'),
    ]);
    const canvas = document.createElement('canvas');
    document.createElement('div').append(canvas);
    const stage = new Stage(canvas, document.createElement('div'), null, art);
    const {scene, camera, renderer} = stage;
    const size = 160;
    renderer.setPixelRatio(1);
    renderer.setSize(size, size);
    camera.aspect = 1;
    camera.updateProjectionMatrix();
    stage.actors = [];
    const player = stage.actor(art.partyPath + 'max', 2.04, new T.Vector3(), 'party');
    stage.actors[0].disc.visible = false;
    player.scale.set(1.4, 2.04, 1);
    for (let i = 0; i < 120 && !player.material.map.image; i++) await new Promise(requestAnimationFrame);
    const wall = new T.Mesh(new T.BoxGeometry(8, 1, .02), new T.MeshBasicMaterial({colorWrite:false}));
    wall.rotation.y = Math.PI / 4;
    scene.add(wall);
    const gl = renderer.getContext();
    const pixels = new Uint8Array(size * size * 4);
    function visible(offset, height) {
      wall.visible = height > 0;
      wall.scale.y = height;
      wall.position.set(offset, height / 2, offset);
      renderer.render(scene, camera);
      gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      let count = 0;
      for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 127) count++;
      return count;
    }
    const samples = [23, 45, 55].map(pitch => {
      const angle = pitch * Math.PI / 180;
      const x = Math.cos(angle) * Math.SQRT1_2 * 8;
      camera.position.set(x, 1 + Math.sin(angle) * 8, x);
      camera.lookAt(0, 1, 0);
      return [visible(0, 0), visible(-.2, 6), visible(.2, 1.5), visible(.2, 6)];
    });
    removeEventListener('resize', stage.resize);
    renderer.dispose();
    return samples;
  });
  for (const [full, behind, partial, blocked] of coverage) {
    assert.ok(full > 100 && behind === full && partial > 0 && partial < full && blocked === 0, JSON.stringify(coverage));
  }
  await button(desktop, 'Scout a door').click();
  await desktop.getByRole('button', {name:/Scout East door from Main Lobby/}).click();
  await desktop.locator('canvas[data-rooms="2"][data-painted="lobby"]').waitFor();
  await checkArtMap();
  // Scouting centres the camera halfway between the two rooms. Pick
  // a point inside the newly revealed Hallway, east of the lobby.
  await desktop.locator('canvas').click({position:{x:810,y:490}});
  await desktop.getByRole('heading', {name:'Hallway',exact:true}).waitFor();
  await button(desktop, 'Close').click();
  await desktop.locator('.map-door[data-value="lobby/s"]').click();
  await desktop.locator('canvas[data-painted="shop"]').waitFor();
  const bench = desktop.locator('.feature-pin.painted[data-value="shop/bench"]');
  await checkArtMap();
  await bench.hover();
  assert.match(await bench.getAttribute('aria-label'), /Work bench/);
  assert.deepEqual(await bench.evaluate(el => {
    const style = getComputedStyle(el);
    return [style.borderTopColor,style.boxShadow,style.backgroundColor];
  }), ['rgba(0, 0, 0, 0)','none','rgba(0, 0, 0, 0)']);
  await bench.click();
  await desktop.locator('.feature-reward[data-feature="shop/bench"]').filter({hasText:'+2 Scrap'}).waitFor();
  assert.equal(await desktop.locator('#panel[open]').count(), 0);
  await bench.waitFor({state:'detached'});
  // Simulate resuming a save created before the art pass returned to the trio.
  const artRunKey = 'hell-prom.experiments.interior-art-1.expedition.v1';
  await desktop.evaluate(key => {
    const saved = JSON.parse(localStorage.getItem(key));
    saved.run.settings.party.unshift('brock', 'candice');
    localStorage.setItem(key, JSON.stringify(saved));
  }, artRunKey);
  await desktop.reload();
  await desktop.locator('canvas[data-painted="shop"][data-party="3"]').waitFor();
  assert.equal(await bench.count(), 0);
  await desktop.locator('.feature-pin.painted[data-value="shop/tools"]').waitFor();
  await capture(desktop, 'art-shop');
  await desktop.locator('.map-door[data-value="lobby/e"]').click();
  const painted = desktop.locator('.feature-pin.painted[data-value="hall/lost"]');
  await painted.waitFor();
  await capture(desktop, 'art-hall');
  await desktop.reload();
  await painted.waitFor();
  await painted.click();
  await desktop.locator('.feature-reward[data-feature="hall/lost"]').filter({hasText:'+1 Brass key'}).waitFor();
  assert.equal(await desktop.locator('#panel[open]').count(), 0);
  await painted.waitFor({state:'detached'});
  await desktop.locator('.map-door[data-value="hall/s"]').click();
  await desktop.locator('canvas[data-enemies="1"][data-pitch="23.00"][data-party="3"]').waitFor();
  await desktop.locator('canvas[data-painted="cafe"]').waitFor();
  await checkArtMap();
  const fightInfo = await desktop.locator('.encounter .info').innerText();
  assert.doesNotMatch(fightInfo, /Cafeteria/);
  assert.match(fightInfo, /−4/);
  await capture(desktop, 'art-fight');
  assert.deepEqual(JSON.parse(await read(desktop, artRunKey)).run.settings.party, ['max', 'felix', 'riley']);
  assert.equal(await read(desktop, storageKeys.run), originalRun);
  assert.equal(await read(desktop, storageKeys.profile), originalProfile);
  const interiorRun = await read(desktop, artRunKey);
  await desktop.goto(base + 'isometric-exterior-1.html?setup=1');
  await desktop.getByRole('heading', {name:exteriorName,exact:true}).waitFor();
  await button(desktop, 'Copy Experiment Link').click();
  const exteriorUrl = new URL(await desktop.evaluate(() => navigator.clipboard.readText()));
  assert.ok(exteriorUrl.pathname.endsWith('/isometric-exterior-1.html'));
  await desktop.goto(base + 'isometric-exterior-1.html');
  await desktop.locator('canvas[data-room="lobby"][data-party="3"][data-painted="lobby"]').waitFor();
  await desktop.locator('.map-door.threshold[data-value="lobby/e"]').click();
  await desktop.locator('canvas[data-room="hall"]').waitFor();
  await checkArtMap();
  await painted.waitFor();
  assert.equal(await desktop.locator('.faces img[src^="./assets/party/"]').count(), 3);
  assert.ok(await desktop.evaluate(() => performance.getEntriesByType('resource').some(r => r.name.includes('/assets/isometric/dioramas/wood.webp'))));
  await capture(desktop, 'exterior-hall');
  await painted.click();
  await painted.waitFor({state:'detached'});
  await desktop.reload();
  await desktop.locator('canvas[data-room="hall"]').waitFor();
  assert.equal(await painted.count(), 0);
  assert.equal(await read(desktop, artRunKey), interiorRun);
  assert.equal(await read(desktop, storageKeys.run), originalRun);
  assert.equal(await read(desktop, storageKeys.profile), originalProfile);
  await desktop.goto(base + 'isometric.html?resume=1');
  await desktop.locator('canvas[data-room="hall"][data-party="3"]').waitFor();
  assert.equal(await desktop.locator('.feature-pin.painted').count(),0);
  await button(desktop, 'Expedition menu').click();
  await button(desktop, 'Copy Experiment Link').click();
  const url = await desktop.evaluate(() => navigator.clipboard.readText());
  assert.equal(new URL(url).searchParams.get('preset'), 'floor');
  assert.equal(new URL(url).searchParams.get('seed'), 'first-bell');
  await desktop.goto(url);
  await desktop.getByRole('heading', {name:'Isometric Rooms', exact:true}).waitFor();
  await desktop.getByText('Traversal', {exact:true}).click();
  assert.equal(await desktop.getByRole('combobox',{name:'Movement',exact:true}).inputValue(), 'free');
  await button(desktop, 'Resume expedition').click();
  await button(desktop, 'Expedition menu').click();
  desktop.once('dialog', dialog => dialog.accept());
  await button(desktop, 'Restart Same Scenario').click();
  await currentRoom(desktop).filter({hasText:'Main Lobby'}).waitFor();
  assert.match(await currentRoom(desktop).innerText(), /Main Lobby/);
  const restarted = JSON.parse(await read(desktop, storageKeys.run));
  assert.deepEqual(restarted.run.settings, snapshot.run.settings);
  assert.equal(await read(desktop, RUN_KEY), activeRun);
  assert.equal(await read(desktop, PROFILE_KEY), existingProfile);
  await button(desktop, 'Expedition menu').click();
  await link(desktop, 'Main Menu').click();
  await button(desktop, 'Continue').waitFor();
  await button(desktop, 'Continue').click();
  await desktop.getByRole('heading', {name:'Campaign map'}).waitFor();
  assert.equal(await phase(desktop), 'map');
  await desktop.close();

  const bell = await newPage(1280, 720);
  await bell.goto(base + 'experiments.html?preset=descent&turns=4&pressure=immediate&knowledge=full');
  await button(bell, 'Start expedition').click();
  const fourRooms = [
    ['East door from Main Lobby · Hallway', 'Clear the room'],
    ['South door from Main Lobby · Woodshop', 'Clear the room'],
    ['North door from Main Lobby · Nurse’s Office', 'Salvage medical supplies'],
    ['East door from Hallway · Library', 'Read the evacuation manual'],
  ];
  for (const [door, choice] of fourRooms) {
    if (choice === 'Read the evacuation manual') {
      await bell.getByText('1 turn left', {exact:true}).waitFor();
      await bell.locator('.door-hint').waitFor();
    }
    await button(bell, door).click();
    await button(bell, choice).click();
  }
  await bell.getByRole('dialog', {name:'Face the bell'}).waitFor();
  await button(bell, 'Resolve boss').click();
  await bell.getByRole('dialog', {name:'Choose a curse'}).waitFor();
  assert.equal(await bell.getByRole('button', {name:/^Choose /}).count(), 3);
  await bell.getByRole('button', {name:/^Choose /}).first().click();
  await bell.getByText('The Breach', {exact:true}).waitFor();
  assert.equal(await bell.locator('.map-room').count(), 15);
  assert.equal(await bell.locator('.map-room.visited').count(), 1);
  await bell.close();

  for (const layout of ['west', 'east', 'field']) {
    const page = await newPage(1280, 720);
    await page.goto(base + 'experiments.html?preset=floor&knowledge=full&layout=' + layout);
    await button(page, 'Start expedition').click();
    await page.locator('canvas[data-rooms="15"][data-pitch]').waitFor();
    assert.ok(Number(await page.locator('canvas').getAttribute('data-pitch')) > 45);
    assert.ok(Number(await page.locator('canvas').getAttribute('data-enemies')) >= 3);
    assert.equal(await page.evaluate(() => performance.getEntriesByType('resource')
      .some(asset=>asset.name.includes('/experiments/'))),false);
    await capture(page, 'floor-' + layout);
    await page.close();
  }

  for (const pressure of ['finish', 'untimed']) {
    const page = await newPage(1280, 720);
    await page.goto(base + 'experiments.html?preset=untimed&turns=4&knowledge=adjacent&pressure=' + pressure);
    await button(page,'Start expedition').waitFor();
    assert.equal(await page.locator('select[data-setting="pressure"] option[value="spreading"]').count(), 0);
    assert.equal(await page.getByLabel('Exploration allowance').count(), pressure === 'untimed' ? 0 : 1);
    await button(page, 'Start expedition').click();
    for (const [door, choice] of fourRooms) {
      await button(page, door).click();
      await button(page, choice).click();
      await page.getByRole('dialog').waitFor({state:'hidden'});
    }
    if (pressure === 'untimed') {
      assert.equal(await page.locator('.stat.bell, .map-door.closed').count(), 0);
      assert.equal(await button(page, 'Face the boss').count(), 0);
      await page.locator('.map-door[data-value="hall/s"]').click();
      await page.getByRole('dialog', {name:'Cafeteria'}).waitFor();
    } else {
      await button(page, 'Face the boss').click();
      await button(page, 'Resolve boss').waitFor();
    }
    await page.close();
  }

  const mobile = await newPage(320, 568);
  await mobile.goto(base + 'experiments.html');
  await mobile.getByRole('heading', {name:'Experiments', exact:true}).waitFor();
  await okWidth(mobile);
  assert.deepEqual(await mobile.locator('.preset-card h2').allTextContents(), catalogueNames);
  await mobile.goto(base + 'experiments.html?preset=untimed');
  await button(mobile, 'Start expedition').tap();
  await partyInCurrentRoom(mobile);
  assert.equal(await mobile.locator('.stat.bell').count(), 0);
  await mobile.locator('.map-door.e').waitFor();
  await mobile.locator('.map-door.e').tap();
  await button(mobile, 'Clear the room').tap();
  await mobile.getByRole('button', {name:/Lost property · Hallway/}).tap();
  await button(mobile, 'Check the box').tap();
  await mobile.locator('.inventory').getByText(/Brass key/).waitFor();
  assert.match(await mobile.locator('.inventory').innerText(), /Brass key/);
  await okWidth(mobile);
  await partyInCurrentRoom(mobile);
  await capture(mobile, 'uniform-grid-320');
  await button(mobile, 'Expedition menu').tap();
  await button(mobile, 'Experiments').tap();
  await button(mobile, 'Play Challenge Dice').waitFor();
  assert.deepEqual(await mobile.locator('.preset-card h2').allTextContents(), catalogueNames);
  assert.equal(await button(mobile, 'Resume expedition').count(), 0);
  assert.equal(await button(mobile, 'Reset experiment progression').count(), 0);
  assert.ok(await read(mobile, storageKeys.run));
  await okWidth(mobile);
  await mobile.close();

  const phone = await newPage(320, 568);
  await phone.goto(base + 'experiments.html?preset=floor');
  await button(phone, 'Start expedition').tap();
  await phone.locator('.map-door.e').tap();
  await phone.locator('canvas[data-room="hall"][data-party="3"]').waitFor();
  const east = await phone.locator('.map-door.e').boundingBox();
  assert.ok(east.x + east.width <= 320);
  await capture(phone, 'floor-320');
  await phone.locator('.map-door[data-value="hall/s"]').tap();
  await phone.locator('canvas[data-enemies="1"][data-pitch="23.00"]').waitFor();
  const fight = button(phone,'Resolve fight');
  const box = await fight.boundingBox();
  assert.ok(Math.abs(box.x + box.width/2 - 160)<1 && box.y>450 && box.y+box.height<560);
  assert.equal(await phone.locator('dialog[open]').count(),0);
  await capture(phone,'combat-320');
  await fight.tap();
  await phone.locator('canvas[data-pitch="45.00"][data-enemies="0"]').waitFor();
  const charges = async () => JSON.parse(await read(phone,storageKeys.run)).run.wing.charges;
  assert.equal(await charges(),2);
  const kit = phone.locator('.feature-pin[data-value="cafe/scoutCache"]');
  await kit.tap();
  await button(phone,'Collect scouting kit').tap();
  await kit.waitFor({state:'detached'});
  assert.equal(await charges(),3);
  await phone.close();

  const moving = await newPage(1280, 720);
  await moving.emulateMedia({reducedMotion:'no-preference'});
  await moving.goto(base + 'experiments.html?preset=untimed&movement=interior');
  await button(moving, 'Start expedition').click();
  await moving.locator('.map-door.e').click();
  await button(moving, 'Clear the room').click();
  await moving.locator('.feature-pin').click();
  assert.equal(await moving.locator('.path-dot').count(), 2);
  await button(moving, 'Move to feature').click();
  await moving.waitForFunction(() => document.querySelector('.party-token')?.getAnimations().length > 0);
  await button(moving, 'Check the box').waitFor();
  const distance = await moving.evaluate(() => {
    const party = document.querySelector('.party-token').getBoundingClientRect();
    const feature = document.querySelector('.feature-pin').getBoundingClientRect();
    return Math.hypot(party.x - feature.x, party.y - feature.y);
  });
  assert.ok(distance < 25, 'party should arrive at the selected feature before the prompt opens');
  await moving.close();

  for (const [width, height] of [[1280,720], [320,568]]) {
    const scene = await newPage(width, height);
    await scene.goto(base + 'isometric.html?play=1&party=brock,candice');
    const door = id => activate(scene, scene.locator('.map-door[data-value="' + id + '"]'));
    await door('lobby/n');
    await roomScene(scene, 'nurse', 1);
    assert.equal(await scene.locator('.supplies').innerText(), '2');
    await scene.locator('.feature-pin[data-value="nurse/medicine"]').waitFor();
    await door('lobby/e');
    await door('hall/e');
    await roomScene(scene, 'library', 1);
    await button(scene, 'Staff key ×1').waitFor();
    await door('library/e');
    await button(scene, 'Resolve fight').click();
    await door('english/s');
    await roomScene(scene, 'science', 0);
    await button(scene, 'Fuse ×1').waitFor();
    await scene.locator('.feature-pin[data-value="science/scoutCache"]').waitFor();
    await scene.close();
  }

  const music = await newPage(1280,720);
  await music.goto(base + 'isometric.html?play=1');
  for (const id of ['lobby/e','hall/s','cafe/s','courtyard/e','utility/e']) {
    await music.locator('.map-door[data-value="' + id + '"]').click();
    if (id === 'hall/s') await button(music, 'Resolve fight').click();
  }
  await roomScene(music, 'music', 1);
  assert.equal(await button(music, 'Scout a door').innerText(), '3');
  await music.close();

  for (const [width, height] of [[1280,720], [320,568]]) {
    const scene = await newPage(width, height);
    await scene.goto(base + 'isometric-art-1.html?play=1');
    const door = id => activate(scene, scene.locator('.map-door[data-value="' + id + '"]'));
    await door('lobby/e');
    await door('hall/e');
    await roomScene(scene, 'library', 1, true);
    await button(scene, 'Staff key ×1').waitFor();
    await door('library/e');
    await button(scene, 'Resolve fight').click();
    const drawer = scene.locator('.feature-pin.painted[data-value="english/drawer"]');
    await activate(scene, drawer);
    await scene.locator('.feature-reward[data-feature="english/drawer"]').filter({hasText:'+1 supply'}).waitFor();
    assert.equal(await scene.locator('#panel[open]').count(), 0);
    await drawer.waitFor({state:'detached'});
    const journal = scene.locator('.feature-pin.painted[data-value="english/journal"]');
    await activate(scene, journal);
    await scene.locator('.feature-reward').filter({hasText:'+1 Brass key'}).waitFor();
    assert.equal(await scene.locator('#panel[open], #dialogue:visible').count(), 0);
    await button(scene, 'Brass key ×1').waitFor();
    await capture(scene, 'journal-reward-' + width);
    await scene.reload();
    await scene.locator('canvas[data-painted="english"]').waitFor();
    assert.equal(await journal.count(), 0);
    assert.equal(await drawer.count(), 0);
    await button(scene, 'Brass key ×1').waitFor();
    await scene.close();
  }

  // The field route can reach the pump with or without a fuse.
  for (const supplied of [false, true]) {
    const pump = await newPage(1280,720);
    await pump.goto(base + 'isometric-art-1.html?play=1&layout=field' +
      (supplied ? '&equipment=purchase&loadout=fuse' : ''));
    for (const id of ['lobby/n','hall/w']) await pump.locator('.map-door[data-value="' + id + '"]').click();
    await roomScene(pump, 'pool', 1, true);
    const valve = pump.locator('.feature-pin.painted[data-value="pool/drain"]');
    const before = await read(pump, artRunKey);
    await valve.click();
    await pump.locator('.feature-reward').filter({hasText:supplied ? 'Shortcut open' : 'Needs Fuse'}).waitFor();
    assert.equal(await pump.locator('#panel[open]').count(), 0);
    if (supplied) {
      const {run} = JSON.parse(await read(pump, artRunKey));
      assert.equal(run.inventory.fuse, 0);
      assert.ok(run.wing.unlocked.includes('drain'));
      await pump.locator('.map-door[data-value="pool/w"]').waitFor();
      assert.equal(await valve.count(), 0);
    } else {
      assert.equal(await read(pump, artRunKey), before);
      assert.ok(await valve.isVisible());
    }
    await pump.close();
  }

  // A slow first load has no substitute room. On later loads the previous
  // painted view stays intact until the incoming textures can be drawn.
  const loading = await newPage(1024,720);
  let release, interrupt;
  const firstTexture = new Promise(resolve => { release = resolve; });
  const nextTexture = new Promise(resolve => { interrupt = resolve; });
  await loading.route('**/hall/wall.webp', async route => {
    await firstTexture;
    await route.continue();
  }, {times:1});
  await loading.route('**/props/woodshop-bench-1.webp', async route => {
    await nextTexture;
    await route.abort();
  }, {times:1});
  await loading.goto(base + 'isometric-art-1.html?play=1', {waitUntil:'commit'});
  await loading.locator('canvas[data-loading="lobby"]:not([data-room])').waitFor();
  assert.equal(await loading.locator('#markers button').count(), 0);
  release();
  await loading.locator('canvas[data-painted="lobby"]').waitFor();
  await loading.locator('.map-door[data-value="lobby/s"]').click();
  await loading.locator('canvas[data-loading="shop"][data-room="lobby"][data-painted="lobby"]').waitFor();
  assert.equal(await loading.locator('#markers [data-room="shop"]').count(), 0);
  interrupt();
  await button(loading, 'Retry').waitFor();
  const committed = await read(loading, artRunKey);
  await button(loading, 'Retry').click();
  await loading.locator('canvas[data-painted="shop"][data-room="shop"]').waitFor();
  assert.equal(await read(loading, artRunKey), committed);
  await loading.close();

  const gateway = await newPage(1280,720);
  await gateway.goto(base + 'isometric-art-1.html?play=1&layout=west&equipment=purchase&loadout=toolkit');
  const exitButton = id => gateway.locator('.map-door[data-value="' + id + '"]');
  await exitButton('lobby/e').click();
  await exitButton('hall/ne').click();
  await button(gateway, 'Resolve fight').click();
  await gateway.locator('canvas[data-painted="auditorium"]').waitFor();
  const backstage = gateway.locator('.feature-pin.threshold[data-value="auditorium/backstage"]');
  const gate = exitButton('auditorium/n');
  const bossBounds = await gate.boundingBox();
  const locked = await backstage.boundingBox();
  assert.ok(bossBounds.y < locked.y);
  await capture(gateway, 'auditorium-gateway');
  await backstage.click();
  await gateway.locator('.feature-reward[data-feature="auditorium/backstage"]').filter({hasText:'Shortcut open'}).waitFor();
  assert.equal(await gateway.locator('#panel[open]').count(), 0);
  const passage = exitButton('auditorium/es');
  await passage.waitFor();
  const unlocked = await passage.boundingBox();
  assert.ok(Math.hypot(locked.x - unlocked.x, locked.y - unlocked.y) < 2);
  await gateway.emulateMedia({reducedMotion:'no-preference'});
  await gateway.evaluate(() => {
    new MutationObserver(() => { window.swung = true; }).observe(document.querySelector('canvas'), {attributeFilter:['data-opening']});
  });
  const centeredCrown = async () => {
    // Measure both rectangles in one frame, including during zoom.
    const offset = await gate.evaluate(el => {
      const box = el.getBoundingClientRect();
      const crown = el.querySelector('i svg').getBoundingClientRect();
      return Math.hypot(box.x + box.width / 2 - crown.x - crown.width / 2,
        box.y + box.height / 2 - crown.y - crown.height / 2);
    });
    assert.ok(offset < 1);
  };
  await centeredCrown();
  await button(gateway, 'Zoom in').click();
  await gateway.waitForFunction(() => Number(document.querySelector('canvas').dataset.pitch) < 45);
  await centeredCrown();
  await button(gateway, 'Recenter map').click();
  const beforeBoss = await read(gateway, artRunKey);
  await gate.click();
  await gateway.getByText('Something wicked stirs behind this door - are you sure you wish to enter?', {exact:true}).waitFor();
  await capture(gateway, 'boss-warning');
  await button(gateway, 'Cancel').click();
  assert.equal(await read(gateway, artRunKey), beforeBoss);
  await gateway.locator('canvas[data-room="auditorium"]').waitFor();
  await gate.click();
  await button(gateway, 'Enter').click();
  await gateway.locator('canvas[data-painted="bell"]:not([data-moving])').waitFor();
  assert.equal(await gateway.evaluate(() => !!window.swung), false);
  const earned = JSON.parse(await read(gateway, artRunKey)).run.supplies;
  assert.ok(earned > 0);
  await button(gateway, 'Resolve fight').click();
  const cleared = gateway.locator('#panel[open]');
  await cleared.getByRole('heading', {name:'Expedition cleared'}).waitFor();
  assert.equal(await cleared.locator('p').innerText(), 'retrieved ' + earned + ' supplies');
  assert.equal(await cleared.locator('.row, [data-op="summary"]').count(), 0);
  await button(gateway, 'Restart Same Scenario').waitFor();
  await capture(gateway, 'art-expedition-cleared');
  await link(gateway, 'Back to experiments').click();
  await gateway.waitForURL(base + 'experiments.html');
  await gateway.close();

  // Both Hallway walls now use regular hinged doors.
  const swing = await newPage(390,844);
  await swing.emulateMedia({reducedMotion:'no-preference'});
  await swing.goto(base + 'isometric-art-1.html?play=1&layout=field');
  for (const [room, id, next] of [['lobby','lobby/n','hall'], ['hall','hall/w','pool']]) {
    await swing.locator('canvas[data-painted="' + room + '"]:not([data-moving])').waitFor();
    const door = swing.locator('.map-door[data-value="' + id + '"]');
    await door.tap();
    await swing.locator('canvas[data-opening="' + id + '"]').waitFor();
    await swing.locator('canvas[data-room="' + next + '"]:not([data-opening])').waitFor();
  }
  await swing.close();

  // A triangle has no source panel. Its matching north/west door should
  // swing in the destination during the walk, including on a cold load.
  for (const [dir, room, reverse] of [['e', 'hall', 'w'], ['s', 'shop', 'n']]) {
    const arrival = await newPage(1024, 720);
    await arrival.emulateMedia({reducedMotion:'no-preference'});
    await arrival.goto(base + 'isometric-art-1.html?play=1&layout=west');
    await arrival.locator('canvas[data-painted="lobby"]').waitFor();
    await arrival.locator('.map-door.threshold[data-value="lobby/' + dir + '"]').click();
    const opened = room + '/' + reverse;
    await arrival.locator('canvas[data-opening="' + opened + '"][data-moving]').waitFor();
    const settled = arrival.locator('canvas[data-painted="' + room + '"]:not([data-opening]):not([data-moving])');
    await settled.waitFor();
    await capture(arrival, 'art-enter-' + room);
    await arrival.reload();
    await settled.waitFor();
    await capture(arrival, 'art-resume-' + room);
    await arrival.close();
  }

  const field = await newPage(568,320);
  await field.goto(base + 'isometric.html?play=1&layout=field');
  for (const id of ['lobby/n','hall/w']) await field.locator('.map-door[data-value="' + id + '"]').click();
  await roomScene(field, 'pool', 0);
  await button(field, 'Fuse ×1').waitFor();
  await field.close();

  const tools = await newPage(1280, 720);
  await tools.goto(base + 'experiments.html?preset=floor');
  await button(tools, 'Start expedition').click();
  await button(tools, 'Zoom out').click();
  await tools.waitForFunction(()=>Number(document.querySelector('canvas').dataset.pitch)>45);
  const customDistance = await tools.locator('canvas').getAttribute('data-distance');
  for (const [door, id] of [['lobby/s', 'shop'], ['lobby/e', 'hall'], ['hall/ne', 'auditorium']]) {
    await tools.locator('.map-door[data-value="' + door + '"]').click();
    await tools.locator('canvas[data-room="' + id + '"]').waitFor();
    if (id==='auditorium') await button(tools,'Resolve fight').click();
    await tools.locator('.location').waitFor();
    await tools.locator('canvas[data-distance="'+customDistance+'"]').waitFor();
  }
  await button(tools,'School overview').click();
  await tools.locator('.feature-pin[data-value="shop/bench"]').click();
  await button(tools, 'Salvage scrap').click();
  await button(tools, 'Scrap ×2').click();
  await button(tools, 'Highlight on map').click();
  await tools.waitForFunction(()=>document.querySelector('.feature-pin.matched')?.style.left);
  assert.equal(await tools.locator('.feature-pin.matched').count(), 2);
  for (const pin of await tools.locator('.feature-pin.matched').all()) {
    const box = await pin.boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= 1280 && box.y >= 55 && box.y + box.height <= 665,JSON.stringify(box));
  }
  await capture(tools, 'scrap-uses');
  await tools.locator('.feature-pin[data-value="shop/tools"]').click();
  assert.doesNotMatch(await tools.locator('dialog').innerText(), /Other known uses|Backstage entrance/i);
  await button(tools, 'Close').click();
  await tools.locator('.feature-pin[data-value="auditorium/backstage"]').click();
  await button(tools, 'Use Scrap').click();
  await button(tools, 'Scrap ×1').waitFor();
  await tools.close();

  const demo=await newPage(1280,720);
  await demo.emulateMedia({reducedMotion:'no-preference'});
  await demo.addInitScript(()=>{
    const start=OscillatorNode.prototype.start;
    window.taps=[];
    OscillatorNode.prototype.start=function(...args) {
      window.taps.push([this.context.currentTime,this.context.state]);
      return start.apply(this,args);
    };
  });
  await demo.goto(base+'isometric.html?play=1');
  await demo.locator('canvas[data-room="lobby"]').waitFor();
  await demo.mouse.click(610,475,{button:'right'});
  assert.equal(await demo.locator('canvas[data-moving]').count(),0);
  assert.ok(await demo.locator('canvas').evaluate(el=>!el.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}))));
  await demo.mouse.click(610,475);
  await demo.locator('canvas[data-moving]').waitFor();
  await demo.locator('canvas[data-moving]').waitFor({state:'detached'});
  assert.ok(JSON.parse(await read(demo,storageKeys.run)).run.wing.point);
  const taps=await demo.evaluate(()=>window.taps);
  assert.ok(taps.length>=2 && taps.every(([,state])=>state==='running'),'walking plays repeated audio');
  await button(demo,'Expedition menu').click();
  await button(demo,'Sound on').click();
  await button(demo,'Close').click();
  const cameraDistance = async () => Number(await demo.locator('canvas').getAttribute('data-distance'));
  const normal = await cameraDistance();
  await demo.mouse.move(640,360);
  await demo.mouse.wheel(0,-1250);
  await demo.locator('canvas[data-pitch="23.00"]').waitFor();
  const near = await cameraDistance();
  assert.ok(near < normal);
  await demo.mouse.wheel(0,2200);
  await demo.locator('canvas[data-pitch="55.00"]').waitFor();
  assert.ok(await cameraDistance() > normal);
  await button(demo,'Recenter map').click();
  await demo.locator('canvas[data-pitch="45.00"]').waitFor();
  for (const door of ['lobby/e','hall/ne']) {
    await demo.locator('.map-door[data-value="'+door+'"]').click();
    await demo.locator('canvas[data-moving]').waitFor();
    await demo.locator('canvas[data-moving]').waitFor({state:'detached'});
    if (door==='lobby/e') {
      assert.equal(await demo.locator('.encounter').count(),0);
      assert.equal(await cameraDistance(),normal);
    }
  }
  await demo.locator('canvas[data-pitch="23.00"]').waitFor();
  assert.ok(Math.abs(await cameraDistance()-near)<0.05);
  await capture(demo,'combat-1280');
  assert.equal(await demo.evaluate(()=>window.taps.length),taps.length);
  await button(demo,'Resolve fight').click();
  await demo.locator('.map-door.boss').click();
  await demo.locator('canvas[data-room="bell"][data-pitch="23.00"]').waitFor();
  await button(demo,'Resolve fight').click();
  await demo.getByText('Expedition cleared',{exact:true}).waitFor();
  await demo.close();

  const retired = await newPage(1280, 720);
  await retired.goto(base + 'experiments.html?preset=art');
  await retired.getByRole('heading', {name:'Experiments', exact:true}).waitFor();
  assert.deepEqual(await retired.locator('.preset-card h2').allTextContents(), catalogueNames);
  await retired.close();

  const supplies = await newPage(1280, 720);
  await supplies.goto(base + 'experiments.html?preset=untimed&equipment=purchase');
  await button(supplies, 'Add Treasurer’s seal').click();
  await button(supplies, 'Add Faculty pass').click();
  await button(supplies, 'Start expedition').click();
  await supplies.locator('.map-door.e').click();
  await button(supplies, 'Clear the room').click();
  await button(supplies, 'Treasurer’s seal ×1').click();
  await button(supplies, 'Highlight on map').click();
  await supplies.locator('.feature-pin.matched').click();
  await button(supplies, 'Use Treasurer’s seal').click();
  await supplies.locator('.stat.supplies b', {hasText:'7'}).waitFor();
  assert.equal(await supplies.locator('.feature-pin.matched').count(), 0);
  await capture(supplies, 'supply-reward');
  await supplies.close();
  assert.deepEqual(failures, []);
  console.log('Experiment browser checks passed at 1280×720, 320×568 and 568×320.');
} finally {
  await browser.close();
  server.close();
}
