import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {Game, seededRandom} from '../game.mjs';
import {encodeProfile, encodeRun, PROFILE_KEY, RUN_KEY} from '../run-storage.mjs';
import {glyph} from '../experiments/map-icons.mjs';
import {storageKeys} from '../experiments/storage.mjs';
import {action, openHarness, phase} from '../tools/browser-harness.mjs';

const {browser, server, base:local} = await openHarness();
const base = process.env.EXPERIMENTS_URL ?? local;
const out = process.env.EXPERIMENTS_EVIDENCE;
if (out) await mkdir(out, {recursive:true});
const capture = (page, name) => out ? page.screenshot({path:out + '/' + name + '.png'}) : undefined;
const failures = [];
const button = (page, name) => page.getByRole('button', {name, exact:true});
const link = (page, name) => page.getByRole('link', {name, exact:true});
async function newPage(width, height) {
  const page = await browser.newPage({viewport:{width, height}, hasTouch:width <= 320, reducedMotion:'reduce'});
  page.setDefaultTimeout(12000);
  page.on('pageerror', error => failures.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400 && response.url().startsWith(base)) failures.push(response.status() + ' ' + response.url());
  });
  return page;
}
const read = (page, key) => page.evaluate(key => localStorage.getItem(key), key);
function currentRoom(page) { return page.locator('.map-room.current .room-label'); }
async function partyInCurrentRoom(page) {
  const room = await page.locator('.map-room.current').boundingBox();
  const token = await page.locator('.party-token').boundingBox();
  assert.ok(token && Math.abs(token.x + token.width / 2 - room.x - room.width / 2) < 1);
  assert.ok(Math.abs(token.y + token.height / 2 - room.y - room.height / 2) < 1);
}
async function okWidth(page) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'page must fit the viewport');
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
  assert.deepEqual(await desktop.locator('.preset-card h2').allTextContents(),
    ['Floor Plan', 'Open Campus', 'Descent', 'Art Studies']);
  await button(desktop, 'Play Open Campus').waitFor();
  await capture(desktop, 'catalogue-1280');
  await button(desktop, 'Play Floor Plan').focus();
  await desktop.keyboard.press('Enter');
  await desktop.locator('.map-plan.floor').waitFor();
  assert.equal(await desktop.locator('.map-room').count(), 1);
  assert.equal(await desktop.locator('.stat.bell').count(), 0);
  await partyInCurrentRoom(desktop);
  assert.equal(await desktop.locator('.map-room:has-text("Hallway")').count(), 0);
  const eastDoor = desktop.getByRole('button', {name:/East door from Main Lobby/});
  const doorPath = glyph('door').match(/<path d="([^"]+)"/)[1];
  assert.equal(await eastDoor.locator('path').getAttribute('d'), doorPath);
  await button(desktop, 'Scout a door').focus();
  await desktop.keyboard.press('Enter');
  await desktop.getByRole('button', {name:/Scout East door from Main Lobby/}).focus();
  await desktop.keyboard.press('Enter');
  await desktop.locator('.map-room.scouted').waitFor();
  assert.equal(await desktop.getByRole('dialog').count(), 0);
  assert.equal(await desktop.locator('.map-room.scouted').count(), 1);
  assert.equal(await desktop.locator('.map-door.e path').getAttribute('d'), doorPath);
  const frame = await desktop.locator('.map-scroll').boundingBox();
  assert.equal(frame.width, 1280);
  assert.equal(frame.height, 720);
  assert.equal(await desktop.locator('.context').count(), 0);
  await eastDoor.focus();
  await desktop.keyboard.press('Enter');
  await desktop.getByRole('dialog', {name:'Hallway'}).waitFor();
  await button(desktop, 'Clear the room').focus();
  await desktop.keyboard.press('Enter');
  await desktop.getByRole('dialog', {name:'Hallway'}).waitFor({state:'hidden'});
  assert.match(await currentRoom(desktop).innerText(), /Hallway/);
  await partyInCurrentRoom(desktop);
  await capture(desktop, 'schematic-1280');
  await desktop.reload();
  await button(desktop, 'Resume expedition').click();
  assert.match(await currentRoom(desktop).innerText(), /Hallway/);
  const snapshot = JSON.parse(await read(desktop, storageKeys.run));
  assert.deepEqual(snapshot.run.wing.visited, ['lobby', 'hall']);
  await desktop.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await button(desktop, 'Expedition menu').click();
  await button(desktop, 'Copy Experiment Link').click();
  const url = await desktop.evaluate(() => navigator.clipboard.readText());
  assert.equal(new URL(url).searchParams.get('preset'), 'floor');
  assert.equal(new URL(url).searchParams.get('seed'), 'first-bell');
  await desktop.goto(url);
  await desktop.getByRole('heading', {name:'Floor Plan', exact:true}).waitFor();
  await desktop.getByText('Traversal', {exact:true}).click();
  assert.equal(await desktop.getByLabel('Map representation').inputValue(), 'floor');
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
    await partyInCurrentRoom(page);
    const lobby = await page.locator('[data-room="lobby"]').boundingBox();
    assert.equal(lobby.width, lobby.height);
    const plan = await page.locator('.map-plan').boundingBox();
    assert.ok(plan.y >= 65 && plan.y + plan.height <= 655, layout + ' must clear the HUD');
    for (const room of await page.locator('.map-room').all()) {
      const box = await room.boundingBox();
      for (const value of [box.x - lobby.x, box.y - lobby.y, box.width, box.height]) {
        assert.ok(Number.isInteger(value / lobby.width), layout + ' grid alignment');
      }
    }
    await capture(page, 'floor-' + layout);
    await page.close();
  }

  for (const pressure of ['finish', 'untimed']) {
    const page = await newPage(1280, 720);
    await page.goto(base + 'experiments.html?preset=untimed&turns=4&knowledge=adjacent&pressure=' + pressure);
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
  await button(mobile, 'Play Open Campus').tap();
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
  await capture(mobile, 'open-campus-320');
  await button(mobile, 'Expedition menu').tap();
  await button(mobile, 'Experiments').tap();
  await button(mobile, 'View Art Studies').tap();
  await button(mobile, 'Isometric rooms').tap();
  await mobile.getByRole('button', {name:'Auditorium · 2 × 2'}).tap();
  await mobile.getByText('Auditorium · 2 × 2', {exact:true}).waitFor();
  await okWidth(mobile);
  await capture(mobile, 'studies-320');
  await mobile.close();

  const phone = await newPage(320, 568);
  await phone.goto(base + 'experiments.html?preset=floor');
  await button(phone, 'Start expedition').tap();
  await phone.locator('.map-door.e').tap();
  await button(phone, 'Clear the room').tap();
  await partyInCurrentRoom(phone);
  const east = await phone.locator('.map-door.e').boundingBox();
  assert.ok(east.x + east.width <= 320);
  await capture(phone, 'floor-320');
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

  const tools = await newPage(1280, 720);
  await tools.goto(base + 'experiments.html?preset=floor');
  await button(tools, 'Start expedition').click();
  for (const [door, outcome] of [['lobby/s', 'Clear the room'], ['lobby/e', 'Clear the room'], ['hall/ne', 'Resolve fight']]) {
    await tools.locator('.map-door[data-value="' + door + '"]').click();
    await button(tools, outcome).click();
    await tools.getByRole('dialog').waitFor({state:'hidden'});
  }
  await tools.locator('[data-value="shop/bench"]').click();
  await button(tools, 'Salvage scrap').click();
  await button(tools, 'Scrap ×2').click();
  await button(tools, 'Highlight on map').click();
  assert.equal(await tools.locator('.feature-pin.matched').count(), 2);
  for (const pin of await tools.locator('.feature-pin.matched').all()) {
    const box = await pin.boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= 1280 && box.y >= 55 && box.y + box.height <= 665);
  }
  await capture(tools, 'scrap-uses');
  await tools.locator('[data-value="shop/tools"]').click();
  assert.doesNotMatch(await tools.locator('.context').innerText(), /Other known uses|Backstage entrance/i);
  await button(tools, 'Close').click();
  await tools.locator('[data-value="auditorium/backstage"]').click();
  await button(tools, 'Use Scrap').click();
  await button(tools, 'Scrap ×1').waitFor();
  await tools.close();

  const artDesktop = await newPage(1280, 720);
  await artDesktop.goto(base + 'experiments.html?preset=art');
  for (const [mode, count, file] of [['Top-down tiles', 9, 'tiles'], ['Isometric rooms', 7, 'iso']]) {
    await button(artDesktop, mode).click();
    if (file === 'iso') {
      await artDesktop.waitForFunction(() => [...document.querySelectorAll('.art-tile img')].every(img => img.naturalWidth > 0));
    } else {
      assert.equal(await artDesktop.locator('.art-tile .room-plan').count(), count);
    }
    assert.equal(await artDesktop.locator('.art-tile').count(), count);
    await capture(artDesktop, 'study-' + file);
  }
  await artDesktop.close();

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
  console.log('Experiment browser checks passed at 1280×720 and 320×568.');
} finally {
  await browser.close();
  server.close();
}
