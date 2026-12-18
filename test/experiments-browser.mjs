import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {Game, seededRandom} from '../game.mjs';
import {encodeProfile, encodeRun, PROFILE_KEY, RUN_KEY} from '../run-storage.mjs';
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
  page.on('pageerror', error => failures.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400 && response.url().startsWith(base)) failures.push(response.status() + ' ' + response.url());
  });
  return page;
}
const read = (page, key) => page.evaluate(key => localStorage.getItem(key), key);
function currentRoom(page) { return page.locator('.map-room.current .room-label'); }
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
  await capture(desktop, 'catalogue-1280');
  await button(desktop, 'Play Floor Plan').focus();
  await desktop.keyboard.press('Enter');
  await desktop.getByText('Schematic floor plan', {exact:true}).waitFor();
  assert.equal(await desktop.locator('.map-room').count(), 1);
  assert.equal(await desktop.locator('.map-room:has-text("Hallway")').count(), 0);
  const eastDoor = desktop.getByRole('button', {name:/East door from Main Lobby/});
  await eastDoor.focus();
  await desktop.keyboard.press('Enter');
  await desktop.getByRole('heading', {name:'Unknown room'}).waitFor();
  await button(desktop, 'Scout · 1 charge').focus();
  await desktop.keyboard.press('Enter');
  await desktop.locator('.context h2', {hasText:'Hallway'}).waitFor();
  assert.equal(await desktop.locator('.map-room.scouted').count(), 1);
  const frame = await desktop.locator('.map-panel').boundingBox();
  const context = await desktop.locator('.context').boundingBox();
  assert.ok(frame.width > context.width * 2);
  await button(desktop, 'Open door').focus();
  await desktop.keyboard.press('Enter');
  await desktop.getByRole('dialog', {name:'Hallway'}).waitFor();
  await button(desktop, 'Clear the room').focus();
  await desktop.keyboard.press('Enter');
  await desktop.getByRole('dialog', {name:'Hallway'}).waitFor({state:'hidden'});
  assert.match(await currentRoom(desktop).innerText(), /Hallway/);
  await capture(desktop, 'schematic-1280');
  await desktop.reload();
  await button(desktop, 'Resume expedition').click();
  assert.match(await currentRoom(desktop).innerText(), /Hallway/);
  const snapshot = JSON.parse(await read(desktop, storageKeys.run));
  assert.deepEqual(snapshot.run.wing.visited, ['lobby', 'hall']);
  await desktop.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await button(desktop, 'Copy Experiment Link').click();
  const url = await desktop.evaluate(() => navigator.clipboard.readText());
  assert.equal(new URL(url).searchParams.get('preset'), 'floor');
  assert.equal(new URL(url).searchParams.get('seed'), 'first-bell');
  await desktop.goto(url);
  await desktop.getByRole('heading', {name:'Floor Plan', exact:true}).waitFor();
  await desktop.getByText('Traversal', {exact:true}).click();
  assert.equal(await desktop.getByLabel('Map representation').inputValue(), 'floor');
  await button(desktop, 'Resume expedition').click();
  desktop.once('dialog', dialog => dialog.accept());
  await button(desktop, 'Restart Same Scenario').click();
  await currentRoom(desktop).filter({hasText:'Main Lobby'}).waitFor();
  assert.match(await currentRoom(desktop).innerText(), /Main Lobby/);
  const restarted = JSON.parse(await read(desktop, storageKeys.run));
  assert.deepEqual(restarted.run.settings, snapshot.run.settings);
  assert.equal(await read(desktop, RUN_KEY), activeRun);
  assert.equal(await read(desktop, PROFILE_KEY), existingProfile);
  await link(desktop, 'HELL PROM').click();
  await button(desktop, 'Continue').waitFor();
  await button(desktop, 'Continue').click();
  await desktop.getByRole('heading', {name:'Campaign map'}).waitFor();
  assert.equal(await phase(desktop), 'map');
  await desktop.close();

  const bell = await newPage(1280, 720);
  await bell.goto(base + 'experiments.html?preset=descent&turns=4&pressure=immediate&knowledge=full');
  await button(bell, 'Start expedition').click();
  for (const [door, choice] of [
    ['East door from Main Lobby · Hallway', 'Clear the room'],
    ['South door from Main Lobby · Woodshop', 'Clear the room'],
    ['North door from Main Lobby · Nurse’s Office', 'Salvage medical supplies'],
    ['East door from Hallway · Library', 'Read the evacuation manual'],
  ]) {
    await button(bell, door).click();
    if (choice === 'Read the evacuation manual') {
      await bell.getByText('1 turn left', {exact:true}).waitFor();
      bell.once('dialog', dialog => dialog.accept());
    }
    await button(bell, choice === 'Read the evacuation manual' ? 'Open door · Last turn' : 'Open door').click();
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

  const mobile = await newPage(320, 568);
  await mobile.goto(base + 'experiments.html');
  await mobile.getByRole('heading', {name:'Experiments', exact:true}).waitFor();
  await okWidth(mobile);
  await button(mobile, 'Play Inside the Room').tap();
  await button(mobile, 'Room grid').tap();
  await mobile.getByRole('button', {name:/Unknown room · East/}).tap();
  await button(mobile, 'Open door').tap();
  await button(mobile, 'Clear the room').tap();
  await mobile.getByRole('button', {name:/Lost property, column/}).tap();
  await button(mobile, 'Move to feature').tap();
  await button(mobile, 'Check the box').tap();
  await mobile.locator('.inventory').getByText(/Brass key/).waitFor();
  assert.match(await mobile.locator('.inventory').innerText(), /Brass key/);
  await okWidth(mobile);
  await capture(mobile, 'interior-320');
  await button(mobile, 'Experiments').tap();
  await button(mobile, 'View Art Studies').tap();
  await button(mobile, 'Compare tiles / floor plan').tap();
  await button(mobile, 'Late').tap();
  assert.equal(await mobile.locator('.study-card.late').count(), 2);
  await mobile.waitForFunction(() => [...document.querySelectorAll('.study-plate')].every(img => img.naturalWidth > 0));
  await button(mobile, 'Focus auditorium artwork').tap();
  assert.equal(await mobile.locator('.study-floor-map .study-image').isVisible(), false);
  await okWidth(mobile);
  await capture(mobile, 'studies-320');
  await mobile.close();

  const artDesktop = await newPage(1280, 720);
  await artDesktop.goto(base + 'experiments.html?preset=art');
  await button(artDesktop, 'Floor plan').click();
  await artDesktop.waitForFunction(() => [...document.querySelectorAll('.study-plate')].every(img => img.naturalWidth > 0));
  assert.equal(await artDesktop.locator('.study-card.floor').count(), 2);
  await capture(artDesktop, 'studies-floor-1280');
  await button(artDesktop, 'Equal tiles').click();
  assert.equal(await artDesktop.locator('.study-card.tiles').count(), 2);
  await capture(artDesktop, 'studies-tiles-1280');
  await artDesktop.close();
  assert.deepEqual(failures, []);
  console.log('Experiment browser checks passed at 1280×720 and 320×568.');
} finally {
  await browser.close();
  server.close();
}
